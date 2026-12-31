<?php

namespace App\Services;

use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanModification;
use App\Models\LoanPayment;
use App\Models\LoanRateHistory;
use App\Models\LoanSchedule;
use App\Traits\ReferenceNumberGenerator;
use Carbon\Carbon;
use DomainException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

/**
 * Phase 2 Loan Lifecycle Engine:
 *   - Effective rate resolver (loan_rate_histories)
 *   - Monthly non-compounding accrual engine (accrual_unique_key guard)
 *   - Standalone bank charges (VAT / Excise / Processing / Late Fee)
 *   - Automatic Payment Waterfall: Unpaid Charges -> Unpaid Interest -> Remaining Principal
 *   - Schedule allocation rebuild helper (recalculateScheduleAllocations)
 *   - Top-Up, Renewal/Refinance, Rate Change, Early Settlement
 */
class LoanLifecycleService
{
    use ReferenceNumberGenerator;

    public function __construct(
        private LoanScheduleService $scheduleService,
        private AccountingVoucherService $voucherService
    ) {
    }

    /**
     * Pure waterfall allocation helper (also used by CLI math tests).
     */
    public function computeWaterfall(float $amount, float $unpaidCharges, float $unpaidInterest, float $remainingPrincipal): array
    {
        $left = round(max(0.0, $amount), 2);
        $chargePaid = round(min($left, max(0.0, $unpaidCharges)), 2);
        $left = round($left - $chargePaid, 2);

        $interestPaid = round(min($left, max(0.0, $unpaidInterest)), 2);
        $left = round($left - $interestPaid, 2);

        $principalPaid = round(min($left, max(0.0, $remainingPrincipal)), 2);
        $overflow = round($left - $principalPaid, 2);

        return [
            'charge_paid' => $chargePaid,
            'interest_paid' => $interestPaid,
            'principal_paid' => $principalPaid,
            'overflow' => $overflow,
        ];
    }

    /**
     * Resolve effective interest rate for a given YYYY-MM month.
     * Never applies a future rate change to an earlier month.
     */
    public function resolveRateForMonth(Loan $loan, string $yearMonth): array
    {
        $history = LoanRateHistory::where('loan_id', $loan->id)
            ->where('depot_id', $loan->depot_id)
            ->where('effective_from_month', '<=', $yearMonth)
            ->orderBy('effective_from_month', 'desc')
            ->orderBy('id', 'desc')
            ->first();

        if ($history) {
            return [
                'rate' => (float) $history->new_rate,
                'rate_period' => $history->new_rate_period ?: ($loan->rate_period ?: 'annual'),
                'source' => 'history',
            ];
        }

        return [
            'rate' => (float) $loan->annual_interest_rate,
            'rate_period' => $loan->rate_period ?: 'annual',
            'source' => 'loan',
        ];
    }

    /**
     * Accrue monthly non-compounding interest for a 'principal_only' loan.
     * Inserts ONLY a loan_ledgers row (never pollutes loan_payments).
     */
    public function accrueMonthInterest(
        Loan $loan,
        string $yearMonth,
        ?string $entryDate = null,
        ?string $note = null,
        ?int $userId = null,
        string $refPrefix = 'I'
    ): ?LoanLedger {
        $lockedLoan = Loan::lockForUpdate()->findOrFail($loan->id);

        if ($lockedLoan->accrual_mode !== 'principal_only' || $lockedLoan->status !== 'active') {
            return null;
        }

        $uniqueKey = "{$lockedLoan->id}:{$yearMonth}";
        $already = LoanLedger::where('accrual_unique_key', $uniqueKey)->exists();
        if ($already) {
            return null;
        }

        $remainingPrincipal = max(0.0, round((float) LoanLedger::where('loan_id', $lockedLoan->id)
            ->where('depot_id', $lockedLoan->depot_id)
            ->sum('principal_delta'), 2));

        if ($remainingPrincipal <= 0.0) {
            return null;
        }

        // Bank loans use schedule expected_interest if an active schedule exists for that month
        $interestAmount = null;
        if ($lockedLoan->lender_type === 'bank') {
            $sched = LoanSchedule::where('loan_id', $lockedLoan->id)
                ->where('depot_id', $lockedLoan->depot_id)
                ->where('accrual_month', $yearMonth)
                ->where('status', '!=', 'superseded')
                ->orderBy('installment_no')
                ->first();
            if ($sched) {
                $interestAmount = round((float) $sched->expected_interest, 2);
            }
        }

        if ($interestAmount === null) {
            $rateInfo = $this->resolveRateForMonth($lockedLoan, $yearMonth);
            $monthlyRate = $this->scheduleService->monthlyPeriodicRate($rateInfo['rate'], $rateInfo['rate_period']);
            $interestAmount = round($remainingPrincipal * $monthlyRate, 2);
        }

        if ($interestAmount <= 0.0) {
            return null;
        }

        $monthStart = Carbon::createFromFormat('Y-m', $yearMonth)->startOfMonth();
        $dueDay = $lockedLoan->due_day ?: ($lockedLoan->start_date ? (int) Carbon::parse($lockedLoan->start_date)->day : 1);
        $dateStr = $entryDate
            ? Carbon::parse($entryDate)->toDateString()
            : $this->scheduleService->clampDueDate($monthStart, $dueDay)->toDateString();

        $ref = $this->generateUniqueReference((int) $lockedLoan->depot_id, new LoanLedger(), 'reference_no', $refPrefix);

        try {
            return LoanLedger::create([
                'loan_id' => $lockedLoan->id,
                'depot_id' => $lockedLoan->depot_id,
                'reference_no' => $ref,
                'entry_type' => 'interest_increase',
                'date' => $dateStr,
                'debit' => $interestAmount,
                'credit' => 0,
                'principal_delta' => 0,
                'interest_delta' => $interestAmount,
                'charge_delta' => 0,
                'accrual_month' => $yearMonth,
                'accrual_unique_key' => $uniqueKey,
                'reference_note' => $note ?: "Monthly interest accrued for {$yearMonth}",
            ]);
        } catch (QueryException $e) {
            // Unique constraint collision on ll_accrual_unique_key -> safe idempotent skip
            if (str_contains($e->getMessage(), 'll_accrual_unique_key') || (int) $e->getCode() === 23000) {
                return null;
            }
            throw $e;
        }
    }

