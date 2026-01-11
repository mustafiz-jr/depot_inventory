<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Supplier;
use App\Models\Depot;
use Illuminate\Http\Request;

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
            'big_unit_quantity'     => 'required|numeric|min:0',
            'small_unit_quantity'   => 'required|numeric|min:0',
            'big_unit_stock'        => 'required|numeric|min:0',
            'small_unit_stock'      => 'required|numeric|min:0',
            'buy_price_big_unit'    => 'required|numeric|min:0',
            'buy_price_small_unit'  => 'required|numeric|min:0',
            'sale_price_big_unit'   => 'required|numeric|min:0',
            'sale_price_small_unit' => 'required|numeric|min:0',
            'big_unit_name'         => 'nullable|string|max:50',
            'small_unit_name'       => 'required|string|max:50',
        ]);

        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $targetDepotId = $isSuperAdmin ? $request->depot_id : $user->depot_id;

        if (!$targetDepotId) {
            return response()->json(['message' => 'Depot ID is required!'], 422);
        }

        /** ================= PRODUCT CODE GENERATION ================= */

        $depot = Depot::findOrFail($targetDepotId);
        $supplier = Supplier::findOrFail($request->supplier_id);

        $depotCode = strtoupper(substr(preg_replace('/\s+/', '', $depot->name), 0, 3));
        $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));

        $prefix = $depotCode . '_' . $supplierCode;

        $lastProduct = Product::where('code', 'LIKE', $prefix . '_%')
            ->latest('id')
            ->first();

        $serial = $lastProduct
            ? ((int) substr($lastProduct->code, -4)) + 1
            : 1;

        $productCode = $prefix . '_' . str_pad($serial, 4, '0', STR_PAD_LEFT);

        /** ============================================================ */

        $product = Product::create([
            'depot_id'              => $targetDepotId,
            'supplier_id'           => $request->supplier_id,
            'name'                  => $request->name,
            'code'                  => $productCode,
            'big_unit_quantity'     => $request->big_unit_quantity,
            'small_unit_quantity'   => $request->small_unit_quantity,
            'big_unit_stock'        => $request->big_unit_stock,
            'small_unit_stock'      => $request->small_unit_stock,
            'buy_price_big_unit'    => $request->buy_price_big_unit,
            'buy_price_small_unit'  => $request->buy_price_small_unit,
            'sale_price_big_unit'   => $request->sale_price_big_unit,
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

    public function update(Request $request, $id)
    {
        $user = auth()->user();
        $product = Product::findOrFail($id);

        $request->validate([
            'depot_id'              => 'nullable|exists:depots,id',
            'supplier_id'           => 'required|exists:suppliers,id',
            'name'                  => 'required|string|max:255',
            'big_unit_quantity'     => 'required|numeric|min:0',
            'small_unit_quantity'   => 'required|numeric|min:0',
            'big_unit_stock'        => 'required|numeric|min:0',
            'small_unit_stock'      => 'required|numeric|min:0',
            'buy_price_big_unit'    => 'required|numeric|min:0',
            'buy_price_small_unit'  => 'required|numeric|min:0',
            'sale_price_big_unit'   => 'required|numeric|min:0',
            'sale_price_small_unit' => 'required|numeric|min:0',
            'big_unit_name'         => 'nullable|string|max:50',
            'small_unit_name'       => 'required|string|max:50',
        ]);

        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $targetDepotId = $isSuperAdmin ? ($request->depot_id ?? $product->depot_id) : $user->depot_id;

        $productCode = $product->code;

        if (
            $product->supplier_id != $request->supplier_id ||
            $product->depot_id != $targetDepotId
        ) {
            $depot = Depot::findOrFail($targetDepotId);
            $supplier = Supplier::findOrFail($request->supplier_id);

            $depotCode = strtoupper(substr(preg_replace('/\s+/', '', $depot->name), 0, 3));
            $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));

            $prefix = $depotCode . '_' . $supplierCode;

            $lastProduct = Product::where('code', 'LIKE', $prefix . '_%')
                ->where('id', '!=', $product->id)
                ->latest('id')
                ->first();

            $serial = $lastProduct
                ? ((int) substr($lastProduct->code, -4)) + 1
                : 1;

            $productCode = $prefix . '_' . str_pad($serial, 4, '0', STR_PAD_LEFT);
        }

        $product->update([
            'depot_id'              => $targetDepotId,
            'supplier_id'           => $request->supplier_id,
            'name'                  => $request->name,
            'code'                  => $productCode,
            'big_unit_quantity'     => $request->big_unit_quantity,
            'small_unit_quantity'   => $request->small_unit_quantity,
            'big_unit_stock'        => $request->big_unit_stock,
            'small_unit_stock'      => $request->small_unit_stock,
            'buy_price_big_unit'    => $request->buy_price_big_unit,
            'buy_price_small_unit'  => $request->buy_price_small_unit,
            'sale_price_big_unit'   => $request->sale_price_big_unit,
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

        $product->delete();

        return response()->json(['message' => 'Product deleted successfully']);
    }
}
