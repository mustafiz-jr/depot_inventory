<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Supplier;
use App\Models\Depot;
use Illuminate\Http\Request;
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


        $depot = Depot::findOrFail($targetDepotId);
        $supplier = Supplier::findOrFail($request->supplier_id);

        $depotCode = strtoupper(substr(preg_replace('/\s+/', '', $depot->name), 0, 3));
        $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));
        $prefix = $depotCode . '_' . $supplierCode;

        $lastProduct = Product::where('code', 'LIKE', $prefix . '_%')->latest('id')->first();
        $serial = $lastProduct ? ((int) substr($lastProduct->code, -4)) + 1 : 1;
        $productCode = $prefix . '_' . str_pad($serial, 4, '0', STR_PAD_LEFT);


        $product = Product::create([
            'depot_id'              => $targetDepotId,
            'supplier_id'           => $request->supplier_id,
            'name'                  => $request->name,
            'code'                  => $productCode,
            'pcs_per_carton'        => $request->pcs_per_carton,
            'stock_in_pcs'          => $request->stock_in_pcs,
            'buy_price_big_unit'    => $request->buy_price_big_unit,
            'sale_price_big_unit'   => $request->sale_price_big_unit,
            'buy_price_small_unit'  => $request->buy_price_small_unit,
            'sale_price_small_unit' => $request->sale_price_small_unit,
            'big_unit_name'         => $request->big_unit_name,
            'small_unit_name'       => $request->small_unit_name,
        ]);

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
            $depot = Depot::findOrFail($targetDepotId);
            $supplier = Supplier::findOrFail($request->supplier_id);
            $prefix = strtoupper(substr(preg_replace('/\s+/', '', $depot->name), 0, 3)) . '_' .
                strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));

            $lastProduct = Product::where('code', 'LIKE', $prefix . '_%')->where('id', '!=', $id)->latest('id')->first();
            $serial = $lastProduct ? ((int) substr($lastProduct->code, -4)) + 1 : 1;
            $productCode = $prefix . '_' . str_pad($serial, 4, '0', STR_PAD_LEFT);
        }

        $product->update([
            'depot_id'              => $targetDepotId,
            'supplier_id'           => $request->supplier_id,
            'name'                  => $request->name,
            'code'                  => $productCode,
            'pcs_per_carton'        => $request->pcs_per_carton,
            'stock_in_pcs'          => $request->stock_in_pcs,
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

    public function getProducStockReport(Request $request)
    {
        $depotId = $request->depotId;
        $supplierId = $request->supplierId;
        $reportType = $request->reportType;

        $query = Product::query();

        $query->when($depotId, fn($q) => $q->where('depot_id', $depotId))
            ->when($supplierId, fn($q) => $q->where('supplier_id', $supplierId));

        switch ($reportType) {
            case 'low-stock':
                $query->whereRaw('small_unit_stock <= 10');
                break;

            case 'out-of-stock':
                $query->where('small_unit_stock', '<=', 0);
                break;

            case 'non-moving':
                $query->where('updated_at', '<', now()->subDays(30));
                break;

            case 'buy-price':
            case 'sale-price':
            case 'combined-price':
                break;
        }

        $products = $query->get();

        $depot = $depotId ? Depot::find($depotId) : null;
        $supplier = $supplierId ? Supplier::find($supplierId) : null;

        return response()->json([
            'products' => $products,
            'depot' => $depot,
            'supplier' => $supplier
        ]);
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

    public function productPdf(Request $request)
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
                $query->where('stock_in_pcs', '<', 30);
                break;

            case 'non-moving':
                $query->where('updated_at', '<', now()->subDays(15));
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
            ->format('A4')
            ->margins(10, 10, 10, 10)
            ->name("report-{$reportType}.pdf");
    }
}
