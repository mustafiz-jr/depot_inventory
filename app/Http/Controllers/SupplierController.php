<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\SupplierPayment;
use App\Support\PdfGenerator;
use App\Traits\ReferenceNumberGenerator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Traits\DepotAccessTrait;
use Illuminate\Support\Facades\Log;

class SupplierController extends Controller
{
    use ReferenceNumberGenerator;
    use DepotAccessTrait;

    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Supplier::query();

        if ($this->isSuperAdmin($user)) {
            if ($request->filled('depot_id')) {
                $query->where('depot_id', (int) $request->depot_id);
            }
        } else {
            if ($request->filled('depot_id')) {
                $this->validateDepotAccess($request->depot_id);
            }
            $query->where('depot_id', $user->depot_id);
        }

        $suppliers = $query->with('depot')->latest()->get();
        return response()->json($suppliers, 200);
    }

    public function store(Request $request)
    {
        $this->validateDepotAccess($request->depot_id);

        try {
            $user = auth()->user();
            $depotId = $request->depot_id;

            if (!$this->isSuperAdmin($user) && $depotId != $user->depot_id) {
                return response()->json(['message' => 'You cannot create supplier for another depot.'], 403);
            }

            $validatedData = $request->validate([
                'company_name' => 'required|string|max:255',
                'agent_name'   => 'required|string|max:255',
                'email'        => 'nullable|email|max:255',
                'phone'        => 'nullable|string|max:30',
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
        $this->validateDepotAccess($request->depot_id);

        try {
            $user = auth()->user();
            $supplier = Supplier::findOrFail($id);
            $depotId = $request->depot_id;

            if (!$this->isSuperAdmin($user) && $supplier->depot_id != $user->depot_id) {
                return response()->json(['message' => 'You cannot update supplier from another depot.'], 403);
            }
            if (!$this->isSuperAdmin($user) && $depotId != $user->depot_id) {
                return response()->json(['message' => 'You cannot change depot to another.'], 403);
            }

            $validatedData = $request->validate([
                'company_name' => 'required|string|max:255',
                'agent_name'   => 'required|string|max:255',
                'email'        => 'nullable|email|max:255',
                'phone'        => 'nullable|string|max:30',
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
            $user = auth()->user();
            $supplier = Supplier::with('depot')->findOrFail($id);

            if (!$this->isSuperAdmin($user) && $supplier->depot_id != $user->depot_id) {
                return response()->json(['message' => 'You cannot view supplier from another depot.'], 403);
            }

            return response()->json($supplier, 200);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Supplier not found'], 404);
        }
    }


    public function destroy($id)
    {
        $user = auth()->user();
        $supplier = Supplier::findOrFail($id);

        $this->validateDepotAccess($supplier->depot_id);

        if (!$this->isSuperAdmin($user) && $supplier->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot delete supplier from another depot.'], 403);
        }

        try {
            $supplier->delete();

            return response()->json([
                'success' => true,
                'message' => 'Supplier deleted successfully!'
            ], 200);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->getCode() == 23000 && str_contains($e->getMessage(), 'foreign key')) {
                $message = 'Unable to delete this supplier. ' .
                    'The supplier has existing ledger entries, payments, or purchase records. ' .
                    'Please remove or reassign the related records before deleting this supplier.';

                return response()->json([
                    'success' => false,
                    'message' => $message
                ], 409); // Conflict
            }

            Log::error('Supplier deletion error: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Something went wrong. Please try again later.'
            ], 500);
        }
    }

    // ---------- Payment & Adjustment ----------

    public function payment(Request $request)
    {
        $this->validateDepotAccess($request->depot_id);

        $validated = $request->validate([
            'supplier_id'    => 'required|integer|exists:suppliers,id',
            'amount'         => 'required|numeric|min:0.01|max:99999999.99',
            'payment_date'   => 'required|date',
            'note'           => 'nullable|string|max:1000',
            'payment_method' => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'depot_id'       => 'required|integer|exists:depots,id',
        ]);

        $supplier = Supplier::where('depot_id', $validated['depot_id'])->find($validated['supplier_id']);
        if (!$supplier) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Supplier does not belong to the selected depot.',
            ], 403);
        }

        return DB::transaction(function () use ($validated, $request) {
            $user = auth()->user();
            $depotId = $request->depot_id ?? $user->depot_id;
            $supplierId = $validated['supplier_id'];

            if (!$this->isSuperAdmin($user) && $depotId != $user->depot_id) {
                throw new \Exception('You cannot make payment for another depot.');
            }

            $referenceNo = $this->generateUniqueReference($depotId, new SupplierLedger(), 'reference_no', 'SL');

            $payment = SupplierPayment::create([
                'depot_id'         => $depotId,
                'supplier_id'      => $supplierId,
                'transaction_type' => 'payment',
                'payment_date'     => $validated['payment_date'],
                'payment_method'   => $validated['payment_method'],
                'amount'           => $validated['amount'],
                'note'             => $validated['note'],
                'approved_by'      => $user->id,
                'approved_at'      => $validated['payment_date'],
            ]);

            $ledger = SupplierLedger::create([
                'depot_id'     => $depotId,
                'supplier_id'  => $supplierId,
                'payment_id'   => $payment->id,
                'type'         => 'payment',
                'reference_no' => $referenceNo,
                'debit'        => $validated['amount'],
                'credit'       => 0.00,
                'date'         => $validated['payment_date'],
            ]);

            app(\App\Services\AccountingVoucherService::class)->syncSupplierPaymentFromPayment(
                $payment,
                $ledger,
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

            return response()->json([
                'status'       => 'success',
                'message'      => 'Payment posted successfully!',
                'reference_no' => $referenceNo,
            ]);
        });
    }

    public function adjustment(Request $request)
    {
        $this->validateDepotAccess($request->depot_id);

        $validated = $request->validate([
            'supplier_id'  => 'required|exists:suppliers,id',
            'amount'       => 'required|numeric|min:0.01',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
            'depot_id'     => 'required|exists:depots,id',
        ]);

        $supplier = Supplier::where('depot_id', $validated['depot_id'])->find($validated['supplier_id']);
        if (!$supplier) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Supplier does not belong to the selected depot.',
            ], 403);
        }

        return DB::transaction(function () use ($validated, $request) {
            $user = auth()->user();
            $depotId = $request->depot_id ?? $user->depot_id;
            $supplierId = $validated['supplier_id'];

            if (!$this->isSuperAdmin($user) && $depotId != $user->depot_id) {
                throw new \Exception('You cannot make adjustment for another depot.');
            }

            $referenceNo = $this->generateUniqueReference($depotId, new SupplierLedger(), 'reference_no', 'SL');

            $adjustment = SupplierPayment::create([
                'depot_id'         => $depotId,
                'supplier_id'      => $supplierId,
                'transaction_type' => 'adjustment',
                'payment_date'     => $validated['payment_date'],
                'payment_method'   => 'other',
                'amount'           => $validated['amount'],
                'note'             => $validated['note'] ?? 'Ledger Adjustment',
                'approved_by'      => $user->id,
                'approved_at'      => $validated['payment_date'],
            ]);

            SupplierLedger::create([
                'depot_id'     => $depotId,
                'supplier_id'  => $supplierId,
                'payment_id'   => $adjustment->id,
                'type'         => 'adjustment',
                'reference_no' => $referenceNo,
                'debit'        => 0.00,
                'credit'       => $validated['amount'],
                'date'         => $validated['payment_date'],
            ]);

            return response()->json([
                'status'       => 'success',
                'message'      => 'Adjustment posted successfully!',
                'reference_no' => $referenceNo,
            ]);
        });
    }

    public function getPaymentDetails($id)
    {
        $user = auth()->user();
        $payment = SupplierPayment::with('supplier')->findOrFail($id);

        if (!$this->isSuperAdmin($user) && $payment->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot view this payment.'], 403);
        }

        return response()->json($payment);
    }

    public function updatePayment(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'         => 'required|numeric|min:0.01|max:99999999.99',
            'payment_date'   => 'required|date',
            'payment_method' => 'required|in:cash,bank,cheque,card,discount,gift,other',
            'note'           => 'nullable|string|max:1000',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $user = auth()->user();
                $payment = SupplierPayment::lockForUpdate()->findOrFail($id);

                if (!$this->isSuperAdmin($user) && (int) $payment->depot_id !== (int) $user->depot_id) {
                    return response()->json(['status' => 'error', 'message' => 'You cannot update payment from another depot.'], 403);
                }
                if ($payment->transaction_type !== 'payment') {
                    return response()->json([
                        'status'  => 'error',
                        'message' => 'Invalid operation. This entry is not a payment.',
                    ], 400);
                }

                $payment->update([
                    'amount'         => round((float) $validated['amount'], 2),
                    'payment_date'   => $validated['payment_date'],
                    'payment_method' => $validated['payment_method'],
                    'note'           => $validated['note'] ?? $payment->note,
                ]);

                $ledger = SupplierLedger::where('payment_id', $id)
                    ->where('depot_id', $payment->depot_id)
                    ->lockForUpdate()
                    ->first();

                if ($ledger) {
                    $ledger->update([
                        'debit'  => round((float) $validated['amount'], 2),
                        'credit' => 0.00,
                        'date'   => $validated['payment_date'],
                    ]);
                }

                if ($ledger && ($payment->daily_transaction_id || request()->hasAny(['payment_channel', 'bank_name', 'cheque_no', 'cheque_date', 'cheque_status', 'transaction_ref']))) {
                    app(\App\Services\AccountingVoucherService::class)->syncSupplierPaymentFromPayment(
                        $payment->fresh(),
                        $ledger->fresh(),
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
                }

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment updated successfully',
                ]);
            });
        } catch (\Throwable $e) {
            Log::error('Supplier updatePayment failed: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to update payment. Please try again.',
            ], 500);
        }
    }

    public function updateAdjustment(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'       => 'required|numeric|min:0.01|max:99999999.99',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string|max:1000',
        ]);

        try {
            return DB::transaction(function () use ($validated, $id) {
                $user = auth()->user();
                $payment = SupplierPayment::lockForUpdate()->findOrFail($id);

                if (!$this->isSuperAdmin($user) && (int) $payment->depot_id !== (int) $user->depot_id) {
                    return response()->json(['status' => 'error', 'message' => 'You cannot update adjustment from another depot.'], 403);
                }
                if ($payment->transaction_type !== 'adjustment') {
                    return response()->json([
                        'status'  => 'error',
                        'message' => 'Invalid operation. This entry is not an adjustment.',
                    ], 400);
                }

                $payment->update([
                    'amount'       => round((float) $validated['amount'], 2),
                    'payment_date' => $validated['payment_date'],
                    'note'         => $validated['note'] ?? $payment->note,
                ]);

                SupplierLedger::where('payment_id', $id)
                    ->where('depot_id', $payment->depot_id)
                    ->update([
                        'debit'  => 0.00,
                        'credit' => round((float) $validated['amount'], 2),
                        'date'   => $validated['payment_date'],
                    ]);

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Adjustment updated successfully',
                ]);
            });
        } catch (\Throwable $e) {
            Log::error('Supplier updateAdjustment failed: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to update adjustment. Please try again.',
            ], 500);
        }
    }

    public function getBalance(Request $request)
    {
        $request->validate([
            'supplier_id' => 'required|exists:suppliers,id',
        ]);

        $user = auth()->user();
        $supplier = Supplier::findOrFail($request->supplier_id);

        if (!$this->isSuperAdmin($user) && $supplier->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot view balance of another depot.'], 403);
        }

        $depotId = $this->isSuperAdmin($user) ? $supplier->depot_id : $user->depot_id;

        $balance = SupplierLedger::where('supplier_id', $request->supplier_id)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->value('balance') ?? 0;

        $displayBalance = \App\Support\BalanceSignFormatter::normalizeFromRaw('supplier', (float) $balance, 'debit-credit');

        return response()->json([
            'status'          => 'success',
            'balance'         => (float) $balance,
            'display_balance' => $displayBalance,
            'balance_meta'    => \App\Support\BalanceSignFormatter::describe('supplier', $displayBalance),
        ]);
    }

    public function destroyLedger($id, Request $request)
    {
        $user = auth()->user();

        return DB::transaction(function () use ($id, $request, $user) {
            $ledger = SupplierLedger::lockForUpdate()->findOrFail($id);

            $supplierId = $request->query('supplier_id');
            $depotId    = $request->query('depot_id');
            $paymentId  = $request->query('payment_id');

            if (!$this->isSuperAdmin($user) && (int) $ledger->depot_id !== (int) $user->depot_id) {
                return response()->json(['message' => 'You are not authorized to delete this entry.'], 403);
            }

            if (!in_array(strtolower(trim((string) $ledger->type)), ['payment', 'adjustment'], true)) {
                return response()->json(['message' => 'Purchase and return ledger entries cannot be deleted directly.'], 422);
            }

            if ($depotId && (int) $ledger->depot_id !== (int) $depotId) {
                return response()->json(['message' => 'Depot ID mismatch.'], 400);
            }

            if ($supplierId && (int) $ledger->supplier_id !== (int) $supplierId) {
                return response()->json(['message' => 'Supplier ID mismatch.'], 400);
            }

            if ($ledger->payment_id) {
                if (!$paymentId || (int) $ledger->payment_id !== (int) $paymentId) {
                    return response()->json(['message' => 'Payment ID mismatch or missing.'], 400);
                }
                $payment = SupplierPayment::where('id', $ledger->payment_id)
                    ->where('depot_id', $ledger->depot_id)
                    ->lockForUpdate()
                    ->first();
                if (!$payment) {
                    return response()->json(['message' => 'Associated payment not found.'], 404);
                }
                app(\App\Services\AccountingVoucherService::class)->deleteLinkedSupplierPayment(null, $payment, $ledger);
            } else {
                if ($paymentId) {
                    return response()->json(['message' => 'Payment ID provided but ledger has no payment.'], 400);
                }
                $ledger->delete();
            }

            return response()->json([
                'status'  => 'success',
                'message' => 'Entry deleted successfully.',
            ]);
        });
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

        if (!$this->isSuperAdmin($user) && $supplier->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot view ledger of another depot.'], 403);
        }

        $depotId = $this->isSuperAdmin($user) ? $supplier->depot_id : $user->depot_id;

        $baseQuery = SupplierLedger::where('supplier_id', $request->supplier_id)
            ->where('depot_id', $depotId);

        $openingBalance = (clone $baseQuery)
            ->whereDate('date', '<', $request->start_date)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->value('balance') ?? 0;

        $ledgers = $baseQuery
            ->whereBetween('date', [$request->start_date, $request->end_date])
            ->with(['payment', 'purchase', 'purchaseReturn'])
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
            } elseif ($type == 'purchase' && $ledger->purchase) {
                $transaction_type = 'Purchase';
                $note = $ledger->purchase->note;
            } elseif ($type == 'purchase return' && $ledger->purchaseReturn) {
                $transaction_type = 'Purchase Return';
                $note = $ledger->purchaseReturn->note;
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
                'supplier' => $supplier->only(['id', 'company_name', 'agent_name', 'phone', 'email', 'address']),
                'period'   => $request->start_date . ' to ' . $request->end_date,
            ],
        ]);
    }

    public function ledgerSupplier(Request $request)
    {
        $user = auth()->user();
        $query = Supplier::query();

        if ($this->isSuperAdmin($user)) {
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

    public function printList(Request $request)
    {
        $user = auth()->user();
        $query = Supplier::with('depot');
        $depot = null;
        $showDepotColumn = false;

        if ($this->isSuperAdmin($user)) {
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
                $q->where('company_name', 'like', $like)
                    ->orWhere('agent_name', 'like', $like)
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

        $parties = $query->orderBy('company_name')->get();
        $depotName = $depot?->name ?? 'All Depots';

        return PdfGenerator::stream(
            'pdf.party_list',
            [
                'kind'            => 'supplier',
                'depot'           => $depot,
                'parties'         => $parties,
                'search'          => $search,
                'showDepotColumn' => $showDepotColumn,
            ],
            'supplier_list.pdf',
            'A4',
            'P',
            ['top' => 30, 'right' => 12, 'bottom' => 24, 'left' => 12, 'header' => 9, 'footer' => 8],
            $depotName,
            0.08
        );
    }
}