    /**
     * Auto-accrue active 'principal_only' loans with accrual_trigger='auto_on_due_day'
     * whose clamped due date for the current month is <= $asOf.
     */
    public function accrueDueLoansForDate(?int $depotId = null, ?Carbon $asOf = null): array
    {
        $now = ($asOf ?: now())->copy()->startOfDay();
        $yearMonth = $now->format('Y-m');

        $query = Loan::where('status', 'active')
            ->where('accrual_mode', 'principal_only')
            ->where('accrual_trigger', 'auto_on_due_day');

        if ($depotId !== null) {
            $query->where('depot_id', $depotId);
        }

        $loans = $query->orderBy('id')->get();
        $accrued = [];

        foreach ($loans as $loan) {
            $dueDay = $loan->due_day ?: ($loan->start_date ? (int) Carbon::parse($loan->start_date)->day : 1);
            $dueDate = $this->scheduleService->clampDueDate($now->copy()->startOfMonth(), $dueDay);
            if ($dueDate->gt($now)) {
                continue;
            }

            $entry = DB::transaction(fn () => $this->accrueMonthInterest($loan, $yearMonth, $dueDate->toDateString(), "Auto due-day accrual ({$yearMonth})", null, 'LI'));
            if ($entry) {
                $accrued[] = [
                    'loan_id' => $loan->id,
                    'loan_code' => $this->scheduleService->loanCodeDisplay($loan),
                    'amount' => (float) $entry->debit,
                    'reference_no' => $entry->reference_no,
                ];
            }
        }

        return $accrued;
    }

    /**
     * Standalone non-cash bank charge (VAT / Excise Duty / Processing Fee / Late Fee).
     */
    public function addBankCharge(Loan $loan, array $data, int $userId): LoanLedger
    {
        return DB::transaction(function () use ($loan, $data) {
            $lockedLoan = Loan::lockForUpdate()->findOrFail($loan->id);
            if ($lockedLoan->status === 'completed') {
                throw new DomainException('Cannot add charges to a completed/closed loan.');
            }

            $amount = round((float) $data['amount'], 2);
            if ($amount <= 0) {
                throw new DomainException('Charge amount must be greater than zero.');
            }

            $date = Carbon::parse($data['date'] ?? now()->toDateString())->toDateString();
            $ref = $this->generateUniqueReference((int) $lockedLoan->depot_id, new LoanLedger(), 'reference_no', 'LC');

            return LoanLedger::create([
                'loan_id' => $lockedLoan->id,
                'depot_id' => $lockedLoan->depot_id,
                'reference_no' => $ref,
                'entry_type' => 'bank_charge',
                'date' => $date,
                'debit' => $amount,
                'credit' => 0,
                'principal_delta' => 0,
                'interest_delta' => 0,
                'charge_delta' => $amount,
                'accrual_month' => substr($date, 0, 7),
                'reference_note' => $data['note'] ?? $data['charge_type'] ?? 'Bank Charge',
            ]);
        });
    }

