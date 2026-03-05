<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\SupplierPayment;
use App\Models\User;
use Exception;
use Illuminate\Container\Attributes\Log;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\LaravelPdf\Facades\Pdf;

use function Symfony\Component\Clock\now;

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

            $lastInvoice = Purchase::where('invoice_no', 'like', $datePart . '%')
                ->orderBy('invoice_no', 'desc')
                ->first();

            if ($lastInvoice) {
                $lastSerial = substr($lastInvoice->invoice_no, -4);
                $serialNumber = intval($lastSerial) + 1;
            } else {
                $serialNumber = 1;
            }

            $serialPart = str_pad($serialNumber, 4, '0', STR_PAD_LEFT);

            $invoiceNo = $datePart . $serialPart;

            $data = [
                'current_user' => [
                    'id' => $currentUser->id,
                    'name' => $currentUser->name,
                ],
                'users' => $users,
                'invoice_no' => $invoiceNo,
                'selected_supplier' => null,
                'products' => []
            ];

            if ($selectedSupplierId) {
                $supplier = Supplier::where('id', $selectedSupplierId)
                    ->where('depot_id', $depotId)
                    ->first();

                if ($supplier) {
                    $ledger = SupplierLedger::where('supplier_id', $selectedSupplierId)
                        ->where('depot_id', $depotId);

                    $supplier->current_balance = $ledger->sum('debit') - $ledger->sum('credit');


                    $data['selected_supplier'] = $supplier;
                    $data['products'] = Product::where('depot_id', $depotId)
                        ->where('supplier_id', $selectedSupplierId)
                        ->select('id', 'name', 'code', 'pcs_per_carton', 'buy_price_big_unit')
                        ->get();
                }
            }

            return response()->json([
                'status' => 'success',
                'data' => $data
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Something went wrong: ' . $e->getMessage()
            ], 500);
        }
    }



    public function store(Request $request)
    {
        $request->validate([
            'supplier_id'   => 'required|exists:suppliers,id',
            'depot_id'      => 'required|exists:depots,id',
            'invoice_no'    => 'required|unique:purchases,invoice_no',
            'items'         => 'required|array|min:1',
            'total_amount'  => 'required|numeric',
        ]);

        DB::beginTransaction();

        try {


            $purchase = Purchase::create([
                'depot_id'         => $request->depot_id,
                'supplier_id'      => $request->supplier_id,
                'invoice_no'       => $request->invoice_no,
                'date'             => $request->date,
                'subtotal_amount'  => (float)$request->subtotal_amount,
                'discount_percent' => (float)$request->discount_percent,
                'discount_amount'  => (float)$request->discount_amount,
                'total_amount'     => (float)$request->total_amount,
                'paid_amount'      => 0,
                'due_amount'       => (float)$request->total_amount,
                'note'             => $request->note,
            ]);



            foreach ($request->items as $item) {

                $quantity      = (float)$item['quantity'];
                $freeQuantity  = (float)($item['free_quantity'] ?? 0);
                $unitPrice     = (float)$item['unit_price'];
                $discount      = (float)($item['discount_amount'] ?? 0);
                $totalPrice    = (float)$item['total_price'];

                PurchaseItem::create([
                    'purchase_id'     => $purchase->id,
                    'product_id'      => $item['product_id'],
                    'quantity'        => $quantity,
                    'free_quantity'   => $freeQuantity,
                    'unit_price'      => $unitPrice,
                    'discount_amount' => $discount,
                    'net_unit_price'  => $unitPrice - ($discount / max($quantity, 1)),
                    'total_price'     => $totalPrice,
                ]);

                Product::where('id', $item['product_id'])
                    ->increment('stock_in_pcs', ($quantity + $freeQuantity));
            }


            $payment = SupplierPayment::create([
                'depot_id' => $request->depot_id,
                'supplier_id' => $request->supplier_id,
                'transaction_type' => 'purchase',
                'payment_date' => $request->date,
                'payment_method' => 'other',
                'amount' => (float)$request->total_amount,
                'approved_by' => $request->approved_by_name,
                'approved_at' => now(),
                'note' => $request->note,
            ]);



            $lastLedger = SupplierLedger::where('supplier_id', $request->supplier_id)
                ->orderBy('id', 'desc')
                ->first();

            $openingBalance = $lastLedger ? (float)$lastLedger->balance : 0;

            $purchaseAmount = (float)$request->total_amount;


            $balanceAfterPurchase = $openingBalance - $purchaseAmount;

            SupplierLedger::create([
                'depot_id' => $request->depot_id,
                'supplier_id' => $request->supplier_id,
                'type' => 'purchase',
                'payment_id' => $payment->id,
                'reference_no' => $request->invoice_no,
                'credit' => $request->total_amount,
                'debit' => 0,
                'balance' => $balanceAfterPurchase,
            ]);

            DB::commit();

            return response()->json([
                'status'  => 'success',
                'message' => 'Purchase successfully recorded!',
                'invoice_no' => $request->invoice_no
            ], 200);
        } catch (\Exception $e) {

            DB::rollBack();

            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage()
            ], 500);
        }
    }


    public function invoiceData($id)
    {
        $purchase = Purchase::with(['supplier', 'depot', 'items.product', 'supplier.ledgers'])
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
            'items' => $purchase->items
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
        } catch (\Exception $e) {
            \Log::error("PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed: ' . $e->getMessage()], 500);
        }
    }
}
