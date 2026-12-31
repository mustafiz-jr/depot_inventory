<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\Employee;
use App\Models\EmployeeCommissionAdjustment;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
use App\Models\EmployeeSalaryHistory;
use App\Models\EmployeeSalarySnapshot;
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
use App\Support\PdfGenerator;
use Illuminate\Support\Facades\Log;

class SalesController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Sale::with(['customer:id,organization_name', 'employee:id,name,designation', 'salesByEmployee:id,name,designation', 'depot:id,name'])
            ->select(
                'id',
                'depot_id',
                'customer_id',
                'employee_id',
                'sales_by_employee_id',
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
            $this->validateDepotAccess($request->depot_id);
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
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        $returns = $query->orderBy('date', 'desc')->get();
        return response()->json($returns);
    }

    public function salesCreate(Request $request)
    {
        $customerId = $request->customer_id;
        $employeeId = $request->employee_id;
        $user = Auth::user();
        $depotId = $user->depot_id;

        if (!$customerId && !$employeeId) {
            return response()->json([
                'status' => 'error',
                'message' => 'Please select a customer or active employee.',
            ], 422);
        }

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
        $employees = Employee::where('depot_id', $depotId)
            ->where('status', 'active')
            ->select('id', 'name', 'designation')
            ->orderBy('name', 'asc')
            ->get();

        $invoiceNo = $this->generateUniqueReference($depotId, new Sale(), 'invoice_no', 'SI');

        if ($employeeId) {
            $employee = Employee::where('depot_id', $depotId)
                ->where('status', 'active')
                ->findOrFail($employeeId);

            $empBalance = EmployeeLedger::where('employee_id', $employee->id)
                ->where('depot_id', $depotId)
                ->selectRaw('COALESCE(SUM(credit), 0) - COALESCE(SUM(debit), 0) as balance')
                ->value('balance') ?? 0;

            $employee->current_balance = (float) $empBalance;

            $products->transform(function ($product) {
                $product->price_source = 'general';
                return $product;
            });

            return response()->json([
                'status' => 'success',
                'data' => [
                    'sale_target'       => 'employee',
                    'selected_employee' => $employee,
                    'selected_customer' => null,
                    'products'          => $products,
                    'users'             => $users,
                    'employees'         => $employees,
                    'invoice_no'        => $invoiceNo,
                    'current_user'      => Auth::user(),
                ]
            ]);
        }

        $customer = Customer::where('depot_id', $depotId)->findOrFail($customerId);

        $currentBalance = CustomerLedger::where('customer_id', $customerId)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        $customer->current_balance = $currentBalance;

        // Fetch latest sold carton price per product from this customer's previous invoices
        // (net_unit_price stores net_carton_price, discount_amount stores discount_per_ctn)
        $productIds = $products->pluck('id')->toArray();
        $lastPrices = [];

        if (!empty($productIds)) {
            $history = SalesItem::join('sales', 'sales_items.sale_id', '=', 'sales.id')
                ->where('sales.depot_id', $depotId)
                ->where('sales.customer_id', $customerId)
                ->whereIn('sales_items.product_id', $productIds)
                ->orderBy('sales.date', 'desc')
                ->orderBy('sales.id', 'desc')
                ->orderBy('sales_items.id', 'desc')
                ->get(['sales_items.product_id', 'sales_items.net_unit_price', 'sales_items.discount_amount']);

            foreach ($history as $row) {
                if (!array_key_exists($row->product_id, $lastPrices)) {
                    $lastPrices[$row->product_id] = round(
                        (float) $row->net_unit_price + (float) $row->discount_amount,
                        2
                    );
                }
            }
        }

        $products->transform(function ($product) use ($lastPrices) {
            $sizing = (float) $product->pcs_per_carton ?: 1;

            if (array_key_exists($product->id, $lastPrices)) {
                $cartonPrice = $lastPrices[$product->id];
                $product->sale_price_big_unit = $cartonPrice;
                $product->sale_price_small_unit = round($cartonPrice / $sizing, 2);
                $product->price_source = 'customer_last_invoice';
            } else {
                $product->price_source = 'general';
            }

            return $product;
        });

        return response()->json([
            'status' => 'success',
            'data' => [
                'sale_target'       => 'customer',
                'selected_customer' => $customer,
                'selected_employee' => null,
                'products'          => $products,
                'users'             => $users,
                'employees'         => $employees,
                'invoice_no'        => $invoiceNo,
                'current_user'      => Auth::user(),
            ]
        ]);
    }
    public function store(Request $request)
    {
        $request->validate([
            'depot_id' => 'required|integer|exists:depots,id',
            'customer_id' => 'nullable|required_without:employee_id|prohibits:employee_id|integer|exists:customers,id',
            'employee_id' => 'nullable|required_without:customer_id|prohibits:customer_id|integer|exists:employees,id',
            'sales_by_employee_id' => 'nullable|integer|exists:employees,id',
            'date' => 'required|date',
            'subtotal_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'discount_percent' => 'nullable|numeric|min:0|max:100',
            'discount_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'paid_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'items' => 'required|array|min:1|max:500',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.piece_qty' => 'required|numeric|min:0.01|max:99999999',
            'items.*.bonus_piece' => 'nullable|numeric|min:0|max:99999999',
            'items.*.piece_price' => 'required|numeric|min:0|max:99999999.99',
            'items.*.discount_per_ctn' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.net_carton_price' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.total' => 'nullable|numeric|min:0|max:99999999.99',
            'total_amount' => 'required|numeric|min:0|max:99999999.99',
            'note' => 'nullable|string|max:2000',
        ]);

        $depotId = (int) $request->depot_id;
        $this->validateDepotAccess($depotId);

        $isEmployeeSale = !empty($request->employee_id);
        $customer = null;
        $employee = null;

        if ($isEmployeeSale) {
            $employee = Employee::where('depot_id', $depotId)
                ->where('status', 'active')
                ->findOrFail($request->employee_id);
            $salesByEmployeeId = null;
        } else {
            $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
            $salesByEmployeeId = null;
            if ($request->filled('sales_by_employee_id')) {
                $salesByEmp = Employee::where('depot_id', $depotId)
                    ->where('status', 'active')
                    ->findOrFail($request->sales_by_employee_id);
                $salesByEmployeeId = $salesByEmp->id;
            }
        }

        $requestedProductIds = collect($request->items)->pluck('product_id')->map(fn ($v) => (int) $v)->unique()->sort()->values()->all();

        try {
            return DB::transaction(function () use ($request, $depotId, $customer, $employee, $isEmployeeSale, $salesByEmployeeId, $requestedProductIds) {
                $products = Product::where('depot_id', $depotId)
                    ->whereIn('id', $requestedProductIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                if ($products->count() !== count($requestedProductIds)) {
                    abort(403, 'One or more products do not belong to the selected depot.');
                }

                // Always generate invoice_no server-side (never trust client input)
                $invoiceNo = $this->generateUniqueReference($depotId, new Sale(), 'invoice_no', 'SI');

                $salesItemsData = [];
                $stockDeductions = [];
                $serverSubtotal = 0.0;

                foreach ($request->items as $item) {
                    $productId = (int) $item['product_id'];
                    $product = $products->get($productId);
                    $ppc = max((float) ($product->pcs_per_carton ?? 1), 1);
                    $pieceQty = round((float) $item['piece_qty'], 2);
                    $bonus = round((float) ($item['bonus_piece'] ?? 0), 2);
                    $piecePrice = max(0.0, (float) $item['piece_price']);
                    $discountPerCtn = max(0.0, (float) ($item['discount_per_ctn'] ?? 0));
                    $rawNetCartonPrice = isset($item['net_carton_price'])
                        ? max(0.0, (float) $item['net_carton_price'])
                        : max(0.0, ($piecePrice * $ppc) - $discountPerCtn);
                    $cartonPrice = round($piecePrice * $ppc, 4);
                    $discountPerCtn = min($discountPerCtn, $cartonPrice);
                    $netCartonPrice = round(max(0.0, min($rawNetCartonPrice, $cartonPrice)), 4);
                    $lineTotal = round(($pieceQty / $ppc) * $netCartonPrice, 2);

                    $serverSubtotal += $lineTotal;
                    $stockDeductions[$productId] = ($stockDeductions[$productId] ?? 0) + ($pieceQty + $bonus);

                    $salesItemsData[] = [
                        'sale_id' => 0,
                        'product_id' => $productId,
                        'quantity' => $pieceQty,
                        'free_quantity' => $bonus,
                        'unit_price' => round($piecePrice, 2),
                        'discount_amount' => round($discountPerCtn, 2),
                        'net_unit_price' => round($netCartonPrice, 2),
                        'cost_price_small_unit' => round((float) ($product->buy_price_small_unit ?? 0), 4),
                        'total_price' => $lineTotal,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }

                // Check sufficient stock before decrementing (prevents negative inventory races)
                foreach ($stockDeductions as $productId => $qty) {
                    $product = $products->get($productId);
                    if ((float) $product->stock_in_pcs + 0.0001 < $qty) {
                        abort(422, "Insufficient stock for product: {$product->name}. Available: {$product->stock_in_pcs}, Required: {$qty}.");
                    }
                }

                $serverSubtotal = round($serverSubtotal, 2);
                $discountPct = min(100.0, max(0.0, (float) ($request->discount_percent ?? 0)));
                $rawDiscountAmt = $request->filled('discount_amount')
                    ? max(0.0, (float) $request->discount_amount)
                    : round($serverSubtotal * ($discountPct / 100), 2);
                $serverDiscountAmt = round(min($rawDiscountAmt, $serverSubtotal), 2);
                $serverTotal = round(max(0.0, $serverSubtotal - $serverDiscountAmt), 2);
                $paidAmount = $isEmployeeSale
                    ? 0.0
                    : round(min(max(0.0, (float) ($request->paid_amount ?? 0)), $serverTotal), 2);

                $sale = Sale::create([
                    'depot_id' => $depotId,
                    'customer_id' => $isEmployeeSale ? null : $customer->id,
                    'employee_id' => $isEmployeeSale ? $employee->id : null,
                    'sales_by_employee_id' => $salesByEmployeeId,
                    'invoice_no' => $invoiceNo,
                    'date' => $request->date,
                    'subtotal_amount' => $serverSubtotal,
                    'discount_amount' => $serverDiscountAmt,
                    'discount_percent' => $discountPct,
                    'total_amount' => $serverTotal,
                    'paid_amount' => $paidAmount,
                    'due_amount' => round($serverTotal - $paidAmount, 2),
                    'note' => $request->note,
                ]);

                foreach ($salesItemsData as &$row) {
                    $row['sale_id'] = $sale->id;
                }
                unset($row);
                SalesItem::insert($salesItemsData);

                foreach ($stockDeductions as $productId => $qty) {
                    Product::where('id', $productId)
                        ->where('depot_id', $depotId)
                        ->decrement('stock_in_pcs', $qty);
                }

                if ($isEmployeeSale) {
                    $month = Carbon::parse($request->date)->format('Y-m');
                    $noteText = "Product Sale Advance (Invoice: {$invoiceNo})" . ($request->note ? " - {$request->note}" : '');

                    $payment = EmployeePayment::create([
                        'employee_id'  => $employee->id,
                        'depot_id'     => $depotId,
                        'month'        => $month,
                        'base_salary'  => 0,
                        'bonus'        => 0,
                        'deduction'    => 0,
                        'net_salary'   => $serverTotal,
                        'payment_type' => 'advance',
                        'status'       => 'paid',
                        'payment_date' => $request->date,
                        'note'         => $noteText,
                    ]);

                    EmployeeLedger::create([
                        'employee_id'  => $employee->id,
                        'depot_id'     => $depotId,
                        'salary_id'    => $payment->id,
                        'reference_no' => $invoiceNo,
                        'description'  => "Product sale advance (Invoice: {$invoiceNo})",
                        'debit'        => $serverTotal,
                        'credit'       => 0,
                        'date'         => $request->date,
                    ]);

                    app(\App\Services\AccountingVoucherService::class)->syncSaleEmployeeAdvanceMemo(
                        $sale,
                        $employee,
                        (float) $serverTotal,
                        $request->date,
                        $request->note
                    );
                } else {
                    CustomerLedger::create([
                        'depot_id' => $depotId,
                        'customer_id' => $customer->id,
                        'type' => 'Sale',
                        'reference_no' => $invoiceNo,
                        'date' => $request->date,
                        'debit' => $sale->total_amount,
                        'credit' => $sale->paid_amount,
                    ]);
                }

                return response()->json([
                    'status' => 'success',
                    'invoice_no' => $invoiceNo,
                    'sale_id' => $sale->id,
                    'sale_target' => $isEmployeeSale ? 'employee' : 'customer',
                ], 201);
            });
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('Sale store failed: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to save sale. Please try again.'], 500);
        }
    }

    public function editData($id)
    {
        $sale = Sale::with(['items.product', 'customer'])->findOrFail($id);
        $this->validateDepotAccess($sale->depot_id);

        $depotId = $sale->depot_id;
        $currentBalance = CustomerLedger::where('customer_id', $sale->customer_id)
            ->where('depot_id', $depotId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        if ($sale->customer) {
            $sale->customer->current_balance = $currentBalance;
        }

        $products = Product::where('depot_id', $depotId)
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

        $users = User::where('depot_id', $depotId)
            ->select('id', 'name')
            ->get();
        $employees = \App\Models\Employee::where('depot_id', $depotId)
            ->where('status', 'active')
            ->select('id', 'name', 'designation', 'salary_type', 'commission_rate')
            ->orderBy('name', 'asc')
            ->get();

        $sourceMonth = Carbon::parse($sale->date)->format('Y-m');
        $snapshot = null;
        if (!empty($sale->sales_by_employee_id)) {
            $snapshot = EmployeeSalarySnapshot::where('depot_id', $depotId)
                ->where('employee_id', $sale->sales_by_employee_id)
                ->where('year_month', $sourceMonth)
                ->first();
        }

        return response()->json([
            'status' => 'success',
            'sale' => $sale,
            'products' => $products,
            'users' => $users,
            'employees' => $employees,
            'sales_by_lock_info' => [
                'source_month' => $sourceMonth,
                'has_snapshot' => $snapshot !== null,
                'is_paid_locked' => (bool) ($snapshot?->is_paid_locked ?? false),
                'snapshot_employee_id' => $sale->sales_by_employee_id,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'depot_id' => 'required|integer|exists:depots,id',
            'customer_id' => 'nullable|integer|exists:customers,id',
            'sales_by_employee_id' => 'nullable|integer|exists:employees,id',
            'override_reason' => 'nullable|string|max:1000',
            'reason' => 'nullable|string|max:1000',
            'recalculate_snapshot' => 'nullable|boolean',
            'date' => 'required|date',
            'subtotal_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'discount_percent' => 'nullable|numeric|min:0|max:100',
            'discount_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'paid_amount' => 'nullable|numeric|min:0|max:99999999.99',
            'items' => 'required|array|min:1|max:500',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.piece_qty' => 'required|numeric|min:0.01|max:99999999',
            'items.*.bonus_piece' => 'nullable|numeric|min:0|max:99999999',
            'items.*.piece_price' => 'required|numeric|min:0|max:99999999.99',
            'items.*.discount_per_ctn' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.net_carton_price' => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.total' => 'nullable|numeric|min:0|max:99999999.99',
            'total_amount' => 'required|numeric|min:0|max:99999999.99',
            'note' => 'nullable|string|max:2000',
        ]);

        try {
            return DB::transaction(function () use ($request, $id) {
                $sale = Sale::lockForUpdate()->findOrFail($id);
                $this->validateDepotAccess($sale->depot_id);
                $depotId = (int) $sale->depot_id;
                $oldItems = SalesItem::where('sale_id', $sale->id)->get();

                $isEmployeeSale = !empty($sale->employee_id);
                $oldSalesById = $sale->sales_by_employee_id ? (int) $sale->sales_by_employee_id : null;
                $oldMonth = Carbon::parse($sale->date)->format('Y-m');
                $newMonth = Carbon::parse($request->date)->format('Y-m');
                $oldTotal = round((float) $sale->total_amount, 2);

                $newSalesById = $oldSalesById;
                $customer = null;
                if (!$isEmployeeSale) {
                    if (!$request->filled('customer_id')) {
                        abort(422, 'Customer is required for a customer sale.');
                    }
                    $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
                    if ($request->has('sales_by_employee_id')) {
                        if ($request->filled('sales_by_employee_id')) {
                            $newSalesByEmp = Employee::where('depot_id', $depotId)
                                ->where('status', 'active')
                                ->findOrFail($request->sales_by_employee_id);
                            $newSalesById = $newSalesByEmp->id;
                        } else {
                            $newSalesById = null;
                        }
                    }
                } else {
                    $newSalesById = null;
                }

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

                $requestedProductIds = collect($request->items)->pluck('product_id')->map(fn ($v) => (int) $v)->unique()->all();
                foreach ($requestedProductIds as $pid) {
                    if (!$products->has($pid)) {
                        abort(403, 'One or more products do not belong to the selected depot.');
                    }
                }

                // 1. Reverse old stock deductions in memory and DB (and capture historical cost snapshots)
                $oldCostByProduct = [];
                foreach ($oldItems as $oldItem) {
                    $pid = (int) $oldItem->product_id;
                    if ($oldItem->cost_price_small_unit !== null && !array_key_exists($pid, $oldCostByProduct)) {
                        $oldCostByProduct[$pid] = round((float) $oldItem->cost_price_small_unit, 4);
                    }
                    $restoreQty = max(0.0, (float) ($oldItem->quantity ?? 0) + (float) ($oldItem->free_quantity ?? 0));
                    if ($restoreQty > 0 && $products->has($pid)) {
                        $prod = $products->get($pid);
                        $prod->stock_in_pcs = (float) $prod->stock_in_pcs + $restoreQty;
                        $prod->save();
                    }
                }

                // 2. Recompute totals & validate new stock
                $salesItemsData = [];
                $stockDeductions = [];
                $serverSubtotal = 0.0;

                foreach ($request->items as $item) {
                    $productId = (int) $item['product_id'];
                    $product = $products->get($productId);
                    $ppc = max((float) ($product->pcs_per_carton ?? 1), 1);
                    $pieceQty = round((float) $item['piece_qty'], 2);
                    $bonus = round((float) ($item['bonus_piece'] ?? 0), 2);
                    $piecePrice = max(0.0, (float) $item['piece_price']);
                    $discountPerCtn = max(0.0, (float) ($item['discount_per_ctn'] ?? 0));
                    $cartonPrice = round($piecePrice * $ppc, 4);
                    $discountPerCtn = min($discountPerCtn, $cartonPrice);
                    $rawNetCartonPrice = isset($item['net_carton_price'])
                        ? max(0.0, (float) $item['net_carton_price'])
                        : max(0.0, $cartonPrice - $discountPerCtn);
                    $netCartonPrice = round(max(0.0, min($rawNetCartonPrice, $cartonPrice)), 4);
                    $lineTotal = round(($pieceQty / $ppc) * $netCartonPrice, 2);

                    $serverSubtotal += $lineTotal;
                    $stockDeductions[$productId] = ($stockDeductions[$productId] ?? 0) + ($pieceQty + $bonus);

                    // Preserve historical cost snapshot for existing product lines; snapshot live cost only for new/changed products
                    $costSnapshot = array_key_exists($productId, $oldCostByProduct)
                        ? $oldCostByProduct[$productId]
                        : round((float) ($product->buy_price_small_unit ?? 0), 4);

                    $salesItemsData[] = [
                        'sale_id' => $sale->id,
                        'product_id' => $productId,
                        'quantity' => $pieceQty,
                        'free_quantity' => $bonus,
                        'unit_price' => round($piecePrice, 2),
                        'discount_amount' => round($discountPerCtn, 2),
                        'net_unit_price' => round($netCartonPrice, 2),
                        'cost_price_small_unit' => $costSnapshot,
                        'total_price' => $lineTotal,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }

                foreach ($stockDeductions as $productId => $qty) {
                    $product = $products->get($productId);
                    if ((float) $product->stock_in_pcs + 0.0001 < $qty) {
                        abort(422, "Insufficient stock for product: {$product->name}. Available: {$product->stock_in_pcs}, Required: {$qty}.");
                    }
                }

                $serverSubtotal = round($serverSubtotal, 2);
                $discountPct = min(100.0, max(0.0, (float) ($request->discount_percent ?? 0)));
                $rawDiscountAmt = $request->filled('discount_amount')
                    ? max(0.0, (float) $request->discount_amount)
                    : round($serverSubtotal * ($discountPct / 100), 2);
                $serverDiscountAmt = round(min($rawDiscountAmt, $serverSubtotal), 2);
                $serverTotal = round(max(0.0, $serverSubtotal - $serverDiscountAmt), 2);
                $paidAmount = $isEmployeeSale
                    ? 0.0
                    : round(min(max(0.0, (float) ($request->paid_amount ?? $sale->paid_amount ?? 0)), $serverTotal), 2);

                // 3. Replace items and deduct stock
                SalesItem::where('sale_id', $sale->id)->delete();
                SalesItem::insert($salesItemsData);

                foreach ($stockDeductions as $productId => $qty) {
                    $prod = $products->get($productId);
                    $prod->stock_in_pcs = (float) $prod->stock_in_pcs - $qty;
                    $prod->save();
                }

                // Check 2-tier month lock before mutating sale if commission-relevant fields changed
                $commissionImpactChanged = !$isEmployeeSale && (
                    $oldSalesById !== $newSalesById
                    || abs($oldTotal - $serverTotal) > 0.001
                    || $oldMonth !== $newMonth
                );
                $overrideReason = trim((string) ($request->input('override_reason') ?? $request->input('reason') ?? ''));
                $recalculateSnapshot = $request->boolean('recalculate_snapshot', false);
                $affectedEmpIds = array_values(array_filter(array_unique([$oldSalesById, $newSalesById])));
                $affectedSnapshots = [];

                if ($commissionImpactChanged && !empty($affectedEmpIds)) {
                    $monthsToCheck = array_values(array_unique([$oldMonth, $newMonth]));
                    $existingSnaps = EmployeeSalarySnapshot::where('depot_id', $depotId)
                        ->whereIn('employee_id', $affectedEmpIds)
                        ->whereIn('year_month', $monthsToCheck)
                        ->lockForUpdate()
                        ->get();

                    if ($existingSnaps->isNotEmpty()) {
                        $user = auth()->user();
                        $roleName = strtolower(trim(optional($user?->role)->name ?? ''));
                        $isAdminUser = ((int) ($user?->role_id ?? 0) === 1)
                            || in_array($roleName, ['super-admin', 'admin'], true);

                        if (!$isAdminUser) {
                            abort(403, 'Only Admin or Super Admin can override an invoice in a month with a generated salary snapshot.');
                        }
                        if ($overrideReason === '') {
                            abort(422, 'Override reason is required when modifying an invoice in a closed or generated salary month.');
                        }

                        foreach ($existingSnaps as $snap) {
                            $affectedSnapshots[$snap->employee_id . '|' . $snap->year_month] = $snap;
                        }
                    }
                }

                // 4. Update sale header (never overwrite sales.employee_id)
                $sale->update([
                    'customer_id' => $isEmployeeSale ? null : $customer->id,
                    'sales_by_employee_id' => $isEmployeeSale ? null : $newSalesById,
                    'date' => $request->date,
                    'subtotal_amount' => $serverSubtotal,
                    'discount_amount' => $serverDiscountAmt,
                    'discount_percent' => $discountPct,
                    'total_amount' => $serverTotal,
                    'paid_amount' => $paidAmount,
                    'due_amount' => round($serverTotal - $paidAmount, 2),
                    'note' => $request->note,
                ]);

                // 4b. Apply 2-tier Month Lock Override rules for commission employees
                if ($commissionImpactChanged && !empty($affectedSnapshots)) {
                    $currentOpenMonth = Carbon::now(config('app.timezone', 'Asia/Dhaka'))->format('Y-m');
                    foreach ($affectedEmpIds as $empId) {
                        $snap = $affectedSnapshots[$empId . '|' . $oldMonth] ?? null;
                        if (!$snap) {
                            continue;
                        }

                        $delta = 0.0;
                        if ($oldSalesById === $empId && $newSalesById !== $empId) {
                            $delta = -$oldTotal;
                        } elseif ($oldSalesById !== $empId && $newSalesById === $empId) {
                            $delta = $serverTotal;
                        } elseif ($oldSalesById === $empId && $newSalesById === $empId) {
                            $delta = round($serverTotal - $oldTotal, 2);
                        }

                        if ($snap->is_paid_locked) {
                            // Case 2: Paid closed month — leave old memo untouched & log audit adjustment
                            if (abs($delta) > 0.001 && $snap->salary_type === 'commission' && (float) $snap->commission_rate > 0) {
                                $rateUsed = round((float) $snap->commission_rate, 2);
                                EmployeeCommissionAdjustment::create([
                                    'depot_id' => $depotId,
                                    'employee_id' => $empId,
                                    'source_month' => $oldMonth,
                                    'target_month' => $currentOpenMonth,
                                    'sale_id' => $sale->id,
                                    'invoice_no' => $sale->invoice_no,
                                    'old_sales_by_employee_id' => $oldSalesById,
                                    'new_sales_by_employee_id' => $newSalesById,
                                    'net_sale_delta' => $delta,
                                    'commission_rate_used' => $rateUsed,
                                    'adjustment_amount' => round($delta * ($rateUsed / 100), 2),
                                    'reason' => $overrideReason,
                                    'adjusted_by' => auth()->id(),
                                    'is_applied' => false,
                                ]);
                            }
                        } elseif ($recalculateSnapshot && $snap->salary_type === 'commission') {
                            // Case 1: Unlocked snapshot — recalculate live & sync payment/ledger
                            $this->recalculateUnlockedCommissionSnapshot($snap, $depotId, $empId, $oldMonth);
                        }
                    }
                }

                // 5. Sync matching ledger (Employee vs Customer — never corrupt dual ledgers)
                if ($isEmployeeSale) {
                    $empLedger = EmployeeLedger::where('depot_id', $depotId)
                        ->where('reference_no', $sale->invoice_no)
                        ->first();
                    $month = Carbon::parse($request->date)->format('Y-m');
                    $noteText = "Product Sale Advance (Invoice: {$sale->invoice_no})" . ($request->note ? " - {$request->note}" : '');
                    if ($empLedger) {
                        $empLedger->update([
                            'debit' => $serverTotal,
                            'credit' => 0,
                            'date' => $request->date,
                        ]);
                        if ($empLedger->salary_id) {
                            EmployeePayment::where('id', $empLedger->salary_id)
                                ->where('depot_id', $depotId)
                                ->update([
                                    'month' => $month,
                                    'net_salary' => $serverTotal,
                                    'payment_date' => $request->date,
                                    'note' => $noteText,
                                ]);
                        }
                    }

                    $saleEmployee = Employee::find($sale->employee_id);
                    if ($saleEmployee) {
                        app(\App\Services\AccountingVoucherService::class)->syncSaleEmployeeAdvanceMemo(
                            $sale,
                            $saleEmployee,
                            (float) $serverTotal,
                            $request->date,
                            $request->note
                        );
                    }
                } else {
                    $ledger = CustomerLedger::where('depot_id', $depotId)
                        ->where('reference_no', $sale->invoice_no)
                        ->where('type', 'Sale')
                        ->first();

                    if ($ledger) {
                        $ledger->update([
                            'customer_id' => $customer->id,
                            'date' => $request->date,
                            'debit' => $sale->total_amount,
                            'credit' => $sale->paid_amount,
                        ]);
                    } else {
                        CustomerLedger::create([
                            'depot_id' => $depotId,
                            'customer_id' => $customer->id,
                            'type' => 'Sale',
                            'reference_no' => $sale->invoice_no,
                            'date' => $request->date,
                            'debit' => $sale->total_amount,
                            'credit' => $sale->paid_amount,
                        ]);
                    }
                }

                return response()->json([
                    'status' => 'success',
                    'invoice_no' => $sale->invoice_no,
                    'sale_id' => $sale->id,
                ], 200);
            });
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('Sale update failed: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Failed to update sale. Please try again.'], 500);
        }
    }

    private function recalculateUnlockedCommissionSnapshot(
        EmployeeSalarySnapshot $snapshot,
        int $depotId,
        int $employeeId,
        string $yearMonth
    ): void {
        $start = Carbon::createFromFormat('Y-m', $yearMonth)->startOfMonth()->toDateString();
        $end = Carbon::createFromFormat('Y-m', $yearMonth)->endOfMonth()->toDateString();

        $grossSale = round((float) Sale::where('depot_id', $depotId)
            ->where('sales_by_employee_id', $employeeId)
            ->whereBetween('date', [$start, $end])
            ->sum('total_amount'), 2);

        $salesReturn = round((float) SalesReturnItem::join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')
            ->join('sales_items', 'sales_items.id', '=', 'sales_return_items.sale_item_id')
            ->join('sales', 'sales.id', '=', 'sales_items.sale_id')
            ->where('sales_returns.depot_id', $depotId)
            ->whereBetween('sales_returns.date', [$start, $end])
            ->where('sales.sales_by_employee_id', $employeeId)
            ->sum('sales_return_items.total_price'), 2);

        $netSale = round($grossSale - $salesReturn, 2);
        $rate = round((float) $snapshot->commission_rate, 2);
        $calculatedSalary = max(0.0, round($netSale * ($rate / 100), 2));

        $snapshot->update([
            'gross_sale' => $grossSale,
            'sales_return' => $salesReturn,
            'net_sale' => $netSale,
            'calculated_salary' => $calculatedSalary,
        ]);

        if ($snapshot->payment_id) {
            EmployeePayment::where('id', $snapshot->payment_id)
                ->where('depot_id', $depotId)
                ->update([
                    'base_salary' => $calculatedSalary,
                    'net_salary' => $calculatedSalary,
                ]);

            EmployeeLedger::where('salary_id', $snapshot->payment_id)
                ->where('depot_id', $depotId)
                ->update([
                    'credit' => $calculatedSalary,
                    'debit' => 0.00,
                ]);
        }
    }

    public function downloadPdf($invoice_no)
    {
        $sale = Sale::with(['customer', 'employee', 'depot', 'items.product'])
            ->where('invoice_no', $invoice_no)
            ->firstOrFail();

        $this->validateDepotAccess($sale->depot_id);

        return PdfGenerator::stream(
            'pdf.sales_invoice',
            ['sale' => $sale],
            'Invoice-' . $sale->invoice_no . '.pdf',
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 28, 'left' => 10, 'header' => 7, 'footer' => 7],
            $sale->depot->name ?? 'Company Name',
            0.08
        );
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

        $request->validate([
            'invoice_no'    => 'required|string|exists:sales,invoice_no',
            'customer_id'   => 'required|integer|exists:customers,id',
            'date'          => 'required|date',
            'note'          => 'nullable|string|max:500',
            'items'         => 'required|array|min:1|max:500',
            'items.*.product_id'   => 'required|integer|exists:products,id',
            'items.*.quantity'     => 'required|numeric|min:0.01|max:99999999',
            'items.*.unit_price'   => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.sale_item_id' => 'required|integer|distinct|exists:sales_items,id',
        ]);

        $customer = Customer::where('id', $request->customer_id)->where('depot_id', $depotId)->first();
        if (!$customer) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Customer does not belong to your depot.'
            ], 403);
        }

        DB::beginTransaction();
        try {
            $sale = Sale::where('invoice_no', $request->invoice_no)
                ->where('depot_id', $depotId)
                ->lockForUpdate()
                ->first();

            if (!$sale) {
                DB::rollBack();
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Invoice not found or depot mismatch.'
                ], 404);
            }

            if ($sale->customer_id === null || (int) $sale->customer_id !== (int) $customer->id) {
                DB::rollBack();
                return response()->json([
                    'status'  => 'error',
                    'message' => 'This invoice does not belong to the selected customer.'
                ], 422);
            }

            $returnInvoiceNo = $this->generateUniqueReference($depotId, new SalesReturn(), 'return_invoice_no', 'RI');

            $reqSaleItemIds = collect($request->items)->pluck('sale_item_id')->map(fn ($v) => (int) $v)->sort()->values()->all();
            $saleItems = SalesItem::where('sale_id', $sale->id)
                ->whereIn('id', $reqSaleItemIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $returnedQtyMap = SalesReturnItem::whereIn('sale_item_id', $reqSaleItemIds)
                ->select('sale_item_id', DB::raw('SUM(quantity) as total_returned'))
                ->groupBy('sale_item_id')
                ->pluck('total_returned', 'sale_item_id');

            $totalReturnAmount = 0.0;
            $itemsToInsert = [];
            $productStockUpdates = [];

            foreach ($request->items as $item) {
                $saleItemId = (int) $item['sale_item_id'];
                $productId = (int) $item['product_id'];
                $returnQty = round((float) $item['quantity'], 2);

                $saleItem = $saleItems->get($saleItemId);
                if (!$saleItem || (int) $saleItem->product_id !== $productId) {
                    throw new \DomainException("Invalid sale item provided for product ID {$productId}.");
                }

                $alreadyReturned = (float) ($returnedQtyMap[$saleItemId] ?? 0);
                $availableQty = (float) $saleItem->quantity - $alreadyReturned;

                if ($returnQty > $availableQty + 0.0001) {
                    throw new \DomainException(
                        "Cannot return more than available quantity for product ID {$productId}. Available: {$availableQty}, Requested: {$returnQty}."
                    );
                }

                // Derive refund unit price strictly from the original sale item (never trust client price)
                $unitPrice = (float) $saleItem->quantity > 0
                    ? round((float) $saleItem->total_price / (float) $saleItem->quantity, 4)
                    : (float) $saleItem->unit_price;
                $itemTotal = round($returnQty * $unitPrice, 2);
                $totalReturnAmount += $itemTotal;

                $costSnapshot = $saleItem->cost_price_small_unit !== null
                    ? round((float) $saleItem->cost_price_small_unit, 4)
                    : round((float) (Product::where('id', $productId)->where('depot_id', $depotId)->value('buy_price_small_unit') ?? 0), 4);

                $itemsToInsert[] = [
                    'sales_return_id'       => 0,
                    'product_id'            => $productId,
                    'sale_item_id'          => $saleItemId,
                    'quantity'              => $returnQty,
                    'unit_price'            => round($unitPrice, 2),
                    'cost_price_small_unit' => $costSnapshot,
                    'total_price'           => $itemTotal,
                    'created_at'            => now(),
                    'updated_at'            => now(),
                ];

                $productStockUpdates[$productId] = ($productStockUpdates[$productId] ?? 0) + $returnQty;
            }

            $totalReturnAmount = round($totalReturnAmount, 2);

            $salesReturn = SalesReturn::create([
                'depot_id'          => $depotId,
                'customer_id'       => $customer->id,
                'return_invoice_no' => $returnInvoiceNo,
                'date'              => $request->date,
                'total_amount'      => $totalReturnAmount,
                'note'              => $request->note,
                'approved_by'       => $user->name,
            ]);

            foreach ($itemsToInsert as &$item) {
                $item['sales_return_id'] = $salesReturn->id;
            }
            unset($item);

            SalesReturnItem::insert($itemsToInsert);

            ksort($productStockUpdates);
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
                'sales_return_id'   => $salesReturn->id,
            ], 201);
        } catch (\DomainException $e) {
            DB::rollBack();
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage()
            ], 422);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Sales Return Store Failed', ['error' => $e->getMessage(), 'user_id' => $user->id]);

            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to process sales return. Please try again.'
            ], 500);
        }
    }

    public function returnEditData($id)
    {
        $salesReturn = SalesReturn::with(['items.product', 'customer'])->findOrFail($id);
        $this->validateDepotAccess($salesReturn->depot_id);

        $depotId = $salesReturn->depot_id;
        $firstSaleItemId = $salesReturn->items->first()?->sale_item_id;
        $firstSaleItem = $firstSaleItemId
            ? SalesItem::with('sale')
                ->whereHas('sale', fn($q) => $q->where('depot_id', $depotId))
                ->find($firstSaleItemId)
            : null;
        $sale = ($firstSaleItem?->sale && (int) $firstSaleItem->sale->depot_id === (int) $depotId)
            ? $firstSaleItem->sale
            : null;

        $returnableProducts = [];
        if ($sale) {
            $sale->load('items.product');
            $saleItemIds = $sale->items->pluck('id')->toArray();

            // Exclude current sales return items when computing already returned quantities
            $otherReturned = SalesReturnItem::whereIn('sale_item_id', $saleItemIds)
                ->where('sales_return_id', '!=', $salesReturn->id)
                ->whereHas('salesReturn', fn($q) => $q->where('depot_id', $depotId))
                ->select('sale_item_id', DB::raw('SUM(quantity) as total_returned'))
                ->groupBy('sale_item_id')
                ->pluck('total_returned', 'sale_item_id');

            foreach ($sale->items as $saleItem) {
                $soldQty = (float) $saleItem->quantity;
                $returnedQty = (float) ($otherReturned[$saleItem->id] ?? 0);
                $availableQty = $soldQty - $returnedQty;
                if ($availableQty > 0 && $saleItem->product) {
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
                        'pcs_per_carton'  => (float) ($product->pcs_per_carton ?: 1),
                    ];
                }
            }
        }

        $users = User::where('depot_id', $depotId)->select('id', 'name')->get();

        return response()->json([
            'status'              => 'success',
            'sales_return'        => $salesReturn,
            'customer'            => $salesReturn->customer,
            'sale'                => $sale,
            'returnable_products' => $returnableProducts,
            'users'               => $users,
        ]);
    }

    public function returnUpdate(Request $request, $id)
    {
        $request->validate([
            'date'          => 'required|date',
            'note'          => 'nullable|string|max:500',
            'items'         => 'required|array|min:1|max:500',
            'items.*.product_id'   => 'required|integer|exists:products,id',
            'items.*.quantity'     => 'required|numeric|min:0.01|max:99999999',
            'items.*.unit_price'   => 'nullable|numeric|min:0|max:99999999.99',
            'items.*.sale_item_id' => 'required|integer|distinct|exists:sales_items,id',
        ]);

        DB::beginTransaction();
        try {
            $salesReturn = SalesReturn::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($salesReturn->depot_id);
            $depotId = (int) $salesReturn->depot_id;
            $oldItems = SalesReturnItem::where('sales_return_id', $salesReturn->id)->get();

            $saleItemIds = collect($request->items)->pluck('sale_item_id')->map(fn ($v) => (int) $v)->unique()->sort()->values()->all();
            $saleItems = SalesItem::whereIn('id', $saleItemIds)
                ->whereHas('sale', fn ($q) => $q->where('depot_id', $depotId)->where('customer_id', $salesReturn->customer_id))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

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

            // 1. Reverse old stock additions safely
            foreach ($oldItems as $oldItem) {
                $qty = max(0.0, (float) $oldItem->quantity);
                if ($qty > 0 && $products->has((int) $oldItem->product_id)) {
                    $prod = $products->get((int) $oldItem->product_id);
                    if ((float) $prod->stock_in_pcs + 0.0001 < $qty) {
                        throw new \DomainException("Insufficient stock to reverse return for product: {$prod->name}.");
                    }
                    $prod->stock_in_pcs = (float) $prod->stock_in_pcs - $qty;
                    $prod->save();
                }
            }

            // 2. Delete old return items
            SalesReturnItem::where('sales_return_id', $salesReturn->id)->delete();

            // 3. Validate & compute new items from locked SaleItem prices
            $otherReturnedMap = SalesReturnItem::whereIn('sale_item_id', $saleItemIds)
                ->select('sale_item_id', DB::raw('SUM(quantity) as total_returned'))
                ->groupBy('sale_item_id')
                ->pluck('total_returned', 'sale_item_id');

            $totalReturnAmount = 0.0;
            $itemsToInsert = [];
            $productStockUpdates = [];

            foreach ($request->items as $item) {
                $saleItemId = (int) $item['sale_item_id'];
                $productId = (int) $item['product_id'];
                $returnQty = round((float) $item['quantity'], 2);

                $saleItem = $saleItems->get($saleItemId);
                if (!$saleItem || (int) $saleItem->product_id !== $productId) {
                    throw new \DomainException("Invalid sale item provided for product ID {$productId}.");
                }

                $alreadyReturned = (float) ($otherReturnedMap[$saleItemId] ?? 0);
                $availableQty = (float) $saleItem->quantity - $alreadyReturned;

                if ($returnQty > $availableQty + 0.0001) {
                    throw new \DomainException(
                        "Cannot return more than available quantity for product ID {$productId}. Available: {$availableQty}, Requested: {$returnQty}."
                    );
                }

                $unitPrice = (float) $saleItem->quantity > 0
                    ? round((float) $saleItem->total_price / (float) $saleItem->quantity, 4)
                    : (float) $saleItem->unit_price;
                $itemTotal = round($returnQty * $unitPrice, 2);
                $totalReturnAmount += $itemTotal;

                $costSnapshot = $saleItem->cost_price_small_unit !== null
                    ? round((float) $saleItem->cost_price_small_unit, 4)
                    : round((float) (($products->get($productId)?->buy_price_small_unit) ?? 0), 4);

                $itemsToInsert[] = [
                    'sales_return_id'       => $salesReturn->id,
                    'product_id'            => $productId,
                    'sale_item_id'          => $saleItemId,
                    'quantity'              => $returnQty,
                    'unit_price'            => round($unitPrice, 2),
                    'cost_price_small_unit' => $costSnapshot,
                    'total_price'           => $itemTotal,
                    'created_at'            => now(),
                    'updated_at'            => now(),
                ];

                $productStockUpdates[$productId] = ($productStockUpdates[$productId] ?? 0) + $returnQty;
            }

            $totalReturnAmount = round($totalReturnAmount, 2);

            // 4. Update SalesReturn in place (same return_invoice_no)
            $salesReturn->update([
                'date'         => $request->date,
                'total_amount' => $totalReturnAmount,
                'note'         => $request->note,
                'approved_by'  => auth()->user()?->name,
            ]);

            SalesReturnItem::insert($itemsToInsert);

            // 5. Increment stock with new return quantities
            foreach ($productStockUpdates as $productId => $qty) {
                if ($products->has($productId)) {
                    $prod = $products->get($productId);
                    $prod->stock_in_pcs = (float) $prod->stock_in_pcs + $qty;
                    $prod->save();
                }
            }

            // 6. Update CustomerLedger
            $ledger = CustomerLedger::where('depot_id', $depotId)
                ->where('reference_no', $salesReturn->return_invoice_no)
                ->where('type', 'Sales Return')
                ->first();

            if ($ledger) {
                $ledger->update([
                    'date'   => $request->date,
                    'debit'  => 0,
                    'credit' => $totalReturnAmount,
                ]);
            } else {
                CustomerLedger::create([
                    'depot_id'     => $depotId,
                    'customer_id'  => $salesReturn->customer_id,
                    'type'         => 'Sales Return',
                    'reference_no' => $salesReturn->return_invoice_no,
                    'date'         => $request->date,
                    'debit'        => 0,
                    'credit'       => $totalReturnAmount,
                ]);
            }

            DB::commit();

            return response()->json([
                'status'            => 'success',
                'message'           => 'Sales return updated successfully.',
                'return_invoice_no' => $salesReturn->return_invoice_no,
                'sales_return_id'   => $salesReturn->id,
            ], 200);
        } catch (\DomainException $e) {
            DB::rollBack();
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
            ], 422);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            DB::rollBack();
            throw $e;
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Sales Return Update Failed', ['error' => $e->getMessage()]);
            return response()->json([
                'status'  => 'error',
                'message' => 'Failed to update sales return. Please try again.',
            ], 500);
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
            ->where('depot_id', $salesReturn->depot_id)
            ->where('type', 'Sales Return')
            ->where('reference_no', $invoice_no)
            ->first();

        $ledgerId = $ledger ? $ledger->id : 0;

        $previousBalance = CustomerLedger::where('customer_id', $salesReturn->customer_id)
            ->where('depot_id', $salesReturn->depot_id)
            ->where('id', '<', $ledgerId)
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;

        return PdfGenerator::stream(
            'pdf.sales_return_invoice',
            [
                'salesReturn'     => $salesReturn,
                'previousBalance' => $previousBalance,
            ],
            'Sales Return-' . $salesReturn->return_invoice_no . '.pdf',
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 28, 'left' => 10, 'header' => 7, 'footer' => 7],
            $salesReturn->depot->name ?? 'Company Name',
            0.08
        );
    }
}
