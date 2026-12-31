<?php

namespace App\Support;

use App\Models\DailyTransactionFlow;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Single source of truth for depot Profit & Loss calculations.
 * Used by both ExecutiveAnalyticsController and LedgerController::monthlyYearlyProfitReport
 * so the Settings summary and PDF profit reports always match exactly.
 *
 * Double-Counting-Free Rules (Task 5):
 *  - Historical COGS uses COALESCE(cost_price_small_unit, products.buy_price_small_unit).
 *  - OPEX excludes contra transfers, owner capital/drawings, non-cash memos,
 *    linked party/loan/employee payment rows, and pending/bounced cheques.
 *  - Employee payroll uses accrual entries (salary/ta da/commission generated + signed
 *    commission adjustment + cash-only bonus/standalone ta da), NEVER salary pay or advances.
 *    Legacy manual 'Employee Salary' DTF rows are used only as fallback for months with no
 *    accrual records prior to depots.accounting_spine_cutoff_date.
 *  - Loan cost uses isolated computeLoanCosts() helper (Phase 2-ready hook).
 */
class ProfitSummary
{
    private const EXCLUDED_OPEX_FLOW_KINDS = [
        'contra',
        'owner_capital',
        'owner_drawings',
        'non_cash_memo',
        'linked_customer_collection',
        'linked_supplier_payment',
        'linked_employee_payment',
        'linked_loan_payment',
        'linked_loan_disbursement',
    ];

