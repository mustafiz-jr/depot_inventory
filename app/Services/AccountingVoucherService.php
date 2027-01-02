<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\CustomerPayment;
use App\Models\DailyTransactionFlow;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
use App\Models\EmployeeSalarySnapshot;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
use App\Models\Sale;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\SupplierPayment;
use App\Models\User;
use App\Traits\ReferenceNumberGenerator;
use Carbon\Carbon;
use DomainException;
use Illuminate\Support\Facades\DB;

class AccountingVoucherService
{
    use ReferenceNumberGenerator;

    public const CORE_METHODS = ['cash', 'bank', 'mobile_bank'];

    public const VALID_CHANNELS_BY_METHOD = [
        'cash' => ['hand_cash'],
        'bank' => ['cheque', 'npsb', 'beftn', 'rtgs', 'online_transfer', 'card', 'bank_deposit'],
        'mobile_bank' => ['bkash', 'nagad', 'rocket', 'upay'],
    ];

    public const DEFAULT_CHANNEL_BY_METHOD = [
        'cash' => 'hand_cash',
        'bank' => 'bank_deposit',
        'mobile_bank' => 'bkash',
    ];

    public const SYSTEM_CATEGORIES = [
        'owner_capital' => [
            'type' => 'income',
            'category' => 'Owner Capital',
            'flow_kind' => 'owner_capital',
            'system_category_key' => 'owner_capital',
        ],
        'owner_drawings' => [
            'type' => 'expense',
            'category' => 'Owner Drawings',
            'flow_kind' => 'owner_drawings',
            'system_category_key' => 'owner_drawings',
        ],
    ];

    public const EMPLOYEE_CASH_TYPES = ['salary pay', 'advance', 'bonus', 'ta da'];
    public const EMPLOYEE_ACCRUAL_TYPES = ['salary generated', 'ta da generated', 'commission generated'];

    public const NON_OPERATIONAL_FLOW_KINDS = [
        'contra',
        'owner_capital',
        'owner_drawings',
        'non_cash_memo',
    ];

    public const LINKED_SOURCE_TYPES = [
        'customer_payment',
        'supplier_payment',
        'employee_payment',
        'loan_payment',
    ];

    /**
     * Normalize incoming payment_method / collection_method / payment_channel into
     * canonical DTF bucket + channel + safe ENUM values for legacy payment tables.
     */
    public function normalizeMethodAndChannel(array $input, bool $isCashMovement = true): array
    {
        $rawMethod = strtolower(trim((string) ($input['payment_method'] ?? $input['collection_method'] ?? 'cash')));
        $rawChannel = strtolower(trim((string) ($input['payment_channel'] ?? '')));

        $bucket = match ($rawMethod) {
            'bank', 'corporate_bank', 'cheque', 'card', 'npsb', 'beftn', 'rtgs', 'online_transfer', 'bank_deposit' => 'bank',
            'mobile_bank', 'online', 'bkash', 'nagad', 'rocket', 'upay' => 'mobile_bank',
            default => 'cash',
        };

        if ($rawChannel === '') {
            if (in_array($rawMethod, ['cheque', 'card', 'npsb', 'beftn', 'rtgs', 'online_transfer', 'bank_deposit'], true)) {
                $rawChannel = $rawMethod;
            } elseif (in_array($rawMethod, ['bkash', 'nagad', 'rocket', 'upay'], true)) {
                $rawChannel = $rawMethod;
            } else {
                $rawChannel = self::DEFAULT_CHANNEL_BY_METHOD[$bucket];
            }
        }

        $allowedChannels = self::VALID_CHANNELS_BY_METHOD[$bucket] ?? ['hand_cash'];
        if (!in_array($rawChannel, $allowedChannels, true)) {
            $rawChannel = self::DEFAULT_CHANNEL_BY_METHOD[$bucket];
        }

        $chequeStatus = null;
        $affectsCash = $isCashMovement;

        if ($rawChannel === 'cheque') {
            $requestedStatus = strtolower(trim((string) ($input['cheque_status'] ?? '')));
            $chequeStatus = in_array($requestedStatus, ['cleared', 'pending', 'bounced'], true)
                ? $requestedStatus
                : 'cleared';
            if (in_array($chequeStatus, ['pending', 'bounced'], true)) {
                $affectsCash = false;
            }
        }

        // Legacy ENUM for customer_payments / supplier_payments:
        // ('cash','bank','cheque','card','discount','gift','other')
        $partyPaymentMethod = match ($rawMethod) {
            'discount', 'gift' => $rawMethod,
            default => match ($bucket) {
                'bank' => match ($rawChannel) {
                    'cheque' => 'cheque',
                    'card' => 'card',
                    default => 'bank',
                },
                'mobile_bank' => 'other',
                default => 'cash',
            },
        };

        // customer_ledgers.collection_method convention: cash | mobile_bank | corporate_bank
        $collectionMethod = match ($bucket) {
            'bank' => 'corporate_bank',
            'mobile_bank' => 'mobile_bank',
            default => 'cash',
        };

        return [
            'payment_method' => $bucket,
            'payment_channel' => $rawChannel,
            'party_payment_method' => $partyPaymentMethod,
            'collection_method' => $collectionMethod,
            'loan_payment_method' => $bucket,
            'bank_name' => $this->cleanNullableString($input['bank_name'] ?? null, 120),
            'cheque_no' => $this->cleanNullableString($input['cheque_no'] ?? null, 80),
            'cheque_date' => !empty($input['cheque_date']) ? Carbon::parse($input['cheque_date'])->toDateString() : null,
            'cheque_status' => $chequeStatus,
            'transaction_ref' => $this->cleanNullableString($input['transaction_ref'] ?? null, 120),
            'affects_cash_balance' => $affectsCash,
        ];
    }

    public function resolveDefaultHandlerUserId(int $depotId, ?int $explicitUserId = null): ?int
    {
        if ($explicitUserId !== null && $explicitUserId > 0) {
            return $explicitUserId;
        }

        $authUser = auth()->user();
        if (
            $authUser
            && (int) $authUser->role_id !== 1
            && (int) $authUser->depot_id === $depotId
        ) {
            return (int) $authUser->id;
        }

        return null;
    }

    public function validateHandlers(int $depotId, ?int $employeeId, ?int $userId): void
    {
        if ($employeeId !== null) {
            $exists = Employee::where('id', $employeeId)
                ->where('depot_id', $depotId)
                ->exists();
            if (!$exists) {
                throw new DomainException('Selected employee does not belong to this depot. / নির্বাচিত কর্মচারী এই ডিপোর নন।');
            }
        }

        if ($userId !== null) {
            $exists = User::where('id', $userId)
                ->where('depot_id', $depotId)
                ->where('role_id', '!=', 1)
                ->exists();
            if (!$exists) {
                throw new DomainException('Selected user does not belong to this depot. / নির্বাচিত ইউজার এই ডিপোর নন।');
            }
        }
    }

    /**
     * Block edits/deletes on customer collections attributed to an employee
     * whose monthly salary snapshot is already paid & locked.
     */
    public function assertCollectorSnapshotUnlocked(int $depotId, ?int $employeeId, string $date): void
    {
        if (!$employeeId) {
            return;
        }

        $yearMonth = Carbon::parse($date)->format('Y-m');
        $isLocked = EmployeeSalarySnapshot::where('depot_id', $depotId)
            ->where('employee_id', $employeeId)
            ->where('year_month', $yearMonth)
            ->where('is_paid_locked', true)
            ->exists();

        if ($isLocked) {
            throw new DomainException(
                "This collection belongs to {$yearMonth}, and the employee's salary sheet is already locked. It cannot be edited or deleted. / " .
                "{$yearMonth} মাসের বেতন ইতিমধ্যেই লক করা হয়েছে, তাই এই কালেকশন পরিবর্তন বা ডিলিট করা যাবে না।"
            );
        }
    }

