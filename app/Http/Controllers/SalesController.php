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
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Barryvdh\DomPDF\Facade\Pdf;

class SalesController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Sale::with(['customer:id,organization_name', 'depot:id,name'])
            ->select(
                'id',
                'depot_id',
                'customer_id',
                'invoice_no',
                'date',
                'subtotal_amount',
                'discount_amount',
                'total_amount',
                'paid_amount',
                'due_amount',
                'note'
            );

        $this->filterByDepot($query);

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $query->where('depot_id', $request->depot_id);
        }

        $sales = $query->orderBy('date', 'desc')->get();

        return response()->json($sales);
    }

    public function returnIndex(Request $request)
    {
        $user = auth()->user();
        $query = SalesReturn::with(['customer:id,organization_name', 'depot:id,name'])
            ->select('id', 'depot_id', 'customer_id', 'return_invoice_no', 'date', 'total_amount', 'note');

        $this->filterByDepot($query);

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $query->where('depot_id', $request->depot_id);
        }

        $returns = $query->orderBy('date', 'desc')->get();
        return response()->json($returns);
    }

    public function salesCreate(Request $request)
    {
        $customerId = $request->customer_id;
        $user = Auth::user();
        $depotId = $user->depot_id;

        $customer = Customer::where('depot_id', $depotId)->findOrFail($customerId);

        $currentBalance = CustomerLedger::where('customer_id', $customerId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        $customer->current_balance = $currentBalance;

        $products = Product::where('depot_id', $depotId)
            ->where('stock_in_pcs', '>', 0)
            ->select(
                'id',
                'depot_id',
                'name',
                'code',
                'pcs_per_carton',
                'stock_in_pcs',
                'sale_price_big_unit',
                'sale_price_small_unit',
                'small_unit_name'
            )
            ->get();

        $users = User::where('depot_id', $depotId)->select('id', 'name')->get();

        $invoiceNo = $this->generateUniqueReference($depotId, new Sale(), 'invoice_no', 'SI');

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
            'depot_id' => 'required|exists:depots,id',
            'customer_id' => 'required|exists:customers,id',
            'date' => 'required|date',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.piece_qty' => 'required|numeric|min:0.01',
            'items.*.piece_price' => 'required|numeric|min:0',
            'total_amount' => 'required|numeric|min:0',
        ]);

        $user = Auth::user();
        $depotId = $request->depot_id;

        $this->validateDepotAccess($depotId);

        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);

        try {
            return DB::transaction(function () use ($request, $depotId, $customer) {
                $invoiceNo = $request->invoice_no ?? $this->generateUniqueReference($depotId, new Sale(), 'invoice_no', 'SI');

                $sale = Sale::create([
                    'depot_id' => $depotId,
                    'customer_id' => $customer->id,
                    'invoice_no' => $invoiceNo,
                    'date' => $request->date,
                    'subtotal_amount' => $request->subtotal_amount ?? 0,
                    'discount_amount' => $request->discount_amount ?? 0,
                    'discount_percent' => $request->discount_percent ?? 0,
                    'total_amount' => $request->total_amount,
                    'paid_amount' => $request->paid_amount ?? 0,
                    'due_amount' => $request->total_amount - ($request->paid_amount ?? 0),
                    'note' => $request->note,
                ]);

                $salesItemsData = [];
                $productIds = [];
                foreach ($request->items as $item) {
                    $productId = $item['product_id'];
                    $pieceQty = $item['piece_qty'];
                    $bonus = $item['bonus_piece'] ?? 0;
                    $totalQty = $pieceQty + $bonus;

                    $salesItemsData[] = [
                        'sale_id' => $sale->id,
                        'product_id' => $productId,
                        'quantity' => $pieceQty,
                        'free_quantity' => $bonus,
                        'unit_price' => $item['piece_price'],
                        'discount_amount' => $item['discount_per_ctn'] ?? 0,
                        'net_unit_price' => $item['net_carton_price'] ?? $item['piece_price'],
                        'total_price' => $item['total'] ?? ($pieceQty * $item['piece_price']),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                    $productIds[] = $productId;
                }

                SalesItem::insert($salesItemsData);

                $cases = [];
                $ids = [];
                foreach ($request->items as $item) {
                    $productId = $item['product_id'];
                    $pieceQty = $item['piece_qty'];
                    $bonus = $item['bonus_piece'] ?? 0;
                    $totalQty = $pieceQty + $bonus;
                    $cases[] = "WHEN id = {$productId} THEN stock_in_pcs - {$totalQty}";
                    $ids[] = $productId;
                }
                $idsString = implode(',', $ids);
                $casesString = implode(' ', $cases);
                DB::statement("UPDATE products SET stock_in_pcs = CASE {$casesString} ELSE stock_in_pcs END WHERE id IN ({$idsString}) AND depot_id = ?", [$depotId]);

                CustomerLedger::create([
                    'depot_id' => $depotId,
                    'customer_id' => $customer->id,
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
            Log::error('Sale store failed: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function downloadPdf($invoice_no)
    {
        $sale = Sale::with(['customer', 'depot', 'items.product'])
            ->where('invoice_no', $invoice_no)
            ->firstOrFail();

        $this->validateDepotAccess($sale->depot_id);

        return Pdf::loadView('pdf.sales_invoice', ['sale' => $sale])
            ->setpaper('A4')
            ->stream('Invoice-' . $sale->invoice_no . '.pdf');
    }

    // ---------- Sales Return ----------

    public function returnCreate(Request $request)
    {
        $request->validate([
            'invoice_no' => 'required|string|exists:sales,invoice_no'
        ]);

        $user = Auth::user();
        $depotId = $user->depot_id;

        $sale = Sale::with([
            'customer',
            'items' => function ($q) {
                $q->select('id', 'sale_id', 'product_id', 'quantity', 'unit_price');
            },
            'items.product' => function ($q) {
                $q->select('id', 'name', 'code', 'small_unit_name', 'pcs_per_carton');
            }
        ])
            ->where('invoice_no', $request->invoice_no)
            ->where('depot_id', $depotId)
            ->first();

        if (!$sale) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Invoice not found or does not belong to your depot.'
            ], 404);
        }

        $saleItemIds = $sale->items->pluck('id')->toArray();

        $returnedQuantities = SalesReturnItem::whereIn('sale_item_id', $saleItemIds)
            ->select('sale_item_id', DB::raw('SUM(quantity) as total_returned'))
            ->groupBy('sale_item_id')
            ->pluck('total_returned', 'sale_item_id');

        $returnableProducts = [];
        foreach ($sale->items as $saleItem) {
            $soldQty = (float) $saleItem->quantity;
            $returnedQty = (float) ($returnedQuantities[$saleItem->id] ?? 0);
            $availableQty = $soldQty - $returnedQty;

            if ($availableQty > 0) {
                $product = $saleItem->product;
                $returnableProducts[] = [
                    'product_id'      => $product->id,
                    'name'            => $product->name,
                    'code'            => $product->code,
                    'sale_item_id'    => $saleItem->id,
                    'unit_price'      => (float) $saleItem->unit_price,
                    'sold_qty'        => $soldQty,
                    'returned_qty'    => $returnedQty,
                    'available_qty'   => $availableQty,
                    'small_unit_name' => $product->small_unit_name ?? 'Pcs',
                    'pcs_per_carton'  => (float) $product->pcs_per_carton,
                ];
            }
        }

        $users = User::where('depot_id', $depotId)->select('id', 'name')->get();

        $returnInvoiceNo = $this->generateUniqueReference($depotId, new SalesReturn(), 'return_invoice_no', 'R');

        return response()->json([
            'status'              => 'success',
            'customer'            => $sale->customer,
            'sale'                => $sale,
            'returnable_products' => $returnableProducts,
            'users'               => $users,
            'return_invoice_no'   => $returnInvoiceNo,
        ]);
    }

    public function returnStore(Request $request)
    {
        $user = Auth::user();
        $depotId = $user->depot_id;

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

        $customer = Customer::where('id', $request->customer_id)->where('depot_id', $depotId)->first();
        if (!$customer) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Customer does not belong to your depot.'
            ], 403);
        }

        $sale = Sale::where('invoice_no', $request->invoice_no)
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
            $returnInvoiceNo = $this->generateUniqueReference($depotId, new SalesReturn(), 'return_invoice_no', 'RI');

            $saleItems = SalesItem::where('sale_id', $sale->id)
                ->whereIn('id', collect($request->items)->pluck('sale_item_id'))
                ->get()
                ->keyBy('id');

            $saleItemIds = $saleItems->keys()->toArray();
            $returnedQtyMap = SalesReturnItem::whereIn('sale_item_id', $saleItemIds)
                ->select('sale_item_id', DB::raw('SUM(quantity) as total_returned'))
                ->groupBy('sale_item_id')
                ->pluck('total_returned', 'sale_item_id');

            $totalReturnAmount = 0;
            $itemsToInsert = [];
            $productStockUpdates = [];

            foreach ($request->items as $item) {
                $saleItemId = $item['sale_item_id'];
                $productId = $item['product_id'];
                $returnQty = (float) $item['quantity'];
                $unitPrice = (float) $item['unit_price'];

                $saleItem = $saleItems->get($saleItemId);
                if (!$saleItem || $saleItem->product_id != $productId) {
                    throw new \Exception("Invalid sale item provided for product ID {$productId}.");
                }

                $alreadyReturned = (float) ($returnedQtyMap[$saleItemId] ?? 0);
                $availableQty = (float) $saleItem->quantity - $alreadyReturned;

                if ($returnQty > $availableQty) {
                    throw new \Exception(
                        "Cannot return more than available quantity for product ID {$productId}. Available: {$availableQty}, Requested: {$returnQty}."
                    );
                }

                $itemTotal = $returnQty * $unitPrice;
                $totalReturnAmount += $itemTotal;

                $itemsToInsert[] = [
                    'sales_return_id' => 0,
                    'product_id'      => $productId,
                    'sale_item_id'    => $saleItemId,
                    'quantity'        => $returnQty,
                    'unit_price'      => $unitPrice,
                    'total_price'     => $itemTotal,
                    'created_at'      => now(),
                    'updated_at'      => now(),
                ];

                if (isset($productStockUpdates[$productId])) {
                    $productStockUpdates[$productId] += $returnQty;
                } else {
                    $productStockUpdates[$productId] = $returnQty;
                }
            }

            $salesReturnId = DB::table('sales_returns')->insertGetId([
                'depot_id'          => $depotId,
                'customer_id'       => $customer->id,
                'return_invoice_no' => $returnInvoiceNo,
                'date'              => $request->date,
                'total_amount'      => $totalReturnAmount,
                'note'              => $request->note,
                'approved_by'       => $request->approved_by,
                'created_at'        => now(),
                'updated_at'        => now(),
            ]);

            foreach ($itemsToInsert as &$item) {
                $item['sales_return_id'] = $salesReturnId;
            }

            SalesReturnItem::insert($itemsToInsert);

            foreach ($productStockUpdates as $productId => $qty) {
                Product::where('id', $productId)->where('depot_id', $depotId)
                    ->increment('stock_in_pcs', $qty);
            }

            CustomerLedger::create([
                'depot_id'     => $depotId,
                'customer_id'  => $customer->id,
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
        $return = SalesReturn::with(['customer', 'depot', 'items.product'])
            ->where('id', $id)
            ->first();

        if (!$return) {
            return response()->json(['status' => 'error', 'message' => 'Return not found.'], 404);
        }


        $this->validateDepotAccess($return->depot_id);

        return response()->json([
            'status' => 'success',
            'data'   => [
                'return'   => $return,
                'customer' => $return->customer,
                'depot'    => $return->depot,
                'items'    => $return->items,
            ]
        ]);
    }

    public function returnDownloadPdf($invoice_no)
    {
        $salesReturn = SalesReturn::with(['customer', 'depot', 'items.product'])
            ->where('return_invoice_no', $invoice_no)
            ->firstOrFail();

        $this->validateDepotAccess($salesReturn->depot_id);

        $ledger = CustomerLedger::where('customer_id', $salesReturn->customer_id)
            ->where('type', 'Sales Return')
            ->where('reference_no', $invoice_no)
            ->first();

        $ledgerId = $ledger ? $ledger->id : 0;

        $previousBalance = CustomerLedger::where('customer_id', $salesReturn->customer_id)
            ->where('id', '<', $ledgerId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        return Pdf::loadView('pdf.sales_return_invoice', [
            'salesReturn'     => $salesReturn,
            'previousBalance' => $previousBalance,
        ])
            ->setpaper('A4')
            ->stream('Sales Return-' . $salesReturn->return_invoice_no . '.pdf');
    }
}
