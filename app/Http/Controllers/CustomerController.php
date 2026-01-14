<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\CustomerPayment;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CustomerController extends Controller
{
    public function index()
    {
        $user = auth()->user();


        if ($user->role_id === 1) {
            $customer = Customer::all();
        } else {
            $customer = Customer::where('depot_id', $user->depot_id)->get();
        }

        return response($customer, 200);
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

        $customer = Customer::create($request->all());

        return response()->json([
            'message' => 'Customer created successfully!',
            'data'    => $customer
        ], 201);
    }


    public function show($id)
    {
        $customer = Customer::with('depot')->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data'   => $customer
        ], 200);
    }

    public function update(Request $request, $id)
    {
        $customer = Customer::findOrFail($id);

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

        $customer->update($request->all());

        return response()->json([
            'message' => 'Customer updated successfully!',
            'data'    => $customer
        ], 200);
    }


    public function destroy($id)
    {
        $customer = Customer::findOrFail($id);
        $customer->delete();

        return response()->json([
            'message' => 'Customer deleted successfully!'
        ], 200);
    }













    // ledger related funcitons 




    public function collection(Request $request)
    {
        $validated = $request->validate([
            'customer_id'    => 'required|exists:customers,id',
            'amount'         => 'required|numeric|min:0',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,check,other',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated) {
                $user = auth()->user();
                $depotId = $user->depot_id;
                $customerId = $validated['customer_id'];

                $count = CustomerPayment::where('depot_id', $depotId)
                    ->where('customer_id', $customerId)
                    ->count();

                $nextSerial = str_pad($count + 1, 8, '0', STR_PAD_LEFT);
                $paddedDepot = str_pad($depotId, 2, '0', STR_PAD_LEFT);
                $paddedCustomer = str_pad($customerId, 2, '0', STR_PAD_LEFT);

                $autoReferenceNo = $paddedDepot . $paddedCustomer . $nextSerial;

                $payment = CustomerPayment::create([
                    'depot_id'         => $depotId,
                    'customer_id'      => $customerId,
                    'transaction_type' => 'payment',
                    'payment_date'     => $validated['payment_date'],
                    'payment_method'   => $validated['payment_method'],
                    'reference_no'     => $autoReferenceNo,
                    'amount'           => $validated['amount'],
                    'note'             => $validated['note'],
                    'approved_by'      => $user->id,
                    'approved_at'      => now(),
                ]);

                $previousBalance = CustomerLedger::where('customer_id', $customerId)
                    ->orderBy('id', 'desc')
                    ->value('balance') ?? 0;

                CustomerLedger::create([
                    'depot_id'    => $depotId,
                    'customer_id' => $customerId,
                    'type'        => 'collection',
                    'payment_id'  => $payment->id,
                    'debit'       => 0.00,
                    'credit'      => $validated['amount'],
                    'balance'     => (float)$previousBalance - (float)$validated['amount'],
                ]);

                return response()->json([
                    'status' => 'success',
                    'message' => 'Collection processed! Ref: ' . $autoReferenceNo
                ]);
            });
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Error: ' . $e->getMessage()
            ], 500);
        }
    }

    public function getCollectionDetails($id)
    {
        $payment = CustomerPayment::with('customer')->findOrFail($id);
        return response()->json($payment);
    }

    public function updateCollection(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'         => 'required|numeric|min:0',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,check,other',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $payment = CustomerPayment::findOrFail($id);
                $customerId = $payment->customer_id;

                $payment->update([
                    'payment_date'   => $validated['payment_date'],
                    'payment_method' => $validated['payment_method'],
                    'amount'         => $validated['amount'],
                    'note'           => $validated['note'],
                ]);

                CustomerLedger::where('payment_id', $id)->update([
                    'credit' => $validated['amount'],
                    'debit'  => 0.00,
                ]);

                $this->recalculateLedgerBalance($customerId);

                return response()->json(['status' => 'success', 'message' => 'Collection updated successfully!']);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function updateAdjustment(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'       => 'required|numeric|min:0',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $payment = CustomerPayment::findOrFail($id);
                $customerId = $payment->customer_id;

                $payment->update([
                    'payment_date' => $validated['payment_date'],
                    'amount'       => $validated['amount'],
                    'note'         => $validated['note'] ?? 'Adjustment Entry Updated',
                ]);

                CustomerLedger::where('payment_id', $id)->update([
                    'debit'  => $validated['amount'],
                    'credit' => 0.00,
                ]);

                $this->recalculateLedgerBalance($customerId);

                return response()->json(['status' => 'success', 'message' => 'Adjustment updated successfully!']);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    private function recalculateLedgerBalance($customerId)
    {
        $ledgers = CustomerLedger::where('customer_id', $customerId)->orderBy('id', 'asc')->get();
        $runningBalance = 0;
        foreach ($ledgers as $entry) {
            $runningBalance = $runningBalance + (float)$entry->debit - (float)$entry->credit;
            $entry->balance = $runningBalance;
            $entry->save();
        }
    }

    public function adjustment(Request $request)
    {
        $validated = $request->validate([
            'customer_id'  => 'required|exists:customers,id',
            'amount'       => 'required|numeric|min:0',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated) {
                $user = auth()->user();
                $depotId = $user->depot_id;
                $customerId = $validated['customer_id'];

                $count = CustomerPayment::where('depot_id', $depotId)
                    ->where('customer_id', $customerId)
                    ->count();

                $nextSerial = str_pad($count + 1, 8, '0', STR_PAD_LEFT);
                $paddedDepot = str_pad($depotId, 2, '0', STR_PAD_LEFT);
                $paddedCustomer = str_pad($customerId, 2, '0', STR_PAD_LEFT);
                $autoReferenceNo = $paddedDepot . $paddedCustomer . $nextSerial;

                $adjustment = CustomerPayment::create([
                    'depot_id'         => $depotId,
                    'customer_id'      => $customerId,
                    'transaction_type' => 'adjustment',
                    'payment_date'     => $validated['payment_date'],
                    'payment_method'   => 'other',
                    'reference_no'     => $autoReferenceNo,
                    'amount'           => $validated['amount'],
                    'note'             => $validated['note'] ?? 'Adjustment Entry',
                    'approved_by'      => $user->id,
                    'approved_at'      => now(),
                ]);

                $previousBalance = CustomerLedger::where('customer_id', $customerId)
                    ->orderBy('id', 'desc')
                    ->value('balance') ?? 0;

                $newBalance = (float)$previousBalance + (float)$validated['amount'];

                CustomerLedger::create([
                    'depot_id'    => $depotId,
                    'customer_id' => $customerId,
                    'type'        => 'others',
                    'payment_id'  => $adjustment->id,
                    'debit'       => $validated['amount'],
                    'credit'      => 0.00,
                    'balance'     => $newBalance,
                ]);

                return response()->json([
                    'status'          => 'success',
                    'message'         => 'Customer due increased successfully',
                    'reference_no'    => $autoReferenceNo,
                    'current_balance' => $newBalance
                ]);
            });
        } catch (\Exception $e) {
            \Log::error('Adjustment Error: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Server Error: ' . $e->getMessage()
            ], 500);
        }
    }


    public function ledger(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'from_date'   => 'nullable|date',
            'to_date'     => 'nullable|date',
        ]);

        $user = auth()->user();
        $customerId = $request->customer_id;

        $query = CustomerLedger::where('customer_id', $customerId);

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($request->from_date && $request->to_date) {
            $query->whereBetween('created_at', [$request->from_date . ' 00:00:00', $request->to_date . ' 23:59:59']);
        }

        $ledgers = $query->orderBy('id', 'asc')->get();


        return response()->json([
            'status' => 'success',
            'customer' => Customer::find($customerId, ['organization_name', 'owner_name']),
            'data' => $ledgers
        ], 200);
    }

    public function ledgerCustomer(Request $request)
    {
        $user = auth()->user();

        $query = Customer::with('depot');

        if ($user->role_id == 1) {

            if (!$request->filled('depot_id')) {
                return response()->json([], 200);
            }

            $query->where('depot_id', $request->depot_id);
        } else {
            $query->where('depot_id', $user->depot_id);
        }

        return response()->json(
            $query->latest()->get(),
            200
        );
    }


    public function ledgerShow(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
            'depot_id'    => 'nullable'
        ]);

        $user = auth()->user();
        $depotId = ($user->role_id == 1) ? $request->depot_id : $user->depot_id;

        $baseQuery = CustomerLedger::where('customer_id', $request->customer_id);

        if ($depotId && $depotId !== 'all') {
            $baseQuery->where('depot_id', $depotId);
        }

        $openingBalance = (clone $baseQuery)
            ->where('created_at', '<', $request->start_date . ' 00:00:00')
            ->selectRaw('SUM(debit - credit) as balance')
            ->value('balance') ?? 0;

        $ledgers = $baseQuery
            ->whereBetween('created_at', [
                $request->start_date . ' 00:00:00',
                $request->end_date . ' 23:59:59'
            ])
            ->with(['depot:id,name', 'payment', 'customer'])
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json([
            'status' => 'success',
            'opening_balance' => (float) $openingBalance,
            'ledger_data' => $ledgers,
            'meta' => [
                'customer' => Customer::find($request->customer_id, [
                    'id',
                    'organization_name',
                    'owner_name',
                    'phone',
                    'email',
                    'address'
                ]),
                'period' => $request->start_date . ' to ' . $request->end_date
            ]
        ]);
    }


    public function destroyLedger($id)
    {
        $ledger = CustomerLedger::findOrFail($id);
        if ($ledger->payment_id) CustomerPayment::find($ledger->payment_id)->delete();
        $ledger->delete();
        return response()->json(['status' => 'success']);
    }
}