    /**
     * Compute real cash/bank/mobile_bank balances excluding non-cash memos
     * and pending/bounced cheques.
     */
    public function computeAccountBalances(int $depotId, ?string $asOfDate = null): array
    {
        $depot = DB::table('depots')
            ->where('id', $depotId)
            ->first(['opening_cash_balance', 'opening_bank_balance', 'opening_mobile_bank_balance']);

        $balances = [
            'cash' => (float) ($depot->opening_cash_balance ?? 0),
            'bank' => (float) ($depot->opening_bank_balance ?? 0),
            'mobile_bank' => (float) ($depot->opening_mobile_bank_balance ?? 0),
        ];

        $query = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where('affects_cash_balance', true)
            ->where(function ($q) {
                $q->whereNull('cheque_status')
                    ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->whereIn('payment_method', self::CORE_METHODS);

        if ($asOfDate !== null && $asOfDate !== '') {
            $query->where('date', '<=', Carbon::parse($asOfDate)->toDateString());
        }

        $rows = $query
            ->select('payment_method', 'type', DB::raw('SUM(amount) as total'))
            ->groupBy('payment_method', 'type')
            ->get();

        foreach ($rows as $row) {
            $amt = (float) $row->total;
            $signed = $row->type === 'income' ? $amt : -$amt;
            if (isset($balances[$row->payment_method])) {
                $balances[$row->payment_method] += $signed;
            }
        }

        return [
            'cash' => round($balances['cash'], 2),
            'bank' => round($balances['bank'], 2),
            'mobile_bank' => round($balances['mobile_bank'], 2),
        ];
    }

    /**
     * Live before/after balance & profit impact preview for UI forms.
     * low_balance_warning is advisory only (never hard-blocks submission).
     */
    public function previewImpact(int $depotId, array $payload): array
    {
        $amount = round(max(0, (float) ($payload['amount'] ?? 0)), 2);
        $flowKind = (string) ($payload['flow_kind'] ?? 'standard');
        $date = !empty($payload['date']) ? Carbon::parse($payload['date'])->toDateString() : now()->toDateString();
        $norm = $this->normalizeMethodAndChannel($payload, true);
        $method = $norm['payment_method'];
        $accountBalances = $this->computeAccountBalances($depotId, $date);
        $beforeAccount = $accountBalances[$method] ?? 0.0;

        $isIncome = in_array($flowKind, ['owner_capital', 'linked_customer_collection', 'linked_loan_disbursement'], true)
            || ($flowKind === 'standard' && ($payload['type'] ?? 'expense') === 'income');

        $affectsCash = (bool) $norm['affects_cash_balance'] && $flowKind !== 'non_cash_memo';
        $delta = $affectsCash ? ($isIncome ? $amount : -$amount) : 0.0;
        $afterAccount = round($beforeAccount + $delta, 2);

        $affectsProfit = $flowKind === 'standard' && !$isIncome;
        $lowBalanceWarning = $affectsCash && !$isIncome && $afterAccount < 0;

        $entityPreview = null;
        if ($flowKind === 'linked_customer_collection' && !empty($payload['customer_id'])) {
            $bal = (float) (CustomerLedger::where('depot_id', $depotId)
                ->where('customer_id', (int) $payload['customer_id'])
                ->selectRaw('COALESCE(SUM(credit - debit), 0) as balance')
                ->value('balance') ?? 0);
            $entityPreview = [
                'type' => 'customer',
                'before_balance' => round($bal, 2),
                'after_balance' => round($bal + $amount, 2),
            ];
        } elseif ($flowKind === 'linked_supplier_payment' && !empty($payload['supplier_id'])) {
            $bal = (float) (SupplierLedger::where('depot_id', $depotId)
                ->where('supplier_id', (int) $payload['supplier_id'])
                ->selectRaw('COALESCE(SUM(debit - credit), 0) as balance')
                ->value('balance') ?? 0);
            $entityPreview = [
                'type' => 'supplier',
                'before_balance' => round($bal, 2),
                'after_balance' => round($bal + $amount, 2),
            ];
        } elseif ($flowKind === 'linked_employee_payment' && !empty($payload['employee_id'])) {
            $bal = (float) (EmployeeLedger::where('depot_id', $depotId)
                ->where('employee_id', (int) $payload['employee_id'])
                ->selectRaw('COALESCE(SUM(credit - debit), 0) as balance')
                ->value('balance') ?? 0);
            $entityPreview = [
                'type' => 'employee',
                'before_balance' => round($bal, 2),
                'after_balance' => round($bal - $amount, 2),
            ];
        } elseif ($flowKind === 'linked_loan_payment' && !empty($payload['loan_id'])) {
            $bal = (float) (LoanLedger::where('depot_id', $depotId)
                ->where('loan_id', (int) $payload['loan_id'])
                ->selectRaw('COALESCE(SUM(debit - credit), 0) as balance')
                ->value('balance') ?? 0);
            $entityPreview = [
                'type' => 'loan',
                'before_balance' => round($bal, 2),
                'after_balance' => round($bal - $amount, 2),
            ];
        }

        $methodLabelEn = match ($method) {
            'bank' => 'Corporate Bank',
            'mobile_bank' => 'Mobile Banking',
            default => 'Hand Cash',
        };
        $methodLabelBn = match ($method) {
            'bank' => 'ব্যাংক',
            'mobile_bank' => 'মোবাইল ব্যাংকিং',
            default => 'হাতের নগদ ক্যাশ',
        };

        $summaryEn = !$affectsCash
            ? "This entry will NOT change {$methodLabelEn} balance (pending cheque or non-cash memo)."
            : ($isIncome
                ? "{$methodLabelEn} will increase by {$amount} (from {$beforeAccount} to {$afterAccount})."
                : "{$methodLabelEn} will decrease by {$amount} (from {$beforeAccount} to {$afterAccount}).");

        $summaryBn = !$affectsCash
            ? "এই এন্ট্রিটি {$methodLabelBn} ব্যালেন্স পরিবর্তন করবে না (পেন্ডিং চেক বা নন-ক্যাশ মেমো)।"
            : ($isIncome
                ? "{$methodLabelBn} ব্যালেন্স {$amount} বাড়বে ({$beforeAccount} থেকে {$afterAccount})।"
                : "{$methodLabelBn} ব্যালেন্স {$amount} কমবে ({$beforeAccount} থেকে {$afterAccount})।");

        return [
            'payment_method' => $method,
            'payment_channel' => $norm['payment_channel'],
            'cheque_status' => $norm['cheque_status'],
            'affects_cash_balance' => $affectsCash,
            'affects_profit' => $affectsProfit,
            'account_before' => round($beforeAccount, 2),
            'account_after' => $afterAccount,
            'low_balance_warning' => $lowBalanceWarning,
            'entity' => $entityPreview,
            'summary_en' => $summaryEn,
            'summary_bn' => $summaryBn,
        ];
    }

    // =========================================================================
    // 1. CUSTOMER COLLECTION SYNC
    // =========================================================================

    public function syncCustomerCollectionFromPayment(
        CustomerPayment $payment,
        CustomerLedger $ledger,
        array $meta = []
    ): ?DailyTransactionFlow {
        // Non-cash adjustments & discount/gift entries never create cash-impacting DTF rows
        if ($payment->transaction_type !== 'payment' || in_array($payment->payment_method, ['discount', 'gift'], true)) {
            $existingNonCash = $this->findLinkedDtf((int) $payment->depot_id, 'customer_payment', (int) $payment->id, $payment->daily_transaction_id);
            if ($existingNonCash) {
                $payment->daily_transaction_id = null;
                $payment->save();
                $existingNonCash->delete();
            }
            return null;
        }

        $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'customer_payment', (int) $payment->id, $payment->daily_transaction_id);

        // Preserve mobile_bank on round-trip edits where legacy payment_method ENUM stores 'other'
        $incomingMethod = $meta['payment_method'] ?? $ledger->collection_method ?? $payment->payment_method;
        if ($incomingMethod === 'other' && $dtf && $dtf->payment_method === 'mobile_bank') {
            $incomingMethod = 'mobile_bank';
        }

        $norm = $this->normalizeMethodAndChannel(array_merge([
            'payment_method' => $incomingMethod,
            'payment_channel' => $meta['payment_channel'] ?? $payment->payment_channel ?? ($dtf?->payment_channel),
            'bank_name' => $meta['bank_name'] ?? ($dtf?->bank_name),
            'cheque_no' => $meta['cheque_no'] ?? ($dtf?->cheque_no),
            'cheque_date' => $meta['cheque_date'] ?? ($dtf?->cheque_date),
            'cheque_status' => $meta['cheque_status'] ?? ($dtf?->cheque_status),
            'transaction_ref' => $meta['transaction_ref'] ?? $payment->transaction_ref ?? ($dtf?->transaction_ref),
        ]), true);

        $handledByEmp = isset($meta['handled_by_employee_id']) && $meta['handled_by_employee_id'] !== ''
            ? (int) $meta['handled_by_employee_id']
            : ($ledger->collected_by_employee_id ? (int) $ledger->collected_by_employee_id : null);
        $explicitHandlerUser = isset($meta['handled_by_user_id']) && $meta['handled_by_user_id'] !== ''
            ? (int) $meta['handled_by_user_id']
            : null;
        $fallbackApprovedBy = ($payment->approved_by && User::where('id', (int) $payment->approved_by)->where('depot_id', (int) $payment->depot_id)->where('role_id', '!=', 1)->exists())
            ? (int) $payment->approved_by
            : null;
        $handledByUser = $this->resolveDefaultHandlerUserId((int) $payment->depot_id, $explicitHandlerUser ?? $fallbackApprovedBy);

        $this->validateHandlers((int) $payment->depot_id, $handledByEmp, $handledByUser);

        // Auto-sync collector employee if handled_by_employee_id is provided
        if ($handledByEmp && !$ledger->collected_by_employee_id) {
            $ledger->collected_by_employee_id = $handledByEmp;
        }
        if ($norm['payment_method'] === 'mobile_bank' && $ledger->collection_method !== 'mobile_bank') {
            $ledger->collection_method = 'mobile_bank';
        }
        if ($ledger->isDirty()) {
            $ledger->save();
        }

        $payload = [
            'depot_id' => (int) $payment->depot_id,
            'date' => Carbon::parse($payment->payment_date)->toDateString(),
            'type' => 'income',
            'flow_kind' => 'linked_customer_collection',
            'payment_method' => $norm['payment_method'],
            'payment_channel' => $norm['payment_channel'],
            'bank_name' => $norm['bank_name'],
            'cheque_no' => $norm['cheque_no'],
            'cheque_date' => $norm['cheque_date'],
            'cheque_status' => $norm['cheque_status'],
            'transaction_ref' => $norm['transaction_ref'],
            'handled_by_employee_id' => $handledByEmp,
            'handled_by_user_id' => $handledByUser,
            'source_type' => 'customer_payment',
            'source_id' => $payment->id,
            'is_linked' => true,
            'affects_cash_balance' => $norm['affects_cash_balance'],
            'amount' => round((float) $payment->amount, 2),
            'category' => 'Customer Collection',
            'system_category_key' => null,
            'note' => $payment->note,
        ];

        if ($dtf) {
            $dtf->update($payload);
        } else {
            $payload['reference_no'] = $this->resolveUniqueFlowRef(
                (int) $payment->depot_id,
                'Customer Collection',
                $ledger->reference_no
            );
            $dtf = DailyTransactionFlow::create($payload);
        }

        $payment->daily_transaction_id = $dtf->id;
        $payment->payment_channel = $norm['payment_channel'];
        $payment->transaction_ref = $norm['transaction_ref'];
        $payment->save();

        return $dtf;
    }

    public function updateLinkedCustomerCollection(DailyTransactionFlow $dtf, array $data, int $userId): array
    {
        return DB::transaction(function () use ($dtf, $data, $userId) {
            $lockedDtf = DailyTransactionFlow::lockForUpdate()->findOrFail($dtf->id);
            $payment = CustomerPayment::lockForUpdate()->findOrFail($lockedDtf->source_id);
            $ledger = CustomerLedger::where('payment_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->lockForUpdate()
                ->firstOrFail();

            $newDate = !empty($data['date']) ? Carbon::parse($data['date'])->toDateString() : Carbon::parse($lockedDtf->date)->toDateString();
            $this->assertCollectorSnapshotUnlocked((int) $payment->depot_id, $ledger->collected_by_employee_id, $ledger->date);

            $handledByEmp = array_key_exists('handled_by_employee_id', $data)
                ? ($data['handled_by_employee_id'] ? (int) $data['handled_by_employee_id'] : null)
                : $lockedDtf->handled_by_employee_id;
            $handledByUser = array_key_exists('handled_by_user_id', $data)
                ? ($data['handled_by_user_id'] ? (int) $data['handled_by_user_id'] : null)
                : $lockedDtf->handled_by_user_id;

            $this->assertCollectorSnapshotUnlocked((int) $payment->depot_id, $handledByEmp, $newDate);
            $this->validateHandlers((int) $payment->depot_id, $handledByEmp, $handledByUser);

            $amount = round((float) ($data['amount'] ?? $lockedDtf->amount), 2);
            $norm = $this->normalizeMethodAndChannel(array_merge([
                'payment_method' => $lockedDtf->payment_method,
                'payment_channel' => $lockedDtf->payment_channel,
                'bank_name' => $lockedDtf->bank_name,
                'cheque_no' => $lockedDtf->cheque_no,
                'cheque_date' => $lockedDtf->cheque_date,
                'cheque_status' => $lockedDtf->cheque_status,
                'transaction_ref' => $lockedDtf->transaction_ref,
            ], $data), true);

            $note = array_key_exists('note', $data) ? $data['note'] : $payment->note;

            $payment->update([
                'payment_date' => $newDate,
                'payment_method' => $norm['party_payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'transaction_ref' => $norm['transaction_ref'],
                'amount' => $amount,
                'note' => $note,
            ]);

            $ledger->update([
                'date' => $newDate,
                'debit' => 0,
                'credit' => $amount,
                'collected_by_employee_id' => $handledByEmp,
                'collection_method' => $norm['collection_method'],
            ]);

            $lockedDtf->update([
                'date' => $newDate,
                'payment_method' => $norm['payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'bank_name' => $norm['bank_name'],
                'cheque_no' => $norm['cheque_no'],
                'cheque_date' => $norm['cheque_date'],
                'cheque_status' => $norm['cheque_status'],
                'transaction_ref' => $norm['transaction_ref'],
                'handled_by_employee_id' => $handledByEmp,
                'handled_by_user_id' => $handledByUser,
                'affects_cash_balance' => $norm['affects_cash_balance'],
                'amount' => $amount,
                'note' => $note,
            ]);

            return ['dtf' => $lockedDtf->fresh(), 'payment' => $payment->fresh(), 'ledger' => $ledger->fresh()];
        });
    }

    public function deleteLinkedCustomerCollection(
        ?DailyTransactionFlow $dtf,
        ?CustomerPayment $payment,
        ?CustomerLedger $ledger
    ): void {
        if ($ledger && $payment) {
            $this->assertCollectorSnapshotUnlocked((int) $payment->depot_id, $ledger->collected_by_employee_id, $ledger->date);
        } elseif ($dtf && $dtf->source_id) {
            $payment = CustomerPayment::lockForUpdate()->find($dtf->source_id);
            if ($payment) {
                $ledger = CustomerLedger::where('payment_id', $payment->id)
                    ->where('depot_id', $payment->depot_id)
                    ->lockForUpdate()
                    ->first();
                if ($ledger) {
                    $this->assertCollectorSnapshotUnlocked((int) $payment->depot_id, $ledger->collected_by_employee_id, $ledger->date);
                }
            }
        }

        if (!$dtf && $payment) {
            $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'customer_payment', (int) $payment->id, $payment->daily_transaction_id);
        }

        if ($ledger) {
            $ledger->delete();
        }
        if ($payment) {
            $payment->delete();
        }
        if ($dtf) {
            $dtf->delete();
        }
    }

    // =========================================================================
    // 2. SUPPLIER PAYMENT SYNC
    // =========================================================================

    public function syncSupplierPaymentFromPayment(
        SupplierPayment $payment,
        SupplierLedger $ledger,
        array $meta = []
    ): ?DailyTransactionFlow {
        // Non-cash adjustments & discount/gift entries never create cash-impacting DTF rows
        if ($payment->transaction_type !== 'payment' || in_array($payment->payment_method, ['discount', 'gift'], true)) {
            $existingNonCash = $this->findLinkedDtf((int) $payment->depot_id, 'supplier_payment', (int) $payment->id, $payment->daily_transaction_id);
            if ($existingNonCash) {
                $payment->daily_transaction_id = null;
                $payment->save();
                $existingNonCash->delete();
            }
            return null;
        }

        $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'supplier_payment', (int) $payment->id, $payment->daily_transaction_id);

        // Preserve mobile_bank on round-trip edits where legacy payment_method ENUM stores 'other'
        $incomingMethod = $meta['payment_method'] ?? $payment->payment_method;
        if ($incomingMethod === 'other' && $dtf && $dtf->payment_method === 'mobile_bank') {
            $incomingMethod = 'mobile_bank';
        }

        $norm = $this->normalizeMethodAndChannel(array_merge([
            'payment_method' => $incomingMethod,
            'payment_channel' => $meta['payment_channel'] ?? $payment->payment_channel ?? ($dtf?->payment_channel),
            'bank_name' => $meta['bank_name'] ?? ($dtf?->bank_name),
            'cheque_no' => $meta['cheque_no'] ?? ($dtf?->cheque_no),
            'cheque_date' => $meta['cheque_date'] ?? ($dtf?->cheque_date),
            'cheque_status' => $meta['cheque_status'] ?? ($dtf?->cheque_status),
            'transaction_ref' => $meta['transaction_ref'] ?? $payment->transaction_ref ?? ($dtf?->transaction_ref),
        ]), true);

        $handledByEmp = isset($meta['handled_by_employee_id']) && $meta['handled_by_employee_id'] !== ''
            ? (int) $meta['handled_by_employee_id']
            : null;
        $handledByUser = $this->resolveDefaultHandlerUserId(
            (int) $payment->depot_id,
            isset($meta['handled_by_user_id']) && $meta['handled_by_user_id'] !== '' ? (int) $meta['handled_by_user_id'] : null
        );

        $this->validateHandlers((int) $payment->depot_id, $handledByEmp, $handledByUser);

        $payload = [
            'depot_id' => (int) $payment->depot_id,
            'date' => Carbon::parse($payment->payment_date)->toDateString(),
            'type' => 'expense',
            'flow_kind' => 'linked_supplier_payment',
            'payment_method' => $norm['payment_method'],
            'payment_channel' => $norm['payment_channel'],
            'bank_name' => $norm['bank_name'],
            'cheque_no' => $norm['cheque_no'],
            'cheque_date' => $norm['cheque_date'],
            'cheque_status' => $norm['cheque_status'],
            'transaction_ref' => $norm['transaction_ref'],
            'handled_by_employee_id' => $handledByEmp,
            'handled_by_user_id' => $handledByUser,
            'source_type' => 'supplier_payment',
            'source_id' => $payment->id,
            'is_linked' => true,
            'affects_cash_balance' => $norm['affects_cash_balance'],
            'amount' => round((float) $payment->amount, 2),
            'category' => 'Supplier Payment',
            'system_category_key' => null,
            'note' => $payment->note,
        ];

        if ($dtf) {
            $dtf->update($payload);
        } else {
            $payload['reference_no'] = $this->resolveUniqueFlowRef(
                (int) $payment->depot_id,
                'Supplier Payment',
                $ledger->reference_no
            );
            $dtf = DailyTransactionFlow::create($payload);
        }

        $payment->daily_transaction_id = $dtf->id;
        $payment->payment_channel = $norm['payment_channel'];
        $payment->transaction_ref = $norm['transaction_ref'];
        $payment->save();

        return $dtf;
    }

    public function updateLinkedSupplierPayment(DailyTransactionFlow $dtf, array $data): array
    {
        return DB::transaction(function () use ($dtf, $data) {
            $lockedDtf = DailyTransactionFlow::lockForUpdate()->findOrFail($dtf->id);
            $payment = SupplierPayment::lockForUpdate()->findOrFail($lockedDtf->source_id);
            $ledger = SupplierLedger::where('payment_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->lockForUpdate()
                ->firstOrFail();

            $newDate = !empty($data['date']) ? Carbon::parse($data['date'])->toDateString() : Carbon::parse($lockedDtf->date)->toDateString();
            $amount = round((float) ($data['amount'] ?? $lockedDtf->amount), 2);
            $note = array_key_exists('note', $data) ? $data['note'] : $payment->note;

            $handledByEmp = array_key_exists('handled_by_employee_id', $data)
                ? ($data['handled_by_employee_id'] ? (int) $data['handled_by_employee_id'] : null)
                : $lockedDtf->handled_by_employee_id;
            $handledByUser = array_key_exists('handled_by_user_id', $data)
                ? ($data['handled_by_user_id'] ? (int) $data['handled_by_user_id'] : null)
                : $lockedDtf->handled_by_user_id;
            $this->validateHandlers((int) $payment->depot_id, $handledByEmp, $handledByUser);

            $norm = $this->normalizeMethodAndChannel(array_merge([
                'payment_method' => $lockedDtf->payment_method,
                'payment_channel' => $lockedDtf->payment_channel,
                'bank_name' => $lockedDtf->bank_name,
                'cheque_no' => $lockedDtf->cheque_no,
                'cheque_date' => $lockedDtf->cheque_date,
                'cheque_status' => $lockedDtf->cheque_status,
                'transaction_ref' => $lockedDtf->transaction_ref,
            ], $data), true);

            $payment->update([
                'payment_date' => $newDate,
                'payment_method' => $norm['party_payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'transaction_ref' => $norm['transaction_ref'],
                'amount' => $amount,
                'note' => $note,
            ]);

            $ledger->update([
                'date' => $newDate,
                'debit' => $amount,
                'credit' => 0,
            ]);

            $lockedDtf->update([
                'date' => $newDate,
                'payment_method' => $norm['payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'bank_name' => $norm['bank_name'],
                'cheque_no' => $norm['cheque_no'],
                'cheque_date' => $norm['cheque_date'],
                'cheque_status' => $norm['cheque_status'],
                'transaction_ref' => $norm['transaction_ref'],
                'handled_by_employee_id' => $handledByEmp,
                'handled_by_user_id' => $handledByUser,
                'affects_cash_balance' => $norm['affects_cash_balance'],
                'amount' => $amount,
                'note' => $note,
            ]);

            return ['dtf' => $lockedDtf->fresh(), 'payment' => $payment->fresh(), 'ledger' => $ledger->fresh()];
        });
    }

    public function deleteLinkedSupplierPayment(
        ?DailyTransactionFlow $dtf,
        ?SupplierPayment $payment,
        ?SupplierLedger $ledger
    ): void {
        if (!$payment && $dtf && $dtf->source_id) {
            $payment = SupplierPayment::lockForUpdate()->find($dtf->source_id);
        }
        if (!$ledger && $payment) {
            $ledger = SupplierLedger::where('payment_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->lockForUpdate()
                ->first();
        }
        if (!$dtf && $payment) {
            $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'supplier_payment', (int) $payment->id, $payment->daily_transaction_id);
        }

        if ($ledger) {
            $ledger->delete();
        }
        if ($payment) {
            $payment->delete();
        }
        if ($dtf) {
            $dtf->delete();
        }
    }

    // =========================================================================
    // 3. EMPLOYEE PAYOUT SYNC (CASH PAYOUTS ONLY — NEVER ACCRUALS)
    // =========================================================================

    public function syncEmployeePaymentFromPayment(
        EmployeePayment $payment,
        EmployeeLedger $ledger,
        array $meta = []
    ): ?DailyTransactionFlow {
        if (!in_array($payment->payment_type, self::EMPLOYEE_CASH_TYPES, true)) {
            return null;
        }

        $category = $payment->payment_type === 'advance' ? 'Advance Pay to Employee' : 'Employee Salary';
        $norm = $this->normalizeMethodAndChannel(array_merge([
            'payment_method' => $meta['payment_method'] ?? 'cash',
            'payment_channel' => $meta['payment_channel'] ?? $payment->payment_channel,
            'bank_name' => $meta['bank_name'] ?? null,
            'cheque_no' => $meta['cheque_no'] ?? null,
            'cheque_date' => $meta['cheque_date'] ?? null,
            'cheque_status' => $meta['cheque_status'] ?? null,
            'transaction_ref' => $meta['transaction_ref'] ?? $payment->transaction_ref,
        ]), true);

        $handledByUser = $this->resolveDefaultHandlerUserId(
            (int) $payment->depot_id,
            isset($meta['handled_by_user_id']) && $meta['handled_by_user_id'] !== '' ? (int) $meta['handled_by_user_id'] : null
        );
        $this->validateHandlers((int) $payment->depot_id, (int) $payment->employee_id, $handledByUser);

        $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'employee_payment', (int) $payment->id, $payment->daily_transaction_id);

        $payload = [
            'depot_id' => (int) $payment->depot_id,
            'date' => Carbon::parse($payment->payment_date ?? now())->toDateString(),
            'type' => 'expense',
            'flow_kind' => 'linked_employee_payment',
            'payment_method' => $norm['payment_method'],
            'payment_channel' => $norm['payment_channel'],
            'bank_name' => $norm['bank_name'],
            'cheque_no' => $norm['cheque_no'],
            'cheque_date' => $norm['cheque_date'],
            'cheque_status' => $norm['cheque_status'],
            'transaction_ref' => $norm['transaction_ref'],
            'handled_by_employee_id' => (int) $payment->employee_id,
            'handled_by_user_id' => $handledByUser,
            'source_type' => 'employee_payment',
            'source_id' => $payment->id,
            'is_linked' => true,
            'affects_cash_balance' => $norm['affects_cash_balance'],
            'amount' => round((float) $payment->net_salary, 2),
            'category' => $category,
            'system_category_key' => null,
            'note' => $payment->note ?: "Employee {$payment->payment_type} ({$payment->month})",
        ];

        if ($dtf) {
            if ($dtf->category !== $category) {
                $payload['reference_no'] = $this->resolveUniqueFlowRef((int) $payment->depot_id, $category, $dtf->reference_no);
            }
            $dtf->update($payload);
        } else {
            $payload['reference_no'] = $this->resolveUniqueFlowRef((int) $payment->depot_id, $category, $ledger->reference_no);
            $dtf = DailyTransactionFlow::create($payload);
        }

        $payment->daily_transaction_id = $dtf->id;
        $payment->payment_channel = $norm['payment_channel'];
        $payment->transaction_ref = $norm['transaction_ref'];
        $payment->save();

        return $dtf;
    }

    public function updateLinkedEmployeePayment(DailyTransactionFlow $dtf, array $data): array
    {
        return DB::transaction(function () use ($dtf, $data) {
            $lockedDtf = DailyTransactionFlow::lockForUpdate()->findOrFail($dtf->id);
            $payment = EmployeePayment::lockForUpdate()->findOrFail($lockedDtf->source_id);

            if (!in_array($payment->payment_type, self::EMPLOYEE_CASH_TYPES, true)) {
                throw new DomainException('Accrual entries cannot be edited from Daily Transactions.');
            }

            $newDate = !empty($data['date']) ? Carbon::parse($data['date'])->toDateString() : Carbon::parse($lockedDtf->date)->toDateString();
            $amount = round((float) ($data['amount'] ?? $lockedDtf->amount), 2);
            $note = array_key_exists('note', $data) ? $data['note'] : $payment->note;

            $norm = $this->normalizeMethodAndChannel(array_merge([
                'payment_method' => $lockedDtf->payment_method,
                'payment_channel' => $lockedDtf->payment_channel,
                'bank_name' => $lockedDtf->bank_name,
                'cheque_no' => $lockedDtf->cheque_no,
                'cheque_date' => $lockedDtf->cheque_date,
                'cheque_status' => $lockedDtf->cheque_status,
                'transaction_ref' => $lockedDtf->transaction_ref,
            ], $data), true);

            $payment->update([
                'payment_date' => $newDate,
                'payment_channel' => $norm['payment_channel'],
                'transaction_ref' => $norm['transaction_ref'],
                'net_salary' => $amount,
                'note' => $note,
            ]);

            $ledger = EmployeeLedger::where('salary_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->where('debit', '>', 0)
                ->lockForUpdate()
                ->first();

            if ($ledger) {
                $ledger->update([
                    'date' => $newDate,
                    'debit' => $amount,
                    'credit' => 0,
                ]);
            }

            $lockedDtf->update([
                'date' => $newDate,
                'payment_method' => $norm['payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'bank_name' => $norm['bank_name'],
                'cheque_no' => $norm['cheque_no'],
                'cheque_date' => $norm['cheque_date'],
                'cheque_status' => $norm['cheque_status'],
                'transaction_ref' => $norm['transaction_ref'],
                'affects_cash_balance' => $norm['affects_cash_balance'],
                'amount' => $amount,
                'note' => $note,
            ]);

            return ['dtf' => $lockedDtf->fresh(), 'payment' => $payment->fresh(), 'ledger' => $ledger?->fresh()];
        });
    }

    public function deleteLinkedEmployeePayment(
        ?DailyTransactionFlow $dtf,
        ?EmployeePayment $payment,
        ?EmployeeLedger $ledger
    ): void {
        if (!$payment && $dtf && $dtf->source_id) {
            $payment = EmployeePayment::lockForUpdate()->find($dtf->source_id);
        }
        if (!$dtf && $payment) {
            $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'employee_payment', (int) $payment->id, $payment->daily_transaction_id);
        }

        if ($payment) {
            $ledgers = EmployeeLedger::where('salary_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->get();
            foreach ($ledgers as $row) {
                EmployeeAttendance::where('ledger_id', $row->id)->update(['ledger_id' => null]);
                $row->delete();
            }
            $payment->delete();
        } elseif ($ledger) {
            EmployeeAttendance::where('ledger_id', $ledger->id)->update(['ledger_id' => null]);
            $ledger->delete();
        }

        if ($dtf) {
            $dtf->delete();
        }
    }

    // =========================================================================
    // 4. LOAN PAYMENT SYNC (EXCLUDING interest_increase ACCRUALS)
    // =========================================================================

    public function syncLoanPaymentFromPayment(
        LoanPayment $payment,
        LoanLedger $ledger,
        array $meta = []
    ): ?DailyTransactionFlow {
        if (strtolower(trim((string) $payment->payment_method)) === 'interest_increase') {
            return null;
        }

        $norm = $this->normalizeMethodAndChannel(array_merge([
            'payment_method' => $meta['payment_method'] ?? $payment->payment_method,
            'payment_channel' => $meta['payment_channel'] ?? $payment->payment_channel,
            'bank_name' => $meta['bank_name'] ?? null,
            'cheque_no' => $meta['cheque_no'] ?? null,
            'cheque_date' => $meta['cheque_date'] ?? null,
            'cheque_status' => $meta['cheque_status'] ?? null,
            'transaction_ref' => $meta['transaction_ref'] ?? $payment->transaction_ref,
        ]), true);

        $handledByEmp = isset($meta['handled_by_employee_id']) && $meta['handled_by_employee_id'] !== ''
            ? (int) $meta['handled_by_employee_id']
            : null;
        $handledByUser = $this->resolveDefaultHandlerUserId(
            (int) $payment->depot_id,
            isset($meta['handled_by_user_id']) && $meta['handled_by_user_id'] !== '' ? (int) $meta['handled_by_user_id'] : null
        );
        $this->validateHandlers((int) $payment->depot_id, $handledByEmp, $handledByUser);

        $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'loan_payment', (int) $payment->id, $payment->daily_transaction_id);

        $payload = [
            'depot_id' => (int) $payment->depot_id,
            'date' => Carbon::parse($payment->paid_at)->toDateString(),
            'type' => 'expense',
            'flow_kind' => 'linked_loan_payment',
            'payment_method' => $norm['payment_method'],
            'payment_channel' => $norm['payment_channel'],
            'bank_name' => $norm['bank_name'],
            'cheque_no' => $norm['cheque_no'],
            'cheque_date' => $norm['cheque_date'],
            'cheque_status' => $norm['cheque_status'],
            'transaction_ref' => $norm['transaction_ref'],
            'handled_by_employee_id' => $handledByEmp,
            'handled_by_user_id' => $handledByUser,
            'source_type' => 'loan_payment',
            'source_id' => $payment->id,
            'is_linked' => true,
            'affects_cash_balance' => $norm['affects_cash_balance'],
            'amount' => round((float) $payment->amount, 2),
            'category' => 'Loan Payment',
            'system_category_key' => null,
            'note' => $payment->note ?: 'Loan repayment',
        ];

        if ($dtf) {
            $dtf->update($payload);
        } else {
            $payload['reference_no'] = $this->resolveUniqueFlowRef((int) $payment->depot_id, 'Loan Payment', $ledger->reference_no);
            $dtf = DailyTransactionFlow::create($payload);
        }

        $payment->daily_transaction_id = $dtf->id;
        $payment->payment_channel = $norm['payment_channel'];
        $payment->transaction_ref = $norm['transaction_ref'];
        $payment->save();

        return $dtf;
    }

    public function updateLinkedLoanPayment(DailyTransactionFlow $dtf, array $data): array
    {
        return DB::transaction(function () use ($dtf, $data) {
            $lockedDtf = DailyTransactionFlow::lockForUpdate()->findOrFail($dtf->id);
            $payment = LoanPayment::lockForUpdate()->findOrFail($lockedDtf->source_id);

            if (strtolower(trim((string) $payment->payment_method)) === 'interest_increase') {
                throw new DomainException('System-generated interest accrual entries cannot be modified.');
            }

            $loan = Loan::lockForUpdate()->findOrFail($payment->loan_id);
            $newDate = !empty($data['date']) ? Carbon::parse($data['date'])->toDateString() : Carbon::parse($lockedDtf->date)->toDateString();
            $principalPaid = array_key_exists('principal_paid', $data) ? round((float) $data['principal_paid'], 2) : (float) $payment->principal_paid;
            $interestPaid = array_key_exists('interest_paid', $data) ? round((float) $data['interest_paid'], 2) : (float) $payment->interest_paid;
            $amount = isset($data['amount']) && !array_key_exists('principal_paid', $data)
                ? round((float) $data['amount'], 2)
                : round($principalPaid + $interestPaid, 2);

            if ($amount <= 0) {
                throw new DomainException('Payment amount must be greater than zero.');
            }

            $totals = $loan->ledgers()
                ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
                ->first();
            $effectiveBalance = ((float) ($totals->total_debit ?? 0) - (float) ($totals->total_credit ?? 0)) + (float) $payment->amount;
            if ($amount > $effectiveBalance + 0.01) {
                throw new DomainException("Updated payment amount ({$amount}) exceeds available loan balance ({$effectiveBalance}).");
            }

            if (isset($data['amount']) && !array_key_exists('principal_paid', $data)) {
                $principalPaid = max(0, round($amount - $interestPaid, 2));
            }

            $note = array_key_exists('note', $data) ? $data['note'] : $payment->note;
            $norm = $this->normalizeMethodAndChannel(array_merge([
                'payment_method' => $lockedDtf->payment_method,
                'payment_channel' => $lockedDtf->payment_channel,
                'bank_name' => $lockedDtf->bank_name,
                'cheque_no' => $lockedDtf->cheque_no,
                'cheque_date' => $lockedDtf->cheque_date,
                'cheque_status' => $lockedDtf->cheque_status,
                'transaction_ref' => $lockedDtf->transaction_ref,
            ], $data), true);

            $payment->update([
                'amount' => $amount,
                'principal_paid' => $principalPaid,
                'interest_paid' => $interestPaid,
                'paid_at' => $newDate,
                'payment_method' => $norm['loan_payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'transaction_ref' => $norm['transaction_ref'],
                'note' => $note,
            ]);

            $ledger = LoanLedger::where('payment_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->lockForUpdate()
                ->first();

            if ($ledger) {
                $ledger->update([
                    'date' => $newDate,
                    'debit' => 0,
                    'credit' => $amount,
                ]);
            }

            $lockedDtf->update([
                'date' => $newDate,
                'payment_method' => $norm['payment_method'],
                'payment_channel' => $norm['payment_channel'],
                'bank_name' => $norm['bank_name'],
                'cheque_no' => $norm['cheque_no'],
                'cheque_date' => $norm['cheque_date'],
                'cheque_status' => $norm['cheque_status'],
                'transaction_ref' => $norm['transaction_ref'],
                'affects_cash_balance' => $norm['affects_cash_balance'],
                'amount' => $amount,
                'note' => $note,
            ]);

            $loan->updateStatusAutomatically();

            return ['dtf' => $lockedDtf->fresh(), 'payment' => $payment->fresh(), 'ledger' => $ledger?->fresh()];
        });
    }

    public function deleteLinkedLoanPayment(
        ?DailyTransactionFlow $dtf,
        ?LoanPayment $payment,
        ?LoanLedger $ledger
    ): void {
        if (!$payment && $dtf && $dtf->source_id) {
            $payment = LoanPayment::lockForUpdate()->find($dtf->source_id);
        }
        if ($ledger && $ledger->payment_id === null) {
            throw new DomainException('Opening loan principal entry cannot be deleted directly.');
        }
        if ($payment && strtolower(trim((string) $payment->payment_method)) === 'interest_increase') {
            throw new DomainException('System-generated interest accrual entries cannot be deleted from Daily Transactions.');
        }
        if (!$ledger && $payment) {
            $ledger = LoanLedger::where('payment_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->lockForUpdate()
                ->first();
        }
        if (!$dtf && $payment) {
            $dtf = $this->findLinkedDtf((int) $payment->depot_id, 'loan_payment', (int) $payment->id, $payment->daily_transaction_id);
        }

        $loanId = $payment?->loan_id ?? $ledger?->loan_id;

        if ($ledger) {
            $ledger->delete();
        }
        if ($payment) {
            $payment->delete();
        }
        if ($dtf) {
            $dtf->delete();
        }

        if ($loanId) {
            $loan = Loan::find($loanId);
            if ($loan) {
                $loan->updateStatusAutomatically();
            }
        }
    }

    /**
     * Sync net new loan disbursement cash inflow (opening loan with disburse_to_account=true,
     * top-up new cash, or renewal extra cash disbursed) into daily_transaction_flows.
     * NEVER called for internal rollovers, accruals, rebates, or non-cash charges.
     */
    public function syncLoanDisbursement(
        Loan $loan,
        float $cashAmount,
        string $date,
        string $referenceNo,
        array $meta = [],
        string $category = 'Loan Taking'
    ): ?DailyTransactionFlow {
        $amount = round($cashAmount, 2);
        if ($amount <= 0) {
            return null;
        }

        $norm = $this->normalizeMethodAndChannel($meta, true);
        $handledByEmp = isset($meta['handled_by_employee_id']) && $meta['handled_by_employee_id'] !== ''
            ? (int) $meta['handled_by_employee_id']
            : null;
        $handledByUser = $this->resolveDefaultHandlerUserId(
            (int) $loan->depot_id,
            isset($meta['handled_by_user_id']) && $meta['handled_by_user_id'] !== '' ? (int) $meta['handled_by_user_id'] : null
        );

        $this->validateHandlers((int) $loan->depot_id, $handledByEmp, $handledByUser);

        $ref = $this->resolveUniqueFlowRef((int) $loan->depot_id, $category, $referenceNo);

        return DailyTransactionFlow::create([
            'depot_id' => (int) $loan->depot_id,
            'date' => Carbon::parse($date)->toDateString(),
            'type' => 'income',
            'flow_kind' => 'linked_loan_disbursement',
            'payment_method' => $norm['payment_method'],
            'payment_channel' => $norm['payment_channel'],
            'bank_name' => $norm['bank_name'],
            'cheque_no' => $norm['cheque_no'],
            'cheque_date' => $norm['cheque_date'],
            'cheque_status' => $norm['cheque_status'],
            'transaction_ref' => $norm['transaction_ref'],
            'handled_by_employee_id' => $handledByEmp,
            'handled_by_user_id' => $handledByUser,
            'source_type' => 'loan',
            'source_id' => (int) $loan->id,
            'is_linked' => true,
            'affects_cash_balance' => $norm['affects_cash_balance'],
            'amount' => $amount,
            'category' => $category,
            'system_category_key' => null,
            'reference_no' => $ref,
            'note' => $meta['note'] ?? "Loan disbursement ({$loan->lender_name})",
        ]);
    }

    // =========================================================================
    // 5. EMPLOYEE PRODUCT-SALE ADVANCE (NON-CASH MEMO)
    // =========================================================================

    public function syncSaleEmployeeAdvanceMemo(
        Sale $sale,
        Employee $employee,
        float $total,
        string $date,
        ?string $note = null
    ): DailyTransactionFlow {
        $existing = DailyTransactionFlow::where('depot_id', $sale->depot_id)
            ->where('source_type', 'sale_employee_advance')
            ->where('source_id', $sale->id)
            ->lockForUpdate()
            ->first();

        $memoNote = "Non-cash Product Sale Advance to {$employee->name} (Invoice: {$sale->invoice_no})"
            . ($note ? " - {$note}" : '');

        $payload = [
            'depot_id' => (int) $sale->depot_id,
            'date' => Carbon::parse($date)->toDateString(),
            'type' => 'expense',
            'flow_kind' => 'non_cash_memo',
            'payment_method' => 'cash',
            'payment_channel' => null,
            'source_type' => 'sale_employee_advance',
            'source_id' => (int) $sale->id,
            'is_linked' => true,
            'affects_cash_balance' => false,
            'handled_by_employee_id' => (int) $employee->id,
            'amount' => round($total, 2),
            'category' => 'Product Sale Advance (Non-Cash)',
            'system_category_key' => null,
            'note' => $memoNote,
        ];

        if ($existing) {
            $existing->update($payload);
            return $existing;
        }

        $payload['reference_no'] = $this->resolveUniqueFlowRef(
            (int) $sale->depot_id,
            'Product Sale Advance (Non-Cash)',
            $sale->invoice_no
        );

        return DailyTransactionFlow::create($payload);
    }

    public function cleanupSaleEmployeeAdvanceMemo(int $depotId, int $saleId): void
    {
        DailyTransactionFlow::where('depot_id', $depotId)
            ->where('source_type', 'sale_employee_advance')
            ->where('source_id', $saleId)
            ->delete();
    }

    // =========================================================================
    // 6. CREATE FROM DAILY TRANSACTION FORM (LINKED VOUCHER / OWNER EQUITY)
    // =========================================================================

    public function createFromDailyTransaction(int $depotId, array $validated, int $userId): array
    {
        $flowKind = $validated['flow_kind'];
        $date = Carbon::parse($validated['date'])->toDateString();
        $amount = round((float) $validated['amount'], 2);
        $note = $validated['note'] ?? null;

        return DB::transaction(function () use ($depotId, $validated, $flowKind, $date, $amount, $note, $userId) {
            // Owner Capital / Owner Drawings
            if (isset(self::SYSTEM_CATEGORIES[$flowKind])) {
                $sys = self::SYSTEM_CATEGORIES[$flowKind];
                $norm = $this->normalizeMethodAndChannel($validated, true);
                $handledByEmp = !empty($validated['handled_by_employee_id']) ? (int) $validated['handled_by_employee_id'] : null;
                $handledByUser = $this->resolveDefaultHandlerUserId(
                    $depotId,
                    !empty($validated['handled_by_user_id']) ? (int) $validated['handled_by_user_id'] : null
                );
                $this->validateHandlers($depotId, $handledByEmp, $handledByUser);

                $ref = $this->resolveUniqueFlowRef($depotId, $sys['category'], $validated['reference_no'] ?? null);
                $dtf = DailyTransactionFlow::create([
                    'depot_id' => $depotId,
                    'date' => $date,
                    'type' => $sys['type'],
                    'flow_kind' => $sys['flow_kind'],
                    'system_category_key' => $sys['system_category_key'],
                    'payment_method' => $norm['payment_method'],
                    'payment_channel' => $norm['payment_channel'],
                    'bank_name' => $norm['bank_name'],
                    'cheque_no' => $norm['cheque_no'],
                    'cheque_date' => $norm['cheque_date'],
                    'cheque_status' => $norm['cheque_status'],
                    'transaction_ref' => $norm['transaction_ref'],
                    'handled_by_employee_id' => $handledByEmp,
                    'handled_by_user_id' => $handledByUser,
                    'is_linked' => false,
                    'affects_cash_balance' => $norm['affects_cash_balance'],
                    'amount' => $amount,
                    'category' => $sys['category'],
                    'reference_no' => $ref,
                    'note' => $note,
                ]);

                return ['dtf' => $dtf, 'reference_no' => $dtf->reference_no];
            }

            // Linked Customer Collection
            if ($flowKind === 'linked_customer_collection') {
                $customer = Customer::lockForUpdate()->findOrFail((int) $validated['customer_id']);
                if ((int) $customer->depot_id !== $depotId) {
                    throw new DomainException('Customer does not belong to this depot.');
                }

                $norm = $this->normalizeMethodAndChannel($validated, true);
                $collectorId = !empty($validated['collected_by_employee_id'])
                    ? (int) $validated['collected_by_employee_id']
                    : (!empty($validated['handled_by_employee_id']) ? (int) $validated['handled_by_employee_id'] : null);
                $selectedHandlerUser = $this->resolveDefaultHandlerUserId(
                    $depotId,
                    !empty($validated['handled_by_user_id']) ? (int) $validated['handled_by_user_id'] : null
                );
                $this->validateHandlers($depotId, $collectorId, $selectedHandlerUser);
                $this->assertCollectorSnapshotUnlocked($depotId, $collectorId, $date);

                $payment = CustomerPayment::create([
                    'depot_id' => $depotId,
                    'customer_id' => $customer->id,
                    'transaction_type' => 'payment',
                    'payment_date' => $date,
                    'payment_method' => $norm['party_payment_method'],
                    'payment_channel' => $norm['payment_channel'],
                    'transaction_ref' => $norm['transaction_ref'],
                    'amount' => $amount,
                    'note' => $note,
                    'approved_by' => $userId,
                ]);

                $ref = $this->generateUniqueReference($depotId, new CustomerLedger(), 'reference_no', 'CL');
                $ledger = CustomerLedger::create([
                    'depot_id' => $depotId,
                    'customer_id' => $customer->id,
                    'payment_id' => $payment->id,
                    'collected_by_employee_id' => $collectorId,
                    'collection_method' => $norm['collection_method'],
                    'type' => 'Payment',
                    'date' => $date,
                    'reference_no' => $ref,
                    'debit' => 0,
                    'credit' => $amount,
                ]);

                $dtf = $this->syncCustomerCollectionFromPayment($payment, $ledger, array_merge($validated, [
                    'handled_by_employee_id' => $collectorId,
                    'handled_by_user_id' => $selectedHandlerUser,
                ]));

                return ['dtf' => $dtf, 'payment' => $payment, 'ledger' => $ledger, 'reference_no' => $ref];
            }

            // Linked Supplier Payment
            if ($flowKind === 'linked_supplier_payment') {
                $supplier = Supplier::lockForUpdate()->findOrFail((int) $validated['supplier_id']);
                if ((int) $supplier->depot_id !== $depotId) {
                    throw new DomainException('Supplier does not belong to this depot.');
                }

                $norm = $this->normalizeMethodAndChannel($validated, true);
                $user = User::find($userId);

                $payment = SupplierPayment::create([
                    'depot_id' => $depotId,
                    'supplier_id' => $supplier->id,
                    'transaction_type' => 'payment',
                    'payment_date' => $date,
                    'payment_method' => $norm['party_payment_method'],
                    'payment_channel' => $norm['payment_channel'],
                    'transaction_ref' => $norm['transaction_ref'],
                    'amount' => $amount,
                    'note' => $note,
                    'approved_by' => $user?->name ?? (string) $userId,
                    'approved_at' => $date,
                ]);

                $ref = $this->generateUniqueReference($depotId, new SupplierLedger(), 'reference_no', 'SL');
                $ledger = SupplierLedger::create([
                    'depot_id' => $depotId,
                    'supplier_id' => $supplier->id,
                    'payment_id' => $payment->id,
                    'type' => 'payment',
                    'reference_no' => $ref,
                    'debit' => $amount,
                    'credit' => 0,
                    'date' => $date,
                ]);

                $selectedHandlerUser = $this->resolveDefaultHandlerUserId(
                    $depotId,
                    !empty($validated['handled_by_user_id']) ? (int) $validated['handled_by_user_id'] : null
                );
                $dtf = $this->syncSupplierPaymentFromPayment($payment, $ledger, array_merge($validated, [
                    'handled_by_user_id' => $selectedHandlerUser,
                ]));

                return ['dtf' => $dtf, 'payment' => $payment, 'ledger' => $ledger, 'reference_no' => $ref];
            }

            // Linked Employee Payment (cash payouts only)
            if ($flowKind === 'linked_employee_payment') {
                $employee = Employee::lockForUpdate()->findOrFail((int) $validated['employee_id']);
                if ((int) $employee->depot_id !== $depotId) {
                    throw new DomainException('Employee does not belong to this depot.');
                }
                if ($employee->status !== 'active') {
                    throw new DomainException('Cannot post payment for an inactive employee.');
                }

                $empPayType = (string) ($validated['employee_payment_type'] ?? 'salary pay');
                if (!in_array($empPayType, self::EMPLOYEE_CASH_TYPES, true)) {
                    throw new DomainException('Only cash payouts (salary pay, advance, bonus, ta da) can be posted here.');
                }

                $month = !empty($validated['month']) ? $validated['month'] : Carbon::parse($date)->format('Y-m');
                $norm = $this->normalizeMethodAndChannel($validated, true);

                $payment = EmployeePayment::create([
                    'employee_id' => $employee->id,
                    'depot_id' => $depotId,
                    'month' => $month,
                    'base_salary' => 0,
                    'bonus' => 0,
                    'deduction' => 0,
                    'net_salary' => $amount,
                    'payment_type' => $empPayType,
                    'payment_channel' => $norm['payment_channel'],
                    'transaction_ref' => $norm['transaction_ref'],
                    'status' => 'paid',
                    'payment_date' => $date,
                    'note' => $note,
                ]);

                $ref = $this->generateUniqueReference($depotId, new EmployeeLedger(), 'reference_no', 'ES');
                $ledger = EmployeeLedger::create([
                    'employee_id' => $employee->id,
                    'depot_id' => $depotId,
                    'salary_id' => $payment->id,
                    'reference_no' => $ref,
                    'description' => "Salary payment ({$empPayType}) for {$month}",
                    'debit' => $amount,
                    'credit' => 0,
                    'date' => $date,
                ]);

                $selectedHandlerUser = $this->resolveDefaultHandlerUserId(
                    $depotId,
                    !empty($validated['handled_by_user_id']) ? (int) $validated['handled_by_user_id'] : null
                );
                $dtf = $this->syncEmployeePaymentFromPayment($payment, $ledger, array_merge($validated, [
                    'handled_by_user_id' => $selectedHandlerUser,
                ]));

                return ['dtf' => $dtf, 'payment' => $payment, 'ledger' => $ledger, 'reference_no' => $ref];
            }

            // Linked Loan Payment
            if ($flowKind === 'linked_loan_payment') {
                $loan = Loan::lockForUpdate()->findOrFail((int) $validated['loan_id']);
                if ((int) $loan->depot_id !== $depotId) {
                    throw new DomainException('Loan does not belong to this depot.');
                }
                if ($loan->status === 'inactive') {
                    throw new DomainException('Cannot record payment for an inactive loan.');
                }

                $principalPaid = isset($validated['principal_paid']) ? round((float) $validated['principal_paid'], 2) : $amount;
                $interestPaid = isset($validated['interest_paid']) ? round((float) $validated['interest_paid'], 2) : 0.0;
                $totalAmount = round($principalPaid + $interestPaid, 2);

                $totals = $loan->ledgers()
                    ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
                    ->first();
                $currentBalance = (float) ($totals->total_debit ?? 0) - (float) ($totals->total_credit ?? 0);
                if ($totalAmount > $currentBalance + 0.01) {
                    throw new DomainException("Payment amount ({$totalAmount}) exceeds current loan balance ({$currentBalance}).");
                }

                $norm = $this->normalizeMethodAndChannel($validated, true);

                $payment = LoanPayment::create([
                    'loan_id' => $loan->id,
                    'depot_id' => $depotId,
                    'amount' => $totalAmount,
                    'principal_paid' => $principalPaid,
                    'interest_paid' => $interestPaid,
                    'paid_at' => $date,
                    'payment_method' => $norm['loan_payment_method'],
                    'payment_channel' => $norm['payment_channel'],
                    'transaction_ref' => $norm['transaction_ref'],
                    'note' => $note,
                ]);

                $ref = $this->generateUniqueReference($depotId, new LoanLedger(), 'reference_no', 'LP');
                $ledger = LoanLedger::create([
                    'loan_id' => $loan->id,
                    'depot_id' => $depotId,
                    'payment_id' => $payment->id,
                    'reference_no' => $ref,
                    'date' => $date,
                    'debit' => 0,
                    'credit' => $totalAmount,
                ]);

                $selectedHandlerUser = $this->resolveDefaultHandlerUserId(
                    $depotId,
                    !empty($validated['handled_by_user_id']) ? (int) $validated['handled_by_user_id'] : null
                );
                $dtf = $this->syncLoanPaymentFromPayment($payment, $ledger, array_merge($validated, [
                    'handled_by_user_id' => $selectedHandlerUser,
                ]));

                $loan->updateStatusAutomatically();

                return ['dtf' => $dtf, 'payment' => $payment, 'ledger' => $ledger, 'reference_no' => $ref];
            }

            throw new DomainException("Unsupported flow_kind: {$flowKind}");
        });
    }

    // =========================================================================
    // INTERNAL HELPERS
    // =========================================================================

    private function findLinkedDtf(int $depotId, string $sourceType, int $sourceId, ?int $dtfId): ?DailyTransactionFlow
    {
        if ($dtfId) {
            $dtf = DailyTransactionFlow::where('id', $dtfId)
                ->where('depot_id', $depotId)
                ->lockForUpdate()
                ->first();
            if ($dtf) {
                return $dtf;
            }
        }

        return DailyTransactionFlow::where('depot_id', $depotId)
            ->where('source_type', $sourceType)
            ->where('source_id', $sourceId)
            ->lockForUpdate()
            ->first();
    }

    private function resolveUniqueFlowRef(int $depotId, string $category, ?string $preferredRef = null): string
    {
        $candidate = trim((string) ($preferredRef ?? ''));
        if ($candidate !== '') {
            $exists = DailyTransactionFlow::where('depot_id', $depotId)
                ->where('category', $category)
                ->where('reference_no', $candidate)
                ->exists();
            if (!$exists) {
                return $candidate;
            }
        }

        return $this->generateUniqueReference($depotId, new DailyTransactionFlow(), 'reference_no', 'DT');
    }

    private function cleanNullableString($value, int $maxLength): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim((string) $value);
        if ($trimmed === '') {
            return null;
        }
        return mb_substr($trimmed, 0, $maxLength);
    }
}
