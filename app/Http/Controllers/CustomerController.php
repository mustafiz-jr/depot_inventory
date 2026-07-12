<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\CustomerPayment;
use App\Models\DailyTransactionFlow;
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


        $this->validateDepotAccess($request->depot_id);

        $customer = Customer::create($request->all());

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


        if ($request->has('depot_id')) {
            $this->validateDepotAccess($request->depot_id);
        }

        $customer->update($request->all());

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
            'customer_id'      => 'required|exists:customers,id',
            'depot_id'         => 'required|exists:depots,id',
            'transaction_type' => 'required|in:payment,adjustment',
            'payment_date'     => 'required|date',
            'amount'           => 'required|numeric|min:0.01',
            'payment_method'   => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'note'             => 'nullable|string',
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
                'transaction_type' => $request->transaction_type,
                'payment_date'     => $request->payment_date,
                'payment_method'   => $request->payment_method,
                'amount'           => $request->amount,
                'note'             => $request->note,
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
                'type'         => ucfirst($request->transaction_type),
                'date'         => $request->payment_date,
                'reference_no' => $referenceNo,
                'debit'        => 0,
                'credit'       => $request->amount,
            ]);

            $orgName = $payment->customer->organization_name ?? 'Unknown Customer';
            DailyTransactionFlow::updateOrCreate(
                [
                    'depot_id'     => $depotId,
                    'category'     => 'customer_collection',
                    'reference_no' => $referenceNo,
                ],
                [
                    'date'    => $request->payment_date,
                    'type'    => 'income',
                    'amount'  => $request->amount,
                    'note'    => 'Customer collection from ' . $orgName,
                ]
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
            'customer_id'      => 'required|exists:customers,id',
            'depot_id'         => 'required|exists:depots,id',
            'transaction_type' => 'required|in:payment,adjustment',
            'payment_date'     => 'required|date',
            'amount'           => 'required|numeric|min:0.01',
            'payment_method'   => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'note'             => 'nullable|string',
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

            $orgName = $payment->customer->organization_name ?? 'Unknown Customer';
            DailyTransactionFlow::updateOrCreate(
                [
                    'depot_id'     => $depotId,
                    'category'     => 'customer_adjustment',
                    'reference_no' => $referenceNo,
                ],
                [
                    'date'    => $request->payment_date,
                    'type'    => 'expense',
                    'amount'  => $request->amount,
                    'note'    => 'Customer adjustment for ' . $orgName,
                ]
            );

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

        if ($payment->transaction_type !== 'payment') {
            return response()->json([
                'status' => 'error',
                'message' => 'Invalid operation. This entry is not a collection.'
            ], 400);
        }

        $this->validateDepotAccess($payment->depot_id);

        $validated = $request->validate([
            'amount'         => 'required|numeric|min:0.01',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'note'           => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated, $payment) {
            $ledger = CustomerLedger::where('payment_id', $payment->id)->firstOrFail();
            $referenceNo = $ledger->reference_no;

            $payment->update([
                'payment_date'   => $validated['payment_date'],
                'payment_method' => $validated['payment_method'],
                'amount'         => $validated['amount'],
                'note'           => $validated['note'] ?? $payment->note,
            ]);

            $ledger->update([
                'date'   => $validated['payment_date'],
                'credit' => $validated['amount'],
                'debit'  => 0.00,
            ]);

            $orgName = $payment->customer->organization_name ?? 'Unknown Customer';
            DailyTransactionFlow::where('depot_id', $payment->depot_id)
                ->where('category', 'customer_collection')
                ->where('reference_no', $referenceNo)
                ->update([
                    'date'   => $validated['payment_date'],
                    'amount' => $validated['amount'],
                    'note'   => 'Customer collection from ' . $orgName,
                ]);

            return response()->json([
                'status'  => 'success',
                'message' => 'Collection updated successfully!'
            ]);
        });
    }

    // ==================== UPDATE ADJUSTMENT ====================

    public function updateAdjustment(Request $request, $id)
    {
        $payment = CustomerPayment::findOrFail($id);

        if ($payment->transaction_type !== 'adjustment') {
            return response()->json([
                'status' => 'error',
                'message' => 'Invalid operation. This entry is not an adjustment.'
            ], 400);
        }

        $this->validateDepotAccess($payment->depot_id);

        $validated = $request->validate([
            'amount'       => 'required|numeric|min:0.01',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated, $payment) {
            $ledger = CustomerLedger::where('payment_id', $payment->id)->firstOrFail();
            $referenceNo = $ledger->reference_no;

            $payment->update([
                'payment_date' => $validated['payment_date'],
                'amount'       => $validated['amount'],
                'note'         => $validated['note'] ?? $payment->note,
            ]);

            $ledger->update([
                'date'   => $validated['payment_date'],
                'debit'  => $validated['amount'],
                'credit' => 0.00,
            ]);

            $orgName = $payment->customer->organization_name ?? 'Unknown Customer';
            DailyTransactionFlow::where('depot_id', $payment->depot_id)
                ->where('category', 'customer_adjustment')
                ->where('reference_no', $referenceNo)
                ->update([
                    'date'   => $validated['payment_date'],
                    'amount' => $validated['amount'],
                    'note'   => 'Customer adjustment for ' . $orgName,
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

        if ($user->role_id == 1) {
            if ($request->filled('depot_id')) {
                $this->validateDepotAccess($request->depot_id);
                $query->where('depot_id', $request->depot_id);
            } else {
                return response()->json([], 200);
            }
        } else {
            $query->where('depot_id', $user->depot_id);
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

        return response()->json([
            'status'  => 'success',
            'balance' => (float) $balance,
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
        $ledger = CustomerLedger::findOrFail($id);

        $this->validateDepotAccess($ledger->depot_id);

        $type = strtolower($ledger->type);
        $category = match ($type) {
            'adjustment' => 'customer_adjustment',
            'sale'       => 'customer_sale',
            'sales return' => 'customer_sales_return',
            default      => 'customer_collection',
        };

        DailyTransactionFlow::where('depot_id', $ledger->depot_id)
            ->where('category', $category)
            ->where('reference_no', $ledger->reference_no)
            ->delete();

        if ($ledger->payment_id) {
            CustomerPayment::find($ledger->payment_id)?->delete();
        }

        $ledger->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'Entry and related transaction flow deleted successfully.'
        ]);
    }

    // ==================== GET COLLECTION DETAILS (for edit) ====================

    public function getCollectionDetails($id)
    {
        $payment = CustomerPayment::with('customer')->findOrFail($id);

        $this->validateDepotAccess($payment->depot_id);

        return response()->json($payment);
    }
}
