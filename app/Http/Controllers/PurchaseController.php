<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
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
            $invoiceNo = $datePart . str_pad($serialNumber, 4, '0', STR_PAD_LEFT);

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

                    $lastLedgerEntry = SupplierLedger::where('supplier_id', $selectedSupplierId)
                        ->where('depot_id', $depotId)
                        ->latest('id')
                        ->first();

                    $supplier->current_balance = $lastLedgerEntry ? $lastLedgerEntry->balance : 0.00;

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
            $invoiceNo = $datePart . str_pad($serialNumber, 4, '0', STR_PAD_LEFT);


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
                    'net_unit_price'  => (float)($item['net_unit_price'] ?? 0),
                    'total_price'     => (float)$item['total_price'],
                ]);

                Product::where('id', $item['product_id'])
                    ->increment('stock_in_pcs', ((float)$item['quantity'] + (float)($item['free_quantity'] ?? 0)));
            }


            $lastLedger = SupplierLedger::where('supplier_id', $request->supplier_id)
                ->where('depot_id', $request->depot_id)
                ->orderBy('id', 'desc')
                ->first();

            $previousBalance = $lastLedger ? (float)$lastLedger->balance : 0;
            $currentPurchaseAmount = (float)$request->total_amount;
            $newBalance = $previousBalance - $currentPurchaseAmount;

            SupplierLedger::create([
                'depot_id'     => $request->depot_id,
                'supplier_id'  => $request->supplier_id,
                'type'         => 'purchase',
                'reference_no' => $invoiceNo,
                'debit'        => 0,
                'credit'       => $currentPurchaseAmount,
                'balance'      => $newBalance,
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

            return Pdf::view('pdf.purchase_invoice', compact('purchase'))
                ->format('a4')
                ->withBrowsershot(function ($browsershot) {
                    $browsershot->noSandbox();
                })
                ->name("purchase_invoice_{$invoice_no}.pdf")
                ->inline();
        } catch (Exception $e) {
            Log::error("PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }
}