    /**
     * Rebuild paid_* columns & status across non-superseded loan_schedules
     * from authoritative LoanPayment history (safe on edit/delete!).
     */
    public function recalculateScheduleAllocations(Loan $loan): void
    {
        $schedules = LoanSchedule::where('loan_id', $loan->id)
            ->where('depot_id', $loan->depot_id)
            ->whereNotIn('status', ['superseded', 'waived'])
            ->orderBy('installment_no')
            ->get();

        if ($schedules->isEmpty()) {
            return;
        }

        // Reset allocations first
        $rows = $schedules->map(fn ($s) => [
            'model' => $s,
            'paid_c' => 0.0,
            'paid_i' => 0.0,
            'paid_p' => 0.0,
            'last_date' => null,
        ])->all();

        $payments = LoanPayment::where('loan_id', $loan->id)
            ->where('depot_id', $loan->depot_id)
            ->where('payment_method', '!=', 'interest_increase')
            ->orderBy('paid_at')
            ->orderBy('id')
            ->get();

        foreach ($payments as $p) {
            $remC = (float) ($p->charge_paid ?? 0);
            $remI = (float) ($p->interest_paid ?? 0);
            $remP = (float) ($p->principal_paid ?? 0);

            foreach ($rows as &$r) {
                $s = $r['model'];
                $needC = max(0.0, (float) $s->expected_charge - $r['paid_c']);
                $needI = max(0.0, (float) $s->expected_interest - $r['paid_i']);
                $needP = max(0.0, (float) $s->expected_principal - $r['paid_p']);

                $takeC = min($remC, $needC);
                $takeI = min($remI, $needI);
                $takeP = min($remP, $needP);

                if ($takeC > 0 || $takeI > 0 || $takeP > 0) {
                    $r['paid_c'] = round($r['paid_c'] + $takeC, 2);
                    $r['paid_i'] = round($r['paid_i'] + $takeI, 2);
                    $r['paid_p'] = round($r['paid_p'] + $takeP, 2);
                    $r['last_date'] = $p->paid_at;

                    $remC = round($remC - $takeC, 2);
                    $remI = round($remI - $takeI, 2);
                    $remP = round($remP - $takeP, 2);
                }

                if ($remC <= 0 && $remI <= 0 && $remP <= 0) {
                    break;
                }
            }
            unset($r);
        }

        $today = Carbon::today();
        foreach ($rows as $r) {
            $s = $r['model'];
            $paidTotal = round($r['paid_c'] + $r['paid_i'] + $r['paid_p'], 2);
            $expectedTotal = round((float) $s->expected_total, 2);

            if ($paidTotal >= $expectedTotal - 0.01 && $expectedTotal > 0) {
                $status = 'paid';
            } elseif ($paidTotal > 0) {
                $status = 'partial';
            } elseif ($s->due_date && Carbon::parse($s->due_date)->lt($today)) {
                $status = 'overdue';
            } else {
                $status = 'pending';
            }

            $s->update([
                'paid_charge' => $r['paid_c'],
                'paid_interest' => $r['paid_i'],
                'paid_principal' => $r['paid_p'],
                'paid_total' => $paidTotal,
                'status' => $status,
                'paid_at' => $status === 'paid' ? $r['last_date'] : null,
            ]);
        }
    }

    /**
     * Record a loan repayment with waterfall allocation, optional inline charge,
     * optional pre-accrual, DTF 2-way sync, schedule allocation & auto-close.
     */
    public function recordPayment(Loan $loan, array $data, int $userId): array
    {
        return DB::transaction(function () use ($loan, $data, $userId) {
            $lockedLoan = Loan::lockForUpdate()->findOrFail($loan->id);
            if ($lockedLoan->status === 'inactive') {
                throw new DomainException('Cannot record payment for an inactive loan.');
            }
            if ($lockedLoan->status === 'completed') {
                throw new DomainException('This loan is already completed/closed.');
            }

            $depotId = (int) $lockedLoan->depot_id;
            $paidAt = Carbon::parse($data['paid_at'])->toDateString();
            $payMonth = substr($paidAt, 0, 7);
            $paymentMode = $data['payment_mode'] ?? 'custom';
            $isPrincipalOnly = $lockedLoan->accrual_mode === 'principal_only';

            // 1. Optional inline new bank charge (paid in same tx)
            $newCharge = round(max(0.0, (float) ($data['new_charge_amount'] ?? 0)), 2);
            if ($isPrincipalOnly && $newCharge > 0) {
                $this->addBankCharge($lockedLoan, [
                    'amount' => $newCharge,
                    'date' => $paidAt,
                    'note' => $data['new_charge_note'] ?? 'Inline bank charge',
                ], $userId);
            }

            // 2. Pre-accrual safety for principal_only (unless payment_mode === 'principal_only' or explicitly disabled)
            $autoAccrue = array_key_exists('auto_accrue_if_missing', $data)
                ? (bool) $data['auto_accrue_if_missing']
                : true;
            if ($isPrincipalOnly && $autoAccrue && in_array($paymentMode, ['emi_due', 'interest_only', 'custom'], true)) {
                $this->accrueMonthInterest($lockedLoan, $payMonth, $paidAt, "Pre-payment accrual ({$payMonth})", $userId);
            }

            $ledgers = LoanLedger::where('loan_id', $lockedLoan->id)->where('depot_id', $depotId)->get();
            $totalDebit = (float) $ledgers->sum('debit');
            $totalCredit = (float) $ledgers->sum('credit');
            $currentDue = round($totalDebit - $totalCredit, 2);

            $explicitSplit = isset($data['manual_split']) && $data['manual_split'];
            if ($explicitSplit) {
                $chargePaid = round(max(0.0, (float) ($data['charge_paid'] ?? 0)), 2);
                $interestPaid = round(max(0.0, (float) ($data['interest_paid'] ?? 0)), 2);
                $principalPaid = round(max(0.0, (float) ($data['principal_paid'] ?? 0)), 2);
                $totalAmount = round($chargePaid + $interestPaid + $principalPaid, 2);
            } elseif (isset($data['amount']) && (float) $data['amount'] > 0 && $isPrincipalOnly) {
                $totalAmount = round((float) $data['amount'], 2);
                $remP = max(0.0, round((float) $ledgers->sum('principal_delta'), 2));
                $remI = max(0.0, round((float) $ledgers->sum('interest_delta'), 2));
                $remC = max(0.0, round((float) $ledgers->sum('charge_delta'), 2));

                if ($paymentMode === 'interest_only') {
                    if ($totalAmount > $remC + $remI + 0.01) {
                        throw new DomainException('Interest-only payment exceeds unpaid interest + charges.');
                    }
                    $chargePaid = round(min($totalAmount, $remC), 2);
                    $interestPaid = round(min($totalAmount - $chargePaid, $remI), 2);
                    $principalPaid = 0.0;
                } elseif ($paymentMode === 'principal_only') {
                    $chargePaid = 0.0;
                    $interestPaid = 0.0;
                    $principalPaid = $totalAmount;
                } else {
                    $wf = $this->computeWaterfall($totalAmount, $remC, $remI, $remP);
                    $chargePaid = $wf['charge_paid'];
                    $interestPaid = $wf['interest_paid'];
                    $principalPaid = $wf['principal_paid'];
                    if ($wf['overflow'] > 0.01) {
                        throw new DomainException("Payment amount ({$totalAmount}) exceeds current balance ({$currentDue}).");
                    }
                }
            } else {
                // Backward-compatible legacy split payload
                $chargePaid = round(max(0.0, (float) ($data['charge_paid'] ?? 0)), 2);
                $interestPaid = round(max(0.0, (float) ($data['interest_paid'] ?? 0)), 2);
                $principalPaid = round(max(0.0, (float) ($data['principal_paid'] ?? 0)), 2);
                $totalAmount = round($chargePaid + $interestPaid + $principalPaid, 2);
            }

            if ($totalAmount <= 0) {
                throw new DomainException('Payment amount must be greater than zero.');
            }
            if ($totalAmount > $currentDue + 0.01) {
                throw new DomainException("Payment amount ({$totalAmount}) exceeds current balance ({$currentDue}).");
            }

            $payment = LoanPayment::create([
                'loan_id' => $lockedLoan->id,
                'schedule_id' => $data['schedule_id'] ?? null,
                'depot_id' => $depotId,
                'amount' => $totalAmount,
                'principal_paid' => $principalPaid,
                'interest_paid' => $interestPaid,
                'charge_paid' => $chargePaid,
                'paid_at' => $paidAt,
                'payment_method' => $data['payment_method'] ?? 'cash',
                'note' => $data['note'] ?? null,
            ]);

            $ref = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LP');
            $ledger = LoanLedger::create([
                'loan_id' => $lockedLoan->id,
                'depot_id' => $depotId,
                'payment_id' => $payment->id,
                'reference_no' => $ref,
                'entry_type' => 'repayment',
                'date' => $paidAt,
                'debit' => 0,
                'credit' => $totalAmount,
                'principal_delta' => -$principalPaid,
                'interest_delta' => -$interestPaid,
                'charge_delta' => -$chargePaid,
                'accrual_month' => $payMonth,
                'reference_note' => $data['note'] ?? 'Loan repayment',
            ]);

            $this->voucherService->syncLoanPaymentFromPayment($payment, $ledger, $data);

            if ($isPrincipalOnly) {
                $this->recalculateScheduleAllocations($lockedLoan);
                $newDue = round($currentDue - $totalAmount, 2);
                if ($newDue <= 0.01) {
                    $lockedLoan->update([
                        'status' => 'completed',
                        'closed_at' => $paidAt,
                        'closure_type' => 'paid_off',
                    ]);
                }
            } else {
                $lockedLoan->updateStatusAutomatically();
            }

            return ['payment' => $payment->fresh(), 'ledger' => $ledger->fresh(), 'reference_no' => $ref];
        });
    }

