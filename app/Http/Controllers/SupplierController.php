<?php

namespace App\Http\Controllers;

use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\SupplierPayment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class SupplierController extends Controller
{
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Supplier::query();

        if ($request->has('depot_id') && !empty($request->depot_id)) {
            $query->where('depot_id', $request->depot_id);
        } elseif ($user->role_id !== 1) {
            $query->where('depot_id', $user->depot_id);
        }

        $suppliers = $query->with('depot')->latest()->get();

        return response()->json($suppliers, 200);
    }

    public function store(Request $request)
    {
        try {
            $validatedData = $request->validate([
                'company_name' => 'required|string|max:255',
                'agent_name'   => 'required|string|max:255',
                'email'        => 'nullable|email|max:255',
                'phone'        => 'nullable|string|max:20',
                'address'      => 'nullable|string',
                'depot_id'     => 'required|exists:depots,id',
            ]);

            $supplier = Supplier::create($validatedData);

            return response()->json([
                'message' => 'Supplier created successfully',
                'data'    => $supplier->load('depot')
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['errors' => $e->errors()], 422);
        } catch (\Exception $e) {
            return response()->json(['message' => 'System Error: ' . $e->getMessage()], 500);
        }
    }

    public function update(Request $request, $id)
    {
        try {
            $supplier = Supplier::findOrFail($id);

            $validatedData = $request->validate([
                'company_name' => 'required|string|max:255',
                'agent_name'   => 'required|string|max:255',
                'email'        => 'nullable|email|max:255',
                'phone'        => 'nullable|string|max:20',
                'address'      => 'nullable|string',
                'depot_id'     => 'required|exists:depots,id',
            ]);

            $supplier->update($validatedData);

            return response()->json([
                'message' => 'Supplier updated successfully',
                'data'    => $supplier->load('depot')
            ], 200);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }

    public function show($id)
    {
        try {
            $supplier = Supplier::with('depot')->findOrFail($id);
            return response()->json($supplier, 200);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Supplier not found'], 404);
        }
    }

    public function destroy($id)
    {
        $supplier = Supplier::findOrFail($id);
        $supplier->delete();
        return response()->json(['message' => 'Supplier deleted successfully'], 200);
    }







    public function payment(Request $request)
    {
        $validated = $request->validate([
            'supplier_id'  => 'required|exists:suppliers,id',
            'amount'       => 'required|numeric|min:1',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
            'payment_method' => 'string',
            'depot_id'     => 'required|exists:depots,id',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $user = auth()->user();

            $depotId = $request->depot_id ?? $user->depot_id;

            $supplierId = $validated['supplier_id'];

            $count = SupplierPayment::where('depot_id', $depotId)
                ->where('supplier_id', $supplierId)
                ->count();

            $referenceNo = str_pad($depotId, 2, '0', STR_PAD_LEFT) .
                str_pad($supplierId, 2, '0', STR_PAD_LEFT) .
                str_pad($count + 1, 8, '0', STR_PAD_LEFT);

            $payment = SupplierPayment::create([
                'depot_id'         => $depotId,
                'supplier_id'      => $supplierId,
                'transaction_type' => 'payment',
                'payment_date'     => $validated['payment_date'],
                'payment_method'   => $validated['payment_method'],
                'amount'           => $validated['amount'],
                'note'             => $validated['note'],
                'approved_by'      => $user->id,
                'approved_at'      => now(),
            ]);

            SupplierLedger::create([
                'depot_id'     => $depotId,
                'supplier_id'  => $supplierId,
                'payment_id'   => $payment->id,
                'type'         => 'payment',
                'reference_no' => $referenceNo,
                'debit'        => $validated['amount'],
                'credit'       => 0.00,
                'created_at'   => now(),
            ]);

            return response()->json(['status' => 'success', 'message' => 'Payment posted successfully!', 'reference_no' => $referenceNo]);
        });
    }

    public function adjustment(Request $request)
    {
        $validated = $request->validate([
            'supplier_id'  => 'required|exists:suppliers,id',
            'amount'       => 'required|numeric|min:1',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
            'depot_id'     => 'required|exists:depots,id',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $user = auth()->user();


            $depotId = $request->depot_id ?? $user->depot_id;

            $supplierId = $validated['supplier_id'];

            $count = SupplierPayment::where('depot_id', $depotId)
                ->where('supplier_id', $supplierId)
                ->count();

            $referenceNo = str_pad($depotId, 2, '0', STR_PAD_LEFT) .
                str_pad($supplierId, 2, '0', STR_PAD_LEFT) .
                str_pad($count + 1, 8, '0', STR_PAD_LEFT);

            $adjustment = SupplierPayment::create([
                'depot_id'         => $depotId,
                'supplier_id'      => $supplierId,
                'transaction_type' => 'adjustment',
                'payment_date'     => $validated['payment_date'],
                'payment_method'   => 'other',
                'amount'           => $validated['amount'],
                'note'             => $validated['note'] ?? 'Ledger Adjustment',
                'approved_by'      => $user->id,
                'approved_at'      => now(),
            ]);

            SupplierLedger::create([
                'depot_id'     => $depotId,
                'supplier_id'  => $supplierId,
                'payment_id'   => $adjustment->id,
                'type'         => 'adjustment',
                'reference_no' => $referenceNo,
                'debit'        => 0.00,
                'credit'       => $validated['amount'],
                'created_at'   => now(),
            ]);

            return response()->json(['status' => 'success', 'message' => 'Adjustment posted successfully!', 'reference_no' => $referenceNo]);
        });
    }



    public function getPaymentDetails($id)
    {
        $payment = SupplierPayment::with('supplier')->findOrFail($id);
        return response()->json($payment);
    }



    public function updatePayment(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'         => 'required|numeric|min:0',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,check,discount,other',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $payment = SupplierPayment::findOrFail($id);


                $payment->update($validated);


                SupplierLedger::where('payment_id', $id)->update([
                    'debit'  => $validated['amount'],
                    'credit' => 0.00,
                ]);


                $this->recalculateLedgerBalance($payment->supplier_id);

                return response()->json(['status' => 'success', 'message' => 'Payment updated successfully']);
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
                $payment = SupplierPayment::findOrFail($id);

                $payment->update($validated);

                SupplierLedger::where('payment_id', $id)->update([
                    'debit'  => 0.00,
                    'credit' => $validated['amount'],
                ]);

                $this->recalculateLedgerBalance($payment->supplier_id);

                return response()->json(['status' => 'success', 'message' => 'Adjustment updated successfully']);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    private function recalculateLedgerBalance($supplierId)
    {
        $ledgers = SupplierLedger::where('supplier_id', $supplierId)
            ->orderBy('id', 'asc')
            ->get();

        $runningBalance = 0;

        foreach ($ledgers as $ledger) {
            $runningBalance = $runningBalance + (float)$ledger->debit - (float)$ledger->credit;

            $ledger->update([
                'balance' => $runningBalance
            ]);
        }
    }


    public function getBalance(Request $request)
    {
        $request->validate([
            'supplier_id' => 'required|exists:suppliers,id',
        ]);

        $user = auth()->user();
        $supplier = Supplier::findOrFail($request->supplier_id);

        if ($user->role_id == 1) {
            $depotId = $supplier->depot_id;
        } else {
            $depotId = $user->depot_id;
        }

        $balance = SupplierLedger::where('supplier_id', $request->supplier_id)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->value('balance') ?? 0;

        return response()->json([
            'status'  => 'success',
            'balance' => (float) $balance,
        ]);
    }

    public function destroyLedger($id)
    {
        $ledger = SupplierLedger::findOrFail($id);
        $supplierId = $ledger->supplier_id;

        if ($ledger->payment_id) {
            SupplierPayment::find($ledger->payment_id)->delete();
        }

        $ledger->delete();
        $this->recalculateLedgerBalance($supplierId);

        return response()->json(['status' => 'success', 'message' => 'Entry deleted']);
    }

    public function ledgerShow(Request $request)
    {
        $request->validate([
            'supplier_id' => 'required|exists:suppliers,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
        ]);

        $user = auth()->user();
        $supplier = Supplier::findOrFail($request->supplier_id);

        if ($user->role_id == 1) {
            $depotId = $supplier->depot_id;
        } else {
            $depotId = $user->depot_id;
        }

        $baseQuery = SupplierLedger::where('supplier_id', $request->supplier_id)
            ->where('depot_id', $depotId);

        // Opening balance (credit - debit because supplier owes us)
        $openingBalance = (clone $baseQuery)
            ->whereDate('created_at', '<', $request->start_date)
            ->selectRaw('SUM(credit - debit) as balance')
            ->value('balance') ?? 0;

        $ledgers = $baseQuery
            ->whereBetween('created_at', [$request->start_date . ' 00:00:00', $request->end_date . ' 23:59:59'])
            ->with('payment')
            ->orderBy('created_at', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $ledgerData = $ledgers->map(function ($ledger) {
            // Ensure date field exists (frontend uses row.date)
            $ledger->date = $ledger->created_at->toDateString();

            if ($ledger->type === 'payment' && $ledger->payment) {
                $ledger->transaction_type = $ledger->payment->transaction_type;
                $ledger->payment_method  = $ledger->payment->payment_method;
                $ledger->note            = $ledger->payment->note;
            } else {
                // For purchase, return, adjustment
                $ledger->transaction_type = $ledger->type;
                $ledger->payment_method  = null;
                $ledger->note            = null;
            }
            return $ledger;
        });

        return response()->json([
            'status'          => 'success',
            'opening_balance' => (float) $openingBalance,
            'ledger_data'     => $ledgerData,
            'meta'            => [
                'supplier' => $supplier->only(['id', 'company_name', 'agent_name', 'phone', 'email', 'address']),
                'period'   => $request->start_date . ' to ' . $request->end_date
            ]
        ]);
    }

    public function ledgerSupplier(Request $request)
    {
        $user = auth()->user();
        $query = Supplier::query();

        if ($user->role_id === 1) {
            $depotId = $request->query('depot_id');

            if (!$depotId) {
                return response()->json([]);
            }

            $query->where('depot_id', $depotId);
        } else {
            $query->where('depot_id', $user->depot_id);
        }

        $suppliers = $query->select('id', 'company_name', 'agent_name', 'email', 'phone', 'address')->latest()->get();
        return response()->json($suppliers);
    }
}
