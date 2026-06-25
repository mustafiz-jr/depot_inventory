<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\User;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Spatie\LaravelPdf\Facades\Pdf;

class PurchaseController extends Controller
{


    // PurchaseController.php

    public function index(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id;

        $query = Purchase::with(['supplier', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $depotId);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $query->where('depot_id', $request->depot_id);
        }

        $purchases = $query->orderBy('date', 'desc')->get();
        return response()->json($purchases);
    }

    public function returnIndex(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id;

        $query = PurchaseReturn::with(['supplier', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $depotId);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $query->where('depot_id', $request->depot_id);
        }

        $returns = $query->orderBy('date', 'desc')->get();
        return response()->json($returns);
    }


    // purchase functions 

    public function purchaseCreate(Request $request)
    {
        try {
            $currentUser = auth()->user();
            $depotId = $currentUser->depot_id;

            if (!$depotId) {
                return response()->json(['status' => 'error', 'message' => 'You are not assigned any depot!'], 403);
            }

            $selectedSupplierId = $request->query('supplier_id');


            $users = User::where('depot_id', $depotId)
                ->select('id', 'name')
                ->orderBy('name', 'asc')
                ->get();


            $datePart = date('dmy');
            $lastInvoice = Purchase::where('depot_id', $depotId)
                ->where('invoice_no', 'like', $datePart . '%')
                ->orderBy('id', 'desc')
                ->first();

            $serialNumber = $lastInvoice ? (intval(substr($lastInvoice->invoice_no, -4)) + 1) : 1;
            $invoiceNo = $datePart . str_pad($serialNumber, 6, '0', STR_PAD_LEFT);

            $data = [
                'current_user'      => ['id' => $currentUser->id, 'name' => $currentUser->name],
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
                    $totals = SupplierLedger::where('supplier_id', $selectedSupplierId)
                        ->where('depot_id', $depotId)
                        ->selectRaw('SUM(debit) - SUM(credit) as balance')
                        ->first();

                    $supplier->current_balance = $totals->balance ?? 0.00;

                    $data['selected_supplier'] = $supplier;

                    $data['products'] = Product::where('depot_id', $depotId)
                        ->where('supplier_id', $selectedSupplierId)
                        ->select('id', 'name', 'code', 'pcs_per_carton', 'buy_price_big_unit')
                        ->get();
                }
            }

            return response()->json(['status' => 'success', 'data' => $data]);
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function store(Request $request)
    {
        $request->validate([
            'supplier_id'   => 'required|exists:suppliers,id',
            'depot_id'      => 'required|exists:depots,id',
            'items'         => 'required|array|min:1',
            'total_amount'  => 'required|numeric',
            'date'          => 'required|date',
        ]);

        DB::beginTransaction();
        try {

            $datePart = date('dmy');
            $lastInvoice = Purchase::where('invoice_no', 'like', $datePart . '%')
                ->lockForUpdate()
                ->orderBy('id', 'desc')
                ->first();

            $serialNumber = $lastInvoice ? (intval(substr($lastInvoice->invoice_no, -4)) + 1) : 1;
            $invoiceNo = $datePart . str_pad($serialNumber, 6, '0', STR_PAD_LEFT);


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

                Product::where('id', $item['product_id'])
                    ->increment('stock_in_pcs', ((float)$item['quantity'] + (float)($item['free_quantity'] ?? 0)));
            }

            $totals = SupplierLedger::where('supplier_id', $request->supplier_id)
                ->where('depot_id', $request->depot_id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first();

            $previousBalance = $totals->balance ?? 0;

            SupplierLedger::create([
                'depot_id'     => $request->depot_id,
                'supplier_id'  => $request->supplier_id,
                'type'         => 'purchase',
                'date'         => $request->date,
                'reference_no' => $invoiceNo,
                'debit'        => 0,
                'credit'       => (float)$request->total_amount,
            ]);

            DB::commit();

            return response()->json([
                'status'     => 'success',
                'message'    => 'Purchase successfully recorded!',
                'invoice_no' => $invoiceNo,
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

    public function invoiceData($id)
    {
        $purchase = Purchase::with(['supplier', 'depot', 'items.product'])
            ->where('invoice_no', $id)
            ->firstOrFail();

        return response()->json([
            'invoice_no' => $purchase->invoice_no,
            'date' => \Carbon\Carbon::parse($purchase->date)->format('d-m-Y'),
            'subtotal_amount' => $purchase->subtotal_amount,
            'discount_amount' => $purchase->discount_amount,
            'total_amount' => $purchase->total_amount,
            'supplier' => $purchase->supplier,
            'depot' => $purchase->depot,
            'items' => $purchase->items,
            'prevBalance' => $purchase->prevBalance,
            'approved_by' => $purchase->approved_by
        ]);
    }

    public function downloadPdf($invoice_no)
    {
        try {
            $purchase = Purchase::with(['supplier', 'depot', 'items.product'])
                ->where('invoice_no', $invoice_no)
                ->firstOrFail();

            $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->where('reference_no', '<', $invoice_no)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()
                ->balance ?? 0;

            $purchase->prev_balance = $prevBalance;
            $purchase->current_total_balance = $prevBalance + $purchase->total_amount;

            return Pdf::view('pdf.purchase_invoice', compact('purchase'))
                ->format('A4')
                ->name("purchase_invoice_{$invoice_no}.pdf")
                ->inline();
        } catch (Exception $e) {
            Log::error("PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }


    // Purchase Return Functions

    public function purchaseReturnCreate(Request $request)
    {
        $supplierId = $request->supplier_id;

        $depotId = $request->depot_id ?? auth()->user()->depot_id;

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


        $datePart = date('dmy');


        $lastReturn = PurchaseReturn::where('depot_id', $depotId)
            ->where('return_invoice_no', 'like', '%' . $datePart)
            ->orderBy('id', 'desc')
            ->first();


        $serialNumber = $lastReturn ? (intval(substr($lastReturn->return_invoice_no, 0, 4)) + 1) : 1;


        $returnInvoiceNo = str_pad($serialNumber, 6, '0', STR_PAD_LEFT) . $datePart;



        $totals = SupplierLedger::where('supplier_id', $supplierId)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first();

        $supplier->current_balance = $totals->balance ?? 0.00;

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

    public function returnStore(Request $request)
    {
        DB::beginTransaction();
        try {
            $depotId = auth()->user()->depot_id;


            $purchaseReturn = PurchaseReturn::create([
                'depot_id' => $depotId,
                'supplier_id' => $request->supplier_id,
                'return_invoice_no' => $request->return_invoice_no,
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
                $product->decrement('stock_in_pcs', $item['quantity']);
            }


            SupplierLedger::create([
                'depot_id' => $depotId,
                'supplier_id' => $request->supplier_id,
                'type' => 'return',
                'date' => $request->date,
                'reference_no' => $request->return_invoice_no,
                'debit' => $request->total_amount,
                'credit' => 0,
            ]);

            DB::commit();
            return response()->json(['status' => 'success', 'message' => 'Return processed successfully.']);
        } catch (Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function returnInvoiceData($id)
    {
        $return = PurchaseReturn::with(['supplier.ledgers', 'depot', 'items.product'])
            ->where('return_invoice_no', $id)
            ->firstOrFail();

        return response()->json([
            'status' => 'success',
            'data' => $return
        ]);
    }


    public function returnDownloadPdf($invoice_no)
    {
        try {

            $purchaseReturn = PurchaseReturn::with(['supplier', 'depot', 'items.product'])
                ->where('return_invoice_no', $invoice_no)
                ->firstOrFail();

            $currentLedger = SupplierLedger::where('reference_no', $invoice_no)
                ->where('type', 'return')
                ->first();

            $query = SupplierLedger::where('supplier_id', $purchaseReturn->supplier_id)
                ->where('depot_id', $purchaseReturn->depot_id);

            if ($currentLedger) {
                $query->where('id', '<', $currentLedger->id);
            }

            $prevTotals = $query->selectRaw('SUM(debit) - SUM(credit) as balance')->first();

            $previousBalance = (float) ($prevTotals->balance ?? 0);
            $returnAmount = (float) $purchaseReturn->total_amount;

            $netOutstanding = $previousBalance + $returnAmount;

            return Pdf::view('pdf.purchase_return_invoice', compact('purchaseReturn', 'previousBalance', 'netOutstanding'))
                ->format('A4')
                ->name("purchase_return_{$invoice_no}.pdf")
                ->inline();
        } catch (Exception $e) {
            Log::error("Return PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }
}