    /**
     * Top-Up an active 'principal_only' loan with net new cash.
     */
    public function topUpLoan(Loan $loan, array $data, int $userId): array
    {
        return DB::transaction(function () use ($loan, $data, $userId) {
            $lockedLoan = Loan::lockForUpdate()->findOrFail($loan->id);
            if ($lockedLoan->accrual_mode !== 'principal_only') {
                throw new DomainException(
                    'Top-Up is only supported on Phase 2 principal_only loans. Use Renewal to upgrade this legacy loan. / এই পুরোনো লোনে টপ-আপ করা যাবে না; নতুন লোনে রিনিউ করুন।'
                );
            }
            if ($lockedLoan->status !== 'active') {
                throw new DomainException('Only active loans can be topped up.');
            }

            $topUpAmount = round((float) $data['top_up_amount'], 2);
            if ($topUpAmount <= 0) {
                throw new DomainException('Top-up amount must be greater than zero.');
            }

            $effectiveDate = Carbon::parse($data['effective_date'])->toDateString();
            $chargeAmount = round(max(0.0, (float) ($data['charge_amount'] ?? 0)), 2);
            $oldSnap = $lockedLoan->only(['principal_amount', 'loan_duration_value', 'loan_duration_unit', 'end_date']);

            $newPrincipalTotal = round((float) $lockedLoan->principal_amount + $topUpAmount, 2);
            $lockedLoan->update([
                'principal_amount' => $newPrincipalTotal,
                'loan_duration_value' => $data['new_duration_value'] ?? $lockedLoan->loan_duration_value,
                'loan_duration_unit' => $data['new_duration_unit'] ?? $lockedLoan->loan_duration_unit,
                'end_date' => $data['new_end_date'] ?? $lockedLoan->end_date,
            ]);

            $topUpRef = $this->generateUniqueReference((int) $lockedLoan->depot_id, new LoanLedger(), 'reference_no', 'LP');
            $ledger = LoanLedger::create([
                'loan_id' => $lockedLoan->id,
                'depot_id' => $lockedLoan->depot_id,
                'reference_no' => $topUpRef,
                'entry_type' => 'top_up',
                'date' => $effectiveDate,
                'debit' => $topUpAmount,
                'credit' => 0,
                'principal_delta' => $topUpAmount,
                'interest_delta' => 0,
                'charge_delta' => 0,
                'accrual_month' => substr($effectiveDate, 0, 7),
                'reference_note' => $data['reason'] ?? 'Loan Top-Up',
            ]);

            if ($chargeAmount > 0) {
                $this->addBankCharge($lockedLoan, [
                    'amount' => $chargeAmount,
                    'date' => $effectiveDate,
                    'note' => 'Top-up processing fee',
                ], $userId);
            }

            // ONLY net new cash enters DailyTransactionFlow!
            $this->voucherService->syncLoanDisbursement($lockedLoan, $topUpAmount, $effectiveDate, $topUpRef, [
                'payment_method' => $data['payment_method'] ?? 'bank',
                'payment_channel' => $data['payment_channel'] ?? null,
                'bank_name' => $data['bank_name'] ?? null,
                'transaction_ref' => $data['transaction_ref'] ?? null,
                'handled_by_user_id' => $userId,
                'note' => $data['reason'] ?? "Loan Top-Up ({$lockedLoan->lender_name})",
            ]);

            $remPrincipal = max(0.0, round((float) LoanLedger::where('loan_id', $lockedLoan->id)->where('depot_id', $lockedLoan->depot_id)->sum('principal_delta'), 2));
            $this->scheduleService->persistSchedule($lockedLoan, [
                'lender_type' => $lockedLoan->lender_type,
                'interest_type' => $lockedLoan->interest_type,
                'principal_amount' => $remPrincipal,
                'annual_interest_rate' => (float) $lockedLoan->annual_interest_rate,
                'rate_period' => $lockedLoan->rate_period ?: 'annual',
                'loan_duration_value' => $lockedLoan->loan_duration_value,
                'loan_duration_unit' => $lockedLoan->loan_duration_unit,
                'start_date' => $effectiveDate,
                'due_day' => $lockedLoan->due_day,
            ], true);

            $mod = LoanModification::create([
                'depot_id' => $lockedLoan->depot_id,
                'loan_id' => $lockedLoan->id,
                'modification_type' => 'top_up',
                'amount_delta' => $topUpAmount,
                'charge_amount' => $chargeAmount,
                'rebate_amount' => 0,
                'old_snapshot_json' => $oldSnap,
                'new_snapshot_json' => $lockedLoan->only(['principal_amount', 'loan_duration_value', 'loan_duration_unit', 'end_date']),
                'effective_date' => $effectiveDate,
                'reason' => $data['reason'] ?? 'Loan Top-Up',
                'created_by' => $userId,
            ]);

            return ['loan' => $lockedLoan->fresh(), 'ledger' => $ledger, 'modification' => $mod];
        });
    }