    public static function calculate(int $depotId, string $startStr, string $endStr): array
    {
        $grossSales = (float) DB::table('sales')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $invoiceDiscounts = (float) DB::table('sales')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('discount_amount');

        $salesReturns = (float) DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $netSales = round($grossSales - $salesReturns, 2);

        // 1. Historical COGS with legacy fallback to live products.buy_price_small_unit
        $salesCogsRow = DB::table('sales_items as si')
            ->join('sales as s', 's.id', '=', 'si.sale_id')
            ->join('products as p', function ($join) use ($depotId) {
                $join->on('p.id', '=', 'si.product_id')
                    ->where('p.depot_id', '=', $depotId);
            })
            ->where('s.depot_id', $depotId)
            ->whereBetween('s.date', [$startStr, $endStr])
            ->selectRaw('
                COALESCE(SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(si.cost_price_small_unit, p.buy_price_small_unit, 0)), 0) as total,
                COUNT(*) as total_lines,
                SUM(CASE WHEN si.cost_price_small_unit IS NOT NULL THEN 1 ELSE 0 END) as snapshot_lines
            ')
            ->first();

        $salesCogs = (float) ($salesCogsRow->total ?? 0);
        $totalLines = (int) ($salesCogsRow->total_lines ?? 0);
        $snapshotLines = (int) ($salesCogsRow->snapshot_lines ?? 0);
        $cogsSnapshotCoveragePct = $totalLines > 0
            ? round(($snapshotLines / $totalLines) * 100, 2)
            : 100.0;

        $returnCogs = (float) DB::table('sales_return_items as sri')
            ->join('sales_returns as sr', 'sr.id', '=', 'sri.sales_return_id')
            ->join('products as p', function ($join) use ($depotId) {
                $join->on('p.id', '=', 'sri.product_id')
                    ->where('p.depot_id', '=', $depotId);
            })
            ->where('sr.depot_id', $depotId)
            ->whereBetween('sr.date', [$startStr, $endStr])
            ->selectRaw('COALESCE(SUM(sri.quantity * COALESCE(sri.cost_price_small_unit, p.buy_price_small_unit, 0)), 0) as total')
            ->value('total');

        $netCogs = round(max(0, $salesCogs - $returnCogs), 2);
        $grossProfit = round($netSales - $netCogs, 2);
        $grossMarginPct = $netSales > 0 ? round(($grossProfit / $netSales) * 100, 2) : 0.0;

        // 2. Strict DTF Filtering (OPEX vs Non-OPEX / Equity / Non-Cash / Pending & Bounced Cheques)
        $opexRows = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where('type', 'expense')
            ->whereNull('transfer_group_id')
            ->where(function ($q) {
                $q->whereNull('flow_kind')
                    ->orWhereNotIn('flow_kind', self::EXCLUDED_OPEX_FLOW_KINDS);
            })
            ->where(function ($q) {
                $q->whereNull('system_category_key')
                    ->orWhereNotIn('system_category_key', ['owner_capital', 'owner_drawings']);
            })
            ->where(function ($q) {
                $q->whereNull('cheque_status')
                    ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->whereNotIn('category', array_merge(DailyTransactionFlow::NON_OPEX_EXPENSE_CATEGORIES, ['Employee Salary']))
            ->where('category', 'not like', 'Contra Transfer%')
            ->whereBetween('date', [$startStr, $endStr])
            ->select('category', DB::raw('SUM(amount) as total'))
            ->groupBy('category')
            ->get();

        $fixedCosts = 0.0;
        $variableCosts = 0.0;
        foreach ($opexRows as $row) {
            $amt = (float) $row->total;
            if (in_array($row->category, DailyTransactionFlow::FIXED_COST_CATEGORIES, true)) {
                $fixedCosts += $amt;
            } else {
                $variableCosts += $amt;
            }
        }

        // Additive read-only Owner Equity summaries (NEVER inside P&L totals)
        $ownerEquityRows = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where(function ($q) {
                $q->whereIn('flow_kind', ['owner_capital', 'owner_drawings'])
                    ->orWhereIn('system_category_key', ['owner_capital', 'owner_drawings'])
                    ->orWhereIn('category', ['Owner Capital', 'Owner Drawings']);
            })
            ->where(function ($q) {
                $q->whereNull('cheque_status')
                    ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->whereBetween('date', [$startStr, $endStr])
            ->select('type', DB::raw('SUM(amount) as total'))
            ->groupBy('type')
            ->get();

        $ownerCapitalInflow = 0.0;
        $ownerDrawingsOutflow = 0.0;
        foreach ($ownerEquityRows as $eq) {
            if ($eq->type === 'income') {
                $ownerCapitalInflow += (float) $eq->total;
            } else {
                $ownerDrawingsOutflow += (float) $eq->total;
            }
        }

        // 3. Employee Payroll Accrual P&L (NO double-counting with cash payouts/advances)
        $payroll = self::computePayrollCosts($depotId, $startStr, $endStr);
        $employeePayrollCost = $payroll['total'];

        $fixedCosts = round($fixedCosts + $employeePayrollCost, 2);
        $variableCosts = round($variableCosts, 2);
        $operatingExpenses = round($fixedCosts + $variableCosts, 2);

        // 4. Isolated Loan Cost Hook (Phase 2 accrual for principal_only + legacy cash fallback)
        $loanCosts = self::computeLoanCosts($depotId, $startStr, $endStr);
        $loanInterestCost = $loanCosts['loan_interest_cost'];
        $loanChargesCost = $loanCosts['loan_charges_cost'];

        // Bank/finance charges sit ONCE inside operating_expenses (never double-counted inside loan_interest_cost)
        $operatingExpenses = round($operatingExpenses + $loanChargesCost, 2);
        $totalExpenses = round($operatingExpenses + $loanInterestCost, 2);
        $netProfit = round($grossProfit - $totalExpenses, 2);
        $netMarginPct = $netSales > 0 ? round(($netProfit / $netSales) * 100, 2) : 0.0;

        return [
            'gross_sales'                => round($grossSales, 2),
            'invoice_discounts'          => round($invoiceDiscounts, 2),
            'sales_returns'              => round($salesReturns, 2),
            'net_sales'                  => $netSales,
            'sales_cogs'                 => round($salesCogs, 2),
            'return_cogs'                => round($returnCogs, 2),
            'net_cogs'                   => $netCogs,
            'cogs_snapshot_coverage_pct' => $cogsSnapshotCoveragePct,
            'gross_profit'               => $grossProfit,
            'gross_margin_pct'           => $grossMarginPct,
            'fixed_costs'                => $fixedCosts,
            'variable_costs'             => $variableCosts,
            'employee_payroll_cost'      => $employeePayrollCost,
            'payroll_breakdown'          => $payroll['breakdown'],
            'payroll_source'             => $payroll['source'],
            'operating_expenses'         => $operatingExpenses,
            'loan_interest_cost'         => $loanInterestCost,
            'loan_charges_cost'          => $loanChargesCost,
            'loan_interest_breakdown'    => $loanCosts['breakdown'],
            'loan_cost_mode'             => $loanCosts['loan_cost_mode'],
            'total_expenses'             => $totalExpenses,
            'net_profit'                 => $netProfit,
            'net_margin_pct'             => $netMarginPct,
            'owner_capital_inflow'       => round($ownerCapitalInflow, 2),
            'owner_drawings_outflow'     => round($ownerDrawingsOutflow, 2),
        ];
    }

    /**
     * Compute period employee payroll expense without double-counting cash payouts.
     *  - 'salary generated', 'ta da generated', 'commission generated' => net_salary
     *  - 'commission adjustment' => signed (bonus - deduction) because net_salary stores abs()
     *  - 'bonus' => net_salary (cash-only; no 'bonus generated' exists)
     *  - 'ta da' => included only when no 'ta da generated' exists for same employee+month
     *  - 'salary pay', 'advance', non_cash_memo => strictly excluded
     *  - Legacy manual 'Employee Salary' DTF rows => fallback only for months without accruals
     *    and strictly before depots.accounting_spine_cutoff_date (if set).
     */
    private static function computePayrollCosts(int $depotId, string $startStr, string $endStr): array
    {
        $months = [];
        $cursor = Carbon::parse($startStr)->startOfMonth();
        $endMonth = Carbon::parse($endStr)->startOfMonth();
        while ($cursor->lte($endMonth)) {
            $months[] = $cursor->format('Y-m');
            $cursor->addMonth();
        }

        $cutoffDate = DB::table('depots')
            ->where('id', $depotId)
            ->value('accounting_spine_cutoff_date');

        $rows = DB::table('employee_payments')
            ->where('depot_id', $depotId)
            ->whereIn('month', $months)
            ->select('employee_id', 'month', 'payment_type', 'net_salary', 'bonus', 'deduction')
            ->get();

        $fixedAccrual = 0.0;
        $taDaAccrual = 0.0;
        $commissionAccrual = 0.0;
        $commissionAdjustment = 0.0;
        $cashBonus = 0.0;
        $standaloneTaDa = 0.0;

        $monthsWithAccrual = [];
        $empMonthHasTaDaGenerated = [];

        foreach ($rows as $row) {
            if (in_array($row->payment_type, ['salary generated', 'ta da generated', 'commission generated'], true)) {
                $monthsWithAccrual[$row->month] = true;
            }
            if ($row->payment_type === 'ta da generated') {
                $empMonthHasTaDaGenerated[$row->employee_id . '|' . $row->month] = true;
            }
        }

        foreach ($rows as $row) {
            $type = $row->payment_type;
            if ($type === 'salary generated') {
                $fixedAccrual += (float) $row->net_salary;
            } elseif ($type === 'ta da generated') {
                $taDaAccrual += (float) $row->net_salary;
            } elseif ($type === 'commission generated') {
                $commissionAccrual += (float) $row->net_salary;
            } elseif ($type === 'commission adjustment') {
                // Exact sign verified in EmployeeController: bonus (+) vs deduction (-), net_salary is abs()
                $commissionAdjustment += (float) $row->bonus - (float) $row->deduction;
            } elseif ($type === 'bonus') {
                $cashBonus += (float) $row->net_salary;
            } elseif ($type === 'ta da') {
                $key = $row->employee_id . '|' . $row->month;
                if (!isset($empMonthHasTaDaGenerated[$key])) {
                    $standaloneTaDa += (float) $row->net_salary;
                }
            }
        }

        // Legacy manual 'Employee Salary' DTF fallback ONLY for months without accruals
        $legacyDtfFallback = 0.0;
        $legacyRows = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where('type', 'expense')
            ->where('category', 'Employee Salary')
            ->whereNull('transfer_group_id')
            ->where(function ($q) {
                $q->whereNull('flow_kind')
                    ->orWhere('flow_kind', 'standard');
            })
            ->where(function ($q) {
                $q->whereNull('cheque_status')
                    ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->whereBetween('date', [$startStr, $endStr])
            ->select('date', 'amount')
            ->get();

        foreach ($legacyRows as $lRow) {
            $lDate = Carbon::parse($lRow->date)->toDateString();
            $lMonth = substr($lDate, 0, 7);
            $hasAccrual = isset($monthsWithAccrual[$lMonth]);
            $isPostCutoff = $cutoffDate !== null && $lDate >= Carbon::parse($cutoffDate)->toDateString();

            if (!$hasAccrual && !$isPostCutoff) {
                $legacyDtfFallback += (float) $lRow->amount;
            }
        }

        $total = round(
            $fixedAccrual + $taDaAccrual + $commissionAccrual + $commissionAdjustment + $cashBonus + $standaloneTaDa + $legacyDtfFallback,
            2
        );

        $source = !empty($monthsWithAccrual) && $legacyDtfFallback > 0
            ? 'accrual_with_legacy_fallback'
            : (!empty($monthsWithAccrual) ? 'accrual_employee_payments' : ($legacyDtfFallback > 0 ? 'legacy_dtf_fallback' : 'none'));

        return [
            'total' => $total,
            'breakdown' => [
                'fixed_salary_generated' => round($fixedAccrual, 2),
                'ta_da_generated'        => round($taDaAccrual, 2),
                'commission_generated'   => round($commissionAccrual, 2),
                'commission_adjustment'  => round($commissionAdjustment, 2),
                'cash_bonus'             => round($cashBonus, 2),
                'standalone_ta_da'       => round($standaloneTaDa, 2),
                'legacy_dtf_fallback'    => round($legacyDtfFallback, 2),
            ],
            'source' => $source,
        ];
    }

    /**
     * Phase 2 Zero Double-Counting Loan Financing Costs:
     *  - 'principal_only' loans: accrued interest (interest_increase) minus rebates (interest_rebate)
     *    + charges (bank_charge, settlement_fee). NEVER reads loan_payments.interest_paid!
     *  - 'legacy_total' loans: cash interest_paid (excl. 'interest_increase') + any charge_paid.
     */
    private static function computeLoanCosts(int $depotId, string $startDate, string $endDate): array
    {
        $accruedInterest = (float) DB::table('loan_ledgers as ll')
            ->join('loans as l', 'l.id', '=', 'll.loan_id')
            ->where('ll.depot_id', $depotId)
            ->where('l.accrual_mode', 'principal_only')
            ->where('ll.entry_type', 'interest_increase')
            ->whereBetween('ll.date', [$startDate, $endDate])
            ->sum('ll.interest_delta');

        $interestRebates = (float) DB::table('loan_ledgers as ll')
            ->join('loans as l', 'l.id', '=', 'll.loan_id')
            ->where('ll.depot_id', $depotId)
            ->where('l.accrual_mode', 'principal_only')
            ->where('ll.entry_type', 'interest_rebate')
            ->whereBetween('ll.date', [$startDate, $endDate])
            ->selectRaw('COALESCE(SUM(ABS(ll.interest_delta)), 0) as total')
            ->value('total');

        $principalOnlyNetInterest = round($accruedInterest - $interestRebates, 2);

        $principalOnlyCharges = (float) DB::table('loan_ledgers as ll')
            ->join('loans as l', 'l.id', '=', 'll.loan_id')
            ->where('ll.depot_id', $depotId)
            ->where('l.accrual_mode', 'principal_only')
            ->whereIn('ll.entry_type', ['bank_charge', 'settlement_fee'])
            ->whereBetween('ll.date', [$startDate, $endDate])
            ->sum('ll.charge_delta');

        $legacyRow = DB::table('loan_payments as lp')
            ->join('loans as l', 'l.id', '=', 'lp.loan_id')
            ->where('lp.depot_id', $depotId)
            ->where(function ($q) {
                $q->whereNull('l.accrual_mode')
                    ->orWhere('l.accrual_mode', 'legacy_total');
            })
            ->where('lp.payment_method', '!=', 'interest_increase')
            ->whereBetween('lp.paid_at', [$startDate, $endDate])
            ->selectRaw('COALESCE(SUM(lp.interest_paid), 0) as int_paid, COALESCE(SUM(COALESCE(lp.charge_paid, 0)), 0) as chg_paid')
            ->first();

        $legacyInterestPaid = round((float) ($legacyRow->int_paid ?? 0), 2);
        $legacyChargesPaid = round((float) ($legacyRow->chg_paid ?? 0), 2);

        $loanInterestCost = round($principalOnlyNetInterest + $legacyInterestPaid, 2);
        $loanChargesCost = round($principalOnlyCharges + $legacyChargesPaid, 2);

        return [
            'loan_interest_cost' => $loanInterestCost,
            'loan_charges_cost'  => $loanChargesCost,
            'loan_cost_mode'     => 'accrual_principal_only_plus_legacy_cash_fallback',
            'breakdown'          => [
                'accrued_interest'     => round($accruedInterest, 2),
                'interest_rebates'     => round($interestRebates, 2),
                'legacy_interest_paid' => $legacyInterestPaid,
                'loan_charges_cost'    => $loanChargesCost,
            ],
        ];
    }
}
