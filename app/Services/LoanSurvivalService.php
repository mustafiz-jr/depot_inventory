<?php

namespace App\Services;

use App\Models\Loan;
use App\Models\LoanSchedule;
use App\Support\ProfitSummary;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Dual-Basis Business Survival & DSCR Engine (Read-Only, Zero Double-Counting).
 *
 * Uses ProfitSummary::calculate() as single source of truth for P&L and
 * AccountingVoucherService::computeAccountBalances() for liquid cash/bank/MFS cushion.
 *
 * Profit-Basis Waterfall:
 *   Gross Profit
 *   - Operating Expenses (ex loan interest; INCLUDES payroll accrual & bank/loan charges)
 *   = Operating Profit (Profit BEFORE Loan Interest)
 *   - Loan Interest Cost (accrued for principal_only + cash for legacy_total)
 *   = Net Profit (Profit AFTER Loan Interest)
 *   - Principal Burden (scheduled principal + unscheduled legacy paid principal)
 *   = Free Remaining After Principal
 *   - Owner Drawings (non-OPEX equity outflow; owner capital is NEVER added to profit!)
 *   = Free Remaining (Profit Basis)
 *
 * DSCR Formula:
 *   dscr_profit = Operating Profit / Effective Debt Service
 *   dscr_cash   = Operating Cash Flow / Effective Debt Service
 *   Thresholds: >= 1.25 safe | >= 1.00 tight | < 1.00 risky | debt == 0 no_debt_due
 */
class LoanSurvivalService
{
    public const EXCLUDED_CASH_FLOW_KINDS = [
        'contra',
        'owner_capital',
        'owner_drawings',
        'non_cash_memo',
        'linked_loan_disbursement',
        'linked_loan_payment',
    ];

    public function forMonth(int $depotId, string $yearMonth): array
    {
        $start = Carbon::createFromFormat('Y-m', $yearMonth)->startOfMonth();
        $end = $start->copy()->endOfMonth();
        return $this->calculate($depotId, $start->toDateString(), $end->toDateString(), true);
    }

