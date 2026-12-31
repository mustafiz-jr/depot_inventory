<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\CustomerPayment;
use App\Models\Depot;
use App\Models\Employee;
use App\Services\AccountingVoucherService;
use App\Support\PdfGenerator;
use App\Traits\DepotAccessTrait;
use App\Traits\ReferenceNumberGenerator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class CustomerController extends Controller
{
    use DepotAccessTrait, ReferenceNumberGenerator;


    public function index()
    {
        $query = Customer::query();
        $this->filterByDepot($query);
        return response()->json($query->get(), 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'depot_id'          => 'required|exists:depots,id',
            'organization_name' => 'required|string|max:255',
            'owner_name'        => 'required|string|max:255',
            'phone'             => 'nullable|string|max:20',
            'email'             => 'nullable|email|max:255',
            'address'           => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }


        $validated = $validator->validated();
        $this->validateDepotAccess($validated['depot_id']);

        $customer = Customer::create($validated);

        return response()->json([
            'message' => 'Customer created successfully!',
            'data'    => $customer
        ], 201);
    }

    public function show($id)
    {
        $customer = Customer::with('depot')->findOrFail($id);

        $this->validateDepotAccess($customer->depot_id);

        return response()->json([
            'status' => 'success',
            'data'   => $customer
        ], 200);
    }

    public function update(Request $request, $id)
    {
        $customer = Customer::findOrFail($id);

        $this->validateDepotAccess($customer->depot_id);

        $validator = Validator::make($request->all(), [
            'depot_id'          => 'sometimes|required|exists:depots,id',
            'organization_name' => 'sometimes|required|string|max:255',
            'owner_name'        => 'sometimes|required|string|max:255',
            'phone'             => 'nullable|string|max:20',
            'email'             => 'nullable|email|max:255',
            'address'           => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }


        $validated = $validator->validated();
        if (array_key_exists('depot_id', $validated)) {
            $this->validateDepotAccess($validated['depot_id']);
        }

        $customer->update($validated);

        return response()->json([
            'message' => 'Customer updated successfully!',
            'data'    => $customer
        ], 200);
    }

    public function destroy($id)
    {
        $customer = Customer::findOrFail($id);

        $this->validateDepotAccess($customer->depot_id);

        try {
            $customer->delete();

            return response()->json([
                'success' => true,
                'message' => 'Customer deleted successfully!'
            ], 200);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->getCode() == 23000 && str_contains($e->getMessage(), 'foreign key')) {
                $message = 'Unable to delete this customer. ' .
                    'The customer has existing sales records, and some of those sales items ' .
                    'are linked to return entries in the system. ' .
                    'Please remove or reassign the related sales return items before deleting this customer.';

                return response()->json([
                    'success' => false,
                    'message' => $message
                ], 409);
            }

            Log::error('Customer deletion error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Something went wrong. Please try again later.'
            ], 500);
        }
    }



    public function collection(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'customer_id'              => 'required|integer|exists:customers,id',
            'depot_id'                 => 'required|integer|exists:depots,id',
            'transaction_type'         => 'nullable|in:payment',
            'payment_date'             => 'required|date',
            'amount'                   => 'required|numeric|min:0.01|max:99999999.99',
            'payment_method'           => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'collected_by_employee_id' => 'nullable|integer|exists:employees,id',
            'collection_method'        => 'nullable|in:cash,mobile_bank,corporate_bank',
            'note'                     => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $validated = $validator->validated();
        $this->validateDepotAccess((int) $validated['depot_id']);

        return DB::transaction(function () use ($validated) {
            $customer = Customer::lockForUpdate()->findOrFail($validated['customer_id']);
            if ((int) $customer->depot_id !== (int) $validated['depot_id']) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Customer does not belong to the selected depot.'
                ], 403);
            }

            $user = auth()->user();
            $depotId = (int) $validated['depot_id'];
            $customerId = (int) $validated['customer_id'];

            $collectedByEmployeeId = null;
            if (!empty($validated['collected_by_employee_id'])) {
                $collector = Employee::where('depot_id', $depotId)->findOrFail($validated['collected_by_employee_id']);
                $collectedByEmployeeId = $collector->id;
            }

            $collectionMethod = $validated['collection_method'] ?? match ($validated['payment_method']) {
                'cash' => 'cash',
                'bank', 'cheque', 'card' => 'corporate_bank',
                default => null,
            };

            // Always record collection endpoint entries strictly as 'payment' (credit)
            $payment = CustomerPayment::create([
                'depot_id'         => $depotId,
                'customer_id'      => $customerId,
                'transaction_type' => 'payment',
                'payment_date'     => $validated['payment_date'],
                'payment_method'   => $validated['payment_method'],
                'amount'           => round((float) $validated['amount'], 2),
                'note'             => $validated['note'] ?? null,
                'approved_by'      => $user->id,
            ]);

            $referenceNo = $this->generateUniqueReference(
                $depotId,
                new CustomerLedger(),
                'reference_no',
                'CL'
            );

            $ledger = CustomerLedger::create([
                'depot_id'                 => $depotId,
                'customer_id'              => $customerId,
                'payment_id'               => $payment->id,
                'collected_by_employee_id' => $collectedByEmployeeId,
                'collection_method'        => $collectionMethod,
                'type'                     => 'Payment',
                'date'                     => $validated['payment_date'],
                'reference_no'             => $referenceNo,
                'debit'                    => 0,
                'credit'                   => round((float) $validated['amount'], 2),
            ]);

            app(AccountingVoucherService::class)->syncCustomerCollectionFromPayment(
                $payment,
                $ledger,
                request()->only([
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

            return response()->json([
                'status'       => 'success',
                'message'      => 'Transaction posted successfully!',
                'reference_no' => $referenceNo,
            ], 201);
        });
    }

    // ==================== ADJUSTMENT ====================

    public function adjustment(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'customer_id'      => 'required|integer|exists:customers,id',
            'depot_id'         => 'required|integer|exists:depots,id',
            'payment_date'     => 'required|date',
            'amount'           => 'required|numeric|min:0.01|max:99999999.99',
            'note'             => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $this->validateDepotAccess($request->depot_id);

        $customer = Customer::findOrFail($request->customer_id);
        if ($customer->depot_id != $request->depot_id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Customer does not belong to the selected depot.'
            ], 400);
        }

        return DB::transaction(function () use ($request) {
            $user = auth()->user();
            $depotId = $request->depot_id;
            $customerId = $request->customer_id;

            $payment = CustomerPayment::create([
                'depot_id'         => $depotId,
                'customer_id'      => $customerId,
                'transaction_type' => 'adjustment',
                'payment_date'     => $request->payment_date,
                'payment_method'   => 'other',
                'amount'           => $request->amount,
                'note'             => $request->note ?? 'Adjustment Entry',
                'approved_by'      => $user->id,
            ]);

            $referenceNo = $this->generateUniqueReference(
                $depotId,
                new CustomerLedger(),
                'reference_no',
                'CL'
            );

            CustomerLedger::create([
                'depot_id'     => $depotId,
                'customer_id'  => $customerId,
                'payment_id'   => $payment->id,
                'type'         => 'Adjustment',
                'reference_no' => $referenceNo,
                'date'         => $request->payment_date,
                'debit'        => $request->amount,
                'credit'       => 0.00,
            ]);

            return response()->json([
                'status'       => 'success',
                'message'      => 'Customer due increased successfully',
                'reference_no' => $referenceNo,
            ], 201);
        });
    }

    // ==================== UPDATE COLLECTION ====================

    public function updateCollection(Request $request, $id)
    {
        $payment = CustomerPayment::findOrFail($id);

        $this->validateDepotAccess($payment->depot_id);

        if ($payment->transaction_type !== 'payment') {
            return response()->json([
                'status' => 'error',
                'message' => 'Invalid operation. This entry is not a collection.'
            ], 400);
        }

        $validated = $request->validate([
            'amount'                   => 'required|numeric|min:0.01|max:99999999.99',
            'payment_date'             => 'required|date',
            'payment_method'           => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'collected_by_employee_id' => 'nullable|integer|exists:employees,id',
            'collection_method'        => 'nullable|in:cash,mobile_bank,corporate_bank',
            'note'                     => 'nullable|string|max:1000',
        ]);

        try {
            return DB::transaction(function () use ($request, $validated, $id) {
                $payment = CustomerPayment::lockForUpdate()->findOrFail($id);
                $this->validateDepotAccess($payment->depot_id);
                $ledger = CustomerLedger::where('payment_id', $payment->id)
                    ->where('depot_id', $payment->depot_id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $voucherService = app(AccountingVoucherService::class);
                $voucherService->assertCollectorSnapshotUnlocked((int) $payment->depot_id, $ledger->collected_by_employee_id, $ledger->date);

                $collectedByEmployeeId = $ledger->collected_by_employee_id;
                if ($request->has('collected_by_employee_id')) {
                    if (!empty($validated['collected_by_employee_id'])) {
                        $collector = Employee::where('depot_id', $payment->depot_id)->findOrFail($validated['collected_by_employee_id']);
                        $collectedByEmployeeId = $collector->id;
                    } else {
                        $collectedByEmployeeId = null;
                    }
                }

                $voucherService->assertCollectorSnapshotUnlocked((int) $payment->depot_id, $collectedByEmployeeId, $validated['payment_date']);

                $collectionMethod = $ledger->collection_method;
                if ($request->has('collection_method')) {
                    $collectionMethod = $validated['collection_method'] ?? null;
                } elseif ($collectionMethod === null) {
                    $collectionMethod = match ($validated['payment_method']) {
                        'cash' => 'cash',
                        'bank', 'cheque', 'card' => 'corporate_bank',
                        default => null,
                    };
                }

                $payment->update([
                    'payment_date'   => $validated['payment_date'],
                    'payment_method' => $validated['payment_method'],
                    'amount'         => round((float) $validated['amount'], 2),
                    'note'           => $validated['note'] ?? $payment->note,
                ]);

                $ledger->update([
                    'date'                     => $validated['payment_date'],
                    'collected_by_employee_id' => $collectedByEmployeeId,
                    'collection_method'        => $collectionMethod,
                    'credit'                   => round((float) $validated['amount'], 2),
                    'debit'                    => 0.00,
                ]);

                if ($payment->daily_transaction_id || $request->hasAny(['payment_channel', 'bank_name', 'cheque_no', 'cheque_date', 'cheque_status', 'transaction_ref'])) {
                    $voucherService->syncCustomerCollectionFromPayment(
                        $payment->fresh(),
                        $ledger->fresh(),
                        $request->only([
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

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Collection updated successfully!'
                ]);
            });
        } catch (\DomainException $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        }
    }

    // ==================== UPDATE ADJUSTMENT ====================

    public function updateAdjustment(Request $request, $id)
    {
        $payment = CustomerPayment::findOrFail($id);

        $this->validateDepotAccess($payment->depot_id);

        if ($payment->transaction_type !== 'adjustment') {
            return response()->json([
                'status' => 'error',
                'message' => 'Invalid operation. This entry is not an adjustment.'
            ], 400);
        }

        $validated = $request->validate([
            'amount'       => 'required|numeric|min:0.01|max:99999999.99',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string|max:1000',
        ]);

        return DB::transaction(function () use ($validated, $id) {
            $payment = CustomerPayment::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($payment->depot_id);
            $ledger = CustomerLedger::where('payment_id', $payment->id)
                ->where('depot_id', $payment->depot_id)
                ->lockForUpdate()
                ->firstOrFail();

            $payment->update([
                'payment_date' => $validated['payment_date'],
                'amount'       => round((float) $validated['amount'], 2),
                'note'         => $validated['note'] ?? $payment->note,
            ]);

            $ledger->update([
                'date'   => $validated['payment_date'],
                'debit'  => round((float) $validated['amount'], 2),
                'credit' => 0.00,
            ]);

            return response()->json([
                'status'  => 'success',
                'message' => 'Adjustment updated successfully!'
            ]);
        });
    }

    // ==================== LEDGER & REPORTS ====================

    public function ledger(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'from_date'   => 'nullable|date',
            'to_date'     => 'nullable|date|after_or_equal:from_date',
        ]);

        $customer = Customer::findOrFail($request->customer_id);
        $this->validateDepotAccess($customer->depot_id);

        $query = CustomerLedger::where('customer_id', $request->customer_id)
            ->with('customer_payments');

        $this->filterByDepot($query);

        if ($request->from_date && $request->to_date) {
            $query->whereBetween('date', [$request->from_date . ' 00:00:00', $request->to_date . ' 23:59:59']);
        }

        $ledgers = $query->orderBy('id', 'asc')->get();

        return response()->json([
            'status' => 'success',
            'customer' => Customer::find($request->customer_id, ['organization_name', 'owner_name']),
            'data' => $ledgers
        ], 200);
    }

    public function ledgerCustomer(Request $request)
    {
        $user = auth()->user();
        $query = Customer::with('depot');

        if ($this->isSuperAdminUser($user)) {
            if ($request->filled('depot_id')) {
                $this->validateDepotAccess($request->depot_id);
                $query->where('depot_id', (int) $request->depot_id);
            } else {
                return response()->json([], 200);
            }
        } else {
            $this->filterByDepot($query);
        }

        return response()->json($query->latest()->get(), 200);
    }

    public function getBalance(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
        ]);

        $customer = Customer::findOrFail($request->customer_id);
        $this->validateDepotAccess($customer->depot_id);

        $balance = CustomerLedger::where('customer_id', $request->customer_id)
            ->where('depot_id', $customer->depot_id)
            ->selectRaw('SUM(credit - debit) as balance')
            ->value('balance') ?? 0;

        $displayBalance = \App\Support\BalanceSignFormatter::normalizeFromRaw('customer', (float) $balance, 'credit-debit');

        return response()->json([
            'status'          => 'success',
            'balance'         => (float) $balance,
            'display_balance' => $displayBalance,
            'balance_meta'    => \App\Support\BalanceSignFormatter::describe('customer', $displayBalance),
        ]);
    }

    public function ledgerShow(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
        ]);

        $customer = Customer::findOrFail($request->customer_id);
        $this->validateDepotAccess($customer->depot_id);

        $depotId = $customer->depot_id;

        $baseQuery = CustomerLedger::where('customer_id', $request->customer_id)
            ->where('depot_id', $depotId);

        $openingBalance = (clone $baseQuery)
            ->where('date', '<', $request->start_date)
            ->selectRaw('SUM(credit - debit) as balance')
            ->value('balance') ?? 0;

        $ledgers = $baseQuery
            ->whereBetween('date', [$request->start_date, $request->end_date])
            ->with(['payment', 'sale', 'salesReturn'])
            ->orderBy('date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $ledgerData = $ledgers->map(function ($ledger) {
            $type = strtolower($ledger->type);
            $transaction_type = ucfirst($type);
            $payment_method = null;
            $note = null;

            if (in_array($type, ['payment', 'adjustment']) && $ledger->payment) {
                $transaction_type = $ledger->payment->transaction_type;
                $payment_method = $ledger->payment->payment_method;
                $note = $ledger->payment->note;
            } elseif ($type == 'sale' && $ledger->sale) {
                $transaction_type = 'Sale';
                $note = $ledger->sale->note;
            } elseif ($type == 'sales return' && $ledger->salesReturn) {
                $transaction_type = 'Sales Return';
                $note = $ledger->salesReturn->note;
            }

            $ledger->transaction_type = $transaction_type;
            $ledger->payment_method   = $payment_method;
            $ledger->note             = $note;

            return $ledger;
        });

        return response()->json([
            'status'          => 'success',
            'opening_balance' => (float) $openingBalance,
            'ledger_data'     => $ledgerData,
            'meta'            => [
                'customer' => $customer->only(['id', 'organization_name', 'owner_name', 'phone', 'email', 'address']),
                'period'   => $request->start_date . ' to ' . $request->end_date
            ]
        ]);
    }

    // ==================== DELETE LEDGER ENTRY ====================

    public function destroyLedger($id)
    {
        return DB::transaction(function () use ($id) {
            $ledger = CustomerLedger::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($ledger->depot_id);

            $type = strtolower(trim((string) $ledger->type));
            if (!in_array($type, ['payment', 'adjustment'], true)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Invoice and return ledger entries cannot be deleted directly.',
                ], 422);
            }

            $payment = null;
            if ($ledger->payment_id) {
                $payment = CustomerPayment::where('id', $ledger->payment_id)
                    ->where('depot_id', $ledger->depot_id)
                    ->lockForUpdate()
                    ->first();
            }

            try {
                app(AccountingVoucherService::class)->deleteLinkedCustomerCollection(null, $payment, $ledger);
            } catch (\DomainException $e) {
                return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
            }

            return response()->json([
                'status'  => 'success',
                'message' => 'Entry deleted successfully.'
            ]);
        });
    }

    // ==================== GET COLLECTION DETAILS (for edit) ====================

    public function getCollectionDetails($id)
    {
        $payment = CustomerPayment::with('customer')->findOrFail($id);

        $this->validateDepotAccess($payment->depot_id);

        $ledger = CustomerLedger::where('payment_id', $payment->id)
            ->where('depot_id', $payment->depot_id)
            ->select('collected_by_employee_id', 'collection_method')
            ->first();

        $payload = $payment->toArray();
        $payload['collected_by_employee_id'] = $ledger?->collected_by_employee_id;
        $payload['collection_method'] = $ledger?->collection_method;

        return response()->json($payload);
    }

    // ==================== PRINT CUSTOMER LIST PDF ====================

    public function printList(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $query = Customer::with('depot');
        $depot = null;
        $showDepotColumn = false;

        if ($isSuperAdmin) {
            $rawDepot = $request->get('depot_id');
            if ($rawDepot !== null && $rawDepot !== '' && $rawDepot !== 'all') {
                $depotId = (int) $rawDepot;
                $query->where('depot_id', $depotId);
                $depot = Depot::find($depotId);
            } else {
                $showDepotColumn = true;
            }
        } else {
            if ($user->depot_id === null) {
                abort(403, 'No depot assigned to this user.');
            }
            if ($request->filled('depot_id') && $request->get('depot_id') !== 'all') {
                $this->validateDepotAccess((int) $request->get('depot_id'));
            }
            $query->where('depot_id', (int) $user->depot_id);
            $depot = Depot::find((int) $user->depot_id);
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('organization_name', 'like', $like)
                    ->orWhere('owner_name', 'like', $like)
                    ->orWhere('phone', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('address', 'like', $like);
            });
        }

        if ($request->has('ids')) {
            $rawIds = trim((string) $request->get('ids', ''));
            if ($rawIds === '') {
                $query->whereRaw('1 = 0');
            } else {
                $ids = array_values(array_unique(array_filter(
                    array_map('intval', explode(',', $rawIds)),
                    fn ($id) => $id > 0
                )));
                if (empty($ids)) {
                    $query->whereRaw('1 = 0');
                } else {
                    $query->whereIn('id', $ids);
                }
            }
        }

        $parties = $query->orderBy('organization_name')->get();
        $depotName = $depot?->name ?? 'All Depots';

        return PdfGenerator::stream(
            'pdf.party_list',
            [
                'kind'            => 'customer',
                'depot'           => $depot,
                'parties'         => $parties,
                'search'          => $search,
                'showDepotColumn' => $showDepotColumn,
            ],
            'customer_list.pdf',
            'A4',
            'P',
            ['top' => 30, 'right' => 12, 'bottom' => 24, 'left' => 12, 'header' => 9, 'footer' => 8],
            $depotName,
            0.08
        );
    }
}
