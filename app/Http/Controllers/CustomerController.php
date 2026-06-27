<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\CustomerPayment;
use App\Models\DailyTransactionFlow;
use App\Traits\ReferenceNumberGenerator;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class CustomerController extends Controller
{
    use ReferenceNumberGenerator;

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
        $validator = Validator::make($request->all(), [
            'customer_id'      => 'required|exists:customers,id',
            'depot_id'         => 'required|exists:depots,id',
            'transaction_type' => 'required|in:payment,adjustment',
            'payment_date'     => 'required|date',
            'amount'           => 'required|numeric|min:1',
            'payment_method'   => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'note'             => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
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


            $referenceNo = $this->generatePattern3(
                new CustomerLedger(),
                'reference_no'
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
            $noteText = 'Customer collection from ' . $orgName;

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
                    'note'    => $noteText,
                ]
            );

            return response()->json([
                'status'       => 'success',
                'message'      => 'Transaction posted successfully!',
                'reference_no' => $referenceNo,
            ], 201);
        });
    }

    public function getCollectionDetails($id)
    {
        $payment = CustomerPayment::with('customer')->findOrFail($id);
        return response()->json($payment);
    }


    public function adjustment(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'customer_id'      => 'required|exists:customers,id',
            'depot_id'         => 'required|exists:depots,id',
            'transaction_type' => 'required|in:payment,adjustment',
            'payment_date'     => 'required|date',
            'amount'           => 'required|numeric|min:1',
            'payment_method'   => 'required',
            'note'             => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $validated = $validator->validated();

        try {
            return DB::transaction(function () use ($validated) {
                $user = auth()->user();
                $depotId = $validated['depot_id'];
                $customerId = $validated['customer_id'];

                $adjustment = CustomerPayment::create([
                    'depot_id'         => $depotId,
                    'customer_id'      => $customerId,
                    'transaction_type' => 'adjustment',
                    'payment_date'     => $validated['payment_date'],
                    'payment_method'   => 'other',
                    'amount'           => $validated['amount'],
                    'note'             => $validated['note'] ?? 'Adjustment Entry',
                    'approved_by'      => $user->id,
                ]);


                $referenceNo = $this->generatePattern3(
                    new CustomerLedger(),
                    'reference_no'
                );

                CustomerLedger::create([
                    'depot_id'     => $depotId,
                    'customer_id'  => $customerId,
                    'payment_id'   => $adjustment->id,
                    'type'         => 'Adjustment',
                    'reference_no' => $referenceNo,
                    'date'         => $validated['payment_date'],
                    'debit'        => $validated['amount'],
                    'credit'       => 0.00,
                ]);

                $orgName = $adjustment->customer->organization_name ?? 'Unknown Customer';
                $noteText = 'Customer adjustment for ' . $orgName;

                DailyTransactionFlow::updateOrCreate(
                    [
                        'depot_id'     => $depotId,
                        'category'     => 'customer_adjustment',
                        'reference_no' => $referenceNo,
                    ],
                    [
                        'date'    => $validated['payment_date'],
                        'type'    => 'expense',
                        'amount'  => $validated['amount'],
                        'note'    => $noteText,
                    ]
                );

                return response()->json([
                    'status'       => 'success',
                    'message'      => 'Customer due increased successfully',
                    'reference_no' => $referenceNo,
                ], 201);
            });
        } catch (\Exception $e) {
            Log::error('Adjustment Error: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Server Error: ' . $e->getMessage()
            ], 500);
        }
    }


    public function updateCollection(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'         => 'required|numeric|min:1',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $payment = CustomerPayment::findOrFail($id);

                $ledger = CustomerLedger::where('payment_id', $id)->first();
                if (!$ledger) {
                    throw new \Exception('Ledger entry not found for this payment.');
                }
                $referenceNo = $ledger->reference_no;
                $depotId = $payment->depot_id;

                $payment->update([
                    'payment_date'   => $validated['payment_date'],
                    'payment_method' => $validated['payment_method'],
                    'amount'         => $validated['amount'],
                    'note'           => $validated['note'],
                ]);

                $ledger->update([
                    'date'   => $validated['payment_date'],
                    'credit' => $validated['amount'],
                    'debit'  => 0.00,
                ]);

                $orgName = $payment->customer->organization_name ?? 'Unknown Customer';
                $noteText = 'Customer collection from ' . $orgName;

                DailyTransactionFlow::where('depot_id', $depotId)
                    ->where('category', 'customer_collection')
                    ->where('reference_no', $referenceNo)
                    ->update([
                        'date'   => $validated['payment_date'],
                        'amount' => $validated['amount'],
                        'note'   => $noteText,
                    ]);

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Collection updated successfully!'
                ]);
            });
        } catch (\Exception $e) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Update failed: ' . $e->getMessage()
            ], 500);
        }
    }

    public function updateAdjustment(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'       => 'required|numeric|min:1',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $payment = CustomerPayment::findOrFail($id);

                $ledger = CustomerLedger::where('payment_id', $id)->first();
                if (!$ledger) {
                    throw new \Exception('Ledger entry not found for this payment.');
                }
                $referenceNo = $ledger->reference_no;
                $depotId = $payment->depot_id;

                $payment->update([
                    'payment_date' => $validated['payment_date'],
                    'amount'       => $validated['amount'],
                    'note'         => $validated['note'] ?? $payment->note ?? 'Adjustment Entry Updated',
                ]);

                $ledger->update([
                    'date'   => $validated['payment_date'],
                    'debit'  => $validated['amount'],
                    'credit' => 0.00,
                ]);

                $orgName = $payment->customer->organization_name ?? 'Unknown Customer';
                $noteText = 'Customer adjustment for ' . $orgName;

                DailyTransactionFlow::where('depot_id', $depotId)
                    ->where('category', 'customer_adjustment')
                    ->where('reference_no', $referenceNo)
                    ->update([
                        'date'   => $validated['payment_date'],
                        'amount' => $validated['amount'],
                        'note'   => $noteText,
                    ]);

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Adjustment updated successfully!'
                ]);
            });
        } catch (\Exception $e) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Update failed: ' . $e->getMessage()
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

        $query = CustomerLedger::where('customer_id', $customerId)->with('customer_payments');

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($request->from_date && $request->to_date) {
            $query->whereBetween('date', [$request->from_date . ' 00:00:00', $request->to_date . ' 23:59:59']);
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


    public function getBalance(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
        ]);

        $user = auth()->user();
        $customer = Customer::find($request->customer_id);

        if ($user->role_id == 1) {
            $depotId = $customer->depot_id;
        } else {
            $depotId = $user->depot_id;
        }

        $balance = CustomerLedger::where('customer_id', $request->customer_id)
            ->where('depot_id', $depotId)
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

        $user = auth()->user();
        $customer = Customer::find($request->customer_id);

        if ($user->role_id == 1) {
            $depotId = $customer->depot_id;
        } else {
            $depotId = $user->depot_id;
        }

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

    public function destroyLedger($id)
    {
        $ledger = CustomerLedger::findOrFail($id);

        $type = strtolower($ledger->type);
        $category = ($type == 'adjustment') ? 'customer_adjustment' : 'customer_collection';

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
}
