<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\User;
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Barryvdh\DomPDF\Facade\Pdf;

class PurchaseController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    // ==================== LIST PURCHASES ====================
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Purchase::with(['supplier', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        $purchases = $query->orderBy('date', 'desc')->get();
        return response()->json($purchases);
    }

    // ==================== LIST PURCHASE RETURNS ====================
    public function returnIndex(Request $request)
    {
        $user = auth()->user();
        $query = PurchaseReturn::with(['supplier', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        $returns = $query->orderBy('date', 'desc')->get();
        return response()->json($returns);
    }

    // ==================== PURCHASE CREATE FORM DATA ====================
    public function purchaseCreate(Request $request)
    {
        try {
            $user = auth()->user();
            $depotId = $user->depot_id;

            if (!$depotId) {
                return response()->json(['status' => 'error', 'message' => 'You are not assigned any depot!'], 403);
            }

            $selectedSupplierId = $request->query('supplier_id');

            $users = User::where('depot_id', $depotId)
                ->select('id', 'name')
                ->orderBy('name', 'asc')
                ->get();

            $invoiceNo = $this->generateUniqueReference(
                (int)$depotId,
                new Purchase(),
                'invoice_no',
                'PI'
            );

            $data = [
                'current_user'      => ['id' => $user->id, 'name' => $user->name],
                'users'             => $users,
                'invoice_no'        => $invoiceNo,
                'selected_supplier' => null,
                'products'          => []
            ];

            if ($selectedSupplierId) {
                $supplier = Supplier::where('id', $selectedSupplierId)
                    ->where('depot_id', $depotId)
                    ->first();

                if ($supplier) {

                    $balance = SupplierLedger::where('supplier_id', $supplier->id)
                        ->where('depot_id', $depotId)
                        ->selectRaw('SUM(debit) - SUM(credit) as balance')
                        ->first()->balance ?? 0;

                    $supplier->current_balance = $balance;

                    $data['selected_supplier'] = $supplier;

                    $data['products'] = Product::where('depot_id', $depotId)
                        ->where('supplier_id', $selectedSupplierId)
                        ->select('id', 'name', 'code', 'pcs_per_carton', 'buy_price_big_unit', 'buy_price_small_unit')
                        ->get();
                }
            }

            return response()->json(['status' => 'success', 'data' => $data]);
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    // ==================== STORE PURCHASE ====================
    public function store(Request $request)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['status' => 'error', 'message' => 'Unauthorized.'], 403);
        }
        $this->validateDepotAccess($request->depot_id);

        $request->validate([
            'supplier_id'   => 'required|exists:suppliers,id',
            'depot_id'      => 'required|exists:depots,id',
            'items'         => 'required|array|min:0',
            'total_amount'  => 'required|numeric',
            'date'          => 'required|date',
        ]);

        DB::beginTransaction();
        try {
            SupplierLedger::where('depot_id', $request->depot_id)
                ->where('supplier_id', $request->supplier_id)
                ->lockForUpdate()
                ->get();

            $invoiceNo = $this->generateUniqueReference(
                (int)$request->depot_id,
                new Purchase(),
                'invoice_no',
                'PI'
            );

            $purchase = Purchase::create([
                'depot_id'         => $request->depot_id,
                'supplier_id'      => $request->supplier_id,
                'invoice_no'       => $invoiceNo,
                'date'             => $request->date,
                'subtotal_amount'  => (float)$request->subtotal_amount,
                'discount_percent' => (float)$request->discount_percent,
                'discount_amount'  => (float)$request->discount_amount,
                'total_amount'     => (float)$request->total_amount,
                'paid_amount'      => 0,
                'due_amount'       => (float)$request->total_amount,
                'note'             => $request->note,
                'approved_by'      => $request->approved_by_name,
            ]);

            foreach ($request->items as $item) {
                PurchaseItem::create([
                    'purchase_id'     => $purchase->id,
                    'product_id'      => $item['product_id'],
                    'quantity'        => (float)$item['quantity'],
                    'free_quantity'   => (float)($item['free_quantity'] ?? 0),
                    'unit_price'      => (float)$item['unit_price'],
                    'discount_amount' => (float)($item['discount_amount'] ?? 0),
                    'net_unit_price'  => $item['net_carton_price'],
                    'total_price'     => (float)$item['total_price'],
                ]);

                $product = Product::lockForUpdate()->find($item['product_id']);
                $product->stock_in_pcs += ((float)$item['quantity'] + (float)($item['free_quantity'] ?? 0));
                $product->save();
            }

            $ledger = SupplierLedger::create([
                'depot_id'     => $request->depot_id,
                'supplier_id'  => $request->supplier_id,
                'type'         => 'purchase',
                'date'         => $request->date,
                'reference_no' => $invoiceNo,
                'debit'        => 0,
                'credit'       => (float)$request->total_amount,
            ]);


            $prevBalance = SupplierLedger::where('supplier_id', $request->supplier_id)
                ->where('depot_id', $request->depot_id)
                ->where('id', '<', $ledger->id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;

            DB::commit();

            return response()->json([
                'status'       => 'success',
                'message'      => 'Purchase successfully recorded!',
                'invoice_no'   => $invoiceNo,
                'prev_balance' => $prevBalance,
            ]);
        } catch (Exception $e) {
            DB::rollBack();
            Log::error("Purchase Store Error: " . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to save purchase: ' . $e->getMessage()
            ], 500);
        }
    }

    // ==================== INVOICE DATA (for view) ====================
    public function invoiceData($id)
    {
        $purchase = Purchase::with(['supplier', 'depot', 'items.product'])
            ->where('invoice_no', $id)
            ->firstOrFail();

        $ledger = SupplierLedger::where('reference_no', $id)
            ->where('supplier_id', $purchase->supplier_id)
            ->where('depot_id', $purchase->depot_id)
            ->first();

        if ($ledger) {
            $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->where('id', '<', $ledger->id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        } else {
            $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        }

        $purchase->prev_balance = $prevBalance;

        return response()->json([
            'invoice_no'      => $purchase->invoice_no,
            'date'            => \Carbon\Carbon::parse($purchase->date)->format('d-m-Y'),
            'subtotal_amount' => $purchase->subtotal_amount,
            'discount_amount' => $purchase->discount_amount,
            'total_amount'    => $purchase->total_amount,
            'supplier'        => $purchase->supplier,
            'depot'           => $purchase->depot,
            'items'           => $purchase->items,
            'prevBalance'     => $prevBalance,
            'approved_by'     => $purchase->approved_by
        ]);
    }

    // ==================== PDF DOWNLOAD (Purchase Invoice) ====================
    public function downloadPdf($invoice_no)
    {
        try {
            $purchase = Purchase::with(['supplier', 'depot', 'items.product'])
                ->where('invoice_no', $invoice_no)
                ->firstOrFail();

            $ledger = SupplierLedger::where('reference_no', $invoice_no)
                ->where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->first();

            if ($ledger) {
                $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                    ->where('depot_id', $purchase->depot_id)
                    ->where('id', '<', $ledger->id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            } else {
                $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                    ->where('depot_id', $purchase->depot_id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            }

            $purchase->prev_balance = $prevBalance;
            $purchase->current_total_balance = $prevBalance + $purchase->total_amount;

            return Pdf::loadView('pdf.purchase_invoice', compact('purchase'))
                ->setPaper('A4')
                ->stream("purchase_invoice_{$invoice_no}.pdf");
        } catch (Exception $e) {
            Log::error("PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }


    // ==================== PURCHASE RETURN FORM DATA ====================
    public function purchaseReturnCreate(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id;

        $supplierId = $request->supplier_id;
        $this->validateDepotAccess($depotId);

        $supplier = Supplier::where('id', $supplierId)
            ->where('depot_id', $depotId)
            ->firstOrFail();

        $users = User::where('depot_id', $depotId)
            ->select('id', 'name')
            ->orderBy('name', 'asc')
            ->get();

        $products = Product::where('supplier_id', $supplierId)
            ->where('depot_id', $depotId)
            ->where('stock_in_pcs', '>', 0)
            ->get([
                'id',
                'name',
                'code',
                'stock_in_pcs as stock',
                'buy_price_big_unit',
                'buy_price_small_unit',
                'pcs_per_carton'
            ]);

        $returnInvoiceNo = $this->generateUniqueReference(
            (int)$depotId,
            new PurchaseReturn(),
            'return_invoice_no',
            'RI'
        );


        $balance = SupplierLedger::where('supplier_id', $supplierId)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first()->balance ?? 0;

        $supplier->current_balance = $balance;

        return response()->json([
            'status' => 'success',
            'data' => [
                'selected_supplier' => $supplier,
                'products' => $products,
                'return_invoice_no' => $returnInvoiceNo,
                'users' => $users,
            ]
        ]);
    }


    // ==================== STORE PURCHASE RETURN ====================
    public function returnStore(Request $request)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['status' => 'error', 'message' => 'Unauthorized.'], 403);
        }

        $depotId = $user->depot_id;
        $this->validateDepotAccess($depotId);

        DB::beginTransaction();
        try {
            SupplierLedger::where('depot_id', $depotId)
                ->where('supplier_id', $request->supplier_id)
                ->lockForUpdate()
                ->get();


            $returnInvoiceNo = $this->generateUniqueReference(
                (int)$depotId,
                new PurchaseReturn(),
                'return_invoice_no',
                'RI'
            );

            $purchaseReturn = PurchaseReturn::create([
                'depot_id' => $depotId,
                'supplier_id' => $request->supplier_id,
                'return_invoice_no' => $returnInvoiceNo,
                'date' => $request->date,
                'total_amount' => $request->total_amount,
                'note' => $request->note,
                'returned_by' => $request->returned_by,
            ]);

            foreach ($request->items as $item) {
                $purchaseReturn->items()->create([
                    'product_id' => $item['product_id'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'total_price' => $item['total_price'],
                ]);

                $product = Product::lockForUpdate()->find($item['product_id']);
                if ($product->stock_in_pcs < $item['quantity']) {
                    throw new Exception("Insufficient stock for product: " . $product->name);
                }
                $product->stock_in_pcs -= $item['quantity'];
                $product->save();
            }

            SupplierLedger::create([
                'depot_id' => $depotId,
                'supplier_id' => $request->supplier_id,
                'type' => 'return',
                'date' => $request->date,
                'reference_no' => $returnInvoiceNo,
                'debit' => $request->total_amount,
                'credit' => 0,
            ]);

            DB::commit();
            return response()->json([
                'status' => 'success',
                'message' => 'Return processed successfully.',
                'return_invoice_no' => $returnInvoiceNo,
            ]);
        } catch (Exception $e) {
            DB::rollBack();
            Log::error("Return Store Error: " . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    // ==================== RETURN INVOICE DATA ====================
    public function returnInvoiceData($id)
    {
        $return = PurchaseReturn::with(['supplier.ledgers', 'depot', 'items.product'])
            ->where('return_invoice_no', $id)
            ->firstOrFail();

        $ledger = SupplierLedger::where('reference_no', $id)
            ->where('supplier_id', $return->supplier_id)
            ->where('depot_id', $return->depot_id)
            ->first();

        if ($ledger) {
            $prevBalance = SupplierLedger::where('supplier_id', $return->supplier_id)
                ->where('depot_id', $return->depot_id)
                ->where('id', '<', $ledger->id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        } else {
            $prevBalance = SupplierLedger::where('supplier_id', $return->supplier_id)
                ->where('depot_id', $return->depot_id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        }

        $return->prev_balance = $prevBalance;

        return response()->json([
            'status' => 'success',
            'data' => $return
        ]);
    }

    // ==================== RETURN PDF DOWNLOAD ====================
    public function returnDownloadPdf($invoice_no)
    {
        try {
            $purchaseReturn = PurchaseReturn::with(['supplier', 'depot', 'items.product'])
                ->where('return_invoice_no', $invoice_no)
                ->firstOrFail();

            $ledger = SupplierLedger::where('reference_no', $invoice_no)
                ->where('supplier_id', $purchaseReturn->supplier_id)
                ->where('depot_id', $purchaseReturn->depot_id)
                ->first();

            if ($ledger) {
                $prevBalance = SupplierLedger::where('supplier_id', $purchaseReturn->supplier_id)
                    ->where('depot_id', $purchaseReturn->depot_id)
                    ->where('id', '<', $ledger->id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            } else {
                $prevBalance = SupplierLedger::where('supplier_id', $purchaseReturn->supplier_id)
                    ->where('depot_id', $purchaseReturn->depot_id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            }

            $previousBalance = $prevBalance;
            $returnAmount = (float) $purchaseReturn->total_amount;
            $netOutstanding = $previousBalance + $returnAmount;

            return Pdf::loadView('pdf.purchase_return_invoice', compact('purchaseReturn', 'previousBalance', 'netOutstanding'))
                ->setPaper('A4')
                ->stream("purchase_return_{$invoice_no}.pdf");
        } catch (Exception $e) {
            Log::error("Return PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }
}