    public function calculate(int $depotId, string $startDate, string $endDate, bool $includeTrend = true): array
    {
        $start = Carbon::parse($startDate)->startOfDay();
        $end = Carbon::parse($endDate)->startOfDay();
        if ($end->lt($start)) {
            [$start, $end] = [$end, $start];
        }
        $startStr = $start->toDateString();
        $endStr = $end->toDateString();

        // 1. P&L Waterfall (single source of truth)
        $pnl = ProfitSummary::calculate($depotId, $startStr, $endStr);

        $grossProfit = (float) ($pnl['gross_profit'] ?? 0);
        $opexExInterest = (float) ($pnl['operating_expenses'] ?? 0);
        $operatingProfit = round($grossProfit - $opexExInterest, 2);
        $loanInterestCost = (float) ($pnl['loan_interest_cost'] ?? 0);
        $loanChargesCost = (float) ($pnl['loan_charges_cost'] ?? 0);
        $netProfit = (float) ($pnl['net_profit'] ?? 0);
        $ownerCapitalInflow = (float) ($pnl['owner_capital_inflow'] ?? 0);
        $ownerDrawingsOutflow = (float) ($pnl['owner_drawings_outflow'] ?? 0);

        // 2. Debt Service Obligation vs Actual Paid
        $loans = Loan::where('depot_id', $depotId)->get()->keyBy('id');
        $loanIds = $loans->keys()->all();

        $schedPrincipal = 0.0;
        $schedInterest = 0.0;
        $schedCharges = 0.0;
        $scheduledLoanIds = [];

        if (!empty($loanIds)) {
            $schedRows = LoanSchedule::where('depot_id', $depotId)
                ->whereIn('loan_id', $loanIds)
                ->where('status', '!=', 'superseded')
                ->whereBetween('due_date', [$startStr, $endStr])
                ->get();

            foreach ($schedRows as $sr) {
                $schedPrincipal += (float) $sr->expected_principal;
                $schedInterest += (float) $sr->expected_interest;
                $schedCharges += (float) $sr->expected_charge;
                $scheduledLoanIds[$sr->loan_id] = true;
            }
        }

        $schedPrincipal = round($schedPrincipal, 2);
        $schedInterest = round($schedInterest, 2);
        $schedCharges = round($schedCharges, 2);
        $totalScheduledDebt = round($schedPrincipal + $schedInterest + $schedCharges, 2);

        $paidRows = !empty($loanIds)
            ? DB::table('loan_payments')
                ->where('depot_id', $depotId)
                ->whereIn('loan_id', $loanIds)
                ->whereBetween('paid_at', [$startStr, $endStr])
                ->where(function ($q) {
                    $q->whereNull('payment_method')
                        ->orWhereRaw("LOWER(payment_method) != 'interest_increase'");
                })
                ->get()
            : collect();

        $paidPrincipal = round((float) $paidRows->sum('principal_paid'), 2);
        $paidInterest = round((float) $paidRows->sum('interest_paid'), 2);
        $paidCharges = round((float) $paidRows->sum('charge_paid'), 2);
        $totalPaidDebt = round($paidPrincipal + $paidInterest + $paidCharges, 2);

        // Unscheduled loans paid in range (avoid double-counting scheduled loans)
        $unscheduledPaidPrincipal = 0.0;
        $unscheduledPaidInterest = 0.0;
        $unscheduledPaidCharges = 0.0;
        foreach ($paidRows as $pr) {
            if (!isset($scheduledLoanIds[$pr->loan_id])) {
                $unscheduledPaidPrincipal += (float) $pr->principal_paid;
                $unscheduledPaidInterest += (float) $pr->interest_paid;
                $unscheduledPaidCharges += (float) ($pr->charge_paid ?? 0);
            }
        }

        $hasScheduled = $totalScheduledDebt > 0;
        $effectivePrincipal = round($schedPrincipal + $unscheduledPaidPrincipal, 2);
        $effectiveInterest = round($hasScheduled ? ($schedInterest + $unscheduledPaidInterest) : max($paidInterest, $loanInterestCost), 2);
        $effectiveCharges = round($hasScheduled ? ($schedCharges + $unscheduledPaidCharges) : max($paidCharges, $loanChargesCost), 2);
        $effectiveDebtService = round($effectivePrincipal + $effectiveInterest + $effectiveCharges, 2);
        $debtBasis = $hasScheduled ? 'scheduled_plus_unscheduled_paid' : 'actual_paid_only';

        // 3. Real Operating Cash Flow Basis
        $cashRows = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->whereNull('transfer_group_id')
            ->where(function ($q) {
                $q->whereNull('affects_cash_balance')->orWhere('affects_cash_balance', true);
            })
            ->where(function ($q) {
                $q->whereNull('cheque_status')->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->where(function ($q) {
                $q->whereNull('flow_kind')->orWhereNotIn('flow_kind', self::EXCLUDED_CASH_FLOW_KINDS);
            })
            ->where(function ($q) {
                $q->whereNull('system_category_key')->orWhereNotIn('system_category_key', ['owner_capital', 'owner_drawings']);
            })
            ->whereNotIn('category', ['Owner Capital', 'Owner Drawings'])
            ->where('category', 'not like', 'Contra Transfer%')
            ->select('type', DB::raw('SUM(amount) as total'))
            ->groupBy('type')
            ->get();

        $operatingCashIn = 0.0;
        $operatingCashOut = 0.0;
        foreach ($cashRows as $cr) {
            if ($cr->type === 'income') $operatingCashIn += (float) $cr->total;
            else $operatingCashOut += (float) $cr->total;
        }
        $operatingCashIn = round($operatingCashIn, 2);
        $operatingCashOut = round($operatingCashOut, 2);
        $operatingCashFlow = round($operatingCashIn - $operatingCashOut, 2);

        // Liquid Balances (single source of truth)
        $liquidBalances = app(AccountingVoucherService::class)->computeAccountBalances($depotId, $endStr);

        // 4. Dual-Basis Metrics & Plain-Language Verdict
        $metrics = self::evaluateSurvivalMetrics(
            $operatingProfit,
            $netProfit,
            $effectivePrincipal,
            $ownerDrawingsOutflow,
            $ownerCapitalInflow,
            $effectiveDebtService,
            $operatingCashFlow,
            $totalPaidDebt
        );

        // 5. Per-Loan Breakdown
        $scheduleService = app(LoanScheduleService::class);
        $loanBreakdown = [];
        foreach ($loans as $loan) {
            $lSched = !empty($loanIds)
                ? LoanSchedule::where('depot_id', $depotId)
                    ->where('loan_id', $loan->id)
                    ->where('status', '!=', 'superseded')
                    ->whereBetween('due_date', [$startStr, $endStr])
                    ->get()
                : collect();
            $lPaid = $paidRows->where('loan_id', $loan->id);
            $pDue = round((float) $lSched->sum('expected_principal'), 2);
            $iDue = round((float) $lSched->sum('expected_interest'), 2);
            $pTotal = round((float) $lPaid->sum('amount'), 2);

            if ($loan->status === 'active' || $pDue > 0 || $iDue > 0 || $pTotal > 0) {
                $loanBreakdown[] = [
                    'loan_id' => (int) $loan->id,
                    'loan_code_display' => $scheduleService->loanCodeDisplay($loan),
                    'lender_name' => $loan->lender_name,
                    'lender_type' => $loan->lender_type,
                    'accrual_mode' => $loan->accrual_mode ?: 'legacy_total',
                    'period_principal_due' => $pDue,
                    'period_interest_due' => $iDue,
                    'period_paid' => $pTotal,
                    'status' => $loan->status,
                ];
            }
        }

        // 6. Monthly Trend (trailing 6 months for single-month requests; up to 12 months inside custom range)
        $monthlyTrend = [];
        if ($includeTrend) {
            $monthSpan = $start->copy()->startOfMonth()->diffInMonths($end->copy()->startOfMonth()) + 1;
            if ($monthSpan <= 1) {
                $cursor = $end->copy()->startOfMonth()->subMonthsNoOverflow(5);
                $count = 6;
            } else {
                $cursor = $start->copy()->startOfMonth();
                $count = min(12, $monthSpan);
            }

            for ($i = 0; $i < $count; $i++) {
                $ms = $cursor->copy()->addMonthsNoOverflow($i)->startOfMonth();
                $me = $ms->copy()->endOfMonth();
                $sub = $this->calculate($depotId, $ms->toDateString(), $me->toDateString(), false);
                $monthlyTrend[] = [
                    'year_month' => $ms->format('Y-m'),
                    'label' => $ms->format('M Y'),
                    'gross_profit' => $sub['waterfall']['gross_profit'],
                    'operating_expenses' => $sub['waterfall']['operating_expenses_ex_interest'],
                    'operating_profit' => $sub['waterfall']['operating_profit'],
                    'loan_interest_cost' => $sub['waterfall']['loan_interest_cost'],
                    'net_profit' => $sub['waterfall']['net_profit'],
                    'principal_burden' => $sub['debt_service']['effective_principal_burden'],
                    'owner_drawings' => $sub['waterfall']['owner_drawings_outflow'],
                    'free_remaining' => $sub['waterfall']['free_remaining_profit_basis'],
                    'operating_cash_flow' => $sub['cash_basis']['operating_cash_flow'],
                    'dscr_profit' => $sub['dscr']['dscr_profit'],
                ];
            }
        }

        return [
            'period' => [
                'depot_id' => $depotId,
                'start_date' => $startStr,
                'end_date' => $endStr,
                'debt_basis' => $debtBasis,
            ],
            'waterfall' => [
                'gross_sales' => (float) ($pnl['gross_sales'] ?? 0),
                'invoice_discounts' => (float) ($pnl['invoice_discounts'] ?? 0),
                'sales_returns' => (float) ($pnl['sales_returns'] ?? 0),
                'net_sales' => (float) ($pnl['net_sales'] ?? 0),
                'net_cogs' => (float) ($pnl['net_cogs'] ?? 0),
                'cogs_snapshot_coverage_pct' => (float) ($pnl['cogs_snapshot_coverage_pct'] ?? 100),
                'gross_profit' => $grossProfit,
                'operating_expenses_ex_interest' => $opexExInterest,
                'operating_profit' => $operatingProfit,
                'loan_interest_cost' => $loanInterestCost,
                'loan_charges_cost' => $loanChargesCost,
                'loan_interest_breakdown' => $pnl['loan_interest_breakdown'] ?? [],
                'net_profit' => $netProfit,
                'effective_principal_burden' => $effectivePrincipal,
                'free_remaining_after_principal' => $metrics['free_remaining_after_principal'],
                'owner_drawings_outflow' => $ownerDrawingsOutflow,
                'free_remaining_profit_basis' => $metrics['free_remaining_profit_basis'],
                'owner_capital_inflow' => $ownerCapitalInflow,
            ],
            'debt_service' => [
                'scheduled_principal' => $schedPrincipal,
                'scheduled_interest' => $schedInterest,
                'scheduled_charges' => $schedCharges,
                'total_scheduled_debt_service' => $totalScheduledDebt,
                'paid_principal' => $paidPrincipal,
                'paid_interest' => $paidInterest,
                'paid_charges' => $paidCharges,
                'total_paid_debt_service' => $totalPaidDebt,
                'effective_principal_burden' => $effectivePrincipal,
                'effective_interest' => $effectiveInterest,
                'effective_charges' => $effectiveCharges,
                'effective_debt_service' => $effectiveDebtService,
                'debt_basis' => $debtBasis,
            ],
            'cash_basis' => [
                'operating_cash_inflows' => $operatingCashIn,
                'operating_cash_outflows' => $operatingCashOut,
                'operating_cash_flow' => $operatingCashFlow,
                'cash_free_before_equity' => $metrics['cash_free_before_equity'],
                'cash_free_remaining' => $metrics['cash_free_remaining'],
                'liquid_balances' => $liquidBalances,
            ],
            'dscr' => [
                'dscr_profit' => $metrics['dscr_profit'],
                'dscr_cash' => $metrics['dscr_cash'],
                'dscr_scheduled' => $totalScheduledDebt > 0 ? round($operatingProfit / $totalScheduledDebt, 2) : null,
                'dscr_paid' => $totalPaidDebt > 0 ? round($operatingProfit / $totalPaidDebt, 2) : null,
                'status_key' => $metrics['status_key'],
                'status_en' => $metrics['status_en'],
                'status_bn' => $metrics['status_bn'],
                'verdict_en' => $metrics['verdict_en'],
                'verdict_bn' => $metrics['verdict_bn'],
            ],
            'loan_breakdown' => $loanBreakdown,
            'monthly_trend' => $monthlyTrend,
        ];
    }

    /**
     * Pure calculation helper (unit-testable without DB).
     * Guarantees zero double-counting of loan interest or owner capital.
     */
    public static function evaluateSurvivalMetrics(
        float $operatingProfit,
        float $netProfit,
        float $effectivePrincipalBurden,
        float $ownerDrawingsOutflow,
        float $ownerCapitalInflow,
        float $effectiveDebtService,
        float $operatingCashFlow,
        float $totalPaidDebtService
    ): array {
        $freeAfterPrincipal = round($netProfit - $effectivePrincipalBurden, 2);
        $freeProfitBasis = round($freeAfterPrincipal - $ownerDrawingsOutflow, 2);
        $cashFreeBeforeEquity = round($operatingCashFlow - $totalPaidDebtService - $ownerDrawingsOutflow, 2);
        $cashFreeRemaining = round($cashFreeBeforeEquity + $ownerCapitalInflow, 2);

        $dscrProfit = $effectiveDebtService > 0 ? round($operatingProfit / $effectiveDebtService, 2) : null;
        $dscrCash = $effectiveDebtService > 0 ? round($operatingCashFlow / $effectiveDebtService, 2) : null;

        if ($dscrProfit === null) {
            $statusKey = 'no_debt_due';
            $statusEn = 'No Debt Due';
            $statusBn = 'কোনো কিস্তি বাকি নেই';
            $verdictEn = 'No loan installment was due in this period. Free remaining profit: ' . number_format($freeProfitBasis, 2) . ' TK.';
            $verdictBn = 'এই সময়ে কোনো লোন কিস্তি ছিল না। নিট অবশিষ্ট লাভ: ' . number_format($freeProfitBasis, 2) . ' টাকা।';
        } elseif ($dscrProfit >= 1.25) {
            $statusKey = 'safe';
            $statusEn = 'Safe';
            $statusBn = 'নিরাপদ';
            $verdictEn = "Business safely covers loan obligations ({$dscrProfit}x). Remaining after principal & drawings: " . number_format($freeProfitBasis, 2) . ' TK.';
            $verdictBn = "ব্যবসা নিরাপদে লোনের কিস্তি পরিশোধে সক্ষম ({$dscrProfit}x)। আসল ও উত্তোলনের পর অবশিষ্ট: " . number_format($freeProfitBasis, 2) . ' টাকা।';
        } elseif ($dscrProfit >= 1.00) {
            $statusKey = 'tight';
            $statusEn = 'Tight';
            $statusBn = 'টানাটানি';
            $verdictEn = "Business barely covers loan obligations ({$dscrProfit}x). Watch expenses closely. Remaining: " . number_format($freeProfitBasis, 2) . ' TK.';
            $verdictBn = "ব্যবসা কোনোমতে লোনের কিস্তি তুলতে পারছে ({$dscrProfit}x)। খরচে নজর রাখুন। অবশিষ্ট: " . number_format($freeProfitBasis, 2) . ' টাকা।';
        } else {
            $shortfall = round(max(0, $effectiveDebtService - $operatingProfit), 2);
            $statusKey = 'risky';
            $statusEn = 'Risky';
            $statusBn = 'ঝুঁকিপূর্ণ';
            $verdictEn = "Operating profit does not cover loan obligations ({$dscrProfit}x). Shortfall: " . number_format($shortfall, 2) . ' TK.';
            $verdictBn = "অপারেটিং লাভ দিয়ে লোনের কিস্তি শোধ হচ্ছে না ({$dscrProfit}x)। ঘাটতি: " . number_format($shortfall, 2) . ' টাকা।';
        }

        return [
            'free_remaining_after_principal' => $freeAfterPrincipal,
            'free_remaining_profit_basis' => $freeProfitBasis,
            'cash_free_before_equity' => $cashFreeBeforeEquity,
            'cash_free_remaining' => $cashFreeRemaining,
            'dscr_profit' => $dscrProfit,
            'dscr_cash' => $dscrCash,
            'status_key' => $statusKey,
            'status_en' => $statusEn,
            'status_bn' => $statusBn,
            'verdict_en' => $verdictEn,
            'verdict_bn' => $verdictBn,
        ];
    }
}
