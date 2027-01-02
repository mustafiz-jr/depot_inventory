<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\DailyTransactionFlow;
use App\Models\Employee;
use App\Models\Loan;
use App\Models\Supplier;
use App\Models\User;
use App\Services\AccountingVoucherService;
use App\Support\PdfGenerator;
use App\Traits\DepotAccessTrait;
use App\Traits\ReferenceNumberGenerator;
use Carbon\Carbon;
use DomainException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DailyTransactionController extends Controller
{
    use DepotAccessTrait, ReferenceNumberGenerator;

    public function __construct(private AccountingVoucherService $voucherService)
    {
    }

    /**
     * Enforce target module permission (Role ∩ Depot, fail-closed) on linked DTF mutations
     * so users with only daily_transaction.* cannot bypass module permissions.
     */
    private function checkEffectiveModulePermission(string $permissionName): bool
    {
        $user = auth()->user();
        if (!$user) {
            return false;
        }
        if (\App\Support\ImpersonationContext::hasFullDepotAccess($user)) {
            return true;
        }

        $permId = DB::table('permissions')->where('name', $permissionName)->value('id');
        if (!$permId) {
            return false;
        }

        $roleGranted = DB::table('role_permissions')
            ->where('role_id', $user->role_id)
            ->where('permission_id', $permId)
            ->exists();
        if (!$roleGranted) {
            return false;
        }

        if ($user->depot_id !== null) {
            $hasDepotRows = DB::table('depot_permissions')
                ->where('depot_id', $user->depot_id)
                ->exists();

            if ($hasDepotRows) {
                $row = DB::table('depot_permissions')
                    ->where('depot_id', $user->depot_id)
                    ->where('permission_id', $permId)
                    ->first(['is_enabled']);
                if ($row !== null) {
                    return (bool) $row->is_enabled;
                }
            }

            $subscription = \App\Models\DepotSubscription::where('depot_id', $user->depot_id)->first();
            $pkgKey = \App\Support\DepotPackageCatalog::normalizePackageKey($subscription?->package_key);
            if ($pkgKey === 'half_inventory') {
                $allPermNames = DB::table('permissions')->pluck('name')->all();
                $allowedNames = \App\Support\DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allPermNames);
                return in_array($permissionName, $allowedNames, true);
            }

            return !$hasDepotRows;
        }

        return true;
    }

    private function ensureLinkedModulePermission(string $sourceOrFlowKind, string $action): void
    {
        $map = [
            'customer_payment' => [
                'create' => 'customer_collection.create',
                'edit'   => 'customer_ledger.edit',
                'delete' => 'customer_ledger.delete',
            ],
            'linked_customer_collection' => [
                'create' => 'customer_collection.create',
                'edit'   => 'customer_ledger.edit',
                'delete' => 'customer_ledger.delete',
            ],
            'supplier_payment' => [
                'create' => 'supplier_payment.create',
                'edit'   => 'supplier_ledger.edit',
                'delete' => 'supplier_ledger.delete',
            ],
            'linked_supplier_payment' => [
                'create' => 'supplier_payment.create',
                'edit'   => 'supplier_ledger.edit',
                'delete' => 'supplier_ledger.delete',
            ],
            'employee_payment' => [
                'create' => 'salary.pay',
                'edit'   => 'employee_ledger.edit',
                'delete' => 'employee_ledger.delete',
            ],
            'linked_employee_payment' => [
                'create' => 'salary.pay',
                'edit'   => 'employee_ledger.edit',
                'delete' => 'employee_ledger.delete',
            ],
            'loan_payment' => [
                'create' => 'loans.payment',
                'edit'   => 'loan_ledger.edit',
                'delete' => 'loan_ledger.delete',
            ],
            'linked_loan_payment' => [
                'create' => 'loans.payment',
                'edit'   => 'loan_ledger.edit',
                'delete' => 'loan_ledger.delete',
            ],
        ];

        $required = $map[$sourceOrFlowKind][$action] ?? null;
        if ($required && !$this->checkEffectiveModulePermission($required)) {
            abort(403, "You do not have permission ({$required}) to {$action} this linked transaction.");
        }
    }

    private function computeOpeningBalances(?int $depotId, ?string $beforeDate): array
    {
        $depotQuery = DB::table('depots');
        if ($depotId !== null) {
            $depotQuery->where('id', $depotId);
        }

        $baseCash = (float) (clone $depotQuery)->sum('opening_cash_balance');
        $baseBank = (float) (clone $depotQuery)->sum('opening_bank_balance');
        $baseMobile = (float) (clone $depotQuery)->sum('opening_mobile_bank_balance');

        $priorCashNet = 0.0;
        $priorBankNet = 0.0;
        $priorMobileNet = 0.0;

        if ($beforeDate !== null && $beforeDate !== '') {
            $priorRows = DB::table('daily_transaction_flows')
                ->when($depotId !== null, fn($q) => $q->where('depot_id', $depotId))
                ->where('date', '<', $beforeDate)
                ->where('affects_cash_balance', true)
                ->where(function ($q) {
                    $q->whereNull('cheque_status')
                        ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
                })
                ->whereIn('payment_method', ['cash', 'bank', 'mobile_bank'])
                ->select(
                    'payment_method',
                    'type',
                    DB::raw('SUM(amount) as total')
                )
                ->groupBy('payment_method', 'type')
                ->get();

            foreach ($priorRows as $row) {
                $amt = (float) $row->total;
                $signed = $row->type === 'income' ? $amt : -$amt;
                if ($row->payment_method === 'cash') {
                    $priorCashNet += $signed;
                } elseif ($row->payment_method === 'bank') {
                    $priorBankNet += $signed;
                } elseif ($row->payment_method === 'mobile_bank') {
                    $priorMobileNet += $signed;
                }
            }
        }

        return [
            'cash_base_opening'           => round($baseCash, 2),
            'bank_base_opening'           => round($baseBank, 2),
            'mobile_bank_base_opening'    => round($baseMobile, 2),
            'cash_opening_balance'        => round($baseCash + $priorCashNet, 2),
            'bank_opening_balance'        => round($baseBank + $priorBankNet, 2),
            'mobile_bank_opening_balance' => round($baseMobile + $priorMobileNet, 2),
        ];
    }

    public function getOpeningBalances(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);

        if (!$depotId) {
            if ($isSuperAdmin) {
                return response()->json([
                    'depot_id'                    => null,
                    'opening_cash_balance'        => 0.00,
                    'opening_bank_balance'        => 0.00,
                    'opening_mobile_bank_balance' => 0.00,
                ]);
            }
            return response()->json(['message' => 'Depot is required.'], 422);
        }

        $this->validateDepotAccess($depotId);

        $depot = DB::table('depots')
            ->where('id', $depotId)
            ->first(['id', 'name', 'opening_cash_balance', 'opening_bank_balance', 'opening_mobile_bank_balance']);

        if (!$depot) {
            return response()->json(['message' => 'Depot not found.'], 404);
        }

        return response()->json([
            'depot_id'                    => (int) $depot->id,
            'depot_name'                  => $depot->name,
            'opening_cash_balance'        => round((float) $depot->opening_cash_balance, 2),
            'opening_bank_balance'        => round((float) $depot->opening_bank_balance, 2),
            'opening_mobile_bank_balance' => round((float) $depot->opening_mobile_bank_balance, 2),
        ]);
    }

    public function updateOpeningBalances(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);

        $request->merge(['depot_id' => $depotId]);

        $validated = $request->validate([
            'depot_id'                    => 'required|integer|exists:depots,id',
            'opening_cash_balance'        => 'nullable|numeric|min:0',
            'opening_bank_balance'        => 'required|numeric|min:0',
            'opening_mobile_bank_balance' => 'required|numeric|min:0',
        ]);

        $this->validateDepotAccess($validated['depot_id']);

        $updatePayload = [
            'opening_bank_balance'        => round((float) $validated['opening_bank_balance'], 2),
            'opening_mobile_bank_balance' => round((float) $validated['opening_mobile_bank_balance'], 2),
            'updated_at'                  => now(),
        ];
        if (array_key_exists('opening_cash_balance', $validated) && $validated['opening_cash_balance'] !== null) {
            $updatePayload['opening_cash_balance'] = round((float) $validated['opening_cash_balance'], 2);
        }

        DB::table('depots')
            ->where('id', $validated['depot_id'])
            ->update($updatePayload);

        $savedCash = (float) DB::table('depots')->where('id', $validated['depot_id'])->value('opening_cash_balance');

        $roleName = strtolower(trim(optional($user->role)->name ?? ''));
        $isAdminRole = ((int) $user->role_id === 2) || ($roleName === 'admin');
        $permissionRevoked = false;

        if ($isAdminRole) {
            $permId = DB::table('permissions')
                ->where('name', 'daily_transaction.opening_bank_balance')
                ->value('id');

            if ($permId) {
                // Scope one-time lock to THIS depot only so other depots sharing role_id=2 are unaffected
                $depotId = (int) $validated['depot_id'];
                $exists = DB::table('depot_permissions')
                    ->where('depot_id', $depotId)
                    ->where('permission_id', $permId)
                    ->exists();
                if ($exists) {
                    DB::table('depot_permissions')
                        ->where('depot_id', $depotId)
                        ->where('permission_id', $permId)
                        ->update(['is_enabled' => false, 'updated_at' => now()]);
                } else {
                    DB::table('depot_permissions')->insert([
                        'depot_id' => $depotId,
                        'permission_id' => $permId,
                        'is_enabled' => false,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
                $permissionRevoked = true;
            }
        }

        return response()->json([
            'status'                      => 'success',
            'message'                     => 'Opening balances updated successfully.',
            'depot_id'                    => (int) $validated['depot_id'],
            'opening_cash_balance'        => round($savedCash, 2),
            'opening_bank_balance'        => round((float) $validated['opening_bank_balance'], 2),
            'opening_mobile_bank_balance' => round((float) $validated['opening_mobile_bank_balance'], 2),
            'permission_revoked'          => $permissionRevoked,
        ]);
    }

    public function index(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $query = DailyTransactionFlow::with([
            'depot',
            'handledByEmployee:id,name,salary_type',
            'handledByUser:id,name',
        ]);

        $this->filterByDepot($query);

        $summaryDepotId = $isSuperAdmin ? null : (int) $user->depot_id;
        if ($request->filled('depot_id')) {
            $this->validateDepotAccess($request->depot_id);
            $summaryDepotId = (int) $request->depot_id;
            $query->where('depot_id', $summaryDepotId);
        }

        $openingBeforeDate = null;
        if ($request->filled('date')) {
            $openingBeforeDate = Carbon::parse($request->date)->toDateString();
            $query->where('date', $openingBeforeDate);
        } else {
            if ($request->filled('date_from')) {
                $openingBeforeDate = Carbon::parse($request->date_from)->toDateString();
                $query->where('date', '>=', $openingBeforeDate);
            }
            if ($request->filled('date_to')) {
                $query->where('date', '<=', Carbon::parse($request->date_to)->toDateString());
            }
        }

        $openings = $this->computeOpeningBalances($summaryDepotId, $openingBeforeDate);

        // Compute reconciliation summary before applying type / payment_method / flow_filter / search filters
        // so day-level Cash-in-Hand and cumulative Bank/Mobile Bank balances remain accurate.
        $summaryRows = (clone $query)
            ->where('affects_cash_balance', true)
            ->where(function ($q) {
                $q->whereNull('cheque_status')
                    ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->select(
                'type',
                'payment_method',
                'flow_kind',
                DB::raw('SUM(amount) as total')
            )
            ->groupBy('type', 'payment_method', 'flow_kind')
            ->get();

        $cashInflow = 0.0;
        $cashOutflow = 0.0;
        $bankInflow = 0.0;
        $bankOutflow = 0.0;
        $mobileBankInflow = 0.0;
        $mobileBankOutflow = 0.0;
        $operationalIncome = 0.0;
        $operationalExpense = 0.0;

        foreach ($summaryRows as $row) {
            $amount = (float) $row->total;
            $method = $row->payment_method ?? 'cash';
            $flowKind = $row->flow_kind ?? 'standard';

            if (!in_array($flowKind, AccountingVoucherService::NON_OPERATIONAL_FLOW_KINDS, true)) {
                if ($row->type === 'income') {
                    $operationalIncome += $amount;
                } else {
                    $operationalExpense += $amount;
                }
            }

            if ($method === 'cash') {
                if ($row->type === 'income') {
                    $cashInflow += $amount;
                } else {
                    $cashOutflow += $amount;
                }
            } elseif ($method === 'bank') {
                if ($row->type === 'income') {
                    $bankInflow += $amount;
                } else {
                    $bankOutflow += $amount;
                }
            } elseif ($method === 'mobile_bank') {
                if ($row->type === 'income') {
                    $mobileBankInflow += $amount;
                } else {
                    $mobileBankOutflow += $amount;
                }
            }
        }

        $cashClosing = round($openings['cash_opening_balance'] + $cashInflow - $cashOutflow, 2);
        $bankClosing = round($openings['bank_opening_balance'] + $bankInflow - $bankOutflow, 2);
        $mobileBankClosing = round($openings['mobile_bank_opening_balance'] + $mobileBankInflow - $mobileBankOutflow, 2);

        if ($request->filled('type') && in_array($request->type, ['income', 'expense'], true)) {
            $query->where('type', $request->type);
        }

        if ($request->filled('payment_method') && in_array($request->payment_method, DailyTransactionFlow::PAYMENT_METHODS, true)) {
            $query->where('payment_method', $request->payment_method);
        }

        if ($request->filled('flow_filter')) {
            $ff = $request->flow_filter;
            if (in_array($ff, ['cash', 'bank', 'mobile_bank'], true)) {
                $query->where('payment_method', $ff);
            } elseif ($ff === 'non_cash_memo') {
                $query->where('flow_kind', 'non_cash_memo');
            } elseif ($ff === 'linked') {
                $query->where('is_linked', true);
            } elseif ($ff === 'owner_equity') {
                $query->whereIn('flow_kind', ['owner_capital', 'owner_drawings']);
            }
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('category', 'LIKE', "%{$search}%")
                    ->orWhere('reference_no', 'LIKE', "%{$search}%")
                    ->orWhere('note', 'LIKE', "%{$search}%");
            });
        }

        $data = $query->orderBy('date', 'desc')->orderBy('id', 'desc')->get();

        return response()->json([
            'data' => $data,
            'summary' => [
                // Cumulative Auto-Opening Hand Cash ('cash')
                'cash_base_opening'           => $openings['cash_base_opening'],
                'cash_opening_balance'        => $openings['cash_opening_balance'],
                'cash_inflow'                 => round($cashInflow, 2),
                'cash_outflow'                => round($cashOutflow, 2),
                'cash_closing_balance'        => $cashClosing,
                'cash_in_hand'                => $cashClosing,

                // Cumulative Corporate Bank ('bank')
                'bank_base_opening'           => $openings['bank_base_opening'],
                'bank_opening_balance'        => $openings['bank_opening_balance'],
                'bank_inflow'                 => round($bankInflow, 2),
                'bank_outflow'                => round($bankOutflow, 2),
                'bank_closing_balance'        => $bankClosing,
                'bank_balance'                => $bankClosing,

                // Cumulative Mobile Banking ('mobile_bank')
                'mobile_bank_base_opening'    => $openings['mobile_bank_base_opening'],
                'mobile_bank_opening_balance' => $openings['mobile_bank_opening_balance'],
                'mobile_bank_inflow'          => round($mobileBankInflow, 2),
                'mobile_bank_outflow'         => round($mobileBankOutflow, 2),
                'mobile_bank_closing_balance' => $mobileBankClosing,

                // Combined liquid balances
                'total_bank_closing'          => round($bankClosing + $mobileBankClosing, 2),
                'total_liquid_balance'        => round($cashClosing + $bankClosing + $mobileBankClosing, 2),

                // Operational totals (excluding contra, owner equity, non_cash_memo)
                'operational_income'          => round($operationalIncome, 2),
                'operational_expense'         => round($operationalExpense, 2),
            ],
            'meta' => [
                'categories' => [
                    'income'  => DailyTransactionFlow::INCOME_CATEGORIES,
                    'expense' => DailyTransactionFlow::EXPENSE_CATEGORIES,
                ],
                'payment_methods' => DailyTransactionFlow::PAYMENT_METHODS,
                'depot_id'        => $summaryDepotId,
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'depot_id'               => 'required|exists:depots,id',
            'date'                   => 'required|date',
            'type'                   => 'required|in:income,expense',
            'payment_method'         => ['nullable', Rule::in(DailyTransactionFlow::PAYMENT_METHODS)],
            'payment_channel'        => 'nullable|string|max:30',
            'bank_name'              => 'nullable|string|max:120',
            'cheque_no'              => 'nullable|string|max:80',
            'cheque_date'            => 'nullable|date',
            'cheque_status'          => 'nullable|in:cleared,pending,bounced',
            'transaction_ref'        => 'nullable|string|max:120',
            'handled_by_employee_id' => 'nullable|integer|exists:employees,id',
            'handled_by_user_id'     => 'nullable|integer|exists:users,id',
            'system_category_key'    => 'nullable|in:owner_capital,owner_drawings',
            'amount'                 => 'required|numeric|min:0.01',
            'category'               => 'required|string|max:255',
            'reference_no'           => 'nullable|string|max:255',
            'note'                   => 'nullable|string',
        ]);

        $this->validateDepotAccess($validated['depot_id']);

        $sysKey = $validated['system_category_key'] ?? null;
        if (!$sysKey) {
            if ($validated['category'] === 'Owner Capital') {
                $sysKey = 'owner_capital';
            } elseif ($validated['category'] === 'Owner Drawings') {
                $sysKey = 'owner_drawings';
            }
        }

        if ($sysKey && isset(AccountingVoucherService::SYSTEM_CATEGORIES[$sysKey])) {
            try {
                $result = $this->voucherService->createFromDailyTransaction(
                    (int) $validated['depot_id'],
                    array_merge($validated, ['flow_kind' => $sysKey]),
                    (int) auth()->id()
                );

                return response()->json([
                    'status'       => 'success',
                    'message'      => 'Transaction added successfully.',
                    'reference_no' => $result['reference_no'],
                    'data'         => $result['dtf'],
                ], 201);
            } catch (DomainException $e) {
                return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
            }
        }

        $norm = $this->voucherService->normalizeMethodAndChannel($validated, true);
        $handledByEmp = !empty($validated['handled_by_employee_id']) ? (int) $validated['handled_by_employee_id'] : null;
        $handledByUser = $this->voucherService->resolveDefaultHandlerUserId(
            (int) $validated['depot_id'],
            !empty($validated['handled_by_user_id']) ? (int) $validated['handled_by_user_id'] : null
        );

        try {
            $this->voucherService->validateHandlers((int) $validated['depot_id'], $handledByEmp, $handledByUser);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }

        $payload = [
            'depot_id'               => (int) $validated['depot_id'],
            'date'                   => $validated['date'],
            'type'                   => $validated['type'],
            'flow_kind'              => 'standard',
            'system_category_key'    => null,
            'payment_method'         => $norm['payment_method'],
            'payment_channel'        => $norm['payment_channel'],
            'bank_name'              => $norm['bank_name'],
            'cheque_no'              => $norm['cheque_no'],
            'cheque_date'            => $norm['cheque_date'],
            'cheque_status'          => $norm['cheque_status'],
            'transaction_ref'        => $norm['transaction_ref'],
            'handled_by_employee_id' => $handledByEmp,
            'handled_by_user_id'     => $handledByUser,
            'is_linked'              => false,
            'affects_cash_balance'   => $norm['affects_cash_balance'],
            'amount'                 => round((float) $validated['amount'], 2),
            'category'               => $validated['category'],
            'note'                   => $validated['note'] ?? null,
        ];

        $referenceInput = isset($validated['reference_no']) ? trim($validated['reference_no']) : '';

        if ($referenceInput === '') {
            $payload['reference_no'] = $this->generateUniqueReference(
                (int) $validated['depot_id'],
                new DailyTransactionFlow(),
                'reference_no',
                'DT'
            );
        } else {
            $payload['reference_no'] = $referenceInput;

            $duplicate = DailyTransactionFlow::where('depot_id', $payload['depot_id'])
                ->where('category', $payload['category'])
                ->where('reference_no', $payload['reference_no'])
                ->exists();

            if ($duplicate) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Duplicate entry found! Same category and reference already exists for this depot.',
                ], 422);
            }
        }

        // Intentionally isolated for standard/manual entries.
        $transaction = DailyTransactionFlow::create($payload);

        return response()->json([
            'status'       => 'success',
            'message'      => 'Transaction added successfully.',
            'reference_no' => $transaction->reference_no,
            'data'         => $transaction,
        ], 201);
    }

    public function show($id)
    {
        $transaction = DailyTransactionFlow::with('depot')->findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        return response()->json($transaction);
    }

    public function update(Request $request, $id)
    {
        if (!\App\Support\ImpersonationContext::hasFullDepotAccess(auth()->user())) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Only Super Admin can update daily transactions.',
            ], 403);
        }

        $transaction = DailyTransactionFlow::findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        if ($transaction->flow_kind === 'non_cash_memo') {
            return response()->json([
                'status'  => 'error',
                'message' => 'This non-cash memo is linked to a Sale invoice. Please edit it from the Sale invoice. / এই নন-ক্যাশ মেমোটি একটি বিক্রয় ইনভয়েসের সাথে যুক্ত। এটি ইনভয়েস থেকে এডিট করুন।',
            ], 422);
        }

        $validated = $request->validate([
            'depot_id'               => 'sometimes|exists:depots,id',
            'date'                   => 'sometimes|date',
            'type'                   => 'sometimes|in:income,expense',
            'payment_method'         => ['sometimes', Rule::in(DailyTransactionFlow::PAYMENT_METHODS)],
            'payment_channel'        => 'nullable|string|max:30',
            'bank_name'              => 'nullable|string|max:120',
            'cheque_no'              => 'nullable|string|max:80',
            'cheque_date'            => 'nullable|date',
            'cheque_status'          => 'nullable|in:cleared,pending,bounced',
            'transaction_ref'        => 'nullable|string|max:120',
            'handled_by_employee_id' => 'nullable|integer|exists:employees,id',
            'handled_by_user_id'     => 'nullable|integer|exists:users,id',
            'principal_paid'         => 'nullable|numeric|min:0',
            'interest_paid'          => 'nullable|numeric|min:0',
            'amount'                 => 'sometimes|numeric|min:0.01',
            'category'               => 'sometimes|string|max:255',
            'reference_no'           => 'nullable|string|max:255',
            'note'                   => 'nullable|string',
        ]);

        if ($transaction->is_linked && in_array($transaction->source_type, AccountingVoucherService::LINKED_SOURCE_TYPES, true)) {
            $this->ensureLinkedModulePermission($transaction->source_type, 'edit');
            try {
                $result = match ($transaction->source_type) {
                    'customer_payment' => $this->voucherService->updateLinkedCustomerCollection($transaction, $validated, (int) auth()->id()),
                    'supplier_payment' => $this->voucherService->updateLinkedSupplierPayment($transaction, $validated),
                    'employee_payment' => $this->voucherService->updateLinkedEmployeePayment($transaction, $validated),
                    'loan_payment'     => $this->voucherService->updateLinkedLoanPayment($transaction, $validated),
                };

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Linked transaction updated on both sides successfully.',
                    'data'    => $result['dtf'],
                ]);
            } catch (DomainException $e) {
                return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
            }
        }

        if (isset($validated['depot_id'])) {
            $this->validateDepotAccess($validated['depot_id']);
        }

        $newDepotId = $validated['depot_id'] ?? $transaction->depot_id;
        $newCategory = $validated['category'] ?? $transaction->category;

        if (array_key_exists('reference_no', $validated)) {
            $refTrimmed = trim((string) ($validated['reference_no'] ?? ''));
            $validated['reference_no'] = $refTrimmed === ''
                ? $this->generateUniqueReference((int) $newDepotId, new DailyTransactionFlow(), 'reference_no', 'DT')
                : $refTrimmed;
        }

        $newReference = $validated['reference_no'] ?? $transaction->reference_no;

        if ($newReference !== null && $newReference !== '') {
            $duplicate = DailyTransactionFlow::where('depot_id', $newDepotId)
                ->where('category', $newCategory)
                ->where('reference_no', $newReference)
                ->where('id', '!=', $id)
                ->exists();

            if ($duplicate) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Another entry exists with same category and reference number.',
                ], 422);
            }
        }

        if (!empty($transaction->transfer_group_id)) {
            $syncPayload = [
                'date'   => $validated['date'] ?? $transaction->date,
                'amount' => $validated['amount'] ?? $transaction->amount,
            ];
            if (array_key_exists('note', $validated)) {
                $syncPayload['note'] = $validated['note'];
            }

            DB::transaction(function () use ($transaction, $syncPayload) {
                DailyTransactionFlow::where('depot_id', $transaction->depot_id)
                    ->where('transfer_group_id', $transaction->transfer_group_id)
                    ->update(array_merge($syncPayload, ['updated_at' => now()]));
            });

            $transaction->refresh();

            return response()->json([
                'status'  => 'success',
                'message' => 'Contra transfer (both sides) synchronized successfully.',
                'data'    => $transaction,
            ]);
        }

        $norm = $this->voucherService->normalizeMethodAndChannel(array_merge([
            'payment_method'  => $transaction->payment_method,
            'payment_channel' => $transaction->payment_channel,
            'bank_name'       => $transaction->bank_name,
            'cheque_no'       => $transaction->cheque_no,
            'cheque_date'     => $transaction->cheque_date,
            'cheque_status'   => $transaction->cheque_status,
            'transaction_ref' => $transaction->transaction_ref,
        ], $validated), true);

        $validated['payment_method'] = $norm['payment_method'];
        $validated['payment_channel'] = $norm['payment_channel'];
        $validated['bank_name'] = $norm['bank_name'];
        $validated['cheque_no'] = $norm['cheque_no'];
        $validated['cheque_date'] = $norm['cheque_date'];
        $validated['cheque_status'] = $norm['cheque_status'];
        $validated['transaction_ref'] = $norm['transaction_ref'];
        $validated['affects_cash_balance'] = $norm['affects_cash_balance'];

        $transaction->update($validated);
        $transaction->refresh();

        return response()->json([
            'status'  => 'success',
            'message' => 'Transaction updated successfully.',
            'data'    => $transaction,
        ]);
    }

    public function contraTransfer(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);
        $request->merge(['depot_id' => $depotId]);

        $validated = $request->validate([
            'depot_id'    => 'required|integer|exists:depots,id',
            'date'        => 'required|date',
            'from_method' => ['required', Rule::in(DailyTransactionFlow::PAYMENT_METHODS)],
            'to_method'   => ['required', Rule::in(DailyTransactionFlow::PAYMENT_METHODS), 'different:from_method'],
            'amount'      => 'required|numeric|min:0.01',
            'note'        => 'nullable|string|max:500',
        ]);

        $this->validateDepotAccess($validated['depot_id']);

        $labels = [
            'cash'        => 'Hand Cash',
            'bank'        => 'Corporate Bank',
            'mobile_bank' => 'Mobile Banking',
        ];

        $fromLabel = $labels[$validated['from_method']];
        $toLabel = $labels[$validated['to_method']];
        $amount = round((float) $validated['amount'], 2);
        $groupId = 'CT-' . $validated['depot_id'] . '-' . now()->format('YmdHis') . '-' . substr(uniqid(), -5);

        return DB::transaction(function () use ($validated, $fromLabel, $toLabel, $amount, $groupId) {
            $ref = $this->generateUniqueReference(
                (int) $validated['depot_id'],
                new DailyTransactionFlow(),
                'reference_no',
                'CT'
            );

            $userNote = isset($validated['note']) && trim($validated['note']) !== ''
                ? trim($validated['note'])
                : null;

            $outTx = DailyTransactionFlow::create([
                'depot_id'          => $validated['depot_id'],
                'date'              => $validated['date'],
                'type'              => 'expense',
                'payment_method'    => $validated['from_method'],
                'transfer_group_id' => $groupId,
                'amount'            => $amount,
                'category'          => "Contra Transfer to {$toLabel}",
                'reference_no'      => $ref,
                'note'              => $userNote ?: "Transferred from {$fromLabel} to {$toLabel}",
            ]);

            $inTx = DailyTransactionFlow::create([
                'depot_id'          => $validated['depot_id'],
                'date'              => $validated['date'],
                'type'              => 'income',
                'payment_method'    => $validated['to_method'],
                'transfer_group_id' => $groupId,
                'amount'            => $amount,
                'category'          => "Contra Transfer from {$fromLabel}",
                'reference_no'      => $ref,
                'note'              => $userNote ?: "Received from {$fromLabel} into {$toLabel}",
            ]);

            return response()->json([
                'status'            => 'success',
                'message'           => "Contra transfer recorded: {$fromLabel} → {$toLabel}",
                'reference_no'      => $ref,
                'transfer_group_id' => $groupId,
                'data'              => [
                    'out' => $outTx,
                    'in'  => $inTx,
                ],
            ], 201);
        });
    }

    public function destroy($id)
    {
        if (!\App\Support\ImpersonationContext::hasFullDepotAccess(auth()->user())) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Only Super Admin can delete daily transactions.',
            ], 403);
        }

        $transaction = DailyTransactionFlow::findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        if ($transaction->flow_kind === 'non_cash_memo') {
            return response()->json([
                'status'  => 'error',
                'message' => 'This non-cash memo is linked to a Sale invoice. Please edit or delete from the Sale invoice. / এই নন-ক্যাশ মেমোটি বিক্রয় ইনভয়েসের সাথে যুক্ত।',
            ], 422);
        }

        try {
            $deletedCount = DB::transaction(function () use ($transaction) {
                if ($transaction->is_linked && in_array($transaction->source_type, AccountingVoucherService::LINKED_SOURCE_TYPES, true)) {
                    $this->ensureLinkedModulePermission($transaction->source_type, 'delete');
                    match ($transaction->source_type) {
                        'customer_payment' => $this->voucherService->deleteLinkedCustomerCollection($transaction, null, null),
                        'supplier_payment' => $this->voucherService->deleteLinkedSupplierPayment($transaction, null, null),
                        'employee_payment' => $this->voucherService->deleteLinkedEmployeePayment($transaction, null, null),
                        'loan_payment'     => $this->voucherService->deleteLinkedLoanPayment($transaction, null, null),
                    };
                    return 2;
                }

                if (!empty($transaction->transfer_group_id)) {
                    return DailyTransactionFlow::where('depot_id', $transaction->depot_id)
                        ->where('transfer_group_id', $transaction->transfer_group_id)
                        ->delete();
                }
                $transaction->delete();
                return 1;
            });
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }

        return response()->json([
            'status'        => 'success',
            'message'       => $deletedCount > 1
                ? 'Linked / Contra transaction (both sides) deleted successfully.'
                : 'Transaction deleted successfully.',
            'deleted_count' => $deletedCount,
        ]);
    }

    public function formOptions(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);

        if (!$depotId) {
            return response()->json(['message' => 'Depot is required.'], 422);
        }
        $this->validateDepotAccess($depotId);

        return response()->json([
            'depot_id' => $depotId,
            'accounts' => [
                ['value' => 'cash', 'label' => 'Hand Cash', 'label_bn' => 'হাতের নগদ ক্যাশ'],
                ['value' => 'bank', 'label' => 'Corporate Bank', 'label_bn' => 'কর্পোরেট ব্যাংক'],
                ['value' => 'mobile_bank', 'label' => 'Mobile Banking', 'label_bn' => 'মোবাইল ব্যাংকিং'],
            ],
            'channels' => AccountingVoucherService::VALID_CHANNELS_BY_METHOD,
            'system_categories' => array_values(AccountingVoucherService::SYSTEM_CATEGORIES),
            'categories' => [
                'income' => array_merge(DailyTransactionFlow::INCOME_CATEGORIES, ['Owner Capital']),
                'expense' => array_merge(DailyTransactionFlow::EXPENSE_CATEGORIES, ['Owner Drawings']),
            ],
            'employees' => Employee::where('depot_id', $depotId)
                ->where('status', 'active')
                ->orderBy('name')
                ->get(['id', 'name', 'designation', 'salary_type']),
            'users' => User::where('depot_id', $depotId)
                ->where('role_id', '!=', 1)
                ->where('status', 1)
                ->orderBy('name')
                ->get(['id', 'name', 'role_id']),
            'customers' => Customer::where('depot_id', $depotId)
                ->orderBy('organization_name')
                ->get(['id', 'organization_name', 'owner_name', 'phone']),
            'suppliers' => Supplier::where('depot_id', $depotId)
                ->orderBy('company_name')
                ->get(['id', 'company_name', 'agent_name', 'phone']),
            'loans' => (function () use ($depotId) {
                $scheduleService = app(\App\Services\LoanScheduleService::class);
                return Loan::with(['ledgers', 'payments', 'schedules'])
                    ->where('depot_id', $depotId)
                    ->where('status', 'active')
                    ->orderBy('lender_name')
                    ->get()
                    ->map(function ($loan) use ($scheduleService) {
                        $b = $scheduleService->getLoanBreakdown($loan, $loan->ledgers, $loan->payments, $loan->schedules);
                        return [
                            'id' => $loan->id,
                            'loan_code' => $loan->loan_code,
                            'loan_code_display' => $b['loan_code_display'],
                            'lender_name' => $loan->lender_name,
                            'lender_type' => $loan->lender_type,
                            'principal_amount' => $loan->principal_amount,
                            'status' => $loan->status,
                            'accrual_mode' => $b['accrual_mode'],
                            'remaining_principal' => $b['remaining_principal'],
                            'unpaid_interest' => $b['unpaid_interest'],
                            'unpaid_charges' => $b['unpaid_charges'],
                            'current_balance_due' => $b['current_balance_due'],
                            'display_balance' => $b['display_balance'],
                            'balance_meta' => $b['balance_meta'],
                        ];
                    });
            })(),
            'balances' => $this->voucherService->computeAccountBalances($depotId),
        ]);
    }

    public function previewImpact(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);
        if (!$depotId) {
            return response()->json(['message' => 'Depot is required.'], 422);
        }
        $this->validateDepotAccess($depotId);

        $validated = $request->validate([
            'date'                   => 'nullable|date',
            'type'                   => 'nullable|in:income,expense',
            'flow_kind'              => 'nullable|string|max:40',
            'payment_method'         => 'nullable|string|max:40',
            'payment_channel'        => 'nullable|string|max:30',
            'cheque_status'          => 'nullable|in:cleared,pending,bounced',
            'amount'                 => 'nullable|numeric|min:0',
            'customer_id'            => 'nullable|integer',
            'supplier_id'            => 'nullable|integer',
            'employee_id'            => 'nullable|integer',
            'loan_id'                => 'nullable|integer',
        ]);

        return response()->json($this->voucherService->previewImpact($depotId, $validated));
    }

    public function storeLinkedVoucher(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);
        $request->merge(['depot_id' => $depotId]);

        $validated = $request->validate([
            'depot_id'                 => 'required|integer|exists:depots,id',
            'flow_kind'                => 'required|in:owner_capital,owner_drawings,linked_customer_collection,linked_supplier_payment,linked_employee_payment,linked_loan_payment',
            'date'                     => 'required|date',
            'amount'                   => 'required|numeric|min:0.01|max:99999999.99',
            'payment_method'           => 'nullable|string|max:40',
            'payment_channel'          => 'nullable|string|max:30',
            'bank_name'                => 'nullable|string|max:120',
            'cheque_no'                => 'nullable|string|max:80',
            'cheque_date'              => 'nullable|date',
            'cheque_status'            => 'nullable|in:cleared,pending,bounced',
            'transaction_ref'          => 'nullable|string|max:120',
            'handled_by_employee_id'   => 'nullable|integer|exists:employees,id',
            'handled_by_user_id'       => 'nullable|integer|exists:users,id',
            'customer_id'              => 'required_if:flow_kind,linked_customer_collection|nullable|integer|exists:customers,id',
            'collected_by_employee_id' => 'nullable|integer|exists:employees,id',
            'supplier_id'              => 'required_if:flow_kind,linked_supplier_payment|nullable|integer|exists:suppliers,id',
            'employee_id'              => 'required_if:flow_kind,linked_employee_payment|nullable|integer|exists:employees,id',
            'employee_payment_type'    => 'nullable|in:salary pay,advance,bonus,ta da',
            'month'                    => 'nullable|date_format:Y-m',
            'loan_id'                  => 'required_if:flow_kind,linked_loan_payment|nullable|integer|exists:loans,id',
            'principal_paid'           => 'nullable|numeric|min:0|max:99999999.99',
            'interest_paid'            => 'nullable|numeric|min:0|max:99999999.99',
            'reference_no'             => 'nullable|string|max:255',
            'note'                     => 'nullable|string|max:1000',
        ]);

        $this->validateDepotAccess((int) $validated['depot_id']);
        $this->ensureLinkedModulePermission($validated['flow_kind'], 'create');

        try {
            $result = $this->voucherService->createFromDailyTransaction(
                (int) $validated['depot_id'],
                $validated,
                (int) $user->id
            );

            return response()->json([
                'status'       => 'success',
                'message'      => 'Linked voucher recorded successfully.',
                'reference_no' => $result['reference_no'],
                'data'         => $result['dtf'],
            ], 201);
        } catch (DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    public function report(Request $request)
    {
        $reportDateInput = $request->input('date') ?? $request->input('start_date');

        if (!$reportDateInput) {
            return response()->json([
                'error' => 'Please select a date to generate report.',
            ], 422);
        }

        $request->merge(['date' => $reportDateInput]);
        $request->validate([
            'date' => 'required|date',
        ]);

        $user = auth()->user();
        $depotId = $request->depot_id ?? $user->depot_id;

        if ((int) $user->role_id === 1 && !$request->filled('depot_id')) {
            return response()->json([
                'error' => 'Please select a depot to generate report.',
            ], 400);
        }

        $this->validateDepotAccess($depotId);

        $reportDate = Carbon::parse($request->date)->toDateString();
        $formattedDate = Carbon::parse($reportDate)->format('d-m-Y');

        $openings = $this->computeOpeningBalances((int) $depotId, $reportDate);

        $transactions = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where('date', $reportDate)
            ->orderBy('id', 'asc')
            ->get();

        $bankRows = [];
        $mobileBankRows = [];
        $cashRows = [];
        $bankSl = 1;
        $mobileBankSl = 1;
        $cashSl = 1;
        $bankInflow = 0.0;
        $bankOutflow = 0.0;
        $mobileBankInflow = 0.0;
        $mobileBankOutflow = 0.0;
        $cashInflow = 0.0;
        $cashOutflow = 0.0;
        $nonContraIncome = 0.0;
        $nonContraExpense = 0.0;
        $allRows = [];
        $allSl = 1;

        foreach ($transactions as $tx) {
            $method = $tx->payment_method ?? 'cash';
            $methodLabel = match ($method) {
                'bank' => 'Corporate Bank',
                'mobile_bank' => 'Mobile Banking',
                default => 'Hand Cash',
            };
            $amount = (float) $tx->amount;
            $income = $tx->type === 'income' ? $amount : 0.0;
            $expense = $tx->type === 'expense' ? $amount : 0.0;
            $isContra = !empty($tx->transfer_group_id);
            $flowKind = $tx->flow_kind ?? 'standard';
            $affectsCash = !isset($tx->affects_cash_balance) || (bool) $tx->affects_cash_balance;
            $chequeStatus = $tx->cheque_status ?? null;
            $countsInCashBook = $affectsCash && !in_array($chequeStatus, ['pending', 'bounced'], true);

            if (!$isContra && !in_array($flowKind, AccountingVoucherService::NON_OPERATIONAL_FLOW_KINDS, true) && $countsInCashBook) {
                $nonContraIncome += $income;
                $nonContraExpense += $expense;
            }

            $allRows[] = [
                'sl'             => $allSl++,
                'date'           => $formattedDate,
                'category'       => $tx->category,
                'reference'      => $tx->reference_no ?? '—',
                'payment_method' => $methodLabel,
                'method_key'     => $method,
                'type'           => ucfirst($tx->type),
                'income'         => $income,
                'expense'        => $expense,
                'note'           => $tx->note ?? '',
            ];

            if ($method === 'cash') {
                if ($countsInCashBook) {
                    $cashInflow += $income;
                    $cashOutflow += $expense;
                }
                $cashRows[] = [
                    'sl'             => $cashSl++,
                    'reference'      => $tx->reference_no ?? '—',
                    'category'       => $tx->category,
                    'payment_method' => $methodLabel,
                    'income'         => $income,
                    'expense'        => $expense,
                    'note'           => $tx->note ?? '',
                ];
            } elseif ($method === 'bank') {
                if ($countsInCashBook) {
                    $bankInflow += $income;
                    $bankOutflow += $expense;
                }
                $bankRows[] = [
                    'sl'             => $bankSl++,
                    'reference'      => $tx->reference_no ?? '—',
                    'category'       => $tx->category,
                    'payment_method' => $methodLabel,
                    'income'         => $income,
                    'expense'        => $expense,
                    'note'           => $tx->note ?? '',
                ];
            } elseif ($method === 'mobile_bank') {
                if ($countsInCashBook) {
                    $mobileBankInflow += $income;
                    $mobileBankOutflow += $expense;
                }
                $mobileBankRows[] = [
                    'sl'             => $mobileBankSl++,
                    'reference'      => $tx->reference_no ?? '—',
                    'category'       => $tx->category,
                    'payment_method' => $methodLabel,
                    'income'         => $income,
                    'expense'        => $expense,
                    'note'           => $tx->note ?? '',
                ];
            }
        }

        $cashClosing = round($openings['cash_opening_balance'] + $cashInflow - $cashOutflow, 2);
        $bankClosing = round($openings['bank_opening_balance'] + $bankInflow - $bankOutflow, 2);
        $mobileBankClosing = round($openings['mobile_bank_opening_balance'] + $mobileBankInflow - $mobileBankOutflow, 2);
        // Exclude internal contra transfers from overall income/expense totals
        // while keeping them inside per-account inflows, outflows, and closing balances.
        $totalIncome = $nonContraIncome;
        $totalExpense = $nonContraExpense;

        $reportScope = in_array($request->query('scope'), ['all', 'cash', 'bank', 'mobile_bank'], true)
            ? $request->query('scope')
            : 'all';

        $depot = DB::table('depots')->find($depotId);
        $data = [
            'depot'                    => $depot,
            'reportDate'               => $formattedDate,
            'startDate'                => $formattedDate,
            'endDate'                  => $formattedDate,
            'reportScope'              => $reportScope,
            'bankRows'                 => $bankRows,
            'mobileBankRows'           => $mobileBankRows,
            'cashRows'                 => $cashRows,
            'bankOpeningBalance'       => $openings['bank_opening_balance'],
            'bankInflow'               => round($bankInflow, 2),
            'bankOutflow'              => round($bankOutflow, 2),
            'bankBalance'              => $bankClosing,
            'bankClosingBalance'       => $bankClosing,
            'mobileBankOpeningBalance' => $openings['mobile_bank_opening_balance'],
            'mobileBankInflow'         => round($mobileBankInflow, 2),
            'mobileBankOutflow'        => round($mobileBankOutflow, 2),
            'mobileBankClosingBalance' => $mobileBankClosing,
            'cashOpeningBalance'       => $openings['cash_opening_balance'],
            'cashInflow'               => round($cashInflow, 2),
            'cashOutflow'              => round($cashOutflow, 2),
            'cashClosingBalance'       => $cashClosing,
            'cashInHand'               => $cashClosing,
            'totalBankClosing'         => round($bankClosing + $mobileBankClosing, 2),
            'totalLiquidBalance'       => round($cashClosing + $bankClosing + $mobileBankClosing, 2),
            'rows'                     => $allRows,
            'totalIncome'              => round($totalIncome, 2),
            'totalExpense'             => round($totalExpense, 2),
            'netBalance'               => round($totalIncome - $totalExpense, 2),
            'generatedBy'              => $user->name ?? 'System',
        ];

        return PdfGenerator::stream(
            'pdf.daily_transaction_flow',
            $data,
            'daily_transaction_summary_' . $reportDate . '.pdf',
            'A4',
            'P',
            ['top' => 28, 'right' => 9, 'bottom' => 22, 'left' => 9, 'header' => 6, 'footer' => 6],
            $depot->name ?? 'ERP SYSTEM',
            0.07
        );
    }
}