    /**
     * Renew / Refinance an active loan (works for BOTH legacy_total & principal_only!).
     * Posts ONLY extra_cash_disbursed (never rolled-over principal) to DailyTransactionFlow.
     */
    public function renewLoan(Loan $oldLoan, array $data, int $userId): array
    {
        return DB::transaction(function () use ($oldLoan, $data, $userId) {
            $lockedOld = Loan::lockForUpdate()->findOrFail($oldLoan->id);
            if ($lockedOld->status !== 'active') {
                throw new DomainException('Only active loans can be renewed.');
            }

            $depotId = (int) $lockedOld->depot_id;
            $effectiveDate = Carbon::parse($data['effective_date'])->toDateString();

            $oldLedgers = LoanLedger::where('loan_id', $lockedOld->id)->where('depot_id', $depotId)->get();
            $oldPayments = LoanPayment::where('loan_id', $lockedOld->id)->where('depot_id', $depotId)->get();
            $oldBreak = $this->scheduleService->getLoanBreakdown($lockedOld, $oldLedgers, $oldPayments, collect());
            $oldRemaining = max(0.0, (float) $oldBreak['current_balance_due']);

            $newPrincipal = round((float) $data['new_principal_amount'], 2);
            if ($newPrincipal <= 0) {
                throw new DomainException('New principal amount must be greater than zero.');
            }

            $extraCash = array_key_exists('extra_cash_disbursed', $data) && $data['extra_cash_disbursed'] !== null
                ? round(max(0.0, (float) $data['extra_cash_disbursed']), 2)
                : round(max(0.0, $newPrincipal - $oldRemaining), 2);
            $chargeAmount = round(max(0.0, (float) ($data['charge_amount'] ?? 0)), 2);

            // 1. Close old loan with NON-CASH renewal_close row
            $closeRef = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LP');
            LoanLedger::create([
                'loan_id' => $lockedOld->id,
                'depot_id' => $depotId,
                'reference_no' => $closeRef,
                'entry_type' => 'renewal_close',
                'date' => $effectiveDate,
                'debit' => 0,
                'credit' => $oldRemaining,
                'principal_delta' => -$oldBreak['remaining_principal'],
                'interest_delta' => -$oldBreak['unpaid_interest'],
                'charge_delta' => -$oldBreak['unpaid_charges'],
                'accrual_month' => substr($effectiveDate, 0, 7),
                'reference_note' => $data['renewal_note'] ?? 'Closed via loan renewal (non-cash rollover)',
            ]);

            LoanSchedule::where('loan_id', $lockedOld->id)
                ->where('depot_id', $depotId)
                ->whereIn('status', ['pending', 'partial', 'overdue'])
                ->update(['status' => 'superseded', 'updated_at' => now()]);

            $lockedOld->update([
                'status' => 'completed',
                'closed_at' => $effectiveDate,
                'closure_type' => 'renewed',
                'renewal_note' => $data['renewal_note'] ?? null,
            ]);

            // 2. Create brand-new 'principal_only' child loan
            $ratePeriod = $data['rate_period'] ?? 'annual';
            $startDate = Carbon::parse($data['start_date'] ?? $effectiveDate)->toDateString();
            $dueDay = isset($data['due_day']) ? (int) $data['due_day'] : (int) Carbon::parse($startDate)->day;
            $newLoanCode = $this->scheduleService->generateLoanCode($depotId);

            $newLoan = Loan::create([
                'depot_id' => $depotId,
                'loan_code' => $newLoanCode,
                'parent_loan_id' => $lockedOld->id,
                'lender_name' => $data['lender_name'] ?? $lockedOld->lender_name,
                'lender_phone' => $data['lender_phone'] ?? $lockedOld->lender_phone,
                'lender_type' => $data['lender_type'] ?? $lockedOld->lender_type,
                'principal_amount' => $newPrincipal,
                'annual_interest_rate' => (float) ($data['annual_interest_rate'] ?? $lockedOld->annual_interest_rate),
                'rate_period' => $ratePeriod,
                'interest_type' => $data['interest_type'] ?? $lockedOld->interest_type,
                'loan_duration_value' => $data['loan_duration_value'] ?? $lockedOld->loan_duration_value,
                'loan_duration_unit' => $data['loan_duration_unit'] ?? $lockedOld->loan_duration_unit,
                'due_day' => $dueDay,
                'accrual_mode' => 'principal_only',
                'accrual_trigger' => $data['accrual_trigger'] ?? 'manual_review',
                'interest_calc_mode' => $data['interest_calc_mode'] ?? 'full_month',
                'start_date' => $startDate,
                'end_date' => $data['end_date'] ?? null,
                'status' => 'active',
                'renewal_note' => $data['renewal_note'] ?? null,
            ]);

            $openRef = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LP');
            LoanLedger::create([
                'loan_id' => $newLoan->id,
                'depot_id' => $depotId,
                'reference_no' => $openRef,
                'entry_type' => 'loan_opening',
                'date' => $startDate,
                'debit' => $newPrincipal,
                'credit' => 0,
                'principal_delta' => $newPrincipal,
                'interest_delta' => 0,
                'charge_delta' => 0,
            ]);

            if ($chargeAmount > 0) {
                $this->addBankCharge($newLoan, [
                    'amount' => $chargeAmount,
                    'date' => $effectiveDate,
                    'note' => 'Renewal processing fee',
                ], $userId);
            }

            $this->scheduleService->persistSchedule($newLoan, [
                'lender_type' => $newLoan->lender_type,
                'interest_type' => $newLoan->interest_type,
                'principal_amount' => $newPrincipal,
                'annual_interest_rate' => (float) $newLoan->annual_interest_rate,
                'rate_period' => $ratePeriod,
                'loan_duration_value' => $newLoan->loan_duration_value,
                'loan_duration_unit' => $newLoan->loan_duration_unit,
                'start_date' => $startDate,
                'due_day' => $dueDay,
            ]);

            // CRITICAL: ONLY extra cash disbursed hits DailyTransactionFlow!
            if ($extraCash > 0) {
                $this->voucherService->syncLoanDisbursement($newLoan, $extraCash, $effectiveDate, $openRef, [
                    'payment_method' => $data['payment_method'] ?? 'bank',
                    'payment_channel' => $data['payment_channel'] ?? null,
                    'bank_name' => $data['bank_name'] ?? null,
                    'transaction_ref' => $data['transaction_ref'] ?? null,
                    'handled_by_user_id' => $userId,
                    'note' => $data['renewal_note'] ?? "Renewal extra cash ({$newLoanCode})",
                ]);
            }

            LoanModification::create([
                'depot_id' => $depotId,
                'loan_id' => $lockedOld->id,
                'modification_type' => 'renewal',
                'related_loan_id' => $newLoan->id,
                'amount_delta' => -$oldRemaining,
                'charge_amount' => 0,
                'rebate_amount' => 0,
                'old_snapshot_json' => ['remaining' => $oldRemaining, 'status' => 'active'],
                'new_snapshot_json' => ['status' => 'completed', 'closure_type' => 'renewed'],
                'effective_date' => $effectiveDate,
                'reason' => $data['renewal_note'] ?? 'Renewed to new loan',
                'created_by' => $userId,
            ]);

            LoanModification::create([
                'depot_id' => $depotId,
                'loan_id' => $newLoan->id,
                'modification_type' => 'renewal',
                'related_loan_id' => $lockedOld->id,
                'amount_delta' => $extraCash,
                'charge_amount' => $chargeAmount,
                'rebate_amount' => 0,
                'old_snapshot_json' => ['rolled_over' => $oldRemaining],
                'new_snapshot_json' => ['new_principal' => $newPrincipal, 'extra_cash' => $extraCash],
                'effective_date' => $effectiveDate,
                'reason' => $data['renewal_note'] ?? 'Renewed from old loan',
                'created_by' => $userId,
            ]);

            return ['old_loan' => $lockedOld->fresh(), 'new_loan' => $newLoan->fresh(), 'extra_cash' => $extraCash];
        });
    }

