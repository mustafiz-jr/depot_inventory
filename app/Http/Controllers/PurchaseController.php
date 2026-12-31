<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Models\User;
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Support\PdfGenerator;
use Illuminate\Support\Facades\Log;

class PurchaseController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    // ==================== LIST PURCHASES ====================
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Purchase::with(['supplier', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        $purchases = $query->orderBy('date', 'desc')->get();
        return response()->json($purchases);
    }

    // ==================== LIST PURCHASE RETURNS ====================
    public function returnIndex(Request $request)
    {
        $user = auth()->user();
        $query = PurchaseReturn::with(['supplier', 'depot']);

        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        if ($request->has('depot_id') && $request->depot_id != 'all') {
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        $returns = $query->orderBy('date', 'desc')->get();
        return response()->json($returns);
    }

    // ==================== PURCHASE CREATE FORM DATA ====================
    public function purchaseCreate(Request $request)
    {
        try {
            $user = auth()->user();
            $depotId = $user->depot_id;

            if (!$depotId) {
                return response()->json(['status' => 'error', 'message' => 'You are not assigned any depot!'], 403);
            }

            $selectedSupplierId = $request->query('supplier_id');

            $users = User::where('depot_id', $depotId)
                ->select('id', 'name')
                ->orderBy('name', 'asc')
                ->get();
            $employees = \App\Models\Employee::where('depot_id', $depotId)
                ->where('status', 'active')
                ->select('id', 'name', 'designation')
                ->orderBy('name', 'asc')
                ->get();

            $invoiceNo = $this->generateUniqueReference(
                (int)$depotId,
                new Purchase(),
                'invoice_no',
                'PI'
            );

            $data = [
                'current_user'      => ['id' => $user->id, 'name' => $user->name],
                'users'             => $users,
                'employees'         => $employees,
                'invoice_no'        => $invoiceNo,
                'selected_supplier' => null,
                'products'          => []
            ];

            if ($selectedSupplierId) {
                $supplier = Supplier::where('id', $selectedSupplierId)
                    ->where('depot_id', $depotId)
                    ->first();

                if ($supplier) {

                    $balance = SupplierLedger::where('supplier_id', $supplier->id)
                        ->where('depot_id', $depotId)
                        ->selectRaw('SUM(debit) - SUM(credit) as balance')
                        ->first()->balance ?? 0;

                    $supplier->current_balance = $balance;

                    $data['selected_supplier'] = $supplier;

                    $data['products'] = Product::where('depot_id', $depotId)
                        ->where('supplier_id', $selectedSupplierId)
                        ->select('id', 'name', 'code', 'pcs_per_carton', 'buy_price_big_unit', 'buy_price_small_unit')
                        ->get();
                }
            }

            return response()->json(['status' => 'success', 'data' => $data]);
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    // ==================== STORE PURCHASE ====================
    public function store(Request $request)
    {
        $user = auth()->user();
        $this->validateDepotAccess($request->depot_id);

        $request->validate([
            'supplier_id'   => 'required|integer|exists:suppliers,id',
            'depot_id'      => 'required|integer|exists:depots,id',
            'items'         => 'required|array|min:1|max:500',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.quantity'   => 'required|numeric|min:0.01|max:99999999',
            'items.*.free_quantity' => 'nullable|numeric|min:0|max:99999999',
            'items.*.unit_price' => 'required|numeric|min:0|max:99999999.99',
            'items.*.discount_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.net_carton_price' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.total_price' => 'nullable|numeric|min:0|max:99999999.99',
            'discount_percent' => 'nullable|numeric|min:0|max:100',
            'discount_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'total_amount'  => 'required|numeric|min:0|max:99999999.99',
            'date'          => 'required|date',
            'note'          => 'nullable|string|max:2000',
        ]);

        $depotId = (int) $request->depot_id;
        Supplier::where('depot_id', $depotId)->findOrFail($request->supplier_id);

        DB::beginTransaction();
        try {
            SupplierLedger::where('depot_id', $depotId)
                ->where('supplier_id', $request->supplier_id)
                ->lockForUpdate()
                ->get();

            $productIds = collect($request->items)->pluck('product_id')->map(fn ($v) => (int) $v)->unique()->sort()->values()->all();
            $products = Product::where('depot_id', $depotId)
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($products->count() !== count($productIds)) {
                DB::rollBack();
                return response()->json(['status' => 'error', 'message' => 'One or more products do not belong to this depot.'], 403);
            }

            $serverSubtotal = 0.0;
            $preparedItems = [];
            foreach ($request->items as $item) {
                $pid = (int) $item['product_id'];
                $product = $products->get($pid);
                $ppc = max((float) ($product->pcs_per_carton ?? 1), 1);
                $qty = round((float) $item['quantity'], 2);
                $freeQty = round(max(0.0, (float) ($item['free_quantity'] ?? 0)), 2);
                $unitPrice = max(0.0, (float) $item['unit_price']);
                $lineDisc = max(0.0, (float) ($item['discount_amount'] ?? 0));
                $cartonGross = round($unitPrice * $ppc, 4);
                $rawNetCarton = isset($item['net_carton_price'])
                    ? max(0.0, (float) $item['net_carton_price'])
                    : max(0.0, $cartonGross - ($qty > 0 ? ($lineDisc / ($qty / $ppc)) : 0));
                $netCarton = round(max(0.0, min($rawNetCarton, $cartonGross)), 4);
                $lineTotal = round(($qty / $ppc) * $netCarton, 2);
                $serverSubtotal += $lineTotal;

                $preparedItems[] = [
                    'product_id' => $pid,
                    'quantity' => $qty,
                    'free_quantity' => $freeQty,
                    'unit_price' => round($unitPrice, 2),
                    'discount_amount' => round(min($lineDisc, ($qty / $ppc) * $cartonGross), 2),
                    'net_unit_price' => round($netCarton, 2),
                    'total_price' => $lineTotal,
                ];
            }

            $serverSubtotal = round($serverSubtotal, 2);
            $discountPct = min(100.0, max(0.0, (float) ($request->discount_percent ?? 0)));
            $rawDisc = $request->filled('discount_amount')
                ? max(0.0, (float) $request->discount_amount)
                : round($serverSubtotal * ($discountPct / 100), 2);
            $serverDisc = round(min($rawDisc, $serverSubtotal), 2);
            $serverTotal = round(max(0.0, $serverSubtotal - $serverDisc), 2);

            $invoiceNo = $this->generateUniqueReference(
                $depotId,
                new Purchase(),
                'invoice_no',
                'PI'
            );

            $purchase = Purchase::create([
                'depot_id'         => $depotId,
                'supplier_id'      => $request->supplier_id,
                'invoice_no'       => $invoiceNo,
                'date'             => $request->date,
                'subtotal_amount'  => $serverSubtotal,
                'discount_percent' => $discountPct,
                'discount_amount'  => $serverDisc,
                'total_amount'     => $serverTotal,
                'paid_amount'      => 0,
                'due_amount'       => $serverTotal,
                'note'             => $request->note,
                'approved_by'      => $user->name,
            ]);

            foreach ($preparedItems as $pItem) {
                PurchaseItem::create([
                    'purchase_id' => $purchase->id,
                    ...$pItem,
                ]);
                $product = $products->get($pItem['product_id']);
                $product->stock_in_pcs = (float) $product->stock_in_pcs + $pItem['quantity'] + $pItem['free_quantity'];
                $product->save();
            }

            $ledger = SupplierLedger::create([
                'depot_id'     => $depotId,
                'supplier_id'  => $request->supplier_id,
                'type'         => 'purchase',
                'date'         => $request->date,
                'reference_no' => $invoiceNo,
                'debit'        => 0,
                'credit'       => $serverTotal,
            ]);

            $prevBalance = SupplierLedger::where('supplier_id', $request->supplier_id)
                ->where('depot_id', $depotId)
                ->where('id', '<', $ledger->id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;

            DB::commit();

            return response()->json([
                'status'       => 'success',
                'message'      => 'Purchase successfully recorded!',
                'invoice_no'   => $invoiceNo,
                'prev_balance' => $prevBalance,
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error("Purchase Store Error: " . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to save purchase. Please try again.'
            ], 500);
        }
    }

    public function editData($id)
    {
        $purchase = Purchase::with(['items.product', 'supplier'])->findOrFail($id);
        $this->validateDepotAccess($purchase->depot_id);

        $depotId = $purchase->depot_id;
        $currentBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first()->balance ?? 0;

        if ($purchase->supplier) {
            $purchase->supplier->current_balance = $currentBalance;
        }

        $products = Product::where('depot_id', $depotId)
            ->where('supplier_id', $purchase->supplier_id)
            ->select(
                'id',
                'depot_id',
                'name',
                'code',
                'pcs_per_carton',
                'stock_in_pcs',
                'buy_price_big_unit',
                'buy_price_small_unit',
                'small_unit_name',
                'big_unit_name'
            )
            ->get();

        // Ensure all products present on the purchase invoice are included even if supplier changed
        $existingIds = $products->pluck('id')->toArray();
        $missingIds = $purchase->items->pluck('product_id')->diff($existingIds)->unique()->toArray();
        if (!empty($missingIds)) {
            $extraProducts = Product::where('depot_id', $depotId)
                ->whereIn('id', $missingIds)
                ->select(
                    'id',
                    'depot_id',
                    'name',
                    'code',
                    'pcs_per_carton',
                    'stock_in_pcs',
                    'buy_price_big_unit',
                    'buy_price_small_unit',
                    'small_unit_name',
                    'big_unit_name'
                )
                ->get();
            $products = $products->concat($extraProducts)->values();
        }

        $users = User::where('depot_id', $depotId)->select('id', 'name')->get();
        $employees = \App\Models\Employee::where('depot_id', $depotId)
            ->where('status', 'active')
            ->select('id', 'name', 'designation')
            ->orderBy('name', 'asc')
            ->get();

        return response()->json([
            'status'    => 'success',
            'purchase'  => $purchase,
            'products'  => $products,
            'users'     => $users,
            'employees' => $employees,
        ]);
    }

    public function update(Request $request, $id)
    {
        $user = auth()->user();

        $request->validate([
            'supplier_id'  => 'required|integer|exists:suppliers,id',
            'items'        => 'required|array|min:1|max:500',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.quantity'   => 'required|numeric|min:0.01|max:99999999',
            'items.*.free_quantity' => 'nullable|numeric|min:0|max:99999999',
            'items.*.unit_price' => 'required|numeric|min:0|max:99999999.99',
            'items.*.discount_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.net_carton_price' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.total_price' => 'nullable|numeric|min:0|max:99999999.99',
            'discount_percent' => 'nullable|numeric|min:0|max:100',
            'discount_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'total_amount' => 'required|numeric|min:0|max:99999999.99',
            'date'         => 'required|date',
            'note'         => 'nullable|string|max:2000',
        ]);

        DB::beginTransaction();
        try {
            $purchase = Purchase::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($purchase->depot_id);
            $depotId = (int) $purchase->depot_id;
            Supplier::where('depot_id', $depotId)->findOrFail($request->supplier_id);
            $oldItems = PurchaseItem::where('purchase_id', $purchase->id)->get();

            $allProductIds = $oldItems->pluck('product_id')
                ->concat(collect($request->items)->pluck('product_id'))
                ->map(fn ($v) => (int) $v)
                ->unique()
                ->sort()
                ->values()
                ->all();
            $products = Product::where('depot_id', $depotId)
                ->whereIn('id', $allProductIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach (collect($request->items)->pluck('product_id')->map(fn ($v) => (int) $v)->unique() as $pid) {
                if (!$products->has($pid)) {
                    DB::rollBack();
                    return response()->json(['status' => 'error', 'message' => 'One or more products do not belong to this depot.'], 403);
                }
            }

            // 1. Reverse old stock additions safely
            foreach ($oldItems as $oldItem) {
                $oldQty = max(0.0, (float) $oldItem->quantity + (float) ($oldItem->free_quantity ?? 0));
                if ($oldQty > 0 && $products->has((int) $oldItem->product_id)) {
                    $product = $products->get((int) $oldItem->product_id);
                    if ((float) $product->stock_in_pcs + 0.0001 < $oldQty) {
                        throw new \DomainException("Insufficient stock to reverse purchase for product: {$product->name}.");
                    }
                    $product->stock_in_pcs = (float) $product->stock_in_pcs - $oldQty;
                    $product->save();
                }
            }

            // 2. Recompute totals server-side
            $serverSubtotal = 0.0;
            $preparedItems = [];
            foreach ($request->items as $item) {
                $pid = (int) $item['product_id'];
                $product = $products->get($pid);
                $ppc = max((float) ($product->pcs_per_carton ?? 1), 1);
                $qty = round((float) $item['quantity'], 2);
                $freeQty = round(max(0.0, (float) ($item['free_quantity'] ?? 0)), 2);
                $unitPrice = max(0.0, (float) $item['unit_price']);
                $lineDisc = max(0.0, (float) ($item['discount_amount'] ?? 0));
                $cartonGross = round($unitPrice * $ppc, 4);
                $rawNetCarton = isset($item['net_carton_price'])
                    ? max(0.0, (float) $item['net_carton_price'])
                    : max(0.0, $cartonGross - ($qty > 0 ? ($lineDisc / ($qty / $ppc)) : 0));
                $netCarton = round(max(0.0, min($rawNetCarton, $cartonGross)), 4);
                $lineTotal = round(($qty / $ppc) * $netCarton, 2);
                $serverSubtotal += $lineTotal;

                $preparedItems[] = [
                    'product_id' => $pid,
                    'quantity' => $qty,
                    'free_quantity' => $freeQty,
                    'unit_price' => round($unitPrice, 2),
                    'discount_amount' => round(min($lineDisc, ($qty / $ppc) * $cartonGross), 2),
                    'net_unit_price' => round($netCarton, 2),
                    'total_price' => $lineTotal,
                ];
            }

            $serverSubtotal = round($serverSubtotal, 2);
            $discountPct = min(100.0, max(0.0, (float) ($request->discount_percent ?? 0)));
            $rawDisc = $request->filled('discount_amount')
                ? max(0.0, (float) $request->discount_amount)
                : round($serverSubtotal * ($discountPct / 100), 2);
            $serverDisc = round(min($rawDisc, $serverSubtotal), 2);
            $serverTotal = round(max(0.0, $serverSubtotal - $serverDisc), 2);
            $paidAmt = (float) ($purchase->paid_amount ?? 0);

            // 3. Replace items & apply new stock
            PurchaseItem::where('purchase_id', $purchase->id)->delete();
            foreach ($preparedItems as $pItem) {
                PurchaseItem::create([
                    'purchase_id' => $purchase->id,
                    ...$pItem,
                ]);
                $product = $products->get($pItem['product_id']);
                $product->stock_in_pcs = (float) $product->stock_in_pcs + $pItem['quantity'] + $pItem['free_quantity'];
                $product->save();
            }

            // 4. Update purchase header in place (same invoice_no)
            $purchase->update([
                'supplier_id'      => $request->supplier_id,
                'date'             => $request->date,
                'subtotal_amount'  => $serverSubtotal,
                'discount_percent' => $discountPct,
                'discount_amount'  => $serverDisc,
                'total_amount'     => $serverTotal,
                'due_amount'       => round(max(0.0, $serverTotal - $paidAmt), 2),
                'note'             => $request->note,
                'approved_by'      => $user->name,
            ]);

            // 5. Update SupplierLedger
            $ledger = SupplierLedger::where('depot_id', $depotId)
                ->where('reference_no', $purchase->invoice_no)
                ->where('type', 'purchase')
                ->first();

            if ($ledger) {
                $ledger->update([
                    'supplier_id' => $request->supplier_id,
                    'date'        => $request->date,
                    'debit'       => 0,
                    'credit'      => $serverTotal,
                ]);
            } else {
                SupplierLedger::create([
                    'depot_id'     => $depotId,
                    'supplier_id'  => $request->supplier_id,
                    'type'         => 'purchase',
                    'date'         => $request->date,
                    'reference_no' => $purchase->invoice_no,
                    'debit'        => 0,
                    'credit'       => $serverTotal,
                ]);
            }

            DB::commit();

            return response()->json([
                'status'     => 'success',
                'message'    => 'Purchase updated successfully!',
                'invoice_no' => $purchase->invoice_no,
                'purchase_id' => $purchase->id,
            ]);
        } catch (\DomainException $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            DB::rollBack();
            throw $e;
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error("Purchase Update Error: " . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to update purchase. Please try again.'
            ], 500);
        }
    }

    // ==================== INVOICE DATA (for view) ====================
    public function invoiceData($id)
    {
        $purchase = Purchase::with(['supplier', 'depot', 'items.product'])
            ->where('invoice_no', $id)
            ->firstOrFail();

        $this->validateDepotAccess($purchase->depot_id);

        $ledger = SupplierLedger::where('reference_no', $id)
            ->where('supplier_id', $purchase->supplier_id)
            ->where('depot_id', $purchase->depot_id)
            ->first();

        if ($ledger) {
            $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->where('id', '<', $ledger->id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        } else {
            $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        }

        $purchase->prev_balance = $prevBalance;

        return response()->json([
            'invoice_no'      => $purchase->invoice_no,
            'date'            => \Carbon\Carbon::parse($purchase->date)->format('d-m-Y'),
            'subtotal_amount' => $purchase->subtotal_amount,
            'discount_amount' => $purchase->discount_amount,
            'total_amount'    => $purchase->total_amount,
            'supplier'        => $purchase->supplier,
            'depot'           => $purchase->depot,
            'items'           => $purchase->items,
            'prevBalance'     => $prevBalance,
            'approved_by'     => $purchase->approved_by
        ]);
    }

    // ==================== PDF DOWNLOAD (Purchase Invoice) ====================
    public function downloadPdf($invoice_no)
    {
        try {
            $purchase = Purchase::with(['supplier', 'depot', 'items.product'])
                ->where('invoice_no', $invoice_no)
                ->firstOrFail();

            $this->validateDepotAccess($purchase->depot_id);

            $ledger = SupplierLedger::where('reference_no', $invoice_no)
                ->where('supplier_id', $purchase->supplier_id)
                ->where('depot_id', $purchase->depot_id)
                ->first();

            if ($ledger) {
                $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                    ->where('depot_id', $purchase->depot_id)
                    ->where('id', '<', $ledger->id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            } else {
                $prevBalance = SupplierLedger::where('supplier_id', $purchase->supplier_id)
                    ->where('depot_id', $purchase->depot_id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            }

            $purchase->prev_balance = $prevBalance;
            $purchase->current_total_balance = $prevBalance + $purchase->total_amount;

            return PdfGenerator::stream(
                'pdf.purchase_invoice',
                compact('purchase'),
                "purchase_invoice_{$invoice_no}.pdf",
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 28, 'left' => 10, 'header' => 7, 'footer' => 7],
                $purchase->depot->name ?? 'Company',
                0.08
            );
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            throw $e;
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json(['error' => 'Purchase invoice not found.'], 404);
        } catch (Exception $e) {
            Log::error("PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }


    // ==================== PURCHASE RETURN FORM DATA ====================
    public function purchaseReturnCreate(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id;

        $supplierId = $request->supplier_id;
        $this->validateDepotAccess($depotId);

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

        $returnInvoiceNo = $this->generateUniqueReference(
            (int)$depotId,
            new PurchaseReturn(),
            'return_invoice_no',
            'RI'
        );


        $balance = SupplierLedger::where('supplier_id', $supplierId)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first()->balance ?? 0;

        $supplier->current_balance = $balance;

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


    // ==================== STORE PURCHASE RETURN ====================
    public function returnStore(Request $request)
    {
        $user = auth()->user();

        $depotId = ($user->role_id == 1 && $request->filled('depot_id'))
            ? (int) $request->depot_id
            : (int) $user->depot_id;
        $this->validateDepotAccess($depotId);

        $request->validate([
            'supplier_id'        => 'required|integer|exists:suppliers,id',
            'date'               => 'required|date',
            'total_amount'       => 'nullable|numeric|min:0|max:99999999.99',
            'items'              => 'required|array|min:1|max:500',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.quantity'   => 'required|numeric|min:0.01|max:99999999',
            'items.*.unit_price' => 'required|numeric|min:0|max:99999999.99',
            'items.*.total_price' => 'nullable|numeric|min:0|max:99999999.99',
            'note'               => 'nullable|string|max:2000',
        ]);

        Supplier::where('depot_id', $depotId)->findOrFail($request->supplier_id);

        DB::beginTransaction();
        try {
            SupplierLedger::where('depot_id', $depotId)
                ->where('supplier_id', $request->supplier_id)
                ->lockForUpdate()
                ->get();

            $productIds = collect($request->items)->pluck('product_id')->map(fn ($v) => (int) $v)->unique()->sort()->values()->all();
            $products = Product::where('depot_id', $depotId)
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($products->count() !== count($productIds)) {
                DB::rollBack();
                return response()->json(['status' => 'error', 'message' => 'One or more products do not belong to this depot.'], 403);
            }

            $serverTotal = 0.0;
            $prepared = [];
            foreach ($request->items as $item) {
                $pid = (int) $item['product_id'];
                $qty = round((float) $item['quantity'], 2);
                $price = max(0.0, (float) $item['unit_price']);
                $lineTotal = round($qty * $price, 2);
                $serverTotal += $lineTotal;
                $prepared[] = [
                    'product_id' => $pid,
                    'quantity' => $qty,
                    'unit_price' => round($price, 2),
                    'total_price' => $lineTotal,
                ];
            }
            $serverTotal = round($serverTotal, 2);

            $returnInvoiceNo = $this->generateUniqueReference(
                (int) $depotId,
                new PurchaseReturn(),
                'return_invoice_no',
                'RI'
            );

            $purchaseReturn = PurchaseReturn::create([
                'depot_id' => $depotId,
                'supplier_id' => $request->supplier_id,
                'return_invoice_no' => $returnInvoiceNo,
                'date' => $request->date,
                'total_amount' => $serverTotal,
                'note' => $request->note,
                'returned_by' => $user->name,
            ]);

            foreach ($prepared as $item) {
                $product = $products->get($item['product_id']);
                if ((float) $product->stock_in_pcs + 0.0001 < $item['quantity']) {
                    throw new \DomainException("Insufficient stock for product: {$product->name}");
                }
                $product->stock_in_pcs = (float) $product->stock_in_pcs - $item['quantity'];
                $product->save();
                $purchaseReturn->items()->create($item);
            }

            SupplierLedger::create([
                'depot_id' => $depotId,
                'supplier_id' => $request->supplier_id,
                'type' => 'return',
                'date' => $request->date,
                'reference_no' => $returnInvoiceNo,
                'debit' => $serverTotal,
                'credit' => 0,
            ]);

            DB::commit();
            return response()->json([
                'status' => 'success',
                'message' => 'Return processed successfully.',
                'return_invoice_no' => $returnInvoiceNo,
            ]);
        } catch (\DomainException $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error("Return Store Error: " . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to process purchase return. Please try again.'], 500);
        }
    }

    public function returnEditData($id)
    {
        $purchaseReturn = PurchaseReturn::with(['items.product', 'supplier'])->findOrFail($id);
        $this->validateDepotAccess($purchaseReturn->depot_id);

        $depotId = $purchaseReturn->depot_id;
        $balance = SupplierLedger::where('supplier_id', $purchaseReturn->supplier_id)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first()->balance ?? 0;

        if ($purchaseReturn->supplier) {
            $purchaseReturn->supplier->current_balance = $balance;
        }

        $oldQtyByProduct = $purchaseReturn->items->groupBy('product_id')->map(fn($g) => $g->sum('quantity'));

        $products = Product::where('depot_id', $depotId)
            ->where('supplier_id', $purchaseReturn->supplier_id)
            ->select(
                'id',
                'name',
                'code',
                'pcs_per_carton',
                'stock_in_pcs',
                'buy_price_big_unit',
                'buy_price_small_unit',
                'small_unit_name',
                'big_unit_name'
            )
            ->get();

        $existingIds = $products->pluck('id')->toArray();
        $missingIds = $purchaseReturn->items->pluck('product_id')->diff($existingIds)->unique()->toArray();
        if (!empty($missingIds)) {
            $extra = Product::where('depot_id', $depotId)
                ->whereIn('id', $missingIds)
                ->select(
                    'id',
                    'name',
                    'code',
                    'pcs_per_carton',
                    'stock_in_pcs',
                    'buy_price_big_unit',
                    'buy_price_small_unit',
                    'small_unit_name',
                    'big_unit_name'
                )
                ->get();
            $products = $products->concat($extra)->values();
        }

        $products = $products->map(function ($p) use ($oldQtyByProduct) {
            $p->stock = (float)$p->stock_in_pcs + (float)($oldQtyByProduct[$p->id] ?? 0);
            return $p;
        });

        $users = User::where('depot_id', $depotId)->select('id', 'name')->get();

        return response()->json([
            'status'          => 'success',
            'purchase_return' => $purchaseReturn,
            'supplier'        => $purchaseReturn->supplier,
            'products'        => $products,
            'users'           => $users,
        ]);
    }

    public function returnUpdate(Request $request, $id)
    {
        $user = auth()->user();

        $request->validate([
            'date'               => 'required|date',
            'total_amount'       => 'nullable|numeric|min:0|max:99999999.99',
            'items'              => 'required|array|min:1|max:500',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.quantity'   => 'required|numeric|min:0.01|max:99999999',
            'items.*.unit_price' => 'required|numeric|min:0|max:99999999.99',
            'items.*.total_price' => 'nullable|numeric|min:0|max:99999999.99',
            'note'               => 'nullable|string|max:2000',
        ]);

        DB::beginTransaction();
        try {
            $purchaseReturn = PurchaseReturn::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($purchaseReturn->depot_id);
            $depotId = (int) $purchaseReturn->depot_id;
            $oldItems = $purchaseReturn->items()->get();

            $allProductIds = $oldItems->pluck('product_id')
                ->concat(collect($request->items)->pluck('product_id'))
                ->map(fn ($v) => (int) $v)
                ->unique()
                ->sort()
                ->values()
                ->all();
            $products = Product::where('depot_id', $depotId)
                ->whereIn('id', $allProductIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach (collect($request->items)->pluck('product_id')->map(fn ($v) => (int) $v)->unique() as $pid) {
                if (!$products->has($pid)) {
                    DB::rollBack();
                    return response()->json(['status' => 'error', 'message' => 'One or more products do not belong to this depot.'], 403);
                }
            }

            // 1. Reverse old stock deductions
            foreach ($oldItems as $oldItem) {
                $qty = max(0.0, (float) $oldItem->quantity);
                if ($qty > 0 && $products->has((int) $oldItem->product_id)) {
                    $product = $products->get((int) $oldItem->product_id);
                    $product->stock_in_pcs = (float) $product->stock_in_pcs + $qty;
                    $product->save();
                }
            }

            // 2. Delete old items & recompute new items server-side
            $purchaseReturn->items()->delete();
            $serverTotal = 0.0;
            $prepared = [];
            foreach ($request->items as $item) {
                $pid = (int) $item['product_id'];
                $qty = round((float) $item['quantity'], 2);
                $price = max(0.0, (float) $item['unit_price']);
                $lineTotal = round($qty * $price, 2);
                $serverTotal += $lineTotal;
                $prepared[] = [
                    'product_id' => $pid,
                    'quantity' => $qty,
                    'unit_price' => round($price, 2),
                    'total_price' => $lineTotal,
                ];
            }
            $serverTotal = round($serverTotal, 2);

            // 3. Apply stock deductions & save items
            foreach ($prepared as $item) {
                $product = $products->get($item['product_id']);
                if ((float) $product->stock_in_pcs + 0.0001 < $item['quantity']) {
                    throw new \DomainException("Insufficient stock for product: {$product->name}");
                }
                $product->stock_in_pcs = (float) $product->stock_in_pcs - $item['quantity'];
                $product->save();
                $purchaseReturn->items()->create($item);
            }

            // 4. Update return header in place (same return_invoice_no)
            $purchaseReturn->update([
                'date'         => $request->date,
                'total_amount' => $serverTotal,
                'note'         => $request->note,
                'returned_by'  => $user->name,
            ]);

            // 5. Update SupplierLedger
            $ledger = SupplierLedger::where('depot_id', $depotId)
                ->where('reference_no', $purchaseReturn->return_invoice_no)
                ->where('type', 'return')
                ->first();

            if ($ledger) {
                $ledger->update([
                    'date'   => $request->date,
                    'debit'  => $serverTotal,
                    'credit' => 0,
                ]);
            } else {
                SupplierLedger::create([
                    'depot_id'     => $depotId,
                    'supplier_id'  => $purchaseReturn->supplier_id,
                    'type'         => 'return',
                    'date'         => $request->date,
                    'reference_no' => $purchaseReturn->return_invoice_no,
                    'debit'        => $serverTotal,
                    'credit'       => 0,
                ]);
            }

            DB::commit();

            return response()->json([
                'status'            => 'success',
                'message'           => 'Return updated successfully.',
                'return_invoice_no' => $purchaseReturn->return_invoice_no,
                'purchase_return_id' => $purchaseReturn->id,
            ]);
        } catch (\DomainException $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            DB::rollBack();
            throw $e;
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error("Return Update Error: " . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to update purchase return. Please try again.'], 500);
        }
    }


    // ==================== RETURN INVOICE DATA ====================
    public function returnInvoiceData($id)
    {
        $return = PurchaseReturn::with(['supplier', 'depot', 'items.product'])
            ->where('return_invoice_no', $id)
            ->firstOrFail();

        $this->validateDepotAccess($return->depot_id);

        if ($return->supplier) {
            $return->supplier->setRelation(
                'ledgers',
                SupplierLedger::where('supplier_id', $return->supplier_id)
                    ->where('depot_id', $return->depot_id)
                    ->get()
            );
        }

        $ledger = SupplierLedger::where('reference_no', $id)
            ->where('supplier_id', $return->supplier_id)
            ->where('depot_id', $return->depot_id)
            ->first();

        if ($ledger) {
            $prevBalance = SupplierLedger::where('supplier_id', $return->supplier_id)
                ->where('depot_id', $return->depot_id)
                ->where('id', '<', $ledger->id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        } else {
            $prevBalance = SupplierLedger::where('supplier_id', $return->supplier_id)
                ->where('depot_id', $return->depot_id)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;
        }

        $return->prev_balance = $prevBalance;

        return response()->json([
            'status' => 'success',
            'data' => $return
        ]);
    }

    // ==================== RETURN PDF DOWNLOAD ====================
    public function returnDownloadPdf($invoice_no)
    {
        try {
            $purchaseReturn = PurchaseReturn::with(['supplier', 'depot', 'items.product'])
                ->where('return_invoice_no', $invoice_no)
                ->firstOrFail();

            $this->validateDepotAccess($purchaseReturn->depot_id);

            $ledger = SupplierLedger::where('reference_no', $invoice_no)
                ->where('supplier_id', $purchaseReturn->supplier_id)
                ->where('depot_id', $purchaseReturn->depot_id)
                ->first();

            if ($ledger) {
                $prevBalance = SupplierLedger::where('supplier_id', $purchaseReturn->supplier_id)
                    ->where('depot_id', $purchaseReturn->depot_id)
                    ->where('id', '<', $ledger->id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            } else {
                $prevBalance = SupplierLedger::where('supplier_id', $purchaseReturn->supplier_id)
                    ->where('depot_id', $purchaseReturn->depot_id)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->first()->balance ?? 0;
            }

            $previousBalance = $prevBalance;
            $returnAmount = (float) $purchaseReturn->total_amount;
            $netOutstanding = $previousBalance + $returnAmount;

            return PdfGenerator::stream(
                'pdf.purchase_return_invoice',
                compact('purchaseReturn', 'previousBalance', 'netOutstanding'),
                "purchase_return_{$invoice_no}.pdf",
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 28, 'left' => 10, 'header' => 7, 'footer' => 7],
                $purchaseReturn->depot->name ?? 'WAREHOUSE',
                0.08
            );
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            throw $e;
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json(['error' => 'Purchase return invoice not found.'], 404);
        } catch (Exception $e) {
            Log::error("Return PDF Error: " . $e->getMessage());
            return response()->json(['error' => 'PDF generation failed.'], 500);
        }
    }
}
