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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;
use Spatie\LaravelPdf\Facades\Pdf;

class SalesController extends Controller
{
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
            ->format('a4')
            ->inline();
    }

    // sales return fucntion  

    /**
     * Show returnable products for a customer.
     */
    public function returnCreate(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
        ]);

        $depotId = Auth::user()->depot_id;
        $customerId = $request->customer_id;

        // 1. Fetch customer and verify depot
        $customer = Customer::findOrFail($customerId);
        if ($customer->depot_id !== $depotId) {
            return response()->json([
                'status' => 'error',
                'message' => 'Customer does not belong to your depot.'
            ], 403);
        }

        // 2. Current balance (as before)
        $currentBalance = CustomerLedger::where('customer_id', $customerId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;
        $customer->current_balance = $currentBalance;

        // 3. Aggregated query: total sold and total returned per product
        $productStats = DB::table('sales_items as si')
            ->join('sales as s', 'si.sale_id', '=', 's.id')
            ->leftJoin('sales_return_items as sri', 'sri.sale_item_id', '=', 'si.id')
            ->where('s.customer_id', $customerId)
            ->where('s.depot_id', $depotId)
            ->groupBy('si.product_id')
            ->select(
                'si.product_id',
                DB::raw('SUM(si.quantity) as total_sold'),
                DB::raw('COALESCE(SUM(sri.quantity), 0) as total_returned')
            )
            ->get();

        // 4. Build product list with available quantity
        $products = [];
        foreach ($productStats as $stat) {
            $available = $stat->total_sold - $stat->total_returned;
            if ($available > 0) {
                $product = Product::find($stat->product_id);
                if ($product) {
                    $products[] = [
                        'id'            => $product->id,
                        'name'          => $product->name,
                        'code'          => $product->code,
                        'pcs_per_carton' => $product->pcs_per_carton,
                        'available_qty' => $available,
                        'sale_price'    => $product->sale_price_small_unit ?? 0,
                    ];
                }
            }
        }

        // 5. Generate return invoice number
        $today = date('dmy');
        $lastReturn = SalesReturn::where('return_invoice_no', 'like', '%' . $today)
            ->orderBy('id', 'desc')
            ->first();
        $serial = $lastReturn ? (int) substr($lastReturn->return_invoice_no, 0, -6) + 1 : 1;
        $returnInvoiceNo = str_pad($serial, 6, '0', STR_PAD_LEFT) . $today;

        // 6. Users list
        $users = User::where('depot_id', $depotId)->get(['id', 'name']);

        return response()->json([
            'status' => 'success',
            'data' => [
                'selected_customer'   => $customer,
                'products'            => $products,
                'return_invoice_no'   => $returnInvoiceNo,
                'users'               => $users,
            ]
        ]);
    }

    /**
     * Store a customer-based return (no specific invoice).
     * Allocates returned quantity to sale items in FIFO order.
     */
    public function returnStore(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'date'        => 'required|date',
            'items'       => 'required|array|min:1',
            'items.*.product_id'  => 'required|exists:products,id',
            'items.*.quantity'    => 'required|numeric|min:0.01',
            'items.*.unit_price'  => 'nullable|numeric|min:0',
            'note'        => 'nullable|string',
            'approved_by' => 'nullable|string|max:255',
        ]);

        $depotId = Auth::user()->depot_id;
        $customerId = $request->customer_id;

        // Verify customer belongs to depot
        $customer = Customer::where('id', $customerId)->where('depot_id', $depotId)->first();
        if (!$customer) {
            return response()->json([
                'status' => 'error',
                'message' => 'Customer not found or does not belong to your depot.'
            ], 403);
        }

        // 1. Pre-validate total requested quantity per product against available
        $productIds = collect($request->items)->pluck('product_id')->unique()->values();
        $requestedQtyPerProduct = [];
        foreach ($request->items as $item) {
            $pid = $item['product_id'];
            $requestedQtyPerProduct[$pid] = ($requestedQtyPerProduct[$pid] ?? 0) + $item['quantity'];
        }

        // Get total sold & returned for these products (same aggregated query)
        $productStats = DB::table('sales_items as si')
            ->join('sales as s', 'si.sale_id', '=', 's.id')
            ->leftJoin('sales_return_items as sri', 'sri.sale_item_id', '=', 'si.id')
            ->where('s.customer_id', $customerId)
            ->where('s.depot_id', $depotId)
            ->whereIn('si.product_id', $productIds)
            ->groupBy('si.product_id')
            ->select(
                'si.product_id',
                DB::raw('SUM(si.quantity) as total_sold'),
                DB::raw('COALESCE(SUM(sri.quantity), 0) as total_returned')
            )
            ->get()
            ->keyBy('product_id');

        foreach ($requestedQtyPerProduct as $pid => $requested) {
            $stat = $productStats->get($pid);
            if (!$stat) {
                throw new \Exception("Product ID {$pid} has no sales records for this customer.");
            }
            $available = $stat->total_sold - $stat->total_returned;
            if ($requested > $available) {
                throw new \Exception("Requested quantity for product ID {$pid} ({$requested}) exceeds available ({$available}).");
            }
        }

        // 2. Begin transaction
        DB::beginTransaction();
        try {
            // Generate return invoice number if not provided
            $returnInvoiceNo = $request->return_invoice_no;
            if (!$returnInvoiceNo) {
                $today = date('dmy');
                $lastReturn = SalesReturn::where('return_invoice_no', 'like', '%' . $today)
                    ->orderBy('id', 'desc')->first();
                $serial = $lastReturn ? (int) substr($lastReturn->return_invoice_no, 0, -6) + 1 : 1;
                $returnInvoiceNo = str_pad($serial, 6, '0', STR_PAD_LEFT) . $today;
            }

            // Create return header (sale_id is NOT used – column must be removed or nullable)
            $salesReturn = SalesReturn::create([
                'depot_id'          => $depotId,
                'customer_id'       => $customerId,
                'return_invoice_no' => $returnInvoiceNo,
                'date'              => $request->date,
                'total_amount'      => 0,
                'note'              => $request->note,
                'approved_by'       => $request->approved_by ?? Auth::user()->name,
            ]);

            $totalReturnAmount = 0;

            // 3. Process each product – FIFO allocation
            foreach ($request->items as $item) {
                $productId = $item['product_id'];
                $requestedQty = $item['quantity'];

                // Fetch sale items for this product & customer (oldest first)
                $saleItems = SalesItem::whereHas('sale', function ($q) use ($customerId, $depotId) {
                    $q->where('customer_id', $customerId)
                        ->where('depot_id', $depotId);
                })
                    ->where('product_id', $productId)
                    ->orderBy('id', 'asc')
                    ->get();

                $allocated = 0;
                foreach ($saleItems as $saleItem) {
                    if ($allocated >= $requestedQty) break;

                    $alreadyReturned = SalesReturnItem::where('sale_item_id', $saleItem->id)->sum('quantity');
                    $available = $saleItem->quantity - $alreadyReturned;
                    if ($available <= 0) continue;

                    $take = min($available, $requestedQty - $allocated);
                    $unitPrice = $item['unit_price'] ?? $saleItem->unit_price;

                    // Create return item
                    SalesReturnItem::create([
                        'sales_return_id' => $salesReturn->id,
                        'sale_item_id'    => $saleItem->id,
                        'product_id'      => $productId,
                        'quantity'        => $take,
                        'unit_price'      => $unitPrice,
                        'total_price'     => $take * $unitPrice,
                    ]);

                    // Increase stock
                    Product::where('id', $productId)->increment('stock_in_pcs', $take);

                    $totalReturnAmount += $take * $unitPrice;
                    $allocated += $take;
                }

                if ($allocated < $requestedQty) {
                    throw new \Exception("Insufficient returnable quantity for product ID {$productId}. Requested: {$requestedQty}, available: " . ($allocated + ($available ?? 0)));
                }
            }

            // 4. Update total amount
            $salesReturn->update(['total_amount' => $totalReturnAmount]);

            // 5. Customer ledger (credit)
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
                'status'    => 'success',
                'invoice'   => $returnInvoiceNo,
                'return_id' => $salesReturn->id,
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage()
            ], 422);
        }
    }

    public function returnDownloadPdf($invoice_no)
    {
        $salesReturn = SalesReturn::with(['customer', 'items.product'])
            ->where('return_invoice_no', $invoice_no)
            ->firstOrFail();

        $currentLedger = DB::table('customer_ledgers')
            ->where('customer_id', $salesReturn->customer_id)
            ->where('reference_no', $invoice_no)
            ->first();

        $previousBalance = DB::table('customer_ledgers')
            ->where('customer_id', $salesReturn->customer_id)
            ->where('id', '<', $currentLedger->id)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first()->balance ?? 0;

        return Pdf::view('pdf.sales_return_invoice', [
            'salesReturn'     => $salesReturn,
            'previousBalance' => $previousBalance,
        ])
            ->name('SR-' . $invoice_no . '.pdf')
            ->format('a4')
            ->inline();
    }

    public function returnInvoiceData($id)
    {
        $return = SalesReturn::with(['customer', 'depot', 'approvedBy'])
            ->findOrFail($id);

        $items = DB::table('sales_return_items')
            ->join('products', 'sales_return_items.product_id', '=', 'products.id')
            ->where('sales_return_id', $id)
            ->select('sales_return_items.*', 'products.name as product_name', 'products.code as product_code')
            ->get();

        $ledger = CustomerLedger::where('customer_id', $return->customer_id)
            ->where('type', 'Sales Return')
            ->where('reference_no', $return->return_invoice_no)
            ->first();

        return response()->json([
            'status' => 'success',
            'data' => [
                'return' => $return,
                'items'  => $items,
                'ledger' => $ledger
            ]
        ]);
    }
}
