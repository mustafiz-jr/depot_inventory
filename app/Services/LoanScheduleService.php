<?php

namespace App\Services;

use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
use App\Models\LoanSchedule;
use App\Support\BalanceSignFormatter;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Loan Schedule, Breakdown & Delta Sign Engine (Phase 2).
 *
 * Canonical Loan Ledger Delta Sign Convention (shared by Tasks 8, 9 & 12):
 *  - `debit`  increases liability owed by depot:
 *      loan_opening, top_up, interest_increase, bank_charge, settlement_fee
 *  - `credit` decreases liability owed by depot:
 *      repayment, interest_rebate, renewal_close
 *  - `principal_delta`, `interest_delta`, `charge_delta`:
 *      (+) = added owed liability
 *      (-) = paid / waived / reduced liability
 *  - Display balance via BalanceSignFormatter ('loan' => credit - debit):
 *      (-) = Payable / ঋণ দিতে হবে
 *      (+) = Overpaid / অতিরিক্ত পরিশোধ (পাবো)
 */
class LoanScheduleService
{
    public function generateLoanCode(int $depotId): string
    {
        $depotPart = str_pad((string) $depotId, 2, '0', STR_PAD_LEFT);
        $datePart = Carbon::now()->format('ym');
        $prefix = "LN-{$depotPart}-{$datePart}-";

        $last = Loan::where('depot_id', $depotId)
            ->where('loan_code', 'like', $prefix . '%')
            ->lockForUpdate()
            ->orderBy('loan_code', 'desc')
            ->value('loan_code');

        $seq = $last ? ((int) substr($last, -4)) + 1 : 1;
        return $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    public function loanCodeDisplay(Loan $loan): string
    {
        return !empty($loan->loan_code) ? $loan->loan_code : 'LN-#' . $loan->id;
    }

    public function monthlyPeriodicRate(float $rate, string $ratePeriod = 'annual'): float
    {
        $normalizedPeriod = strtolower(trim($ratePeriod)) === 'monthly' ? 'monthly' : 'annual';
        return $normalizedPeriod === 'monthly'
            ? ($rate / 100.0)
            : (($rate / 100.0) / 12.0);
    }

    public function clampDueDate(Carbon $monthStart, int $dueDay): Carbon
    {
        $safeDay = max(1, min(31, $dueDay));
        $clamped = min($safeDay, $monthStart->daysInMonth);
        return $monthStart->copy()->day($clamped);
    }

    /**
     * Pure calculator (zero DB writes) — reused by preview endpoint & persistSchedule().
     */
    public function calculateScheduleRows(array $params, int $startingInstallmentNo = 1): array
    {
        $lenderType = strtolower(trim((string) ($params['lender_type'] ?? 'bank')));
        $interestType = strtolower(trim((string) ($params['interest_type'] ?? 'flat')));
        $principal = round(max(0.0, (float) ($params['principal_amount'] ?? 0)), 2);
        $rate = max(0.0, (float) ($params['rate'] ?? $params['annual_interest_rate'] ?? 0));
        $ratePeriod = strtolower(trim((string) ($params['rate_period'] ?? 'annual'))) === 'monthly' ? 'monthly' : 'annual';
        $durationVal = isset($params['duration_value']) && $params['duration_value'] !== '' && $params['duration_value'] !== null
            ? (float) $params['duration_value']
            : (isset($params['loan_duration_value']) && $params['loan_duration_value'] !== '' && $params['loan_duration_value'] !== null
                ? (float) $params['loan_duration_value']
                : 0.0);
        $durationUnit = strtolower(trim((string) ($params['duration_unit'] ?? $params['loan_duration_unit'] ?? 'months')));
        $startDate = Carbon::parse($params['start_date'] ?? now()->toDateString())->startOfDay();
        $dueDay = isset($params['due_day']) && $params['due_day'] !== null && $params['due_day'] !== ''
            ? max(1, min(31, (int) $params['due_day']))
            : (int) $startDate->day;

        $monthlyRate = $this->monthlyPeriodicRate($rate, $ratePeriod);
        $annualRate = $monthlyRate * 12.0;

        $rows = [];
        $instNo = max(1, $startingInstallmentNo);
        $isOpenEnded = false;

        if ($principal <= 0) {
            return ['rows' => [], 'is_open_ended' => false, 'total_interest' => 0.0, 'total_principal' => 0.0];
        }

        // Single maturity row for 'days' unit (both bank & private_investor)
        if ($durationUnit === 'days' && $durationVal > 0) {
            $days = (int) round($durationVal);
            $dueDate = $startDate->copy()->addDays($days);
            $interest = round($principal * $annualRate * ($days / 365.0), 2);
            $rows[] = [
                'installment_no' => $instNo,
                'due_date' => $dueDate->toDateString(),
                'accrual_month' => $dueDate->format('Y-m'),
                'opening_principal' => $principal,
                'expected_principal' => $principal,
                'expected_interest' => $interest,
                'expected_charge' => 0.00,
                'expected_total' => round($principal + $interest, 2),
            ];

            return [
                'rows' => $rows,
                'is_open_ended' => false,
                'total_principal' => $principal,
                'total_interest' => $interest,
                'calculation_note' => 'Single maturity installment (prorated simple interest for days unit).',
            ];
        }

        $totalMonths = match ($durationUnit) {
            'years' => (int) round($durationVal * 12),
            'months' => (int) round($durationVal),
            default => 0,
        };

        // Private Investor (full_month, non-compounding remaining principal)
        if ($lenderType === 'private_investor') {
            $isOpenEnded = $totalMonths <= 0;
            $count = $isOpenEnded ? 12 : $totalMonths;
            $monthlyInterest = round($principal * $monthlyRate, 2);

            for ($i = 1; $i <= $count; $i++) {
                $targetMonth = $startDate->copy()->startOfMonth()->addMonthsNoOverflow($i);
                $dueDate = $this->clampDueDate($targetMonth, $dueDay);
                $expPrincipal = (!$isOpenEnded && $i === $count) ? $principal : 0.00;
                $rows[] = [
                    'installment_no' => $instNo++,
                    'due_date' => $dueDate->toDateString(),
                    'accrual_month' => $dueDate->format('Y-m'),
                    'opening_principal' => $principal,
                    'expected_principal' => $expPrincipal,
                    'expected_interest' => $monthlyInterest,
                    'expected_charge' => 0.00,
                    'expected_total' => round($expPrincipal + $monthlyInterest, 2),
                ];
            }

            $sumInterest = round(array_sum(array_column($rows, 'expected_interest')), 2);
            $sumPrincipal = round(array_sum(array_column($rows, 'expected_principal')), 2);

            return [
                'rows' => $rows,
                'is_open_ended' => $isOpenEnded,
                'total_principal' => $sumPrincipal,
                'total_interest' => $sumInterest,
            ];
        }

        // Bank Loan: default 12 months if duration omitted
        $n = max(1, $totalMonths > 0 ? $totalMonths : 12);

        if ($interestType === 'reducing' && $monthlyRate > 0) {
            $factor = pow(1 + $monthlyRate, $n);
            $emi = round($principal * $monthlyRate * $factor / ($factor - 1), 2);
            $remaining = $principal;

            for ($i = 1; $i <= $n; $i++) {
                $targetMonth = $startDate->copy()->startOfMonth()->addMonthsNoOverflow($i);
                $dueDate = $this->clampDueDate($targetMonth, $dueDay);
                $opening = round($remaining, 2);
                $interest = round($opening * $monthlyRate, 2);
                $expPrincipal = ($i === $n)
                    ? $opening
                    : round(max(0.0, $emi - $interest), 2);

                $remaining = round(max(0.0, $opening - $expPrincipal), 2);

                $rows[] = [
                    'installment_no' => $instNo++,
                    'due_date' => $dueDate->toDateString(),
                    'accrual_month' => $dueDate->format('Y-m'),
                    'opening_principal' => $opening,
                    'expected_principal' => $expPrincipal,
                    'expected_interest' => $interest,
                    'expected_charge' => 0.00,
                    'expected_total' => round($expPrincipal + $interest, 2),
                ];
            }
        } else {
            // Bank Flat (or 0% reducing)
            $basePrincipal = round($principal / $n, 2);
            $monthlyInterest = round($principal * $monthlyRate, 2);
            $allocatedPrincipal = 0.0;
            $remaining = $principal;

            for ($i = 1; $i <= $n; $i++) {
                $targetMonth = $startDate->copy()->startOfMonth()->addMonthsNoOverflow($i);
                $dueDate = $this->clampDueDate($targetMonth, $dueDay);
                $opening = round($remaining, 2);

                if ($i === $n) {
                    $expPrincipal = round($principal - $allocatedPrincipal, 2);
                } else {
                    $expPrincipal = $basePrincipal;
                    $allocatedPrincipal = round($allocatedPrincipal + $expPrincipal, 2);
                }

                $remaining = round(max(0.0, $opening - $expPrincipal), 2);

                $rows[] = [
                    'installment_no' => $instNo++,
                    'due_date' => $dueDate->toDateString(),
                    'accrual_month' => $dueDate->format('Y-m'),
                    'opening_principal' => $opening,
                    'expected_principal' => $expPrincipal,
                    'expected_interest' => $monthlyInterest,
                    'expected_charge' => 0.00,
                    'expected_total' => round($expPrincipal + $monthlyInterest, 2),
                ];
            }
        }

        return [
            'rows' => $rows,
            'is_open_ended' => false,
            'total_principal' => round(array_sum(array_column($rows, 'expected_principal')), 2),
            'total_interest' => round(array_sum(array_column($rows, 'expected_interest')), 2),
        ];
    }

    public function persistSchedule(Loan $loan, array $params, bool $supersedePendingOnly = false): Collection
    {
        $startingInst = 1;
        if ($supersedePendingOnly) {
            LoanSchedule::where('loan_id', $loan->id)
                ->where('depot_id', $loan->depot_id)
                ->where('status', 'pending')
                ->update(['status' => 'superseded', 'updated_at' => now()]);

            $maxInst = (int) (LoanSchedule::where('loan_id', $loan->id)
                ->where('depot_id', $loan->depot_id)
                ->max('installment_no') ?? 0);
            $startingInst = $maxInst + 1;
        }

        $calc = $this->calculateScheduleRows($params, $startingInst);
        $now = now();
        $insertRows = [];

        foreach ($calc['rows'] as $row) {
            $insertRows[] = array_merge($row, [
                'depot_id' => (int) $loan->depot_id,
                'loan_id' => (int) $loan->id,
                'paid_principal' => 0.00,
                'paid_interest' => 0.00,
                'paid_charge' => 0.00,
                'paid_total' => 0.00,
                'status' => 'pending',
                'paid_at' => null,
                'note' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        if (!empty($insertRows)) {
            LoanSchedule::insert($insertRows);
        }

        return LoanSchedule::where('loan_id', $loan->id)
            ->where('depot_id', $loan->depot_id)
            ->where('status', '!=', 'superseded')
            ->orderBy('installment_no')
            ->get();
    }

    /**
     * N+1-free breakdown supporting both 'principal_only' and 'legacy_total' loans.
     */
    public function getLoanBreakdown(
        Loan $loan,
        ?Collection $prefetchedLedgers = null,
        ?Collection $prefetchedPayments = null,
        ?Collection $prefetchedSchedules = null
    ): array {
        $ledgers = $prefetchedLedgers ?? $loan->ledgers;
        $payments = $prefetchedPayments ?? $loan->payments;
        $schedules = $prefetchedSchedules ?? $loan->schedules;

        $totalDebit = (float) $ledgers->sum('debit');
        $totalCredit = (float) $ledgers->sum('credit');
        $rawDue = round($totalDebit - $totalCredit, 2);

        $accrualMode = $loan->accrual_mode ?: 'legacy_total';
        $breakdownSource = 'ledger_deltas';

        if ($accrualMode === 'principal_only') {
            $remainingPrincipal = max(0.0, round((float) $ledgers->sum('principal_delta'), 2));
            $unpaidInterest = max(0.0, round((float) $ledgers->sum('interest_delta'), 2));
            $unpaidCharges = max(0.0, round((float) $ledgers->sum('charge_delta'), 2));
        } else {
            // Legacy safe fallback — zero drift from existing live balance
            $breakdownSource = 'legacy_inferred';
            $nonAccrualPayments = $payments->filter(
                fn ($p) => strtolower(trim((string) ($p->payment_method ?? ''))) !== 'interest_increase'
            );
            $paidPrincipal = (float) $nonAccrualPayments->sum('principal_paid');
            $remainingPrincipal = max(0.0, round(min(max(0.0, (float) $loan->principal_amount - $paidPrincipal), max(0.0, $rawDue)), 2));
            $unpaidCharges = 0.00;
            $unpaidInterest = max(0.0, round(max(0.0, $rawDue) - $remainingPrincipal, 2));
        }

        $displayBalance = BalanceSignFormatter::computeDisplayBalance('loan', $totalDebit, $totalCredit);
        $balanceMeta = BalanceSignFormatter::describe('loan', $displayBalance);

        // Next due & overdue metrics from non-superseded unpaid schedules
        $activeUnpaid = $schedules
            ->whereNotIn('status', ['paid', 'waived', 'superseded'])
            ->sortBy('due_date')
            ->values();

        $nextDueRow = $activeUnpaid->first();
        $nextDueDate = $nextDueRow?->due_date
            ? Carbon::parse($nextDueRow->due_date)->toDateString()
            : null;
        $nextDueAmount = $nextDueRow
            ? max(0.0, round((float) $nextDueRow->expected_total - (float) $nextDueRow->paid_total, 2))
            : 0.0;

        $today = Carbon::today();
        $overdueRows = $activeUnpaid->filter(fn ($s) => $s->due_date && Carbon::parse($s->due_date)->lt($today));
        $overdueAmount = round($overdueRows->sum(fn ($s) => max(0.0, (float) $s->expected_total - (float) $s->paid_total)), 2);
        $oldestOverdue = $overdueRows->first();
        $overdueDays = $oldestOverdue
            ? (int) Carbon::parse($oldestOverdue->due_date)->diffInDays($today)
            : 0;

        return [
            'loan_code_display' => $this->loanCodeDisplay($loan),
            'accrual_mode' => $accrualMode,
            'rate_period' => $loan->rate_period ?: 'annual',
            'due_day' => $loan->due_day,
            'accrual_trigger' => $loan->accrual_trigger ?: 'manual_review',
            'interest_calc_mode' => $loan->interest_calc_mode ?: 'full_month',
            'total_payable_computed' => round($totalDebit, 2),
            'total_paid_amount' => round($totalCredit, 2),
            'current_balance_due' => $rawDue,
            'remaining_principal' => $remainingPrincipal,
            'unpaid_interest' => $unpaidInterest,
            'unpaid_charges' => $unpaidCharges,
            'breakdown_source' => $breakdownSource,
            'display_balance' => $displayBalance,
            'balance_meta' => $balanceMeta,
            'next_due_date' => $nextDueDate,
            'next_due_amount' => $nextDueAmount,
            'overdue_days' => $overdueDays,
            'overdue_amount' => $overdueAmount,
        ];
    }

    public function inferLegacyLedgerMeta(LoanLedger $ledger, ?LoanPayment $payment = null): array
    {
        if (!empty($ledger->entry_type)) {
            $type = $ledger->entry_type;
        } elseif ($ledger->payment_id === null) {
            $type = 'loan_opening';
        } elseif ($payment && strtolower(trim((string) $payment->payment_method)) === 'interest_increase') {
            $type = 'interest_increase';
        } else {
            $type = 'repayment';
        }

        $labelMap = [
            'loan_opening' => ['en' => 'Loan Opening', 'bn' => 'লোন শুরু'],
            'top_up' => ['en' => 'Top-Up', 'bn' => 'টপ-আপ'],
            'interest_increase' => ['en' => 'Monthly Interest', 'bn' => 'মাসিক সুদ'],
            'bank_charge' => ['en' => 'Bank Charge', 'bn' => 'ব্যাংক চার্জ'],
            'repayment' => ['en' => 'Repayment', 'bn' => 'পরিশোধ'],
            'interest_rebate' => ['en' => 'Interest Rebate', 'bn' => 'সুদ ছাড়'],
            'settlement_fee' => ['en' => 'Settlement Fee', 'bn' => 'সেটেলমেন্ট ফি'],
            'renewal_close' => ['en' => 'Renewal Close', 'bn' => 'রিনিউয়াল ক্লোজ'],
            'adjustment' => ['en' => 'Adjustment', 'bn' => 'সমন্বয়'],
        ];

        return [
            'entry_type_display' => $type,
            'entry_label_en' => $labelMap[$type]['en'] ?? ucfirst(str_replace('_', ' ', $type)),
            'entry_label_bn' => $labelMap[$type]['bn'] ?? $type,
        ];
    }
}
