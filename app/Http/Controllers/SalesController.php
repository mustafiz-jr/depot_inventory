<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use App\Models\Sale;
use App\Models\CustomerLedger;
use App\Models\SalesItem;
use App\Models\SalesReturn;
use App\Models\SalesReturnItem;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Spatie\LaravelPdf\Facades\Pdf;

class SalesController extends Controller
{

    public function index(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id;

        $query = Sale::with(['customer', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $depotId);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $query->where('depot_id', $request->depot_id);
        }

        $sales = $query->orderBy('date', 'desc')->get();
        return response()->json($sales);
    }

    public function returnIndex(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id;

        $query = SalesReturn::with(['customer', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $depotId);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $query->where('depot_id', $request->depot_id);
        }

        $returns = $query->orderBy('date', 'desc')->get();
        return response()->json($returns);
    }


    public function salesCreate(Request $request)
    {
        $customerId = $request->customer_id;
        $depotId = Auth::user()->depot_id;

        $customer = Customer::findOrFail($customerId);

        $currentBalance = CustomerLedger::where('customer_id', $customerId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        $customer->current_balance = $currentBalance;

        $products = Product::where('depot_id', $depotId)
            ->where('stock_in_pcs', '>', 0)
            ->get();

        $users = User::where('depot_id', $depotId)->get(['id', 'name']);

        $datePart = date('ymd');
        $lastInvoice = Sale::where('invoice_no', 'like', $datePart . '%')
            ->orderBy('invoice_no', 'desc')
            ->first();

        $serialNumber = $lastInvoice ? (intval(substr($lastInvoice->invoice_no, 6)) + 1) : 1;
        $invoiceNo = $datePart . str_pad($serialNumber, 6, '0', STR_PAD_LEFT);

        return response()->json([
            'status' => 'success',
            'data' => [
                'selected_customer' => $customer,
                'products' => $products,
                'users' => $users,
                'invoice_no' => $invoiceNo,
                'current_user' => Auth::user(),
            ]
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'depot_id' => 'required',
            'customer_id' => 'required',
            'invoice_no' => 'required|unique:sales,invoice_no',
            'date' => 'required|date',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required',
            'items.*.piece_qty' => 'required|numeric',
            'bonus_piece' => 'numeric',
            'items.*.piece_price' => 'required|numeric',
            'total_amount' => 'required|numeric',
        ]);

        try {
            return DB::transaction(function () use ($request) {
                $invoiceNo = $request->invoice_no;

                $sale = Sale::create([
                    'depot_id' => $request->depot_id,
                    'customer_id' => $request->customer_id,
                    'invoice_no' => $invoiceNo,
                    'date' => $request->date,
                    'subtotal_amount' => $request->subtotal_amount,
                    'discount_amount' => $request->discount_amount ?? 0,
                    'discount_percent' => $request->discount_percent ?? 0,
                    'total_amount' => $request->total_amount,
                    'paid_amount' => $request->paid_amount ?? 0,
                    'due_amount' => $request->total_amount - ($request->paid_amount ?? 0),
                    'note' => $request->note,
                ]);

                foreach ($request->items as $item) {
                    SalesItem::create([
                        'sale_id' => $sale->id,
                        'product_id' => $item['product_id'],
                        'quantity' => $item['piece_qty'],
                        'free_quantity' => $item['bonus_piece'] ?? 0,
                        'unit_price' => $item['piece_price'],
                        'discount_amount' => $item['discount_per_ctn'] ?? 0,
                        'net_unit_price' => $item['net_carton_price'],
                        'total_price' => $item['total'],
                    ]);

                    Product::where('id', $item['product_id'])
                        ->decrement('stock_in_pcs', ($item['piece_qty'] + ($item['bonus_piece'] ?? 0)));
                }

                CustomerLedger::create([
                    'depot_id' => $request->depot_id,
                    'customer_id' => $request->customer_id,
                    'type' => 'Sale',
                    'reference_no' => $invoiceNo,
                    'date' => $request->date,
                    'debit' => $sale->total_amount,
                    'credit' => $sale->paid_amount,
                ]);

                return response()->json([
                    'status' => 'success',
                    'invoice_no' => $invoiceNo,
                    'sale_id' => $sale->id,
                ], 201);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function downloadPdf($invoice_no)
    {
        $sale = Sale::with(['customer', 'depot', 'items.product'])
            ->where('invoice_no', $invoice_no)
            ->firstOrFail();

        return Pdf::view('pdf.sales_invoice', ['sale' => $sale])
            ->name('Invoice-' . $sale->invoice_no . '.pdf')
            ->format('A4')
            ->inline();
    }

    // sales return fucntion  

    public function returnCreate(Request $request)
    {
        $request->validate([
            'invoice_no' => 'required|string|exists:sales,invoice_no'
        ]);

        $depotId = Auth::user()->depot_id;
        $invoiceNo = $request->invoice_no;

        $sale = Sale::with(['customer', 'items.product'])
            ->where('invoice_no', $invoiceNo)
            ->where('depot_id', $depotId)
            ->first();

        if (!$sale) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Invoice not found or does not belong to your depot.'
            ], 404);
        }

        $customer = $sale->customer;

        $returnableProducts = [];
        foreach ($sale->items as $saleItem) {
            $product = $saleItem->product;
            $soldQty = (float) $saleItem->quantity;

            $returnedQty = SalesReturnItem::where('sale_item_id', $saleItem->id)
                ->sum('quantity');

            $availableQty = $soldQty - $returnedQty;

            if ($availableQty > 0) {
                $returnableProducts[] = [
                    'product_id'        => $product->id,
                    'name'              => $product->name,
                    'code'              => $product->code,
                    'sale_item_id'      => $saleItem->id,
                    'unit_price'        => (float) $saleItem->unit_price,
                    'sold_qty'          => $soldQty,
                    'returned_qty'      => $returnedQty,
                    'available_qty'     => $availableQty,
                    'small_unit_name'   => $product->small_unit_name,
                    'pcs_per_carton'    => (float) $product->pcs_per_carton,
                ];
            }
        }

        $users = User::where('depot_id', $depotId)->get(['id', 'name']);

        return response()->json([
            'status'              => 'success',
            'customer'            => $customer,
            'sale'                => $sale,
            'returnable_products' => $returnableProducts,
            'users'               => $users
        ]);
    }


    public function returnStore(Request $request)
    {
        $depotId = Auth::user()->depot_id;

        $validated = $request->validate([
            'invoice_no'    => 'required|string|exists:sales,invoice_no',
            'customer_id'   => 'required|integer|exists:customers,id',
            'date'          => 'required|date',
            'note'          => 'nullable|string|max:500',
            'approved_by'   => 'nullable|string|max:100',
            'items'         => 'required|array|min:1',
            'items.*.product_id'   => 'required|integer|exists:products,id',
            'items.*.quantity'     => 'required|numeric|min:0.01',
            'items.*.unit_price'   => 'required|numeric|min:0',
            'items.*.sale_item_id' => 'required|integer|exists:sales_items,id',
        ]);

        $customerId = $request->customer_id;
        $invoiceNo = $request->invoice_no;

        // Verify customer belongs to this depot
        $customer = Customer::where('id', $customerId)->where('depot_id', $depotId)->first();
        if (!$customer) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Customer does not belong to your depot.'
            ], 403);
        }

