<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\Employee;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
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
        $query = Sale::with(['customer:id,organization_name', 'employee:id,name,designation', 'depot:id,name'])
            ->select(
                'id',
                'depot_id',
                'customer_id',
                'employee_id',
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
            'depot_id' => 'required|exists:depots,id',
            'customer_id' => 'nullable|required_without:employee_id|exists:customers,id',
            'employee_id' => 'nullable|required_without:customer_id|exists:employees,id',
            'date' => 'required|date',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.piece_qty' => 'required|numeric|min:0.01',
            'items.*.bonus_piece' => 'nullable|numeric|min:0',
            'items.*.piece_price' => 'required|numeric|min:0',
            'total_amount' => 'required|numeric|min:0',
        ]);

        $user = Auth::user();
        $depotId = (int) $request->depot_id;

        $this->validateDepotAccess($depotId);

        $isEmployeeSale = !empty($request->employee_id);
        $customer = null;
        $employee = null;

        if ($isEmployeeSale) {
            $employee = Employee::where('depot_id', $depotId)
                ->where('status', 'active')
                ->findOrFail($request->employee_id);
        } else {
            $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        }

        $requestedProductIds = collect($request->items)->pluck('product_id')->unique()->values()->all();
        $validProductCount = Product::where('depot_id', $depotId)->whereIn('id', $requestedProductIds)->count();
        if ($validProductCount !== count($requestedProductIds)) {
            return response()->json([
                'status' => 'error',
                'message' => 'One or more products do not belong to the selected depot.',
            ], 403);
        }

        try {
            return DB::transaction(function () use ($request, $depotId, $customer, $employee, $isEmployeeSale) {
                $invoiceNo = $request->invoice_no ?? $this->generateUniqueReference($depotId, new Sale(), 'invoice_no', 'SI');
                $totalAmount = round((float) $request->total_amount, 2);
                $paidAmount = $isEmployeeSale ? 0.0 : (float) ($request->paid_amount ?? 0);

                $sale = Sale::create([
                    'depot_id' => $depotId,
                    'customer_id' => $isEmployeeSale ? null : $customer->id,
                    'employee_id' => $isEmployeeSale ? $employee->id : null,
                    'invoice_no' => $invoiceNo,
                    'date' => $request->date,
                    'subtotal_amount' => $request->subtotal_amount ?? 0,
                    'discount_amount' => $request->discount_amount ?? 0,
                    'discount_percent' => $request->discount_percent ?? 0,
                    'total_amount' => $totalAmount,
                    'paid_amount' => $paidAmount,
                    'due_amount' => $totalAmount - $paidAmount,
                    'note' => $request->note,
                ]);

                $salesItemsData = [];
                foreach ($request->items as $item) {
                    $productId = $item['product_id'];
                    $pieceQty = $item['piece_qty'];
                    $bonus = $item['bonus_piece'] ?? 0;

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
                }

                SalesItem::insert($salesItemsData);

                $stockDeductions = [];
                foreach ($request->items as $item) {
                    $productId = (int) $item['product_id'];
                    $totalQty = (float) $item['piece_qty'] + (float) ($item['bonus_piece'] ?? 0);
                    $stockDeductions[$productId] = ($stockDeductions[$productId] ?? 0) + $totalQty;
                }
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
                        'net_salary'   => $totalAmount,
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
                        'debit'        => $totalAmount,
                        'credit'       => 0,
                        'date'         => $request->date,
                    ]);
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
        } catch (\Exception $e) {
            Log::error('Sale store failed: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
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
            ->select('id', 'name', 'designation')
            ->orderBy('name', 'asc')
            ->get();

        return response()->json([
            'status' => 'success',
            'sale' => $sale,
            'products' => $products,
            'users' => $users,
            'employees' => $employees,
        ]);
    }

    public function update(Request $request, $id)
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

        $sale = Sale::with('items')->findOrFail($id);
        $this->validateDepotAccess($sale->depot_id);

        $depotId = $sale->depot_id;
        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        $requestedProductIds = collect($request->items)->pluck('product_id')->unique()->values()->all();
        $validProductCount = Product::where('depot_id', $depotId)->whereIn('id', $requestedProductIds)->count();
        if ($validProductCount !== count($requestedProductIds)) {
            return response()->json([
                'status' => 'error',
                'message' => 'One or more products do not belong to the selected depot.',
            ], 403);
        }

        try {
            return DB::transaction(function () use ($request, $sale, $depotId, $customer) {
                // 1. Reverse old stock deductions
                foreach ($sale->items as $oldItem) {
                    $restoreQty = ($oldItem->quantity ?? 0) + ($oldItem->free_quantity ?? 0);
                    if ($restoreQty > 0) {
                        Product::where('id', $oldItem->product_id)
                            ->where('depot_id', $depotId)
                            ->increment('stock_in_pcs', $restoreQty);
                    }
                }

                // 2. Delete old items
                SalesItem::where('sale_id', $sale->id)->delete();

                // 3. Update sale header
                $sale->update([
                    'customer_id' => $customer->id,
                    'date' => $request->date,
                    'subtotal_amount' => $request->subtotal_amount ?? 0,
                    'discount_amount' => $request->discount_amount ?? 0,
                    'discount_percent' => $request->discount_percent ?? 0,
                    'total_amount' => $request->total_amount,
                    'paid_amount' => $request->paid_amount ?? 0,
                    'due_amount' => $request->total_amount - ($request->paid_amount ?? 0),
                    'note' => $request->note,
                ]);

                // 4. Insert new items & deduct new stock
                $salesItemsData = [];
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

                    Product::where('id', $productId)
                        ->where('depot_id', $depotId)
                        ->decrement('stock_in_pcs', $totalQty);
                }
                SalesItem::insert($salesItemsData);

                // 5. Update CustomerLedger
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

                return response()->json([
                    'status' => 'success',
                    'invoice_no' => $sale->invoice_no,
                    'sale_id' => $sale->id,
                ], 200);
            });
        } catch (\Exception $e) {
            Log::error('Sale update failed: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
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
        $salesReturn = SalesReturn::with('items')->findOrFail($id);
        $this->validateDepotAccess($salesReturn->depot_id);

        $depotId = $salesReturn->depot_id;

        $request->validate([
            'date'          => 'required|date',
            'note'          => 'nullable|string|max:500',
            'approved_by'   => 'nullable|string|max:100',
            'items'         => 'required|array|min:1',
            'items.*.product_id'   => 'required|integer|exists:products,id',
            'items.*.quantity'     => 'required|numeric|min:0.01',
            'items.*.unit_price'   => 'required|numeric|min:0',
            'items.*.sale_item_id' => 'required|integer|exists:sales_items,id',
        ]);

        DB::beginTransaction();
        try {
            // 1. Reverse old stock additions
            foreach ($salesReturn->items as $oldItem) {
                $qty = (float) $oldItem->quantity;
                if ($qty > 0) {
                    Product::where('id', $oldItem->product_id)
                        ->where('depot_id', $depotId)
                        ->decrement('stock_in_pcs', $qty);
                }
            }

            // 2. Delete old return items
            SalesReturnItem::where('sales_return_id', $salesReturn->id)->delete();

            // 3. Validate & compute new items
            $saleItemIds = collect($request->items)->pluck('sale_item_id')->unique()->toArray();
            $saleItems = SalesItem::whereIn('id', $saleItemIds)
                ->whereHas('sale', fn($q) => $q->where('depot_id', $depotId))
                ->get()
                ->keyBy('id');
            $otherReturnedMap = SalesReturnItem::whereIn('sale_item_id', $saleItemIds)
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

                $alreadyReturned = (float) ($otherReturnedMap[$saleItemId] ?? 0);
                $availableQty = (float) $saleItem->quantity - $alreadyReturned;

                if ($returnQty > $availableQty) {
                    throw new \Exception(
                        "Cannot return more than available quantity for product ID {$productId}. Available: {$availableQty}, Requested: {$returnQty}."
                    );
                }

                $itemTotal = $returnQty * $unitPrice;
                $totalReturnAmount += $itemTotal;

                $itemsToInsert[] = [
                    'sales_return_id' => $salesReturn->id,
                    'product_id'      => $productId,
                    'sale_item_id'    => $saleItemId,
                    'quantity'        => $returnQty,
                    'unit_price'      => $unitPrice,
                    'total_price'     => $itemTotal,
                    'created_at'      => now(),
                    'updated_at'      => now(),
                ];

                $productStockUpdates[$productId] = ($productStockUpdates[$productId] ?? 0) + $returnQty;
            }

            // 4. Update SalesReturn in place (same return_invoice_no)
            $salesReturn->update([
                'date'         => $request->date,
                'total_amount' => $totalReturnAmount,
                'note'         => $request->note,
                'approved_by'  => $request->approved_by,
            ]);

            SalesReturnItem::insert($itemsToInsert);

            // 5. Increment stock with new return quantities
            foreach ($productStockUpdates as $productId => $qty) {
                Product::where('id', $productId)->where('depot_id', $depotId)
                    ->increment('stock_in_pcs', $qty);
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
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Sales Return Update Failed', ['error' => $e->getMessage()]);
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage(),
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
