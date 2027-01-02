<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Supplier;
use App\Models\Depot;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturnItem;
use App\Models\SalesItem;
use App\Models\SalesReturnItem;
use App\Traits\DepotAccessTrait;
use Illuminate\Http\Request;
use App\Support\PdfGenerator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    use DepotAccessTrait;
    // ==================== LIST ====================
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Product::with(['depot', 'supplier']);

        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
        $hasFullAccess = \App\Support\ImpersonationContext::hasFullDepotAccess($user);

        if (!$isSuperAdmin) {
            $query->where('depot_id', $user->depot_id);
        }

        $products = $query->latest()->get();

        // Enforce buy/sale price visibility unconditionally on the server
        if (!$hasFullAccess) {
            $rolePermNames = DB::table('role_permissions')
                ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
                ->where('role_permissions.role_id', $user->role_id)
                ->whereIn('permissions.name', [
                    'products.view_buy_price',
                    'products.view_sale_price',
                    'purchase.create',
                    'purchase.edit',
                    'purchase_return.create',
                    'sales.create',
                    'sales.edit',
                    'sales_return.create',
                ])
                ->pluck('permissions.name')
                ->all();

            $isListContext = $request->query('context') === 'list';
            $canViewBuyPrice = in_array('products.view_buy_price', $rolePermNames, true)
                || (!$isListContext && (
                    in_array('purchase.create', $rolePermNames, true)
                    || in_array('purchase.edit', $rolePermNames, true)
                    || in_array('purchase_return.create', $rolePermNames, true)
                ));
            $canViewSalePrice = in_array('products.view_sale_price', $rolePermNames, true)
                || (!$isListContext && (
                    in_array('sales.create', $rolePermNames, true)
                    || in_array('sales.edit', $rolePermNames, true)
                    || in_array('sales_return.create', $rolePermNames, true)
                ));

            if (!$canViewBuyPrice || !$canViewSalePrice) {
                $products->transform(function ($product) use ($canViewBuyPrice, $canViewSalePrice) {
                    if (!$canViewBuyPrice) {
                        $product->buy_price_big_unit = null;
                        $product->buy_price_small_unit = null;
                    }
                    if (!$canViewSalePrice) {
                        $product->sale_price_big_unit = null;
                        $product->sale_price_small_unit = null;
                    }
                    return $product;
                });
            }
        }

        return response()->json($products);
    }

    // ==================== SUPPLIERS ====================
    public function getSuppliers(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->depot_id;

        if ($depotId) {
            $this->validateDepotAccess($depotId);
        } else {
            $depotId = $user->depot_id;
            if (!$depotId) {
                return response()->json([]);
            }
        }

        $suppliers = Supplier::where('depot_id', $depotId)->get();
        return response()->json($suppliers);
    }

    // ==================== DEPOTS (for filter) ====================
    public function getDepotsForFilter()
    {
        $user = auth()->user();
        if ($user->role_id == 1) {
            $depots = Depot::all();
        } else {
            $depots = Depot::where('id', $user->depot_id)->get();
        }
        return response()->json($depots);
    }

    // ==================== STORE ====================
    public function store(Request $request)
    {
        $user = auth()->user();

        $validated = $request->validate([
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

        $targetDepotId = $user->role_id == 1 ? $request->depot_id : $user->depot_id;
        if (!$targetDepotId) {
            return response()->json(['message' => 'Depot is required.'], 422);
        }
        $this->validateDepotAccess($targetDepotId);

        $supplier = Supplier::where('depot_id', $targetDepotId)->findOrFail($request->supplier_id);
        $productCode = $this->generateProductCode($supplier, $targetDepotId);

        $exists = Product::where('name', $request->name)
            ->where('supplier_id', $request->supplier_id)
            ->where('depot_id', $targetDepotId)
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'A product with this name already exists for this supplier and depot.'
            ], 422);
        }

        $product = DB::transaction(function () use ($validated, $targetDepotId, $productCode) {
            return Product::create([
                'depot_id'              => $targetDepotId,
                'supplier_id'           => $validated['supplier_id'],
                'name'                  => $validated['name'],
                'code'                  => $productCode,
                'pcs_per_carton'        => $validated['pcs_per_carton'],
                'stock_in_pcs'          => $validated['stock_in_pcs'],
                'low_stock_level'       => $validated['low_stock_level'],
                'buy_price_big_unit'    => $validated['buy_price_big_unit'],
                'sale_price_big_unit'   => $validated['sale_price_big_unit'],
                'buy_price_small_unit'  => $validated['buy_price_small_unit'],
                'sale_price_small_unit' => $validated['sale_price_small_unit'],
                'big_unit_name'         => $validated['big_unit_name'],
                'small_unit_name'       => $validated['small_unit_name'],
            ]);
        });

        return response()->json([
            'status'  => 'success',
            'message' => 'Product Created Successfully!',
            'data'    => $product
        ], 201);
    }

    // ==================== UPDATE ====================
    public function update(Request $request, $id)
    {
        $user = auth()->user();

        $product = Product::findOrFail($id);
        $this->validateDepotAccess($product->depot_id);

        $validated = $request->validate([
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

        $exists = Product::where('name', $request->name)
            ->where('supplier_id', $request->supplier_id)
            ->where('depot_id', $product->depot_id)
            ->where('id', '!=', $id)
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'Another product with this name already exists for this supplier and depot.'
            ], 422);
        }

        $targetDepotId = $product->depot_id;
        $productCode = $product->code;

        $supplier = Supplier::where('depot_id', $targetDepotId)->findOrFail($request->supplier_id);
        if ($product->supplier_id != $request->supplier_id) {
            $productCode = $this->generateProductCode($supplier, $targetDepotId);
        }

        $product->update([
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

    // ==================== SHOW ====================
    public function show($id)
    {
        $product = Product::with(['depot', 'supplier'])->findOrFail($id);
        $this->validateDepotAccess($product->depot_id);
        return response()->json($product);
    }

    // ==================== DESTROY ====================
    public function destroy($id)
    {
        $user = auth()->user();

        $product = Product::findOrFail($id);
        $this->validateDepotAccess($product->depot_id);

        if ($product->stock_in_pcs > 0) {
            return response()->json([
                'message' => 'Cannot delete product. Stock is not empty.',
                'current_stock' => $product->stock_in_pcs
            ], 422);
        }

        $product->delete();
        return response()->json(['message' => 'Product deleted successfully']);
    }

    // ==================== PRODUCT CODE GENERATOR ====================
    private function generateProductCode($supplier, $depotId)
    {
        $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 2));
        $depotIdPadded = str_pad($depotId, 2, '0', STR_PAD_LEFT);
        $month = date('m');
        $year = date('y');

        $prefix = $supplierCode . $depotIdPadded . $month . $year;

        $lastProduct = Product::where('code', 'LIKE', $prefix . '%')
            ->orderBy('id', 'desc')
            ->lockForUpdate()
            ->first();

        $lastSerial = $lastProduct ? (int) substr($lastProduct->code, -6) : 0;
        $serial = $lastSerial + 1;


        return $prefix . str_pad($serial, 6, '0', STR_PAD_LEFT);
    }

    // ==================== REPORTS ====================

    public function getProductPriceReport(Request $request)
    {
        $user = auth()->user();
        $query = Product::query();

        if ($request->filled('depotId')) {
            $this->validateDepotAccess($request->depotId);
            $resolvedDepotId = (int) $request->depotId;
            $query->where('depot_id', $resolvedDepotId);
        } else {
            $resolvedDepotId = $this->isSuperAdminUser($user) ? null : (int) ($user?->depot_id ?? 0);
            $this->filterByDepot($query);
        }

        $supplierModel = null;
        if ($request->filled('supplierId')) {
            $supplierQuery = Supplier::where('id', $request->supplierId);
            if (!$this->isSuperAdminUser($user)) {
                if (empty($resolvedDepotId)) {
                    abort(403, 'Access denied to this depot.');
                }
                $supplierQuery->where('depot_id', $resolvedDepotId);
            } elseif ($resolvedDepotId) {
                $supplierQuery->where('depot_id', $resolvedDepotId);
            }
            $supplierModel = $supplierQuery->firstOrFail();
            $query->where('supplier_id', $supplierModel->id);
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
            'depot' => $resolvedDepotId ? Depot::find($resolvedDepotId) : null,
            'supplier' => $supplierModel,
        ]);
    }

    public function getProductMovementReport(Request $request)
    {
        $user = auth()->user();
        $depotId = ($user->role_id == 1) ? $request->depot : $user->depot_id;
        $supplierId = $request->supplier;
        $productId  = $request->product_id;
        $startDate  = $request->filled('start_date') ? $request->start_date : null;
        $endDate    = $request->filled('end_date') ? $request->end_date : null;

        if (!$depotId || !$productId) {
            return response()->json(['error' => 'Depot and Product are required.'], 400);
        }

        $this->validateDepotAccess($depotId);

        $product = Product::with('depot', 'supplier')
            ->where('id', $productId)
            ->where('depot_id', $depotId)
            ->when($supplierId, fn($q) => $q->where('supplier_id', $supplierId))
            ->first();

        if (!$product) {
            return response()->json(['error' => 'Product not found.'], 404);
        }

        $pcsPerCarton = $product->pcs_per_carton ?: 1;

        $openingStockPcs = $this->calculateStockUpToDate($productId, $depotId, $supplierId, $startDate, true);

        $transactions = collect();

        PurchaseItem::with('purchase.supplier')
            ->where('product_id', $productId)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($supplierId) $q->where('supplier_id', $supplierId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate)   $q->where('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions) {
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

        PurchaseItem::with('purchase.supplier')
            ->where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($supplierId) $q->where('supplier_id', $supplierId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate)   $q->where('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions) {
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

        PurchaseReturnItem::with('purchaseReturn.supplier')
            ->where('product_id', $productId)
            ->whereHas('purchaseReturn', function ($q) use ($depotId, $supplierId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($supplierId) $q->where('supplier_id', $supplierId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate)   $q->where('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions) {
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

        SalesItem::with('sale.customer')
            ->where('product_id', $productId)
            ->whereHas('sale', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate)   $q->where('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions) {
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
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate)   $q->where('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions) {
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
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate)   $q->where('date', '<=', $endDate);
            })
            ->get()
            ->each(function ($item) use ($transactions) {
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
            'supplier'                => $supplierId ? Supplier::where('depot_id', $product->depot_id)->find($supplierId) : null,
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

        return PdfGenerator::stream(
            'pdf.product_movement_report',
            $data,
            "product-movement-{$product->code}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $data['depot']->name ?? 'Company',
            0.08
        );
    }

    private function calculateStockUpToDate($productId, $depotId, $supplierId, $date, $before = true)
    {
        if (empty($date)) {
            return 0;
        }

        $operator = $before ? '<' : '<=';
        $queryDate = $date;

        $purchaseQty = PurchaseItem::where('product_id', $productId)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->where('date', $operator, $queryDate);
                if ($supplierId) $q->where('supplier_id', $supplierId);
            })
            ->sum('quantity');

        $purchaseBonus = PurchaseItem::where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('purchase', function ($q) use ($depotId, $supplierId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->where('date', $operator, $queryDate);
                if ($supplierId) $q->where('supplier_id', $supplierId);
            })
            ->sum('free_quantity');

        $purchaseReturns = PurchaseReturnItem::where('product_id', $productId)
            ->whereHas('purchaseReturn', function ($q) use ($depotId, $supplierId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->where('date', $operator, $queryDate);
                if ($supplierId) $q->where('supplier_id', $supplierId);
            })
            ->sum('quantity');

        $salesQty = SalesItem::where('product_id', $productId)
            ->whereHas('sale', function ($q) use ($depotId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->where('date', $operator, $queryDate);
            })
            ->sum('quantity');

        $salesBonus = SalesItem::where('product_id', $productId)
            ->where('free_quantity', '>', 0)
            ->whereHas('sale', function ($q) use ($depotId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->where('date', $operator, $queryDate);
            })
            ->sum('free_quantity');

        $salesReturns = SalesReturnItem::where('product_id', $productId)
            ->whereHas('salesReturn', function ($q) use ($depotId, $operator, $queryDate) {
                $q->where('depot_id', $depotId)
                    ->where('date', $operator, $queryDate);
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

        $this->validateDepotAccess($depotId);

        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $hasFullAccess = \App\Support\ImpersonationContext::hasFullDepotAccess($user);

        if (!$hasFullAccess) {
            $neededPerms = null;
            if ($reportType === 'profit-margin') {
                $neededPerms = ['reports.profit_margin'];
            } elseif ($reportType === 'master-price-list') {
                $neededPerms = ['reports.pricing'];
            } elseif (in_array($reportType, ['buy-price', 'sale-price', 'stock-price-list'], true)) {
                $neededPerms = ['reports.pricing', 'products.report_price'];
            }

            if ($neededPerms !== null) {
                $hasAny = DB::table('role_permissions')
                    ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
                    ->where('role_permissions.role_id', $user->role_id)
                    ->whereIn('permissions.name', $neededPerms)
                    ->exists();

                if (!$hasAny) {
                    return response()->json([
                        'message' => 'You do not have permission to view this report.',
                        'code' => 'PERMISSION_DENIED',
                    ], 403);
                }
            }
        }

        $depot = Depot::findOrFail($depotId);
        $user->setRelation('depot', $depot);

        $query = Product::with('supplier')
            ->where('depot_id', $depotId)
            ->when($supplierId, function ($q) use ($supplierId) {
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
        }

        $products = $query->orderBy('name', 'asc')->get();

        $grouped = [];

        foreach ($products as $product) {
            $product->stock = (object) ['quantity' => $product->stock_in_pcs ?? 0];
            $product->unit_price = $product->buy_price_small_unit ?? 0;
            $product->selling_price = $product->sale_price_small_unit ?? 0;
            $product->min_stock_level = $product->low_stock_level ?? 0;

            $supplierName = $product->supplier->company_name ?? 'Uncategorized';
            $grouped[$supplierName][] = $product;
        }

        if (!$supplierId && count($grouped) > 1) {
            ksort($grouped, SORT_NATURAL | SORT_FLAG_CASE);
        }

        $data = [
            'depot'           => $depot,
            'groupedProducts' => $grouped,
            'reportType'      => $reportType,
            'isAllSuppliers'  => empty($supplierId),
        ];

        return PdfGenerator::stream(
            'pdf.product_report',
            $data,
            "report-{$reportType}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            auth()->user()->depot->name ?? 'Company',
            0.08
        );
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

        $this->validateDepotAccess($depotId);

        $product = Product::with(['depot', 'supplier'])
            ->where('id', $productId)
            ->where('depot_id', $depotId)
            ->first();

        if (!$product) {
            return response()->json(['error' => 'Product not found'], 404);
        }

        $purchaseBonuses = PurchaseItem::with(['purchase.supplier'])
            ->where('product_id', $productId)
            ->whereHas('purchase', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate) $q->where('date', '<=', $endDate);
            })
            ->where('free_quantity', '>', 0)
            ->get()
            ->map(function ($item) use ($product) {
                $bonusValue = $item->free_quantity * $item->unit_price;
                return [
                    'type'          => 'Purchase',
                    'date'          => $item->purchase->date,
                    'product_name'  => $product->name,
                    'product_code'  => $product->code,
                    'unit_name'     => $product->small_unit_name ?? 'Pcs',
                    'entity_name'   => $item->purchase->supplier->company_name ?? 'N/A',
                    'quantity'      => $item->free_quantity,
                    'unit_price'    => $item->unit_price,
                    'bonus_value'   => $bonusValue,
                ];
            });

        $saleBonuses = SalesItem::with(['sale.customer'])
            ->where('product_id', $productId)
            ->whereHas('sale', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate) $q->where('date', '<=', $endDate);
            })
            ->where('free_quantity', '>', 0)
            ->get()
            ->map(function ($item) use ($product) {
                $pcsPerCarton = $product->pcs_per_carton ?: 1;
                $bonusValue = $item->free_quantity * ($item->net_unit_price / $pcsPerCarton);
                return [
                    'type'          => 'Sales',
                    'date'          => $item->sale->date,
                    'product_name'  => $product->name,
                    'product_code'  => $product->code,
                    'unit_name'     => $product->small_unit_name ?? 'Pcs',
                    'entity_name'   => $item->sale->customer->organization_name ?? 'N/A',
                    'quantity'      => $item->free_quantity,
                    'unit_price'    => $item->net_unit_price / $pcsPerCarton,
                    'bonus_value'   => $bonusValue,
                ];
            });


        $reportData = $purchaseBonuses->concat($saleBonuses)
            ->sortBy('date')
            ->values()
            ->toArray();

        $totals = [
            'purchase_qty'   => collect($purchaseBonuses)->sum('quantity'),
            'purchase_value' => collect($purchaseBonuses)->sum('bonus_value'),
            'sales_qty'      => collect($saleBonuses)->sum('quantity'),
            'sales_value'    => collect($saleBonuses)->sum('bonus_value'),
            'grand_qty'      => array_sum(array_column($reportData, 'quantity')),
            'grand_value'    => array_sum(array_column($reportData, 'bonus_value')),
        ];

        $data = [
            'depot'      => $product->depot,
            'reportData' => $reportData,
            'totals'     => $totals,
            'start_date' => $startDate,
            'end_date'   => $endDate,
        ];

        return PdfGenerator::stream(
            'pdf.product_bonus_report',
            $data,
            "bonus-{$product->code}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $product->depot->name ?? 'Company',
            0.08
        );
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

        $this->validateDepotAccess($depotId);

        $product = Product::with(['depot', 'supplier'])
            ->where('id', $productId)
            ->where('depot_id', $depotId)
            ->first();

        if (!$product) {
            return response()->json(['error' => 'Product not found'], 404);
        }


        $purchaseReturns = PurchaseReturnItem::with('purchaseReturn.supplier')
            ->where('product_id', $productId)
            ->whereHas('purchaseReturn', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate) $q->where('date', '<=', $endDate);
            })
            ->get()
            ->map(function ($item) use ($product) {
                return (object)[
                    'type'          => 'Purchase Return',
                    'date'          => $item->purchaseReturn->date,
                    'product_name'  => $product->name,
                    'product_code'  => $product->code,
                    'unit_name'     => $product->small_unit_name ?? 'Pcs',
                    'entity_name'   => $item->purchaseReturn->supplier->company_name ?? 'N/A',
                    'quantity'      => $item->quantity,
                    'unit_price'    => $item->unit_price,
                    'total_amount'  => $item->total_price,
                ];
            });


        $salesReturns = SalesReturnItem::with('salesReturn.customer')
            ->where('product_id', $productId)
            ->whereHas('salesReturn', function ($q) use ($depotId, $startDate, $endDate) {
                $q->where('depot_id', $depotId);
                if ($startDate) $q->where('date', '>=', $startDate);
                if ($endDate) $q->where('date', '<=', $endDate);
            })
            ->get()
            ->map(function ($item) use ($product) {
                return (object)[
                    'type'          => 'Sales Return',
                    'date'          => $item->salesReturn->date,
                    'product_name'  => $product->name,
                    'product_code'  => $product->code,
                    'unit_name'     => $product->small_unit_name ?? 'Pcs',
                    'entity_name'   => $item->salesReturn->customer->organization_name ?? 'N/A',
                    'quantity'      => $item->quantity,
                    'unit_price'    => $item->unit_price,
                    'total_amount'  => $item->total_price,
                ];
            });

        $damages = $purchaseReturns->concat($salesReturns)->sortBy('date')->values();


        foreach ($damages as $index => $item) {
            $item->sl = $index + 1;
        }

        $totals = [
            'purchase_qty'   => $purchaseReturns->sum('quantity'),
            'purchase_amount' => $purchaseReturns->sum('total_amount'),
            'sales_qty'      => $salesReturns->sum('quantity'),
            'sales_amount'   => $salesReturns->sum('total_amount'),
            'grand_qty'      => $damages->sum('quantity'),
            'grand_amount'   => $damages->sum('total_amount'),
        ];

        $data = [
            'depot'      => $product->depot,
            'damages'    => $damages,
            'totals'     => $totals,
            'start_date' => $startDate,
            'end_date'   => $endDate,
        ];

        return PdfGenerator::stream(
            'pdf.product_damage_report',
            $data,
            "damage-{$product->code}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $product->depot->name ?? 'Company',
            0.08
        );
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
        $startDate  = $request->filled('start_date') ? $request->start_date : null;
        $endDate    = $request->filled('end_date') ? $request->end_date : null;

        $formatQty = function ($pieces, $pcsPerCarton) {
            if ($pcsPerCarton <= 0) {
                return ['ctn' => 0, 'pcs' => $pieces];
            }
            return [
                'ctn' => floor($pieces / $pcsPerCarton),
                'pcs' => $pieces % $pcsPerCarton,
            ];
        };

        // ============================================================
        // SUPPLIER-WISE REPORT
        // ============================================================
        if ($performanceType === 'supplier_wise') {
            $supplier = Supplier::with('depot')->findOrFail($request->supplier_id);
            $depot = $supplier->depot;
            if (!$depot) abort(400, 'Supplier does not belong to any depot.');

            $depotId = $depot->id;

            $this->validateDepotAccess($depotId);

            $products = Product::where('supplier_id', $supplier->id)
                ->where('depot_id', $depotId)
                ->where(function ($query) use ($startDate, $endDate, $depotId) {
                    $query->whereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                        $sub->select(DB::raw(1))
                            ->from('purchase_items as pi')
                            ->join('purchases as pu', 'pu.id', '=', 'pi.purchase_id')
                            ->whereColumn('pi.product_id', 'products.id')
                            ->where('pu.depot_id', $depotId)
                            ->whereBetween('pu.date', [$startDate, $endDate]);
                    })
                        ->orWhereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                            $sub->select(DB::raw(1))
                                ->from('purchase_return_items as pri')
                                ->join('purchase_returns as pr', 'pr.id', '=', 'pri.purchase_return_id')
                                ->whereColumn('pri.product_id', 'products.id')
                                ->where('pr.depot_id', $depotId)
                                ->whereBetween('pr.date', [$startDate, $endDate]);
                        })
                        ->orWhereExists(function ($sub) use ($startDate, $endDate, $depotId) {
                            $sub->select(DB::raw(1))
                                ->from('sales_items as si')
                                ->join('sales as s', 's.id', '=', 'si.sale_id')
                                ->whereColumn('si.product_id', 'products.id')
                                ->where('s.depot_id', $depotId)
                                ->whereBetween('s.date', [$startDate, $endDate]);
                        })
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
                return PdfGenerator::stream(
                    'pdf.supplier_performance_detailed',
                    [
                        'depot'      => $depot,
                        'supplier'   => $supplier,
                        'startDate'  => $startDate,
                        'endDate'    => $endDate,
                        'reportData' => [],
                        'formatQty'  => $formatQty,
                    ],
                    "supplier_performance_{$supplier->id}.pdf",
                    'A4',
                    'P',
                    ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
                    $depot->name ?? 'Company',
                    0.08
                );
            }

            $productIds = $products->pluck('id')->toArray();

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

            return PdfGenerator::stream(
                'pdf.supplier_performance_detailed',
                [
                    'depot' => $depot,
                    'supplier' => $supplier,
                    'startDate' => $startDate,
                    'endDate' => $endDate,
                    'reportData' => $reportData,
                    'formatQty' => $formatQty,
                ],
                "supplier_performance_{$supplier->id}.pdf",
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
                $depot->name ?? 'Company',
                0.08
            );
        }

        // ============================================================
        // PRODUCT-WISE REPORT
        // ============================================================
        $product = Product::with(['depot', 'supplier'])->findOrFail($request->product_id);
        $depot = $product->depot ?? optional($product->supplier)->depot;
        if (!$depot) abort(400, 'Product does not belong to any depot.');

        $depotId = $product->depot_id ?: $depot->id;

        $this->validateDepotAccess($depotId);

        $pcsPerCarton = $product->pcs_per_carton;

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

        return PdfGenerator::stream(
            'pdf.product_performance_detailed',
            [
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
            ],
            "product_performance_{$product->id}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $depot->name ?? 'Company',
            0.08
        );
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
