<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
use App\Services\AccountingVoucherService;
use App\Services\LoanLifecycleService;
use App\Services\LoanScheduleService;
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use DomainException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class LoanController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    // ==================== LIST ====================
    public function loanList()
    {
        $user = auth()->user();
        $query = Loan::with(['depot', 'ledgers', 'payments', 'schedules']);

        $this->filterByDepot($query);

        $scheduleService = app(LoanScheduleService::class);

        $loans = $query->latest()->get()->map(function ($loan) use ($scheduleService) {
            $scopedLedgers = $loan->ledgers->where('depot_id', $loan->depot_id)->values();
            $scopedPayments = $loan->payments->where('depot_id', $loan->depot_id)->values();
            $scopedSchedules = $loan->schedules->where('depot_id', $loan->depot_id)->values();

            $loan->setRelation('ledgers', $scopedLedgers);
            $breakdown = $scheduleService->getLoanBreakdown($loan, $scopedLedgers, $scopedPayments, $scopedSchedules);
            foreach ($breakdown as $k => $v) {
                $loan->{$k} = $v;
            }
            return $loan;
        });

        return response()->json($loans);
    }

    // ==================== SCHEDULE PREVIEW ====================
    public function previewSchedule(Request $request)
    {
        $validated = $request->validate([
            'lender_type'          => 'nullable|in:bank,private_investor',
            'interest_type'        => 'required|in:flat,reducing',
            'principal_amount'     => 'required|numeric|min:0.01|max:99999999.99',
            'annual_interest_rate' => 'required|numeric|min:0|max:99.999',
            'rate_period'          => 'nullable|in:annual,monthly',
            'loan_duration_value'  => 'nullable|numeric|min:0|max:9999',
            'loan_duration_unit'   => 'nullable|in:days,months,years',
            'start_date'           => 'required|date',
            'due_day'              => 'nullable|integer|min:1|max:31',
        ]);

        $preview = app(LoanScheduleService::class)->calculateScheduleRows($validated);
        return response()->json([
            'status' => 'success',
            'preview' => $preview,
        ]);
    }

    // ==================== STORE ====================
    public function loanStore(Request $request)
    {
        $user = auth()->user();

        $validated = $request->validate([
            'depot_id'             => 'required|integer|exists:depots,id',
            'parent_loan_id'       => 'nullable|integer|exists:loans,id',
            'lender_name'          => 'required|string|max:255',
            'lender_phone'         => 'nullable|string|max:30',
            'lender_type'          => 'nullable|string|max:100',
            'principal_amount'     => 'required|numeric|min:0.01|max:99999999.99',
            'annual_interest_rate' => 'required|numeric|min:0|max:99.999',
            'rate_period'          => 'nullable|in:annual,monthly',
            'interest_type'        => 'required|in:flat,reducing',
            'loan_duration_value'  => 'nullable|numeric|min:0|max:9999',
            'loan_duration_unit'   => 'required|in:days,months,years',
            'due_day'              => 'nullable|integer|min:1|max:31',
            'accrual_trigger'      => 'nullable|in:auto_on_due_day,manual_review',
            'interest_calc_mode'   => 'nullable|in:full_month',
            'start_date'           => 'required|date',
            'end_date'             => 'nullable|date|after_or_equal:start_date',
            'note'                 => 'nullable|string|max:2000',
        ]);

        $this->validateDepotAccess((int) $validated['depot_id']);

        if (!empty($validated['parent_loan_id'])) {
            $parentDepot = Loan::where('id', (int) $validated['parent_loan_id'])->value('depot_id');
            if ((int) $parentDepot !== (int) $validated['depot_id']) {
                return response()->json(['status' => 'error', 'message' => 'Parent loan must belong to the same depot.'], 422);
            }
        }

        try {
            DB::beginTransaction();

            $scheduleService = app(LoanScheduleService::class);
            $depotId = (int) $validated['depot_id'];
            $principal = round((float) $validated['principal_amount'], 2);
            $ratePeriod = $validated['rate_period'] ?? 'annual';
            $dueDay = isset($validated['due_day']) ? (int) $validated['due_day'] : (int) Carbon::parse($validated['start_date'])->day;
            $accrualTrigger = $validated['accrual_trigger'] ?? 'manual_review';
            $interestCalcMode = $validated['interest_calc_mode'] ?? 'full_month';
            $loanCode = $scheduleService->generateLoanCode($depotId);

            // Phase 2: ALL new loans use accrual_mode = 'principal_only'
            // Opening ledger records principal ONLY (no upfront interest baked in -> zero double-counting).
            $loan = Loan::create([
                'depot_id'             => $depotId,
                'loan_code'            => $loanCode,
                'parent_loan_id'       => $validated['parent_loan_id'] ?? null,
                'lender_name'          => $validated['lender_name'],
                'lender_phone'         => $validated['lender_phone'] ?? null,
                'lender_type'          => $validated['lender_type'] ?? 'bank',
                'principal_amount'     => $principal,
                'annual_interest_rate' => (float) $validated['annual_interest_rate'],
                'rate_period'          => $ratePeriod,
                'interest_type'        => $validated['interest_type'],
                'loan_duration_value'  => $validated['loan_duration_value'] ?? null,
                'loan_duration_unit'   => $validated['loan_duration_unit'],
                'due_day'              => $dueDay,
                'accrual_mode'         => 'principal_only',
                'accrual_trigger'      => $accrualTrigger,
                'interest_calc_mode'   => $interestCalcMode,
                'start_date'           => $validated['start_date'],
                'end_date'             => $validated['end_date'] ?? null,
                'note'                 => $validated['note'] ?? null,
                'status'               => 'active',
            ]);

            $referenceNo = $this->generateUniqueReference(
                $depotId,
                new LoanLedger(),
                'reference_no',
                'LP'
            );

            LoanLedger::create([
                'loan_id'         => $loan->id,
                'depot_id'        => $depotId,
                'reference_no'    => $referenceNo,
                'entry_type'      => 'loan_opening',
                'date'            => $validated['start_date'],
                'debit'           => $principal,
                'credit'          => 0,
                'principal_delta' => $principal,
                'interest_delta'  => 0,
                'charge_delta'    => 0,
            ]);

            $schedules = $scheduleService->persistSchedule($loan, [
                'lender_type'          => $loan->lender_type,
                'interest_type'        => $loan->interest_type,
                'principal_amount'     => $principal,
                'annual_interest_rate' => (float) $loan->annual_interest_rate,
                'rate_period'          => $ratePeriod,
                'loan_duration_value'  => $loan->loan_duration_value,
                'loan_duration_unit'   => $loan->loan_duration_unit,
                'start_date'           => $validated['start_date'],
                'due_day'              => $dueDay,
            ]);

            $displayBalance = \App\Support\BalanceSignFormatter::computeDisplayBalance('loan', $principal, 0);

            // Optional loan disbursement cash inflow into DailyTransactionFlow (default FALSE so onboarding existing loans never inflates cash)
            if ($request->boolean('disburse_to_account', false)) {
                app(AccountingVoucherService::class)->syncLoanDisbursement(
                    $loan,
                    $principal,
                    $validated['start_date'],
                    $referenceNo,
                    $request->only(['payment_method', 'payment_channel', 'bank_name', 'cheque_no', 'cheque_date', 'cheque_status', 'transaction_ref', 'handled_by_employee_id', 'handled_by_user_id', 'note'])
                );
            }

            DB::commit();

            return response()->json([
                'status'          => 'success',
                'message'         => 'Loan recorded successfully',
                'reference_no'    => $referenceNo,
                'loan_code'       => $loanCode,
                'accrual_mode'    => 'principal_only',
                'schedule_count'  => $schedules->count(),
                'display_balance' => $displayBalance,
                'balance_meta'    => \App\Support\BalanceSignFormatter::describe('loan', $displayBalance),
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Loan Store Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to create loan. Please try again.'], 500);
        }
    }

    // ==================== UPDATE ====================
    public function loanUpdate(Request $request, $id)
    {
        $user = auth()->user();

        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'depot_id' => 'required|integer|exists:depots,id',
            'lender_name' => 'required|string|max:255',
            'lender_phone' => 'nullable|string|max:30',
            'lender_type' => 'nullable|string|max:100',
            'principal_amount' => 'required|numeric|min:0.01|max:99999999.99',
            'annual_interest_rate' => 'required|numeric|min:0|max:99.999',
            'loan_duration_value' => 'nullable|numeric|min:0|max:9999',
            'loan_duration_unit' => 'nullable|in:days,months,years',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'interest_type' => 'required|in:flat,reducing',
            'status' => 'nullable|in:active,inactive,completed',
            'note' => 'nullable|string|max:2000',
        ]);

        if ((int) $validated['depot_id'] !== (int) $loan->depot_id) {
            $this->validateDepotAccess((int) $validated['depot_id']);
            if (LoanPayment::where('loan_id', $loan->id)->exists()) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Cannot move a loan to another depot after payments have been recorded.',
                ], 422);
            }
        }

        try {
            DB::beginTransaction();

            $durationUnit = $validated['loan_duration_unit'] ?? $loan->loan_duration_unit;
            $durationVal = (float) ($validated['loan_duration_value'] ?? $loan->loan_duration_value ?? 0);
            $effectiveLenderType = $validated['lender_type'] ?? $loan->lender_type;
            $isPrincipalOnly = ($loan->accrual_mode === 'principal_only');

            if ($isPrincipalOnly) {
                $hasActivity = LoanPayment::where('loan_id', $loan->id)->exists()
                    || LoanLedger::where('loan_id', $loan->id)
                        ->whereNotNull('entry_type')
                        ->where('entry_type', '!=', 'loan_opening')
                        ->exists();

                $coreChanged = abs((float) $validated['principal_amount'] - (float) $loan->principal_amount) > 0.001
                    || abs((float) $validated['annual_interest_rate'] - (float) $loan->annual_interest_rate) > 0.0001
                    || ($request->filled('rate_period') && $request->input('rate_period') !== ($loan->rate_period ?: 'annual'))
                    || $validated['interest_type'] !== $loan->interest_type
                    || abs($durationVal - (float) ($loan->loan_duration_value ?? 0)) > 0.001
                    || $durationUnit !== $loan->loan_duration_unit
                    || Carbon::parse($validated['start_date'])->toDateString() !== optional($loan->start_date)->toDateString();

                if ($hasActivity && $coreChanged) {
                    DB::rollBack();
                    return response()->json([
                        'status' => 'error',
                        'message' => 'This loan already has payments or accruals. Use Top-Up, Rate Change, or Renewal to change core loan terms. / এই লোনে ইতিমধ্যেই কিস্তি বা সুদ যুক্ত হয়েছে। মূল শর্ত বদলাতে টপ-আপ, রেট পরিবর্তন বা রিনিউ ব্যবহার করুন।',
                    ], 422);
                }
            }

            $ratePeriod = $request->filled('rate_period') ? $request->input('rate_period') : ($loan->rate_period ?: 'annual');
            $dueDay = $request->filled('due_day') ? max(1, min(31, (int) $request->input('due_day'))) : $loan->due_day;
            $accrualTrigger = $request->filled('accrual_trigger') ? $request->input('accrual_trigger') : ($loan->accrual_trigger ?: 'manual_review');

            $loan->update([
                'depot_id' => (int) $validated['depot_id'],
                'lender_name' => $validated['lender_name'],
                'lender_phone' => $validated['lender_phone'] ?? $loan->lender_phone,
                'lender_type' => $effectiveLenderType,
                'principal_amount' => round((float) $validated['principal_amount'], 2),
                'annual_interest_rate' => (float) $validated['annual_interest_rate'],
                'rate_period' => $ratePeriod,
                'interest_type' => $validated['interest_type'],
                'loan_duration_value' => $durationVal,
                'loan_duration_unit' => $durationUnit,
                'due_day' => $dueDay,
                'accrual_trigger' => $accrualTrigger,
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'] ?? $loan->end_date,
                'note' => $validated['note'] ?? $loan->note,
                'status' => $validated['status'] ?? $loan->status,
            ]);

            $principal = round((float) $validated['principal_amount'], 2);

            if ($isPrincipalOnly) {
                $ledger = LoanLedger::where('loan_id', $id)
                    ->where(function ($q) {
                        $q->where('entry_type', 'loan_opening')->orWhereNull('payment_id');
                    })
                    ->orderBy('id', 'asc')
                    ->first();

                if ($ledger) {
                    $ledger->update([
                        'depot_id' => (int) $validated['depot_id'],
                        'date' => $validated['start_date'],
                        'debit' => $principal,
                        'credit' => 0,
                        'entry_type' => 'loan_opening',
                        'principal_delta' => $principal,
                        'interest_delta' => 0,
                        'charge_delta' => 0,
                    ]);
                }

                $hasActivity = LoanPayment::where('loan_id', $loan->id)->exists()
                    || LoanLedger::where('loan_id', $loan->id)
                        ->whereNotNull('entry_type')
                        ->where('entry_type', '!=', 'loan_opening')
                        ->exists();

                if (!$hasActivity) {
                    app(LoanScheduleService::class)->persistSchedule($loan, [
                        'lender_type' => $loan->lender_type,
                        'interest_type' => $loan->interest_type,
                        'principal_amount' => $principal,
                        'annual_interest_rate' => (float) $loan->annual_interest_rate,
                        'rate_period' => $ratePeriod,
                        'loan_duration_value' => $loan->loan_duration_value,
                        'loan_duration_unit' => $loan->loan_duration_unit,
                        'start_date' => $validated['start_date'],
                        'due_day' => $dueDay,
                    ], true);
                }
            } else {
                // Legacy 'legacy_total' branch — preserved unchanged so existing live balances never shift
                $years = match ($durationUnit) {
                    'years'  => $durationVal,
                    'months' => $durationVal / 12,
                    'days'   => $durationVal / 365,
                    default  => 0,
                };

                $interest = $effectiveLenderType === 'private_investor'
                    ? 0.0
                    : $loan->calculateInterest(
                        $principal,
                        (float) $validated['annual_interest_rate'],
                        $years,
                        $validated['interest_type']
                    );
                $newTotal = round($principal + $interest, 2);

                $ledger = LoanLedger::where('loan_id', $id)->whereNull('payment_id')->orderBy('id', 'asc')->first();
                if ($ledger) {
                    $ledger->update([
                        'depot_id' => (int) $validated['depot_id'],
                        'date'     => $validated['start_date'],
                        'debit'    => $newTotal,
                        'credit'   => 0,
                    ]);
                } else {
                    $openingRef = $this->generateUniqueReference(
                        (int) $validated['depot_id'],
                        new LoanLedger(),
                        'reference_no',
                        'LP'
                    );

                    LoanLedger::create([
                        'loan_id'      => $id,
                        'depot_id'     => (int) $validated['depot_id'],
                        'reference_no' => $openingRef,
                        'date'         => $validated['start_date'],
                        'debit'        => $newTotal,
                        'credit'       => 0,
                    ]);
                }
            }

            $loan->updateStatusAutomatically();

            DB::commit();

            return response()->json(['status' => 'success', 'message' => 'Loan updated successfully']);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Loan Update Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to update loan. Please try again.'], 500);
        }
    }

    // ==================== DESTROY ====================
    public function loanDestroy($id)
    {
        $user = auth()->user();

        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        try {
            DB::beginTransaction();

            LoanLedger::where('loan_id', $id)->delete();
            LoanPayment::where('loan_id', $id)->delete();
            $loan->delete();

            DB::commit();
            return response()->json(['message' => 'Loan deleted successfully!']);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Loan Destroy Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Delete failed: ' . $e->getMessage()], 500);
        }
    }

    // ==================== SHOW ====================
    public function loanShow($id)
    {
        $loan = Loan::with(['depot', 'ledgers', 'payments', 'schedules'])->findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $scopedLedgers = $loan->ledgers->where('depot_id', $loan->depot_id)->values();
        $scopedPayments = $loan->payments->where('depot_id', $loan->depot_id)->values();
        $scopedSchedules = $loan->schedules
            ->where('depot_id', $loan->depot_id)
            ->sortBy('installment_no')
            ->values();

        $loan->setRelation('ledgers', $scopedLedgers);
        $loan->setRelation('payments', $scopedPayments);
        $loan->setRelation('schedules', $scopedSchedules);

        $breakdown = app(LoanScheduleService::class)->getLoanBreakdown($loan, $scopedLedgers, $scopedPayments, $scopedSchedules);
        foreach ($breakdown as $k => $v) {
            $loan->{$k} = $v;
        }
        return response()->json($loan);
    }

    // ==================== STORE PAYMENT ====================
    public function storePayment(Request $request)
    {
        $user = auth()->user();

        $validated = $request->validate([
            'loan_id'        => 'required|integer|exists:loans,id',
            'depot_id'       => 'required|integer|exists:depots,id',
            'principal_paid' => 'required|numeric|min:0|max:99999999.99',
            'interest_paid'  => 'required|numeric|min:0|max:99999999.99',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|in:cash,bank,cheque,card,mobile_bank,online,other',
            'note'           => 'nullable|string|max:1000',
        ]);

        $this->validateDepotAccess((int) $validated['depot_id']);

        try {
            return DB::transaction(function () use ($validated) {
                $loan = Loan::lockForUpdate()->findOrFail($validated['loan_id']);
                $depotId = (int) $validated['depot_id'];

                if ((int) $loan->depot_id !== $depotId) {
                    throw new \DomainException('Loan does not belong to this depot.');
                }
                if ($loan->status === 'inactive') {
                    throw new \DomainException('Cannot record payment for an inactive loan.');
                }

                $principalPaid = round((float) $validated['principal_paid'], 2);
                $interestPaid = round((float) $validated['interest_paid'], 2);
                $totalAmount = round($principalPaid + $interestPaid, 2);
                if ($totalAmount <= 0) {
                    throw new \DomainException('Payment amount must be greater than zero.');
                }

                $totals = $loan->ledgers()
                    ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
                    ->first();
                $currentBalance = (float) ($totals->total_debit ?? 0) - (float) ($totals->total_credit ?? 0);
                if ($totalAmount > $currentBalance + 0.01) {
                    throw new \DomainException("Payment amount ({$totalAmount}) exceeds current balance ({$currentBalance}).");
                }

                $payment = LoanPayment::create([
                    'loan_id'        => $loan->id,
                    'depot_id'       => $depotId,
                    'amount'         => $totalAmount,
                    'principal_paid' => $principalPaid,
                    'interest_paid'  => $interestPaid,
                    'paid_at'        => $validated['paid_at'],
                    'payment_method' => $validated['payment_method'],
                    'note'           => $validated['note'] ?? null,
                ]);

                $referenceNo = $this->generateUniqueReference(
                    $depotId,
                    new LoanLedger(),
                    'reference_no',
                    'LP'
                );

                $ledger = LoanLedger::create([
                    'loan_id'      => $payment->loan_id,
                    'depot_id'     => $payment->depot_id,
                    'payment_id'   => $payment->id,
                    'reference_no' => $referenceNo,
                    'date'         => $payment->paid_at,
                    'debit'        => 0,
                    'credit'       => $totalAmount,
                ]);

                app(\App\Services\AccountingVoucherService::class)->syncLoanPaymentFromPayment(
                    $payment,
                    $ledger,
                    request()->only([
                        'payment_method',
                        'payment_channel',
                        'bank_name',
                        'cheque_no',
                        'cheque_date',
                        'cheque_status',
                        'transaction_ref',
                        'handled_by_employee_id',
                        'handled_by_user_id',
                    ])
                );

                if ($loan->accrual_mode === 'principal_only') {
                    app(LoanLifecycleService::class)->recalculateScheduleAllocations($loan);
                    $freshDue = (float) LoanLedger::where('loan_id', $loan->id)
                        ->where('depot_id', $loan->depot_id)
                        ->selectRaw('COALESCE(SUM(debit), 0) - COALESCE(SUM(credit), 0) as due')
                        ->value('due');
                    if ($loan->closure_type === 'paid_off' && $freshDue > 0.01) {
                        $loan->update(['status' => 'active', 'closed_at' => null, 'closure_type' => null]);
                    } elseif ($freshDue <= 0.01 && $loan->status === 'active') {
                        $loan->update(['status' => 'completed', 'closed_at' => now()->toDateString(), 'closure_type' => 'paid_off']);
                    }
                } else {
                    $loan->updateStatusAutomatically();
                }

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment posted successfully',
                    'data'    => $payment,
                    'reference_no' => $referenceNo,
                ]);
            });
        } catch (\DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            Log::error('Store Payment Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to save payment. Please try again.'], 500);
        }
    }

    // ==================== UPDATE PAYMENT ====================
    public function updatePayment(Request $request, $id)
    {
        $user = auth()->user();

        $validated = $request->validate([
            'principal_paid' => 'required|numeric|min:0|max:99999999.99',
            'interest_paid'  => 'required|numeric|min:0|max:99999999.99',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|in:cash,bank,cheque,card,mobile_bank,online,other',
            'note'           => 'nullable|string|max:1000',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $payment = LoanPayment::lockForUpdate()->findOrFail($id);
                $this->validateDepotAccess($payment->depot_id);

                if (strtolower(trim((string) $payment->payment_method)) === 'interest_increase') {
                    throw new \DomainException('System-generated interest accrual entries cannot be modified as repayments.');
                }

                $loan = Loan::lockForUpdate()->findOrFail($payment->loan_id);
                $principalPaid = round((float) $validated['principal_paid'], 2);
                $interestPaid = round((float) $validated['interest_paid'], 2);
                $totalAmount = round($principalPaid + $interestPaid, 2);
                if ($totalAmount <= 0) {
                    throw new \DomainException('Payment amount must be greater than zero.');
                }

                $previousCredit = (float) $payment->amount;
                $totals = $loan->ledgers()
                    ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
                    ->first();
                $currentBalance = (float) ($totals->total_debit ?? 0) - (float) ($totals->total_credit ?? 0);
                $effectiveBalance = $currentBalance + $previousCredit;
                if ($totalAmount > $effectiveBalance + 0.01) {
                    throw new \DomainException("Updated payment amount ({$totalAmount}) exceeds available balance ({$effectiveBalance}).");
                }

                $payment->update([
                    'amount'         => $totalAmount,
                    'principal_paid' => $principalPaid,
                    'interest_paid'  => $interestPaid,
                    'paid_at'        => $validated['paid_at'],
                    'payment_method' => $validated['payment_method'],
                    'note'           => $validated['note'] ?? null,
                ]);

                $ledger = LoanLedger::where('payment_id', $payment->id)
                    ->where('depot_id', $payment->depot_id)
                    ->first();

                if ($ledger) {
                    $ledger->update([
                        'loan_id'    => $payment->loan_id,
                        'depot_id'   => $payment->depot_id,
                        'date'       => $payment->paid_at,
                        'debit'      => 0,
                        'credit'     => $totalAmount,
                    ]);
                } else {
                    $referenceNo = $this->generateUniqueReference(
                        $payment->depot_id,
                        new LoanLedger(),
                        'reference_no',
                        'LP'
                    );

                    $ledger = LoanLedger::create([
                        'loan_id'      => $payment->loan_id,
                        'depot_id'     => $payment->depot_id,
                        'payment_id'   => $payment->id,
                        'reference_no' => $referenceNo,
                        'date'         => $payment->paid_at,
                        'debit'        => 0,
                        'credit'       => $totalAmount,
                    ]);
                }

                if ($ledger && ($payment->daily_transaction_id || request()->hasAny(['payment_channel', 'bank_name', 'cheque_no', 'cheque_date', 'cheque_status', 'transaction_ref']))) {
                    app(\App\Services\AccountingVoucherService::class)->syncLoanPaymentFromPayment(
                        $payment->fresh(),
                        $ledger->fresh(),
                        request()->only([
                            'payment_method',
                            'payment_channel',
                            'bank_name',
                            'cheque_no',
                            'cheque_date',
                            'cheque_status',
                            'transaction_ref',
                            'handled_by_employee_id',
                            'handled_by_user_id',
                        ])
                    );
                }

                if ($loan->accrual_mode === 'principal_only') {
                    app(LoanLifecycleService::class)->recalculateScheduleAllocations($loan);
                    $freshDue = (float) LoanLedger::where('loan_id', $loan->id)
                        ->where('depot_id', $loan->depot_id)
                        ->selectRaw('COALESCE(SUM(debit), 0) - COALESCE(SUM(credit), 0) as due')
                        ->value('due');
                    if ($loan->closure_type === 'paid_off' && $freshDue > 0.01) {
                        $loan->update(['status' => 'active', 'closed_at' => null, 'closure_type' => null]);
                    } elseif ($freshDue <= 0.01 && $loan->status === 'active') {
                        $loan->update(['status' => 'completed', 'closed_at' => now()->toDateString(), 'closure_type' => 'paid_off']);
                    }
                } else {
                    $loan->updateStatusAutomatically();
                }

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment updated successfully',
                    'data'    => $payment,
                ]);
            });
        } catch (\DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('Update Payment Error: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to update payment. Please try again.',
            ], 500);
        }
    }

    // ==================== DESTROY PAYMENT ====================
    public function destroyLedger($id, Request $request)
    {
        $user = auth()->user();

        return DB::transaction(function () use ($id, $request) {
            $ledger = LoanLedger::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($ledger->depot_id);

            $protectedTypes = ['loan_opening', 'top_up', 'renewal_close', 'settlement_fee', 'interest_rebate'];
            if (!empty($ledger->entry_type) && in_array($ledger->entry_type, $protectedTypes, true)) {
                return response()->json([
                    'message' => "Protected loan entry ({$ledger->entry_type}) cannot be deleted directly.",
                ], 422);
            }

            if ($ledger->payment_id === null) {
                if (in_array($ledger->entry_type, ['interest_increase', 'bank_charge'], true)) {
                    $parentLoan = Loan::lockForUpdate()->find($ledger->loan_id);
                    $ledger->delete();
                    if ($parentLoan && $parentLoan->accrual_mode === 'principal_only') {
                        app(LoanLifecycleService::class)->recalculateScheduleAllocations($parentLoan);
                    }
                    return response()->json(['message' => 'Accrual/charge entry deleted successfully']);
                }
                return response()->json([
                    'message' => 'Opening loan principal entry cannot be deleted directly. Delete the loan instead if needed.',
                ], 422);
            }

            $loanId = $request->query('loan_id');
            $depotId = $request->query('depot_id');
            $paymentId = $request->query('payment_id');

            if ($loanId && (int) $ledger->loan_id !== (int) $loanId) {
                return response()->json(['message' => 'Loan ID mismatch.'], 400);
            }
            if ($depotId && (int) $ledger->depot_id !== (int) $depotId) {
                return response()->json(['message' => 'Depot ID mismatch.'], 400);
            }
            if ($paymentId && (int) $ledger->payment_id !== (int) $paymentId) {
                return response()->json(['message' => 'Payment ID mismatch.'], 400);
            }

            $payment = LoanPayment::where('id', $ledger->payment_id)
                ->where('depot_id', $ledger->depot_id)
                ->lockForUpdate()
                ->first();

            $parentLoanId = $ledger->loan_id;
            $parentDepotId = $ledger->depot_id;

            try {
                app(\App\Services\AccountingVoucherService::class)->deleteLinkedLoanPayment(null, $payment, $ledger);
            } catch (\DomainException $e) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            $parentLoan = Loan::find($parentLoanId);
            if ($parentLoan && $parentLoan->accrual_mode === 'principal_only') {
                app(LoanLifecycleService::class)->recalculateScheduleAllocations($parentLoan);
                $freshDue = (float) LoanLedger::where('loan_id', $parentLoan->id)
                    ->where('depot_id', $parentDepotId)
                    ->selectRaw('COALESCE(SUM(debit), 0) - COALESCE(SUM(credit), 0) as due')
                    ->value('due');
                if ($parentLoan->closure_type === 'paid_off' && $freshDue > 0.01) {
                    $parentLoan->update(['status' => 'active', 'closed_at' => null, 'closure_type' => null]);
                }
            }

            return response()->json(['message' => 'Ledger entry and payment deleted successfully']);
        });
    }

    // ==================== LEDGER SHOW ====================
    public function ledgerShow(Request $request)
    {
        try {
            $request->validate([
                'loan_id'    => 'required|exists:loans,id',
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
            ]);

            $loan = Loan::with('depot')->findOrFail($request->loan_id);
            $this->validateDepotAccess($loan->depot_id);

            if ($this->isSuperAdminUser() && $request->has('depot_id') && !empty($request->depot_id)) {
                $this->validateDepotAccess($request->depot_id);
                if ((int) $loan->depot_id !== (int) $request->depot_id) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Loan does not belong to selected depot',
                    ], 403);
                }
            }

            $openingBalance = LoanLedger::where('loan_id', $request->loan_id)
                ->where('depot_id', $loan->depot_id)
                ->where('date', '<', $request->start_date)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->value('balance') ?? 0;

            $ledgers = LoanLedger::with('payment')
                ->where('loan_id', $request->loan_id)
                ->where('depot_id', $loan->depot_id)
                ->whereBetween('date', [$request->start_date, $request->end_date])
                ->orderBy('date', 'asc')
                ->orderBy('id', 'asc')
                ->get();

            $scheduleService = app(LoanScheduleService::class);
            $ledgerData = $ledgers->map(function ($ledger) use ($scheduleService) {
                if ($ledger->payment) {
                    $ledger->payment_method = $ledger->payment->payment_method;
                    $ledger->note           = $ledger->payment->note;
                    $ledger->principal_paid = $ledger->payment->principal_paid;
                    $ledger->interest_paid  = $ledger->payment->interest_paid;
                    $ledger->charge_paid    = $ledger->payment->charge_paid ?? 0;
                } else {
                    $ledger->payment_method = null;
                    $ledger->note           = null;
                    $ledger->principal_paid = 0;
                    $ledger->interest_paid  = 0;
                    $ledger->charge_paid    = 0;
                }
                $inferred = $scheduleService->inferLegacyLedgerMeta($ledger, $ledger->payment);
                $ledger->entry_type_display = $inferred['entry_type_display'];
                $ledger->entry_label_en     = $inferred['entry_label_en'];
                $ledger->entry_label_bn     = $inferred['entry_label_bn'];
                return $ledger;
            });

            $allLoanLedgers = LoanLedger::where('loan_id', $loan->id)->where('depot_id', $loan->depot_id)->get();
            $allLoanPayments = LoanPayment::where('loan_id', $loan->id)->where('depot_id', $loan->depot_id)->get();
            $allLoanSchedules = $loan->schedules()->where('depot_id', $loan->depot_id)->get();
            $breakdownSummary = $scheduleService->getLoanBreakdown($loan, $allLoanLedgers, $allLoanPayments, $allLoanSchedules);

            $displayOpening = \App\Support\BalanceSignFormatter::normalizeFromRaw('loan', (float) $openingBalance, 'debit-credit');

            return response()->json([
                'status'                  => 'success',
                'opening_balance'         => (float) $openingBalance,
                'display_opening_balance' => $displayOpening,
                'balance_meta'            => \App\Support\BalanceSignFormatter::describe('loan', $displayOpening),
                'breakdown_summary'       => $breakdownSummary,
                'ledger_data'             => $ledgerData,
                'meta'                    => [
                    'loan' => $loan->only(['id', 'loan_code', 'lender_name', 'lender_phone', 'annual_interest_rate', 'rate_period', 'accrual_mode', 'loan_duration_value', 'loan_duration_unit', 'note', 'lender_type', 'principal_amount', 'start_date', 'end_date']),
                    'period' => $request->start_date . ' to ' . $request->end_date,
                ],
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            Log::error('Loan Ledger Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Server error: ' . $e->getMessage(),
            ], 500);
        }
    }

    // ==================== SHOW PAYMENT DETAILS ====================
    public function showPaymentDetails($id)
    {
        $payment = LoanPayment::with('loan')->findOrFail($id);
        $this->validateDepotAccess($payment->depot_id);
        return response()->json($payment);
    }

    // ==================== SINGLE INTEREST GENERATION ====================
    public function generatePrivateInvestorLoanInterest($loanId)
    {
        $user = auth()->user();

        return DB::transaction(function () use ($loanId) {
            $loan = Loan::lockForUpdate()->findOrFail($loanId);
            $this->validateDepotAccess($loan->depot_id);

            if ($loan->lender_type !== 'private_investor' || $loan->status !== 'active') {
                return response()->json(['message' => 'Interest generation only allowed for active private investors'], 400);
            }

            $now = Carbon::now('Asia/Dhaka');
            $yearMonth = $now->format('Y-m');

            if ($loan->accrual_mode === 'principal_only') {
                $entry = app(LoanLifecycleService::class)->accrueMonthInterest(
                    $loan,
                    $yearMonth,
                    $now->toDateString(),
                    'Generated monthly interest',
                    (int) auth()->id()
                );

                if (!$entry) {
                    return response()->json([
                        'message' => 'Interest for ' . $now->format('F Y') . ' has already been generated for this loan.',
                    ], 422);
                }

                return response()->json([
                    'message' => 'Interest generated successfully',
                    'interest_amount' => (float) $entry->debit,
                    'ledger_id' => $entry->id,
                    'reference_no' => $entry->reference_no,
                    'accrual_mode' => 'principal_only',
                ]);
            }

            $monthStart = $now->copy()->startOfMonth()->toDateString();
            $monthEnd = $now->copy()->endOfMonth()->toDateString();
            $alreadyGenerated = LoanPayment::where('loan_id', $loan->id)
                ->where('payment_method', 'interest_increase')
                ->whereBetween('paid_at', [$monthStart, $monthEnd])
                ->exists();

            if ($alreadyGenerated) {
                return response()->json([
                    'message' => 'Interest for ' . $now->format('F Y') . ' has already been generated for this loan.',
                ], 422);
            }

            $years = 1 / 12;
            $interestAmount = $loan->calculateInterest(
                $loan->principal_amount,
                $loan->annual_interest_rate,
                $years,
                $loan->interest_type
            );

            $payment = LoanPayment::create([
                'loan_id'        => $loan->id,
                'depot_id'       => $loan->depot_id,
                'amount'         => $interestAmount,
                'principal_paid' => 0,
                'interest_paid'  => 0,
                'paid_at'        => now()->toDateString(),
                'payment_method' => 'interest_increase',
                'note'           => "Generated monthly interest",
            ]);

            $referenceNo = $this->generateUniqueReference(
                $loan->depot_id,
                new LoanLedger(),
                'reference_no',
                'I'
            );

            LoanLedger::create([
                'loan_id'      => $loan->id,
                'depot_id'     => $loan->depot_id,
                'payment_id'   => $payment->id,
                'reference_no' => $referenceNo,
                'date'         => now()->toDateString(),
                'debit'        => $interestAmount,
                'credit'       => 0,
            ]);

            $loan->updateStatusAutomatically();

            return response()->json([
                'message' => 'Interest generated successfully',
                'interest_amount' => $interestAmount,
                'payment_id' => $payment->id,
                'reference_no' => $referenceNo,
            ]);
        });
    }

    // ==================== BULK INTEREST GENERATION ====================
    public function generateAllPrivateInvestorLoanInterest(Request $request)
    {
        $user = auth()->user();

        $depotId = $request->input('depot_id');

        $query = Loan::where('lender_type', 'private_investor')
            ->where('status', 'active');

        if ($this->isSuperAdminUser($user)) {
            if ($depotId && $depotId !== 'all') {
                $this->validateDepotAccess($depotId);
                $query->where('depot_id', (int) $depotId);
            }
        } else {
            $this->filterByDepot($query);
        }

        $loans = $query->get();

        if ($loans->isEmpty()) {
            return response()->json(['message' => 'No active private investor loans found for the selection'], 404);
        }

        return DB::transaction(function () use ($loans) {
            $now = Carbon::now('Asia/Dhaka');
            $yearMonth = $now->format('Y-m');
            $generatedCount = 0;
            $skippedCount = 0;
            $totalInterestAmount = 0;
            $referenceNos = [];
            $lifecycle = app(LoanLifecycleService::class);

            foreach ($loans as $loan) {
                $lockedLoan = Loan::lockForUpdate()->find($loan->id);
                if (!$lockedLoan || $lockedLoan->status !== 'active') {
                    $skippedCount++;
                    continue;
                }

                if ($lockedLoan->accrual_mode === 'principal_only') {
                    $entry = $lifecycle->accrueMonthInterest(
                        $lockedLoan,
                        $yearMonth,
                        $now->toDateString(),
                        'Bulk generated interest',
                        (int) auth()->id()
                    );

                    if (!$entry) {
                        $skippedCount++;
                        continue;
                    }

                    $generatedCount++;
                    $totalInterestAmount += (float) $entry->debit;
                    $referenceNos[] = $entry->reference_no;
                    continue;
                }

                $alreadyGenerated = LoanPayment::where('loan_id', $lockedLoan->id)
                    ->where('payment_method', 'interest_increase')
                    ->whereYear('paid_at', $now->year)
                    ->whereMonth('paid_at', $now->month)
                    ->exists();

                if ($alreadyGenerated) {
                    $skippedCount++;
                    continue;
                }

                $years = 1 / 12;
                $interestAmount = $lockedLoan->calculateInterest(
                    $lockedLoan->principal_amount,
                    $lockedLoan->annual_interest_rate,
                    $years,
                    $lockedLoan->interest_type
                );

                $payment = LoanPayment::create([
                    'loan_id'        => $lockedLoan->id,
                    'depot_id'       => $lockedLoan->depot_id,
                    'amount'         => $interestAmount,
                    'principal_paid' => 0,
                    'interest_paid'  => 0,
                    'paid_at'        => $now->toDateString(),
                    'payment_method' => 'interest_increase',
                    'note'           => "Bulk generated interest",
                ]);

                $referenceNo = $this->generateUniqueReference(
                    $lockedLoan->depot_id,
                    new LoanLedger(),
                    'reference_no',
                    'LI'
                );

                LoanLedger::create([
                    'loan_id'      => $lockedLoan->id,
                    'depot_id'     => $lockedLoan->depot_id,
                    'payment_id'   => $payment->id,
                    'reference_no' => $referenceNo,
                    'date'         => $now->toDateString(),
                    'debit'        => $interestAmount,
                    'credit'       => 0,
                ]);

                $lockedLoan->updateStatusAutomatically();

                $generatedCount++;
                $totalInterestAmount += $interestAmount;
                $referenceNos[] = $referenceNo;
            }

            $msg = "Interest generated for {$generatedCount} loans.";
            if ($skippedCount > 0) {
                $msg .= " {$skippedCount} skipped (already generated for {$now->format('F Y')}).";
            }

            return response()->json([
                'message' => $msg,
                'generated_count' => $generatedCount,
                'skipped_count' => $skippedCount,
                'total_interest_added' => $totalInterestAmount,
                'reference_nos' => $referenceNos,
            ]);
        });
    }

    // ==================== PHASE 2 LIFECYCLE ENDPOINTS ====================

    public function accrueMonth(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'year_month' => 'required|date_format:Y-m',
            'date' => 'nullable|date',
            'note' => 'nullable|string|max:500',
        ]);

        try {
            $entry = DB::transaction(fn () => app(LoanLifecycleService::class)->accrueMonthInterest(
                $loan,
                $validated['year_month'],
                $validated['date'] ?? null,
                $validated['note'] ?? null,
                (int) auth()->id()
            ));

            if (!$entry) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Interest for this month is already accrued or this loan is not eligible.',
                ], 422);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Monthly interest accrued successfully.',
                'data' => $entry,
            ], 201);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function addCharge(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01|max:99999999.99',
            'date' => 'required|date',
            'charge_type' => 'nullable|string|max:100',
            'note' => 'nullable|string|max:500',
        ]);

        try {
            $entry = app(LoanLifecycleService::class)->addBankCharge($loan, $validated, (int) auth()->id());
            return response()->json([
                'status' => 'success',
                'message' => 'Bank charge recorded successfully.',
                'data' => $entry,
            ], 201);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function topUp(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'top_up_amount' => 'required|numeric|min:0.01|max:99999999.99',
            'effective_date' => 'required|date',
            'charge_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'new_duration_value' => 'nullable|numeric|min:1|max:9999',
            'new_duration_unit' => 'nullable|in:days,months,years',
            'new_end_date' => 'nullable|date',
            'payment_method' => 'nullable|string|max:40',
            'payment_channel' => 'nullable|string|max:30',
            'bank_name' => 'nullable|string|max:120',
            'transaction_ref' => 'nullable|string|max:120',
            'reason' => 'nullable|string|max:1000',
        ]);

        try {
            $res = app(LoanLifecycleService::class)->topUpLoan($loan, $validated, (int) auth()->id());
            return response()->json([
                'status' => 'success',
                'message' => 'Loan topped up successfully.',
                'data' => $res,
            ]);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function renew(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'new_principal_amount' => 'required|numeric|min:0.01|max:99999999.99',
            'annual_interest_rate' => 'required|numeric|min:0|max:99.999',
            'rate_period' => 'nullable|in:annual,monthly',
            'interest_type' => 'required|in:flat,reducing',
            'loan_duration_value' => 'nullable|numeric|min:0|max:9999',
            'loan_duration_unit' => 'required|in:days,months,years',
            'effective_date' => 'required|date',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'due_day' => 'nullable|integer|min:1|max:31',
            'accrual_trigger' => 'nullable|in:auto_on_due_day,manual_review',
            'extra_cash_disbursed' => 'nullable|numeric|min:0|max:99999999.99',
            'charge_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'payment_method' => 'nullable|string|max:40',
            'payment_channel' => 'nullable|string|max:30',
            'bank_name' => 'nullable|string|max:120',
            'transaction_ref' => 'nullable|string|max:120',
            'renewal_note' => 'nullable|string|max:1000',
        ]);

        try {
            $res = app(LoanLifecycleService::class)->renewLoan($loan, $validated, (int) auth()->id());
            return response()->json([
                'status' => 'success',
                'message' => 'Loan renewed successfully.',
                'data' => $res,
            ]);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function rateChange(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'new_rate' => 'required|numeric|min:0|max:99.999',
            'new_rate_period' => 'nullable|in:annual,monthly',
            'effective_from_month' => 'required|date_format:Y-m',
            'reason' => 'nullable|string|max:1000',
        ]);

        try {
            $res = app(LoanLifecycleService::class)->changeRate($loan, $validated, (int) auth()->id());
            return response()->json([
                'status' => 'success',
                'message' => 'Interest rate updated successfully.',
                'data' => $res,
            ]);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function settle(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $validated = $request->validate([
            'effective_date' => 'required|date',
            'settlement_rebate' => 'nullable|numeric|min:0|max:99999999.99',
            'settlement_fee' => 'nullable|numeric|min:0|max:99999999.99',
            'accrue_current_month' => 'nullable|boolean',
            'payment_method' => 'nullable|string|max:40',
            'payment_channel' => 'nullable|string|max:30',
            'bank_name' => 'nullable|string|max:120',
            'transaction_ref' => 'nullable|string|max:120',
            'reason' => 'nullable|string|max:1000',
        ]);

        try {
            $res = app(LoanLifecycleService::class)->settleLoan($loan, $validated, (int) auth()->id());
            return response()->json([
                'status' => 'success',
                'message' => 'Loan early-settled successfully.',
                'data' => $res,
            ]);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function loanHistory($id)
    {
        $loan = Loan::with([
            'rateHistories.changedBy:id,name',
            'modifications.createdBy:id,name',
            'modifications.relatedLoan:id,loan_code,lender_name',
        ])->findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        return response()->json([
            'status' => 'success',
            'rate_histories' => $loan->rateHistories->sortByDesc('effective_from_month')->values(),
            'modifications' => $loan->modifications->sortByDesc('effective_date')->values(),
        ]);
    }

    // ==================== PHASE 2 LOAN PDF REPORTS ====================

    public function schedulePdf(Request $request, $id)
    {
        $loan = Loan::with(['depot', 'ledgers', 'payments', 'schedules', 'parentLoan'])->findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $includeSuperseded = $request->boolean('include_superseded', false);
        $scheduleService = app(LoanScheduleService::class);

        $scopedLedgers = $loan->ledgers->where('depot_id', $loan->depot_id)->values();
        $scopedPayments = $loan->payments->where('depot_id', $loan->depot_id)->values();
        $allSchedules = $loan->schedules
            ->where('depot_id', $loan->depot_id)
            ->sortBy('installment_no')
            ->values();

        $breakdown = $scheduleService->getLoanBreakdown($loan, $scopedLedgers, $scopedPayments, $allSchedules);
        $loanCodeDisplay = $breakdown['loan_code_display'] ?? $scheduleService->loanCodeDisplay($loan);

        $supersededCount = $allSchedules->where('status', 'superseded')->count();
        $visibleSchedules = $includeSuperseded
            ? $allSchedules
            : $allSchedules->where('status', '!=', 'superseded')->values();

        $isLegacy = ($loan->accrual_mode === 'legacy_total' || empty($loan->accrual_mode));
        $openingTopUp = $isLegacy
            ? (float) $loan->principal_amount
            : (float) $scopedLedgers->filter(fn($lg) => in_array($lg->entry_type, ['loan_opening', 'top_up'], true))->sum('principal_delta');
        if ($openingTopUp <= 0) {
            $openingTopUp = (float) $loan->principal_amount;
        }

        $totalExpectedInterest = (float) $allSchedules
            ->where('status', '!=', 'superseded')
            ->sum('expected_interest');

        $parentLoanCode = $loan->parentLoan
            ? $scheduleService->loanCodeDisplay($loan->parentLoan)
            : null;

        return \App\Support\PdfGenerator::stream(
            'pdf.loan_schedule',
            [
                'depot' => $loan->depot,
                'loan' => $loan,
                'loanCodeDisplay' => $loanCodeDisplay,
                'parentLoanCode' => $parentLoanCode,
                'openingTopUp' => round($openingTopUp, 2),
                'totalExpectedInterest' => round($totalExpectedInterest, 2),
                'totalPaid' => (float) ($breakdown['total_paid_amount'] ?? 0),
                'displayBalance' => (float) ($breakdown['display_balance'] ?? 0),
                'schedules' => $visibleSchedules->toArray(),
                'supersededCount' => $supersededCount,
                'includeSuperseded' => $includeSuperseded,
            ],
            'Loan_Schedule_' . $loanCodeDisplay . '_' . date('Ymd') . '.pdf',
            'A4',
            'L',
            ['top' => 26, 'right' => 8, 'bottom' => 20, 'left' => 8, 'header' => 6, 'footer' => 6],
            $loan->depot?->name ?? 'Company',
            0.06
        );
    }

    public function closureCertificatePdf(Request $request, $id)
    {
        $loan = Loan::with(['depot', 'ledgers', 'payments', 'modifications.relatedLoan'])->findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        if ($loan->status !== 'completed') {
            return response()->json([
                'status' => 'error',
                'message' => 'Closure certificate is only available for completed/closed loans. / নিষ্পত্তি সনদপত্র শুধুমাত্র সম্পন্ন বা বন্ধ লোনের জন্য পাওয়া যায়।',
            ], 422);
        }

        $scheduleService = app(LoanScheduleService::class);
        $scopedLedgers = $loan->ledgers->where('depot_id', $loan->depot_id)->values();
        $scopedPayments = $loan->payments->where('depot_id', $loan->depot_id)->values();
        $loanCodeDisplay = $scheduleService->loanCodeDisplay($loan);
        $certNo = 'CERT-' . $loanCodeDisplay;

        $isLegacy = ($loan->accrual_mode === 'legacy_total' || empty($loan->accrual_mode));
        $openingTopUp = $isLegacy
            ? (float) $loan->principal_amount
            : (float) $scopedLedgers->filter(fn($lg) => in_array($lg->entry_type, ['loan_opening', 'top_up'], true))->sum('principal_delta');
        if ($openingTopUp <= 0) {
            $openingTopUp = (float) $loan->principal_amount;
        }

        $realPayments = $scopedPayments->filter(fn($p) => strtolower((string) $p->payment_method) !== 'interest_increase');
        $totalPrincipalPaid = (float) $realPayments->sum('principal_paid');
        $totalInterestPaid = (float) $realPayments->sum('interest_paid');
        $totalChargesPaid = (float) $realPayments->sum('charge_paid');
        $settlementFee = (float) ($loan->settlement_fee ?? 0);
        $settlementRebate = (float) ($loan->settlement_rebate ?? 0);

        $renewalMod = $loan->modifications
            ->where('depot_id', $loan->depot_id)
            ->first(fn($m) => in_array($m->action_type, ['renew', 'renewal'], true));
        $childLoan = $renewalMod?->relatedLoan;
        $childLoanCode = $childLoan ? $scheduleService->loanCodeDisplay($childLoan) : null;
        $renewalRolloverAmount = (float) $scopedLedgers
            ->where('entry_type', 'renewal_close')
            ->sum('credit');

        $closedDate = $loan->closed_at
            ?: ($scopedLedgers->max('date') ?? now()->toDateString());

        return \App\Support\PdfGenerator::stream(
            'pdf.loan_closure_certificate',
            [
                'depot' => $loan->depot,
                'loan' => $loan,
                'loanCodeDisplay' => $loanCodeDisplay,
                'certNo' => $certNo,
                'closedDate' => $closedDate,
                'openingTopUp' => round($openingTopUp, 2),
                'totalPrincipalPaid' => round($totalPrincipalPaid, 2),
                'totalInterestPaid' => round($totalInterestPaid, 2),
                'totalChargesAndFees' => round($totalChargesPaid + $settlementFee, 2),
                'settlementRebate' => round($settlementRebate, 2),
                'childLoanCode' => $childLoanCode,
                'renewalRolloverAmount' => round($renewalRolloverAmount, 2),
            ],
            'Loan_Closure_Certificate_' . $loanCodeDisplay . '_' . date('Ymd') . '.pdf',
            'A4',
            'P',
            ['top' => 14, 'right' => 14, 'bottom' => 14, 'left' => 14],
            $loan->depot?->name ?? 'Company',
            0.05
        );
    }
}
