<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\Depot;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturnItem;
use App\Models\SalesItem;
use App\Models\SalesReturnItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\LaravelPdf\Facades\Pdf;

class ProductController extends Controller
{
    public function index()
    {
        $user = auth()->user();
        $query = Product::with(['depot', 'supplier']);

        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');

        if (!$isSuperAdmin) {
            $query->where('depot_id', $user->depot_id);
        }

        return response()->json($query->latest()->get());
    }

    public function getSuppliers(Request $request)
    {
        $query = Supplier::query();

        if ($request->has('depot_id') && $request->depot_id != '') {
            $query->where('depot_id', $request->depot_id);
        }

        return response()->json($query->get());
    }

    public function store(Request $request)
    {
        $user = auth()->user();

        $request->validate([
            'depot_id'              => 'nullable|exists:depots,id',
            'supplier_id'           => 'required|exists:suppliers,id',
            'name'                  => 'required|string|max:255',
            'pcs_per_carton'        => 'required|numeric|min:0.01',
            'stock_in_pcs'          => 'required|numeric|min:0',
            'low_stock_level'       => 'required|numeric|min:0',
            'buy_price_big_unit'    => 'required|numeric|min:0',
            'sale_price_big_unit'   => 'required|numeric|min:0',
            'buy_price_small_unit'  => 'required|numeric|min:0',
            'sale_price_small_unit' => 'required|numeric|min:0',
            'big_unit_name'         => 'required|string|max:50',
            'small_unit_name'       => 'required|string|max:50',
        ]);

        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $targetDepotId = $isSuperAdmin ? $request->depot_id : $user->depot_id;

        if (!$targetDepotId) {
            return response()->json(['message' => 'Depot ID is required!'], 422);
        }

        $supplier = Supplier::findOrFail($request->supplier_id);

        $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));
        $supplierIdPadded = str_pad($supplier->id, 2, '0', STR_PAD_LEFT);
        $depotIdPadded = str_pad($targetDepotId, 2, '0', STR_PAD_LEFT);
        $prefix = $supplierCode . '_' . $supplierIdPadded . '_' . $depotIdPadded . '_';

        $product = DB::transaction(function () use ($prefix, $request, $targetDepotId) {
            $lastProduct = Product::where('code', 'LIKE', $prefix . '%')
                ->orderBy('id', 'desc')
                ->lockForUpdate()
                ->first();

            $lastSerial = $lastProduct ? (int) substr($lastProduct->code, -5) : 0;
            $serial = $lastSerial + 1;
            $productCode = $prefix . str_pad($serial, 5, '0', STR_PAD_LEFT);

            return Product::create([
                'depot_id'              => $targetDepotId,
                'supplier_id'           => $request->supplier_id,
                'name'                  => $request->name,
                'code'                  => $productCode,
                'pcs_per_carton'        => $request->pcs_per_carton,
                'stock_in_pcs'          => $request->stock_in_pcs,
                'low_stock_level'       => $request->low_stock_level,
                'buy_price_big_unit'    => $request->buy_price_big_unit,
                'sale_price_big_unit'   => $request->sale_price_big_unit,
                'buy_price_small_unit'  => $request->buy_price_small_unit,
                'sale_price_small_unit' => $request->sale_price_small_unit,
                'big_unit_name'         => $request->big_unit_name,
                'small_unit_name'       => $request->small_unit_name,
            ]);
        });

        return response()->json([
            'status'  => 'success',
            'message' => 'Product Created Successfully!',
            'data'    => $product
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $user = auth()->user();
        $product = Product::findOrFail($id);

        $request->validate([
            'supplier_id'           => 'required|exists:suppliers,id',
            'name'                  => 'required|string|max:255',
            'pcs_per_carton'        => 'required|numeric|min:0.01',
            'stock_in_pcs'          => 'required|numeric|min:0',
            'low_stock_level'       => 'required|numeric|min:0',
            'buy_price_big_unit'    => 'required|numeric|min:0',
            'sale_price_big_unit'   => 'required|numeric|min:0',
            'buy_price_small_unit'  => 'required|numeric|min:0',
            'sale_price_small_unit' => 'required|numeric|min:0',
            'big_unit_name'         => 'required|string|max:50',
            'small_unit_name'       => 'required|string|max:50',
        ]);

        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $targetDepotId = $isSuperAdmin ? ($request->depot_id ?? $product->depot_id) : $user->depot_id;

        $productCode = $product->code;

        if ($product->supplier_id != $request->supplier_id || $product->depot_id != $targetDepotId) {
            $supplier = Supplier::findOrFail($request->supplier_id);
            $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));
            $supplierIdPadded = str_pad($request->supplier_id, 2, '0', STR_PAD_LEFT);
            $depotIdPadded = str_pad($targetDepotId, 2, '0', STR_PAD_LEFT);
            $prefix = $supplierCode . '_' . $supplierIdPadded . '_' . $depotIdPadded . '_';

            $lastProduct = Product::where('code', 'LIKE', $prefix . '%')
                ->where('id', '!=', $id)
                ->lockForUpdate()
                ->orderBy('id', 'desc')
                ->first();

            $lastSerial = $lastProduct ? (int) substr($lastProduct->code, -5) : 0;
            $serial = $lastSerial + 1;
            $productCode = $prefix . str_pad($serial, 5, '0', STR_PAD_LEFT);
        }

        $product->update([
            'depot_id'              => $targetDepotId,
            'supplier_id'           => $request->supplier_id,
            'name'                  => $request->name,
            'code'                  => $productCode,
            'pcs_per_carton'        => $request->pcs_per_carton,
            'stock_in_pcs'          => $request->stock_in_pcs,
            'low_stock_level'       => $request->low_stock_level,
            'buy_price_big_unit'    => $request->buy_price_big_unit,
            'sale_price_big_unit'   => $request->sale_price_big_unit,
            'buy_price_small_unit'  => $request->buy_price_small_unit,
            'sale_price_small_unit' => $request->sale_price_small_unit,
            'big_unit_name'         => $request->big_unit_name,
            'small_unit_name'       => $request->small_unit_name,
        ]);

        return response()->json([
            'status'  => 'success',
            'message' => 'Product updated successfully',
            'data'    => $product
        ], 200);
    }


    public function show($id)
    {
        try {

            $product = Product::with(['depot', 'supplier'])->findOrFail($id);

            return response()->json($product);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Product not found'
            ], 404);
        }
    }

    public function destroy($id)
    {
        $user = auth()->user();
        $product = Product::findOrFail($id);
        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $isAdmin = ($user->role_id == 2 || strtolower(trim($user->role ?? '')) === 'admin');

        if (!$isSuperAdmin && !$isAdmin) {
            return response()->json(['message' => 'Unauthorized deletion'], 403);
        }
        if ($isAdmin && !$isSuperAdmin && $product->depot_id !== $user->depot_id) {
            return response()->json(['message' => 'Unauthorized depot access'], 403);
        }

        if ($product->stock_in_pcs > 0) {
            return response()->json([
                'message' => 'Cannot delete product. Stock is not empty.',
                'current_stock' => $product->stock_in_pcs
            ], 422);
        }

        $product->delete();
        return response()->json(['message' => 'Product deleted successfully']);
    }

    public function getProductPriceReport(Request $request)
    {
        $query = Product::query();

        if ($request->filled('depotId')) {
            $query->where('depot_id', $request->depotId);
        }

        if ($request->filled('supplierId')) {
            $query->where('supplier_id', $request->supplierId);
        }

        $products = $query->get()->map(function ($product) {
            return [
                'id' => $product->id,
                'name' => $product->name,
                'code' => $product->code,
                'big_unit_stock' => $product->big_unit_stock,
                'small_unit_stock' => $product->small_unit_stock,
                'buy_price_small_unit' => (float)$product->buy_price_small_unit,
                'buy_price_big_unit' => (float)$product->buy_price_big_unit,
                'sale_price_small_unit' => (float)$product->sale_price_small_unit,
                'sale_price_big_unit' => (float)$product->sale_price_big_unit,
                'small_unit_name' => $product->small_unit_name,
                'big_unit_name' => $product->big_unit_name ?? 'Ctn',
            ];
        });

        return response()->json([
            'products' => $products,
            'depot' => Depot::find($request->depotId),
            'supplier' => Supplier::find($request->supplierId),
        ]);
    }


    public function getProductMovementReport(Request $request)
    {
        $user = auth()->user();
        $depotId = ($user->role_id == 1) ? $request->depot : $user->depot_id;
        $supplierId = $request->supplier;
        $productId  = $request->product_id;
        $startDate  = $request->start_date;
        $endDate    = $request->end_date;

        if (!$depotId || !$productId) {
            return response()->json(['error' => 'Depot and Product are required.'], 400);
        }

        $product = Product::with('depot', 'supplier')
            ->where('id', $productId)
            ->where('depot_id', $depotId)
            ->when($supplierId, fn($q) => $q->where('supplier_id', $supplierId))
            ->first();

        if (!$product) {
            return response()->json(['error' => 'Product not found.'], 404);
        }

        $pcsPerCarton = $product->pcs_per_carton ?: 1;

        // ---------- Opening Stock (strictly before start_date) ----------
        $openingStockPcs = $this->calculateStockUpToDate($productId, $depotId, $supplierId, $startDate, true);

        // ---------- Collect all transactions within date range ----------
        $transactions = collect();

        // 1. Purchase Items (paid quantity)
        PurchaseItem::with('purchase.supplier')
            ->where('product_id', $productId)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($supplierId) $q->where('supplier_id', $supplierId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate)   $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions, $pcsPerCarton) {
                if ($item->quantity > 0) {
                    $transactions->push((object)[
                        'date'          => $item->purchase->date,
                        'type'          => 'Purchase',
                        'invoice_no'    => $item->purchase->invoice_no,
                        'party'         => $item->purchase->supplier->company_name ?? 'N/A',
                        'qty_in_pcs'    => $item->quantity,
                        'qty_out_pcs'   => 0,
                        'unit_price'    => $item->unit_price,
                        'total_value'   => $item->total_price,
                    ]);
                }
            });

        // 2. Purchase Bonus (free quantity)
        PurchaseItem::with('purchase.supplier')
            ->where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($supplierId) $q->where('supplier_id', $supplierId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate)   $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions, $pcsPerCarton) {
                $transactions->push((object)[
                    'date'          => $item->purchase->date,
                    'type'          => 'Purchase Bonus',
                    'invoice_no'    => $item->purchase->invoice_no,
                    'party'         => $item->purchase->supplier->company_name ?? 'N/A',
                    'qty_in_pcs'    => $item->free_quantity,
                    'qty_out_pcs'   => 0,
                    'unit_price'    => 0,
                    'total_value'   => 0,
                ]);
            });

        // 3. Purchase Return
        PurchaseReturnItem::with('purchaseReturn.supplier')
            ->where('product_id', $productId)
            ->whereHas('purchaseReturn', function ($q) use ($depotId, $supplierId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($supplierId) $q->where('supplier_id', $supplierId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate)   $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions, $pcsPerCarton) {
                if ($item->quantity > 0) {
                    $transactions->push((object)[
                        'date'          => $item->purchaseReturn->date,
                        'type'          => 'Purchase Return',
                        'invoice_no'    => $item->purchaseReturn->return_invoice_no,
                        'party'         => $item->purchaseReturn->supplier->company_name ?? 'N/A',
                        'qty_in_pcs'    => 0,
                        'qty_out_pcs'   => $item->quantity,
                        'unit_price'    => $item->unit_price,
                        'total_value'   => $item->total_price,
                    ]);
                }
            });

        // 4. Sale (paid quantity)
        SalesItem::with('sale.customer')
            ->where('product_id', $productId)
            ->whereHas('sale', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate)   $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions, $pcsPerCarton) {
                if ($item->quantity > 0) {
                    $transactions->push((object)[
                        'date'          => $item->sale->date,
                        'type'          => 'Sale',
                        'invoice_no'    => $item->sale->invoice_no,
                        'party'         => $item->sale->customer->organization_name ?? 'N/A',
                        'qty_in_pcs'    => 0,
                        'qty_out_pcs'   => $item->quantity,
                        'unit_price'    => $item->unit_price,
                        'total_value'   => $item->total_price,
                    ]);
                }
            });

        SalesItem::with('sale.customer')
            ->where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('sale', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate)   $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions, $pcsPerCarton) {
                $transactions->push((object)[
                    'date'          => $item->sale->date,
                    'type'          => 'Sales Bonus',
                    'invoice_no'    => $item->sale->invoice_no,
                    'party'         => $item->sale->customer->organization_name ?? 'N/A',
                    'qty_in_pcs'    => 0,
                    'qty_out_pcs'   => $item->free_quantity,
                    'unit_price'    => 0,
                    'total_value'   => 0,
                ]);
            });

        SalesReturnItem::with('salesReturn.customer')
            ->where('product_id', $productId)
            ->whereHas('salesReturn', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate)   $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions, $pcsPerCarton) {
                if ($item->quantity > 0) {
                    $transactions->push((object)[
                        'date'          => $item->salesReturn->date,
                        'type'          => 'Sales Return',
                        'invoice_no'    => $item->salesReturn->return_invoice_no,
                        'party'         => $item->salesReturn->customer->organization_name ?? 'N/A',
                        'qty_in_pcs'    => $item->quantity,
                        'qty_out_pcs'   => 0,
                        'unit_price'    => $item->unit_price,
                        'total_value'   => $item->total_price,
                    ]);
                }
            });

        $transactions = $transactions->sortBy('date')->values();

        $runningStock = $openingStockPcs;
        $transactions->transform(function ($tx) use (&$runningStock, $pcsPerCarton) {
            $netChange = $tx->qty_in_pcs - $tx->qty_out_pcs;
            $runningStock += $netChange;
            $tx->running_stock_pcs = $runningStock;
            $tx->running_stock_ctn = $runningStock / $pcsPerCarton;

            $tx->qty_in_ctn  = $tx->qty_in_pcs / $pcsPerCarton;
            $tx->qty_out_ctn = $tx->qty_out_pcs / $pcsPerCarton;
            return $tx;
        });

        $closingStockPcs = $runningStock;
        $closingStockCtn = $closingStockPcs / $pcsPerCarton;

        $totalPurchaseQtyPcs     = $transactions->where('type', 'Purchase')->sum('qty_in_pcs');
        $totalPurchaseBonusPcs   = $transactions->where('type', 'Purchase Bonus')->sum('qty_in_pcs');
        $totalPurchaseReturnPcs  = $transactions->where('type', 'Purchase Return')->sum('qty_out_pcs');
        $totalPurchaseValue      = $transactions->where('type', 'Purchase')->sum('total_value');

        $totalSalesQtyPcs        = $transactions->where('type', 'Sale')->sum('qty_out_pcs');
        $totalSalesBonusPcs      = $transactions->where('type', 'Sales Bonus')->sum('qty_out_pcs');
        $totalSalesReturnPcs     = $transactions->where('type', 'Sales Return')->sum('qty_in_pcs');
        $totalSalesValue         = $transactions->where('type', 'Sale')->sum('total_value');

        $data = [
            'product'                 => $product,
            'depot'                   => $product->depot,
            'supplier'                => $supplierId ? Supplier::find($supplierId) : null,
            'start_date'              => $startDate,
            'end_date'                => $endDate,
            'pcs_per_carton'          => $pcsPerCarton,
            'opening_stock_pcs'       => $openingStockPcs,
            'opening_stock_ctn'       => $openingStockPcs / $pcsPerCarton,
            'closing_stock_pcs'       => $closingStockPcs,
            'closing_stock_ctn'       => $closingStockCtn,
            'transactions'            => $transactions,
            'total_purchase_qty_pcs'  => $totalPurchaseQtyPcs,
            'total_purchase_qty_ctn'  => $totalPurchaseQtyPcs / $pcsPerCarton,
            'total_purchase_bonus_pcs' => $totalPurchaseBonusPcs,
            'total_purchase_bonus_ctn' => $totalPurchaseBonusPcs / $pcsPerCarton,
            'total_purchase_return_pcs' => $totalPurchaseReturnPcs,
            'total_purchase_return_ctn' => $totalPurchaseReturnPcs / $pcsPerCarton,
            'total_purchase_value'    => $totalPurchaseValue,
            'total_sales_qty_pcs'     => $totalSalesQtyPcs,
            'total_sales_qty_ctn'     => $totalSalesQtyPcs / $pcsPerCarton,
            'total_sales_bonus_pcs'   => $totalSalesBonusPcs,
            'total_sales_bonus_ctn'   => $totalSalesBonusPcs / $pcsPerCarton,
            'total_sales_return_pcs'  => $totalSalesReturnPcs,
            'total_sales_return_ctn'  => $totalSalesReturnPcs / $pcsPerCarton,
            'total_sales_value'       => $totalSalesValue,
        ];

        return Pdf::view('pdf.product_movement_report', $data)
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->format('A4')
            ->name("product-movement-{$product->code}.pdf");
    }


    private function calculateStockUpToDate($productId, $depotId, $supplierId, $date, $before = true)
    {
        $operator = $before ? '<' : '<=';
        $queryDate = $date;

        // Purchases (paid)
        $purchaseQty = PurchaseItem::where('product_id', $productId)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->whereDate('date', $operator, $queryDate);
                if ($supplierId) $q->where('supplier_id', $supplierId);
            })
            ->sum('quantity');

        // Purchase Bonuses (free)
        $purchaseBonus = PurchaseItem::where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->whereDate('date', $operator, $queryDate);
                if ($supplierId) $q->where('supplier_id', $supplierId);
            })
            ->sum('free_quantity');

        // Purchase Returns (outgoing)
        $purchaseReturns = PurchaseReturnItem::where('product_id', $productId)
            ->whereHas('purchaseReturn', function ($q) use ($depotId, $supplierId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->whereDate('date', $operator, $queryDate);
                if ($supplierId) $q->where('supplier_id', $supplierId);
            })
            ->sum('quantity');

        // Sales (paid, outgoing)
        $salesQty = SalesItem::where('product_id', $productId)
            ->whereHas('sale', function ($q) use ($depotId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->whereDate('date', $operator, $queryDate);
            })
            ->sum('quantity');

        // Sales Bonuses (free outgoing)
        $salesBonus = SalesItem::where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('sale', function ($q) use ($depotId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->whereDate('date', $operator, $queryDate);
            })
            ->sum('free_quantity');

        // Sales Returns (incoming)
        $salesReturns = SalesReturnItem::where('product_id', $productId)
            ->whereHas('salesReturn', function ($q) use ($depotId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->whereDate('date', $operator, $queryDate);
            })
            ->sum('quantity');

        $totalIn  = $purchaseQty + $purchaseBonus + $salesReturns;
        $totalOut = $purchaseReturns + $salesQty + $salesBonus;

        return $totalIn - $totalOut;
    }

    public function productStockReport(Request $request)
    {
        $user = auth()->user();

        $depotId = ($user->role_id == 1) ? $request->depot : $user->depot_id;
        $supplierId = $request->supplier;
        $reportType = $request->type;

        if (!$depotId) {
            return response()->json(['error' => 'Depot selection is required.'], 400);
        }

        $query = Product::query()->where('depot_id', $depotId);

        $query->when($supplierId, function ($q) use ($supplierId) {
            return $q->where('supplier_id', $supplierId);
        });

        switch ($reportType) {
            case 'stock-summary':
                $query->where('stock_in_pcs', '>', 0);
                break;

            case 'low-stock':
                $query->where('stock_in_pcs', '>', 0)
                    ->where('low_stock_level', '>', 0)
                    ->whereRaw('stock_in_pcs <= low_stock_level');
                break;

            case 'non-moving':
                $query->where('updated_at', '<', now()->subDays(30));
                break;

            case 'out-of-stock':
                $query->where('stock_in_pcs', '<=', 0);
                break;

            case 'stock-price-list':
                $query->where('stock_in_pcs', '>', 0);
                break;

            case 'buy-price':
            case 'sale-price':
            case 'master-price-list':
            case 'profit-margin':
                break;
        }

        $products = $query->get();
        $depot = Depot::find($depotId);
        $supplier = $supplierId ? Supplier::find($supplierId) : null;

        $data = [
            'products'   => $products,
            'reportType' => $reportType,
            'supplier'   => $supplier,
            'depot'      => $depot
        ];

        return Pdf::view('pdf.product_report', $data)
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->format('A4')
            ->name("report-{$reportType}.pdf");
    }



    public function getBonusTrackingReport(Request $request)
    {
        $user = auth()->user();
        $depotId = ($user->role_id == 1) ? $request->depot : $user->depot_id;
        $productId = $request->product_id;
        $startDate = $request->start_date;
        $endDate = $request->end_date;

        if (!$depotId || !$productId) {
            return response()->json(['error' => 'Depot and Product are required'], 400);
        }

        $product = Product::with(['depot', 'supplier'])
            ->where('id', $productId)
            ->where('depot_id', $depotId)
            ->first();

        if (!$product) {
            return response()->json(['error' => 'Product not found'], 404);
        }

        $purchaseBonuses = PurchaseItem::with(['purchase', 'purchase.supplier'])
            ->where('product_id', $productId)
            ->whereHas('purchase', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate) $q->whereDate('date', '<=', $endDate);
            })
            ->where('free_quantity', '>', 0)
            ->get()
            ->map(function ($item) use ($product) {
                $bonusValue = $item->free_quantity * $item->unit_price;
                return (object)[
                    'type'            => 'Purchase Bonus',
                    'invoice_no'      => $item->purchase->invoice_no,
                    'supplier_customer' => $item->purchase->supplier->company_name ?? 'N/A',
                    'date'            => $item->purchase->date,
                    'free_pcs'        => $item->free_quantity,
                    'unit_price'      => $item->unit_price,
                    'total_value'     => $bonusValue,
                    'product'         => $product->name . ' (' . $product->code . ')',
                ];
            });

        $saleBonuses = SalesItem::with(['sale', 'sale.customer'])
            ->where('product_id', $productId)
            ->whereHas('sale', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate) $q->whereDate('date', '<=', $endDate);
            })
            ->where('free_quantity', '>', 0)
            ->get()
            ->map(function ($item) use ($product) {
                $bonusValue = $item->free_quantity * ($item->net_unit_price / $product->pcs_per_carton);
                return (object)[
                    'type'            => 'Sales Bonus',
                    'invoice_no'      => $item->sale->invoice_no,
                    'supplier_customer' => $item->sale->customer->organization_name ?? 'N/A',
                    'date'            => $item->sale->date,
                    'free_pcs'        => $item->free_quantity,
                    'unit_price'      => $item->net_unit_price,
                    'total_value'     =>  $bonusValue,
                    'product'         => $product->name . ' (' . $product->code . ')',
                ];
            });

        $bonuses = $purchaseBonuses->concat($saleBonuses)->sortBy('date')->values();
        foreach ($bonuses as $index => $item) {
            $item->sl = $index + 1;
        }

        $totals = [
            'purchase_qty'   => $purchaseBonuses->sum('free_pcs'),
            'purchase_value' => $purchaseBonuses->sum('total_value'),
            'sales_qty'      => $saleBonuses->sum('free_pcs'),
            'sales_value'    => $saleBonuses->sum('total_value'),
            'grand_qty'      => $bonuses->sum('free_pcs'),
            'grand_value'    => $bonuses->sum('total_value'),
        ];

        $data = [
            'product'    => $product,
            'depot'      => $product->depot,
            'supplier'   => $product->supplier,
            'bonuses'    => $bonuses,
            'totals'     => $totals,
            'start_date' => $startDate,
            'end_date'   => $endDate,
        ];

        return Pdf::view('pdf.product_bonus_report', $data)
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->format('A4')
            ->name("bonus-{$product->code}.pdf");
    }

    public function getDamageTrackingReport(Request $request)
    {
        $user = auth()->user();
        $depotId = ($user->role_id == 1) ? $request->depot : $user->depot_id;
        $productId = $request->product_id;
        $startDate = $request->start_date;
        $endDate = $request->end_date;

        if (!$depotId || !$productId) {
            return response()->json(['error' => 'Depot and Product are required'], 400);
        }

        $product = Product::with(['depot', 'supplier'])
            ->where('id', $productId)
            ->where('depot_id', $depotId)
            ->first();

        if (!$product) {
            return response()->json(['error' => 'Product not found'], 404);
        }

        // Purchase Returns
        $purchaseReturns = PurchaseReturnItem::with('purchaseReturn')
            ->where('product_id', $productId)
            ->whereHas('purchaseReturn', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate) $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->map(function ($item) use ($product) {
                return (object)[
                    'type'       => 'Purchase Return',
                    'invoice_no' => $item->purchaseReturn->return_invoice_no,
                    'date'       => $item->purchaseReturn->date,
                    'quantity'   => $item->quantity,
                    'unit_price' => $item->unit_price,
                    'total_price' => $item->total_price,
                    'product'    => $product->name . ' (' . $product->code . ')',
                ];
            });

        // Sales Returns
        $salesReturns = SalesReturnItem::with('salesReturn')
            ->where('product_id', $productId)
            ->whereHas('salesReturn', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->whereDate('date', '>=', $startDate);
                if ($endDate) $q->whereDate('date', '<=', $endDate);
            })
            ->get()
            ->map(function ($item) use ($product) {
                return (object)[
                    'type'       => 'Sales Return',
                    'invoice_no' => $item->salesReturn->return_invoice_no,
                    'date'       => $item->salesReturn->date,
                    'quantity'   => $item->quantity,
                    'unit_price' => $item->unit_price,
                    'total_price' => $item->total_price,
                    'product'    => $product->name . ' (' . $product->code . ')',
                ];
            });

        // Merge, sort by date, add serial number
        $damages = $purchaseReturns->concat($salesReturns)->sortBy('date')->values();
        foreach ($damages as $index => $item) {
            $item->sl = $index + 1;
        }

        // Calculate totals
        $totals = [
            'purchase_qty'   => $purchaseReturns->sum('quantity'),
            'purchase_amount' => $purchaseReturns->sum('total_price'),
            'sales_qty'      => $salesReturns->sum('quantity'),
            'sales_amount'   => $salesReturns->sum('total_price'),
            'grand_qty'      => $damages->sum('quantity'),
            'grand_amount'   => $damages->sum('total_price'),
        ];

        $data = [
            'product'    => $product,
            'depot'      => $product->depot,
            'supplier'   => $product->supplier,
            'damages'    => $damages,
            'totals'     => $totals,
            'start_date' => $startDate,
            'end_date'   => $endDate,
        ];

        return Pdf::view('pdf.product_damage_report', $data)
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->format('A4')
            ->name("damage-{$product->code}.pdf");
    }

    public function getPerformanceReport(Request $request)
    {
        $request->validate([
            'performance_type' => 'required|in:product_wise,supplier_wise',
            'supplier_id'      => 'required_if:performance_type,supplier_wise|exists:suppliers,id',
            'product_id'       => 'required_if:performance_type,product_wise|exists:products,id',
            'start_date'       => 'required|date',
            'end_date'         => 'required|date|after_or_equal:start_date',
        ]);

        $performanceType = $request->performance_type;
        $startDate  = $request->start_date;
        $endDate    = $request->end_date;

        // Helper to split pieces into cartons + pieces
        $formatQty = function ($pieces, $pcsPerCarton) {
            if ($pcsPerCarton <= 0) {
                return ['ctn' => 0, 'pcs' => $pieces];
            }
            return [
                'ctn' => floor($pieces / $pcsPerCarton),
                'pcs' => $pieces % $pcsPerCarton,
            ];
        };

        // --------------------------------------------------------------
        // SUPPLIER-WISE REPORT
        // --------------------------------------------------------------
        if ($performanceType === 'supplier_wise') {
            $supplier = Supplier::with('depot')->findOrFail($request->supplier_id);
            $depot = $supplier->depot;
            if (!$depot) abort(400, 'Supplier does not belong to any depot.');

            $depotId = $depot->id;

            // --- পরিবর্তিত অংশ: শুধুমাত্র যে প্রোডাক্টগুলোর মুভমেন্ট আছে সেগুলো নিয়ে আসা ---
            $products = Product::where('supplier_id', $supplier->id)
                ->where('depot_id', $depotId)
                ->where(function ($query) use ($startDate, $endDate, $depotId) {
                    // Purchase exists
                    $query->whereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                        $sub->select(DB::raw(1))
                            ->from('purchase_items as pi')
                            ->join('purchases as pu', 'pu.id', '=', 'pi.purchase_id')
                            ->whereColumn('pi.product_id', 'products.id')
                            ->where('pu.depot_id', $depotId)
                            ->whereBetween('pu.date', [$startDate, $endDate]);
                    })
                        // Purchase Return exists
                        ->orWhereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                            $sub->select(DB::raw(1))
                                ->from('purchase_return_items as pri')
                                ->join('purchase_returns as pr', 'pr.id', '=', 'pri.purchase_return_id')
                                ->whereColumn('pri.product_id', 'products.id')
                                ->where('pr.depot_id', $depotId)
                                ->whereBetween('pr.date', [$startDate, $endDate]);
                        })
                        // Sale exists
                        ->orWhereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                            $sub->select(DB::raw(1))
                                ->from('sales_items as si')
                                ->join('sales as s', 's.id', '=', 'si.sale_id')
                                ->whereColumn('si.product_id', 'products.id')
                                ->where('s.depot_id', $depotId)
                                ->whereBetween('s.date', [$startDate, $endDate]);
                        })
                        // Sales Return exists
                        ->orWhereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                            $sub->select(DB::raw(1))
                                ->from('sales_return_items as sri')
                                ->join('sales_returns as sr', 'sr.id', '=', 'sri.sales_return_id')
                                ->whereColumn('sri.product_id', 'products.id')
                                ->where('sr.depot_id', $depotId)
                                ->whereBetween('sr.date', [$startDate, $endDate]);
                        });
                })
                ->get(['id', 'name', 'code', 'pcs_per_carton']);

            if ($products->isEmpty()) {
                $pdf = Pdf::view('pdf.supplier_performance_detailed', [
                    'depot'      => $depot,
                    'supplier'   => $supplier,
                    'startDate'  => $startDate,
                    'endDate'    => $endDate,
                    'reportData' => [],
                    'formatQty'  => $formatQty,
                ]);
                 ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
                return $pdf->format('A4')
                    ->name("supplier_performance_{$supplier->id}.pdf");
            }

            $productIds = $products->pluck('id')->toArray();

            // Purchase Items
            $purchaseItems = DB::table('purchase_items as pi')
                ->join('purchases as pu', 'pu.id', '=', 'pi.purchase_id')
                ->join('products as p', 'p.id', '=', 'pi.product_id')
                ->whereIn('pi.product_id', $productIds)
                ->where('pu.depot_id', $depotId)
                ->whereBetween('pu.date', [$startDate, $endDate])
                ->select(
                    'pi.product_id',
                    'pi.quantity',
                    'pi.net_unit_price',
                    'pi.total_price',
                    'pu.date as purchase_date',
                    'pu.invoice_no',
                    'p.pcs_per_carton'
                )->get();

            // Purchase Return Items
            $purchaseReturnItems = DB::table('purchase_return_items as pri')
                ->join('purchase_returns as pr', 'pr.id', '=', 'pri.purchase_return_id')
                ->join('products as p', 'p.id', '=', 'pri.product_id')
                ->whereIn('pri.product_id', $productIds)
                ->where('pr.depot_id', $depotId)
                ->whereBetween('pr.date', [$startDate, $endDate])
                ->select(
                    'pri.product_id',
                    'pri.quantity',
                    'pri.unit_price',
                    'pri.total_price',
                    'pr.date as return_date',
                    'pr.return_invoice_no',
                    'p.pcs_per_carton'
                )->get();

            // Sales Items
            $salesItems = DB::table('sales_items as si')
                ->join('sales as s', 's.id', '=', 'si.sale_id')
                ->join('customers as c', 'c.id', '=', 's.customer_id')
                ->join('products as p', 'p.id', '=', 'si.product_id')
                ->whereIn('si.product_id', $productIds)
                ->where('s.depot_id', $depotId)
                ->where('c.depot_id', $depotId)
                ->whereBetween('s.date', [$startDate, $endDate])
                ->select(
                    'si.product_id',
                    'si.quantity',
                    'si.net_unit_price',
                    'si.total_price',
                    's.date as sale_date',
                    's.invoice_no',
                    'c.id as customer_id',
                    'c.organization_name',
                    'c.owner_name',
                    'p.pcs_per_carton'
                )->get();

            // Sales Return Items
            $salesReturnItems = DB::table('sales_return_items as sri')
                ->join('sales_returns as sr', 'sr.id', '=', 'sri.sales_return_id')
                ->join('customers as c', 'c.id', '=', 'sr.customer_id')
                ->join('products as p', 'p.id', '=', 'sri.product_id')
                ->whereIn('sri.product_id', $productIds)
                ->where('sr.depot_id', $depotId)
                ->where('c.depot_id', $depotId)
                ->whereBetween('sr.date', [$startDate, $endDate])
                ->select(
                    'sri.product_id',
                    'sri.quantity',
                    'sri.unit_price',
                    'sri.total_price',
                    'sr.date as return_date',
                    'sr.return_invoice_no',
                    'c.id as customer_id',
                    'c.organization_name',
                    'c.owner_name',
                    'p.pcs_per_carton'
                )->get();

            $reportData = [];
            foreach ($products as $product) {
                $pid = $product->id;
                $prodPurchaseItems = $purchaseItems->where('product_id', $pid);
                $prodPurchaseReturnItems = $purchaseReturnItems->where('product_id', $pid);
                $prodSalesItems = $salesItems->where('product_id', $pid);
                $prodSalesReturnItems = $salesReturnItems->where('product_id', $pid);

                // Build sales_by_customer
                $salesByCustomer = [];
                foreach ($prodSalesItems as $sale) {
                    $cid = $sale->customer_id;
                    if (!isset($salesByCustomer[$cid])) {
                        $salesByCustomer[$cid] = [
                            'customer' => (object)[
                                'id' => $cid,
                                'organization_name' => $sale->organization_name,
                                'owner_name' => $sale->owner_name,
                            ],
                            'invoices' => [],
                            'total_qty' => 0,
                            'total_amount' => 0,
                        ];
                    }
                    $qty = $formatQty($sale->quantity, $product->pcs_per_carton);
                    $salesByCustomer[$cid]['invoices'][] = (object)[
                        'date' => $sale->sale_date,
                        'invoice_no' => $sale->invoice_no,
                        'quantity' => $sale->quantity,
                        'ctn_qty' => $qty['ctn'],
                        'pcs_qty' => $qty['pcs'],
                        'unit_price' => $sale->net_unit_price,
                        'total_price' => $sale->total_price,
                    ];
                    $salesByCustomer[$cid]['total_qty'] += $sale->quantity;
                    $salesByCustomer[$cid]['total_amount'] += $sale->total_price;
                }

                // Build sales_returns_by_customer
                $salesReturnsByCustomer = [];
                foreach ($prodSalesReturnItems as $ret) {
                    $cid = $ret->customer_id;
                    if (!isset($salesReturnsByCustomer[$cid])) {
                        $salesReturnsByCustomer[$cid] = [
                            'customer' => (object)[
                                'id' => $cid,
                                'organization_name' => $ret->organization_name,
                                'owner_name' => $ret->owner_name,
                            ],
                            'returns' => [],
                            'total_qty' => 0,
                            'total_amount' => 0,
                        ];
                    }
                    $qty = $formatQty($ret->quantity, $product->pcs_per_carton);
                    $salesReturnsByCustomer[$cid]['returns'][] = (object)[
                        'date' => $ret->return_date,
                        'return_invoice_no' => $ret->return_invoice_no,
                        'quantity' => $ret->quantity,
                        'ctn_qty' => $qty['ctn'],
                        'pcs_qty' => $qty['pcs'],
                        'unit_price' => $ret->unit_price,
                        'total_price' => $ret->total_price,
                    ];
                    $salesReturnsByCustomer[$cid]['total_qty'] += $ret->quantity;
                    $salesReturnsByCustomer[$cid]['total_amount'] += $ret->total_price;
                }

                // Totals
                $totalPurchaseQty = $prodPurchaseItems->sum('quantity');
                $totalPurchaseAmount = $prodPurchaseItems->sum('total_price');
                $totalPurchaseReturnQty = $prodPurchaseReturnItems->sum('quantity');
                $totalPurchaseReturnAmount = $prodPurchaseReturnItems->sum('total_price');
                $totalSaleQty = $prodSalesItems->sum('quantity');
                $totalSaleAmount = $prodSalesItems->sum('total_price');
                $totalSaleReturnQty = $prodSalesReturnItems->sum('quantity');
                $totalSaleReturnAmount = $prodSalesReturnItems->sum('total_price');

                $netPurchasedQty = $totalPurchaseQty - $totalPurchaseReturnQty;
                $netPurchasedAmount = $totalPurchaseAmount - $totalPurchaseReturnAmount;
                $netSoldQty = $totalSaleQty - $totalSaleReturnQty;
                $netRevenue = $totalSaleAmount - $totalSaleReturnAmount;

                $avgCost = $netPurchasedQty > 0 ? $netPurchasedAmount / $netPurchasedQty : 0;
                $cogs = $netSoldQty * $avgCost;
                $profit = $netRevenue - $cogs;

                $pendingReturnQty = max(0, $totalSaleReturnQty - $totalPurchaseReturnQty);
                $pendingReturnValue = $pendingReturnQty * $avgCost;

                $totals = compact(
                    'totalPurchaseQty',
                    'totalPurchaseAmount',
                    'totalPurchaseReturnQty',
                    'totalPurchaseReturnAmount',
                    'totalSaleQty',
                    'totalSaleAmount',
                    'totalSaleReturnQty',
                    'totalSaleReturnAmount',
                    'netPurchasedQty',
                    'netPurchasedAmount',
                    'netSoldQty',
                    'netRevenue',
                    'avgCost',
                    'cogs',
                    'profit',
                    'pendingReturnQty',
                    'pendingReturnValue'
                );

                $purchaseItemsColl = $prodPurchaseItems->map(fn($item) => (object)[
                    'quantity' => $item->quantity,
                    'net_unit_price' => $item->net_unit_price,
                    'total_price' => $item->total_price,
                    'purchase' => (object)[
                        'date' => $item->purchase_date,
                        'invoice_no' => $item->invoice_no,
                    ],
                ]);

                $purchaseReturnItemsColl = $prodPurchaseReturnItems->map(fn($item) => (object)[
                    'quantity' => $item->quantity,
                    'unit_price' => $item->unit_price,
                    'total_price' => $item->total_price,
                    'purchaseReturn' => (object)[
                        'date' => $item->return_date,
                        'invoice_no' => $item->return_invoice_no,
                    ],
                ]);

                $reportData[] = [
                    'product' => $product,
                    'purchase_items' => $purchaseItemsColl,
                    'purchase_return_items' => $purchaseReturnItemsColl,
                    'sales_by_customer' => $salesByCustomer,
                    'sales_returns_by_customer' => $salesReturnsByCustomer,
                    'totals' => $totals,
                ];
            }

            $pdf = Pdf::view('pdf.supplier_performance_detailed', [
                'depot' => $depot,
                'supplier' => $supplier,
                'startDate' => $startDate,
                'endDate' => $endDate,
                'reportData' => $reportData,
                'formatQty' => $formatQty,
            ]);
            return $pdf->name("supplier_performance_{$supplier->id}.pdf") ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        });
        }

        // --------------------------------------------------------------
        // PRODUCT-WISE REPORT
        // --------------------------------------------------------------
        $product = Product::with('supplier.depot')->findOrFail($request->product_id);
        $depot = $product->supplier->depot;
        if (!$depot) abort(400, 'Product\'s supplier does not belong to any depot.');

        $depotId = $depot->id;
        $pcsPerCarton = $product->pcs_per_carton;

        // Purchase Items
        $purchaseItems = DB::table('purchase_items as pi')
            ->join('purchases as pu', 'pu.id', '=', 'pi.purchase_id')
            ->where('pi.product_id', $product->id)
            ->where('pu.depot_id', $depotId)
            ->whereBetween('pu.date', [$startDate, $endDate])
            ->select('pi.*', 'pu.date as purchase_date', 'pu.invoice_no')
            ->get()
            ->map(fn($item) => (object)[
                'quantity' => $item->quantity,
                'total_price' => $item->total_price,
                'net_unit_price' => $item->net_unit_price,
                'purchase' => (object)[
                    'date' => $item->purchase_date,
                    'invoice_no' => $item->invoice_no,
                ],
                'formatted_qty' => $formatQty($item->quantity, $pcsPerCarton),
            ]);

        // Purchase Return Items
        $purchaseReturnItems = DB::table('purchase_return_items as pri')
            ->join('purchase_returns as pr', 'pr.id', '=', 'pri.purchase_return_id')
            ->where('pri.product_id', $product->id)
            ->where('pr.depot_id', $depotId)
            ->whereBetween('pr.date', [$startDate, $endDate])
            ->select('pri.*', 'pr.date as return_date', 'pr.return_invoice_no')
            ->get()
            ->map(fn($item) => (object)[
                'quantity' => $item->quantity,
                'total_price' => $item->total_price,
                'unit_price' => $item->unit_price,
                'purchaseReturn' => (object)[
                    'date' => $item->return_date,
                    'invoice_no' => $item->return_invoice_no,
                ],
                'formatted_qty' => $formatQty($item->quantity, $pcsPerCarton),
            ]);

        // Sales Items (customer wise)
        $salesItemsRaw = DB::table('sales_items as si')
            ->join('sales as s', 's.id', '=', 'si.sale_id')
            ->join('customers as c', 'c.id', '=', 's.customer_id')
            ->where('si.product_id', $product->id)
            ->where('s.depot_id', $depotId)
            ->where('c.depot_id', $depotId)
            ->whereBetween('s.date', [$startDate, $endDate])
            ->select(
                'si.*',
                's.date as sale_date',
                's.invoice_no',
                'c.id as customer_id',
                'c.organization_name',
                'c.owner_name'
            )->get();

        $salesByCustomer = [];
        foreach ($salesItemsRaw as $sale) {
            $cid = $sale->customer_id;
            if (!isset($salesByCustomer[$cid])) {
                $salesByCustomer[$cid] = [
                    'customer' => (object)[
                        'id' => $cid,
                        'organization_name' => $sale->organization_name,
                        'owner_name' => $sale->owner_name,
                    ],
                    'invoices' => [],
                    'total_qty' => 0,
                    'total_amount' => 0,
                ];
            }
            $qty = $formatQty($sale->quantity, $pcsPerCarton);
            $salesByCustomer[$cid]['invoices'][] = (object)[
                'date' => $sale->sale_date,
                'invoice_no' => $sale->invoice_no,
                'quantity' => $sale->quantity,
                'ctn_qty' => $qty['ctn'],
                'pcs_qty' => $qty['pcs'],
                'unit_price' => $sale->net_unit_price,
                'total_price' => $sale->total_price,
            ];
            $salesByCustomer[$cid]['total_qty'] += $sale->quantity;
            $salesByCustomer[$cid]['total_amount'] += $sale->total_price;
        }

        // Sales Return Items (customer wise)
        $salesReturnItemsRaw = DB::table('sales_return_items as sri')
            ->join('sales_returns as sr', 'sr.id', '=', 'sri.sales_return_id')
            ->join('customers as c', 'c.id', '=', 'sr.customer_id')
            ->where('sri.product_id', $product->id)
            ->where('sr.depot_id', $depotId)
            ->where('c.depot_id', $depotId)
            ->whereBetween('sr.date', [$startDate, $endDate])
            ->select(
                'sri.*',
                'sr.date as return_date',
                'sr.return_invoice_no',
                'c.id as customer_id',
                'c.organization_name',
                'c.owner_name'
            )->get();

        $salesReturnsByCustomer = [];
        foreach ($salesReturnItemsRaw as $ret) {
            $cid = $ret->customer_id;
            if (!isset($salesReturnsByCustomer[$cid])) {
                $salesReturnsByCustomer[$cid] = [
                    'customer' => (object)[
                        'id' => $cid,
                        'organization_name' => $ret->organization_name,
                        'owner_name' => $ret->owner_name,
                    ],
                    'returns' => [],
                    'total_qty' => 0,
                    'total_amount' => 0,
                ];
            }
            $qty = $formatQty($ret->quantity, $pcsPerCarton);
            $salesReturnsByCustomer[$cid]['returns'][] = (object)[
                'date' => $ret->return_date,
                'return_invoice_no' => $ret->return_invoice_no,
                'quantity' => $ret->quantity,
                'ctn_qty' => $qty['ctn'],
                'pcs_qty' => $qty['pcs'],
                'unit_price' => $ret->unit_price,
                'total_price' => $ret->total_price,
            ];
            $salesReturnsByCustomer[$cid]['total_qty'] += $ret->quantity;
            $salesReturnsByCustomer[$cid]['total_amount'] += $ret->total_price;
        }

        // Totals
        $totalPurchaseQty = $purchaseItems->sum('quantity');
        $totalPurchaseAmount = $purchaseItems->sum('total_price');
        $totalPurchaseReturnQty = $purchaseReturnItems->sum('quantity');
        $totalPurchaseReturnAmount = $purchaseReturnItems->sum('total_price');
        $totalSaleQty = $salesItemsRaw->sum('quantity');
        $totalSaleAmount = $salesItemsRaw->sum('total_price');
        $totalSaleReturnQty = $salesReturnItemsRaw->sum('quantity');
        $totalSaleReturnAmount = $salesReturnItemsRaw->sum('total_price');

        $netPurchasedQty = $totalPurchaseQty - $totalPurchaseReturnQty;
        $netPurchasedAmount = $totalPurchaseAmount - $totalPurchaseReturnAmount;
        $netSoldQty = $totalSaleQty - $totalSaleReturnQty;
        $netRevenue = $totalSaleAmount - $totalSaleReturnAmount;

        $avgCost = $netPurchasedQty > 0 ? $netPurchasedAmount / $netPurchasedQty : 0;
        $cogs = $netSoldQty * $avgCost;
        $profit = $netRevenue - $cogs;

        $pendingReturnQty = max(0, $totalSaleReturnQty - $totalPurchaseReturnQty);
        $pendingReturnValue = $pendingReturnQty * $avgCost;
        $uniqueCustomers = collect($salesByCustomer)->keys()
            ->merge(collect($salesReturnsByCustomer)->keys())
            ->unique()->count();

        $totals = compact(
            'uniqueCustomers',
            'totalPurchaseQty',
            'totalPurchaseAmount',
            'totalPurchaseReturnQty',
            'totalPurchaseReturnAmount',
            'totalSaleQty',
            'totalSaleAmount',
            'totalSaleReturnQty',
            'totalSaleReturnAmount',
            'netPurchasedQty',
            'netPurchasedAmount',
            'netSoldQty',
            'netRevenue',
            'avgCost',
            'cogs',
            'profit',
            'pendingReturnQty',
            'pendingReturnValue'
        );

        $pdf = Pdf::view('pdf.product_performance_detailed', [
            'depot' => $depot,
            'product' => $product,
            'startDate' => $startDate,
            'endDate' => $endDate,
            'purchaseItems' => $purchaseItems,
            'purchaseReturnItems' => $purchaseReturnItems,
            'salesByCustomer' => $salesByCustomer,
            'salesReturnsByCustomer' => $salesReturnsByCustomer,
            'totals' => $totals,
            'formatQty' => $formatQty,
        ]);
        return $pdf->format('A4')
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->name("product_performance_{$product->id}.pdf");
    }
    private function formatQtyHelper($pieces, $pcsPerCarton)
    {
        if ($pcsPerCarton <= 0) {
            return ['ctn' => 0, 'pcs' => $pieces];
        }
        return [
            'ctn' => floor($pieces / $pcsPerCarton),
            'pcs' => $pieces % $pcsPerCarton,
        ];
    }
}