        // Fetch the original sale
        $sale = Sale::where('invoice_no', $invoiceNo)
            ->where('depot_id', $depotId)
            ->first();

        if (!$sale) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Invoice not found or depot mismatch.'
            ], 404);
        }

        DB::beginTransaction();
        try {
            // --- Generate return invoice number: 6‑digit serial + ymd ---
            $datePart = Carbon::parse($request->date)->format('ymd'); // e.g., "260617"

            // Find the latest return invoice that matches the pattern: 6 digits + datePart
            $lastReturn = DB::table('sales_returns')
                ->where('return_invoice_no', 'like', '______' . $datePart) // 6 underscores + date
                ->orderBy('return_invoice_no', 'desc')
                ->lockForUpdate()
                ->first();

            // Extract the serial (first 6 characters) from the last found invoice
            $lastSerial = $lastReturn ? intval(substr($lastReturn->return_invoice_no, 0, 6)) : 0;
            $newSerial = str_pad($lastSerial + 1, 6, '0', STR_PAD_LEFT);
            $returnInvoiceNo = $newSerial . $datePart; // e.g., "000003260617"

            $totalReturnAmount = 0;
            $itemsToInsert = [];

            foreach ($request->items as $item) {
                $productId = $item['product_id'];
                $returnQty = (float) $item['quantity'];
                $unitPrice = (float) $item['unit_price'];
                $saleItemId = $item['sale_item_id'];

                // Ensure the sale item belongs to this sale and product
                $saleItem = SalesItem::where('id', $saleItemId)
                    ->where('sale_id', $sale->id)
                    ->where('product_id', $productId)
                    ->first();

                if (!$saleItem) {
                    throw new \Exception("Invalid sale item provided for product ID {$productId}.");
                }

                // Check already returned for this sale item
                $alreadyReturned = SalesReturnItem::where('sale_item_id', $saleItemId)->sum('quantity');
                $availableQty = $saleItem->quantity - $alreadyReturned;

                if ($returnQty > $availableQty) {
                    throw new \Exception(
                        "Cannot return more than available quantity for product ID {$productId}. Available: {$availableQty}, Requested: {$returnQty}."
                    );
                }

                $itemTotal = $returnQty * $unitPrice;
                $totalReturnAmount += $itemTotal;

                $itemsToInsert[] = [
                    'product_id'   => $productId,
                    'sale_item_id' => $saleItemId,
                    'quantity'     => $returnQty,
                    'unit_price'   => $unitPrice,
                    'total_price'  => $itemTotal,
                    'created_at'   => Carbon::now(),
                    'updated_at'   => Carbon::now(),
                ];

                // Update stock: increment product stock (in pieces)
                Product::where('id', $productId)->where('depot_id', $depotId)
                    ->increment('stock_in_pcs', $returnQty);
            }

            // Create sales return header
            $salesReturnId = DB::table('sales_returns')->insertGetId([
                'depot_id'          => $depotId,
                'customer_id'       => $customerId,
                'return_invoice_no' => $returnInvoiceNo,
                'date'              => $request->date,
                'total_amount'      => $totalReturnAmount,
                'note'              => $request->note,
                'approved_by'       => $request->approved_by,
                'created_at'        => Carbon::now(),
                'updated_at'        => Carbon::now(),
            ]);

            // Insert return items
            foreach ($itemsToInsert as &$item) {
                $item['sales_return_id'] = $salesReturnId;
            }
            DB::table('sales_return_items')->insert($itemsToInsert);

            // Customer ledger: credit (since return increases customer balance)
            CustomerLedger::create([
                'depot_id'     => $depotId,
                'customer_id'  => $customerId,
                'type'         => 'Sales Return',
                'reference_no' => $returnInvoiceNo,
                'date'         => $request->date,
                'debit'        => 0,
                'credit'       => $totalReturnAmount,
            ]);

            DB::commit();

            return response()->json([
                'status'            => 'success',
                'message'           => 'Sales return processed successfully.',
                'return_invoice_no' => $returnInvoiceNo,
                'sales_return_id'   => $salesReturnId,
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Sales Return Store Failed', [
                'error'   => $e->getMessage(),
                'trace'   => $e->getTraceAsString(),
                'payload' => $request->all()
            ]);

            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage()
            ], 422);
        }
    }

    public function returnInvoiceData($id)
    {
        $return = DB::table('sales_returns')
            ->where('id', $id)
            ->first();

        if (!$return) {
            return response()->json(['status' => 'error', 'message' => 'Invoice not found.'], 404);
        }

        $customer = DB::table('customers')->where('id', $return->customer_id)->first();
        $depot = DB::table('depots')->where('id', $return->depot_id)->first();

        $items = DB::table('sales_return_items')
            ->join('products', 'sales_return_items.product_id', '=', 'products.id')
            ->where('sales_return_items.sales_return_id', $id)
            ->select('sales_return_items.*', 'products.name as product_name', 'products.code as product_code', 'products.small_unit_name')
            ->get();

        return response()->json([
            'status' => 'success',
            'data'   => [
                'return'   => $return,
                'customer' => $customer,
                'depot'    => $depot,
                'items'    => $items
            ]
        ]);
    }


    public function returnDownloadPdf($invoice_no)
    {
        $salesReturn = SalesReturn::with(['customer', 'depot', 'items.product'])
            ->where('return_invoice_no', $invoice_no)
            ->firstOrFail();

        $ledger = CustomerLedger::where('customer_id', $salesReturn->customer_id)
            ->where('type', 'Sales Return')
            ->where('reference_no', $invoice_no)
            ->first();

        $ledgerId = $ledger ? $ledger->id : 0;

        $previousBalance = CustomerLedger::where('customer_id', $salesReturn->customer_id)
            ->where('id', '<', $ledgerId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        return Pdf::view('pdf.sales_return_invoice', [
            'salesReturn'     => $salesReturn,
            'previousBalance' => $previousBalance,
        ])
            ->name('Sales Return-' . $salesReturn->return_invoice_no . '.pdf')
            ->format('A4')
            ->inline();
    }
}