    /**
     * Change interest rate starting from a future ungenerated YYYY-MM month.
     * Never alters earlier months or already accrued interest rows.
     */
    public function changeRate(Loan $loan, array $data, int $userId): array
    {
        return DB::transaction(function () use ($loan, $data, $userId) {
            $lockedLoan = Loan::lockForUpdate()->findOrFail($loan->id);
            if ($lockedLoan->accrual_mode !== 'principal_only') {
                throw new DomainException('Rate change is only supported on Phase 2 principal_only loans. Use Renewal for legacy loans.');
            }
            if ($lockedLoan->status !== 'active') {
                throw new DomainException('Only active loans can have their interest rate changed.');
            }

            $effectiveMonth = $data['effective_from_month'];
            $hasAccrued = LoanLedger::where('loan_id', $lockedLoan->id)
                ->where('depot_id', $lockedLoan->depot_id)
                ->where('entry_type', 'interest_increase')
                ->where('accrual_month', '>=', $effectiveMonth)
                ->exists();

            if ($hasAccrued) {
                throw new DomainException(
                    "Interest has already been accrued for {$effectiveMonth} or later. Choose a future ungenerated month."
                );
            }

            $oldRate = (float) $lockedLoan->annual_interest_rate;
            $oldPeriod = $lockedLoan->rate_period ?: 'annual';
            $newRate = (float) $data['new_rate'];
            $newPeriod = $data['new_rate_period'] ?? $oldPeriod;

            $history = LoanRateHistory::create([
                'depot_id' => $lockedLoan->depot_id,
                'loan_id' => $lockedLoan->id,
                'old_rate' => $oldRate,
                'new_rate' => $newRate,
                'old_rate_period' => $oldPeriod,
                'new_rate_period' => $newPeriod,
                'effective_from_month' => $effectiveMonth,
                'reason' => $data['reason'] ?? null,
                'changed_by' => $userId,
            ]);

            $currentMonth = now()->format('Y-m');
            if ($effectiveMonth <= $currentMonth) {
                $lockedLoan->update([
                    'annual_interest_rate' => $newRate,
                    'rate_period' => $newPeriod,
                ]);
            }

            // Supersede pending schedules from effectiveMonth onward and regenerate
            $remainingPrincipal = max(0.0, round((float) LoanLedger::where('loan_id', $lockedLoan->id)->where('depot_id', $lockedLoan->depot_id)->sum('principal_delta'), 2));
            $pendingCount = LoanSchedule::where('loan_id', $lockedLoan->id)
                ->where('depot_id', $lockedLoan->depot_id)
                ->where('status', 'pending')
                ->where('accrual_month', '>=', $effectiveMonth)
                ->count();

            if ($pendingCount > 0 && $remainingPrincipal > 0) {
                LoanSchedule::where('loan_id', $lockedLoan->id)
                    ->where('depot_id', $lockedLoan->depot_id)
                    ->where('status', 'pending')
                    ->where('accrual_month', '>=', $effectiveMonth)
                    ->update(['status' => 'superseded', 'updated_at' => now()]);

                $maxInst = (int) (LoanSchedule::where('loan_id', $lockedLoan->id)->where('depot_id', $lockedLoan->depot_id)->max('installment_no') ?? 0);
                $regenStart = Carbon::createFromFormat('Y-m', $effectiveMonth)->startOfMonth()->subMonth()->toDateString();

                $calc = $this->scheduleService->calculateScheduleRows([
                    'lender_type' => $lockedLoan->lender_type,
                    'interest_type' => $lockedLoan->interest_type,
                    'principal_amount' => $remainingPrincipal,
                    'annual_interest_rate' => $newRate,
                    'rate_period' => $newPeriod,
                    'loan_duration_value' => $pendingCount,
                    'loan_duration_unit' => 'months',
                    'start_date' => $regenStart,
                    'due_day' => $lockedLoan->due_day,
                ], $maxInst + 1);

                $now = now();
                $inserts = [];
                foreach ($calc['rows'] as $row) {
                    $inserts[] = array_merge($row, [
                        'depot_id' => $lockedLoan->depot_id,
                        'loan_id' => $lockedLoan->id,
                        'paid_principal' => 0,
                        'paid_interest' => 0,
                        'paid_charge' => 0,
                        'paid_total' => 0,
                        'status' => 'pending',
                        'paid_at' => null,
                        'note' => "Rate updated to {$newRate}% ({$newPeriod})",
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
                if (!empty($inserts)) {
                    LoanSchedule::insert($inserts);
                }
            }

            $mod = LoanModification::create([
                'depot_id' => $lockedLoan->depot_id,
                'loan_id' => $lockedLoan->id,
                'modification_type' => 'rate_change',
                'old_snapshot_json' => ['rate' => $oldRate, 'rate_period' => $oldPeriod],
                'new_snapshot_json' => ['rate' => $newRate, 'rate_period' => $newPeriod, 'effective_from_month' => $effectiveMonth],
                'effective_date' => Carbon::createFromFormat('Y-m', $effectiveMonth)->startOfMonth()->toDateString(),
                'reason' => $data['reason'] ?? 'Interest rate changed',
                'created_by' => $userId,
            ]);

            return ['loan' => $lockedLoan->fresh(), 'rate_history' => $history, 'modification' => $mod];
        });
    }

    /**
     * Early Settlement: posts optional settlement_fee (+charge), interest_rebate (-interest),
     * final cash repayment (synced via AccountingVoucherService), marks loan completed/early_settled.
     */
    public function settleLoan(Loan $loan, array $data, int $userId): array
    {
        return DB::transaction(function () use ($loan, $data, $userId) {
            $lockedLoan = Loan::lockForUpdate()->findOrFail($loan->id);
            if ($lockedLoan->status !== 'active') {
                throw new DomainException('Only active loans can be early-settled.');
            }

            $depotId = (int) $lockedLoan->depot_id;
            $effectiveDate = Carbon::parse($data['effective_date'])->toDateString();
            $rebate = round(max(0.0, (float) ($data['settlement_rebate'] ?? 0)), 2);
            $fee = round(max(0.0, (float) ($data['settlement_fee'] ?? 0)), 2);

            if ($lockedLoan->accrual_mode === 'principal_only' && !empty($data['accrue_current_month'])) {
                $this->accrueMonthInterest($lockedLoan, substr($effectiveDate, 0, 7), $effectiveDate, 'Pre-settlement accrual', $userId);
            }

            $ledgers = LoanLedger::where('loan_id', $lockedLoan->id)->where('depot_id', $depotId)->get();
            $payments = LoanPayment::where('loan_id', $lockedLoan->id)->where('depot_id', $depotId)->get();
            $break = $this->scheduleService->getLoanBreakdown($lockedLoan, $ledgers, $payments, collect());

            $isPrincipalOnly = $lockedLoan->accrual_mode === 'principal_only';
            if ($isPrincipalOnly && $rebate > $break['unpaid_interest'] + 0.01) {
                throw new DomainException("Settlement rebate ({$rebate}) cannot exceed unpaid accrued interest ({$break['unpaid_interest']}).");
            }

            if ($fee > 0) {
                $feeRef = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LC');
                LoanLedger::create([
                    'loan_id' => $lockedLoan->id,
                    'depot_id' => $depotId,
                    'reference_no' => $feeRef,
                    'entry_type' => 'settlement_fee',
                    'date' => $effectiveDate,
                    'debit' => $fee,
                    'credit' => 0,
                    'principal_delta' => 0,
                    'interest_delta' => 0,
                    'charge_delta' => $fee,
                    'accrual_month' => substr($effectiveDate, 0, 7),
                    'reference_note' => $data['reason'] ?? 'Early settlement fee',
                ]);
            }

            if ($rebate > 0) {
                $rebateRef = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LR');
                LoanLedger::create([
                    'loan_id' => $lockedLoan->id,
                    'depot_id' => $depotId,
                    'reference_no' => $rebateRef,
                    'entry_type' => 'interest_rebate',
                    'date' => $effectiveDate,
                    'debit' => 0,
                    'credit' => $rebate,
                    'principal_delta' => 0,
                    'interest_delta' => -$rebate,
                    'charge_delta' => 0,
                    'accrual_month' => substr($effectiveDate, 0, 7),
                    'reference_note' => $data['reason'] ?? 'Early settlement interest rebate',
                ]);
            }

            $netInterestPaid = max(0.0, round($break['unpaid_interest'] - $rebate, 2));
            $netChargesPaid = round($break['unpaid_charges'] + $fee, 2);
            $principalPaid = round($break['remaining_principal'], 2);
            $payoff = round($principalPaid + $netInterestPaid + $netChargesPaid, 2);

            $payment = null;
            if ($payoff > 0) {
                $payment = LoanPayment::create([
                    'loan_id' => $lockedLoan->id,
                    'depot_id' => $depotId,
                    'amount' => $payoff,
                    'principal_paid' => $principalPaid,
                    'interest_paid' => $netInterestPaid,
                    'charge_paid' => $netChargesPaid,
                    'paid_at' => $effectiveDate,
                    'payment_method' => $data['payment_method'] ?? 'bank',
                    'note' => $data['reason'] ?? 'Early settlement payoff',
                ]);

                $payRef = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LP');
                $ledger = LoanLedger::create([
                    'loan_id' => $lockedLoan->id,
                    'depot_id' => $depotId,
                    'payment_id' => $payment->id,
                    'reference_no' => $payRef,
                    'entry_type' => 'repayment',
                    'date' => $effectiveDate,
                    'debit' => 0,
                    'credit' => $payoff,
                    'principal_delta' => -$principalPaid,
                    'interest_delta' => -$netInterestPaid,
                    'charge_delta' => -$netChargesPaid,
                    'accrual_month' => substr($effectiveDate, 0, 7),
                    'reference_note' => $data['reason'] ?? 'Early settlement payoff',
                ]);

                $this->voucherService->syncLoanPaymentFromPayment($payment, $ledger, $data);
            }

            LoanSchedule::where('loan_id', $lockedLoan->id)
                ->where('depot_id', $depotId)
                ->whereIn('status', ['pending', 'partial', 'overdue'])
                ->update(['status' => 'waived', 'updated_at' => now()]);

            $lockedLoan->update([
                'status' => 'completed',
                'closed_at' => $effectiveDate,
                'closure_type' => 'early_settled',
                'settlement_rebate' => $rebate,
                'settlement_fee' => $fee,
            ]);

            $mod = LoanModification::create([
                'depot_id' => $depotId,
                'loan_id' => $lockedLoan->id,
                'modification_type' => 'early_settlement',
                'amount_delta' => -$payoff,
                'charge_amount' => $fee,
                'rebate_amount' => $rebate,
                'old_snapshot_json' => $break,
                'new_snapshot_json' => ['status' => 'completed', 'closure_type' => 'early_settled', 'payoff' => $payoff],
                'effective_date' => $effectiveDate,
                'reason' => $data['reason'] ?? 'Early settlement',
                'created_by' => $userId,
            ]);

            return ['loan' => $lockedLoan->fresh(), 'payment' => $payment, 'payoff' => $payoff, 'modification' => $mod];
        });
    }
}
