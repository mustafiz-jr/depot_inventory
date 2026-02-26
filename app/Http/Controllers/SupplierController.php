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
            'supplier_id'    => 'required|exists:suppliers,id',
            'amount'         => 'required|numeric|min:0',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,check,discount,other',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated) {
                $user = auth()->user();
                $depotId = $user->depot_id;
                $supplierId = $validated['supplier_id'];


                $count = SupplierPayment::where('supplier_id', $supplierId)->count();
                $refNo = str_pad($depotId, 2, '0', STR_PAD_LEFT) . str_pad($supplierId, 2, '0', STR_PAD_LEFT) . str_pad($count + 1, 8, '0', STR_PAD_LEFT);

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


                $prevBalance = SupplierLedger::where('supplier_id', $supplierId)
                    ->orderBy('id', 'desc')
                    ->value('balance') ?? 0;


                SupplierLedger::create([
                    'depot_id'    => $depotId,
                    'supplier_id' => $supplierId,
                    'type'        => 'payment',
                    'reference_no'     => $refNo,
                    'payment_id'  => $payment->id,
                    'debit'       => $validated['amount'],
                    'credit'      => 0.00,
                    'balance'     => (float)$prevBalance + (float)$validated['amount'],
                ]);

                return response()->json(['status' => 'success', 'message' => 'Payment processed successfully', 'ref' => $refNo]);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function adjustment(Request $request)
    {
        $validated = $request->validate([
            'supplier_id'  => 'required|exists:suppliers,id',
            'amount'       => 'required|numeric|min:0',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($validated) {
                $user = auth()->user();
                $depotId = $user->depot_id;
                $supplierId = $validated['supplier_id'];

                $count = SupplierPayment::where('supplier_id', $supplierId)->count();
                $refNo = str_pad($depotId, 2, '0', STR_PAD_LEFT) . str_pad($supplierId, 2, '0', STR_PAD_LEFT) . str_pad($count + 1, 8, '0', STR_PAD_LEFT);

                $payment = SupplierPayment::create([
                    'depot_id'         => $depotId,
                    'supplier_id'      => $supplierId,
                    'transaction_type' => 'adjustment',
                    'payment_date'     => $validated['payment_date'],
                    'payment_method'   => 'other',
                    'amount'           => $validated['amount'],
                    'note'             => $validated['note'] ?? 'Adjustment',
                    'approved_by'      => $user->id,
                    'approved_at'      => now(),
                ]);

                $prevBalance = SupplierLedger::where('supplier_id', $supplierId)
                    ->orderBy('id', 'desc')
                    ->value('balance') ?? 0;


                SupplierLedger::create([
                    'depot_id'    => $depotId,
                    'supplier_id' => $supplierId,
                    'type'        => 'adjustment',
                    'reference_no'     => $refNo,
                    'payment_id'  => $payment->id,
                    'debit'       => 0.00,
                    'credit'      => $validated['amount'],
                    'balance'     => (float)$prevBalance - (float)$validated['amount'],
                ]);

                return response()->json(['status' => 'success', 'message' => 'Adjustment added successfully']);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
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


    public function ledger(Request $request)
    {
        $request->validate(['supplier_id' => 'required|exists:suppliers,id']);

        $user = auth()->user();
        $supplierId = $request->supplier_id;
        $fromDate = $request->from_date;
        $toDate = $request->to_date;

        $openingBalance = SupplierLedger::where('supplier_id', $supplierId)
            ->when($fromDate, function ($q) use ($fromDate) {
                return $q->where('created_at', '<', $fromDate . ' 00:00:00');
            })
            ->selectRaw('SUM(credit) - SUM(debit) as balance')
            ->value('balance') ?? 0;

        $query = SupplierLedger::with('payment')
            ->where('supplier_id', $supplierId);

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($fromDate && $toDate) {
            $query->whereBetween('created_at', [$fromDate . ' 00:00:00', $toDate . ' 23:59:59']);
        }

        $data = $query->orderBy('id', 'asc')->get();

        return response()->json([
            'status' => 'success',
            'supplier' => Supplier::find($supplierId, ['company_name', 'agent_name', 'phone', 'address', 'email']),
            'opening_balance' => (float)$openingBalance,
            'data' => $data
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
