<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\Depot;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SalesItem;
use App\Models\SalesReturnItem;
use App\Models\Supplier;
use Illuminate\Support\Facades\DB;
use App\Support\PdfGenerator;
use App\Traits\DepotAccessTrait;

class SalePurchaseReportController extends Controller
{
    use DepotAccessTrait;

    private function getDepotId(Request $request): int
    {
        $depotId = (int) (
            $request->get('depot_id')
            ?? session('depot_id')
            ?? (auth()->user()->depot_id ?? 1)
        );

        $this->validateDepotAccess($depotId);

        return $depotId;
    }

    public function customerProductPerformanceReport(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'product_id'  => 'required|exists:products,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
        ]);

        $depotId = $this->getDepotId($request);
        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        $product  = Product::where('depot_id', $depotId)->findOrFail($request->product_id);
        $depot    = Depot::find($depotId);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;


        $salesItems = SalesItem::with('sale')
            ->where('product_id', $product->id)
            ->whereHas('sale', function ($q) use ($customer, $startDate, $endDate, $depotId) {
                $q->where('customer_id', $customer->id)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        $returnItems = SalesReturnItem::with('salesReturn')
            ->where('product_id', $product->id)
            ->whereHas('salesReturn', function ($q) use ($customer, $startDate, $endDate, $depotId) {
                $q->where('customer_id', $customer->id)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();


        $rows = collect();

        foreach ($salesItems as $item) {
            $rows->push((object)[
                'type'       => 'Sale',
                'date'       => $item->sale->date,
                'invoice_no' => $item->sale->invoice_no,
                'quantity'   => $item->quantity,
                'unit_price' => $item->net_unit_price,
                'total'      => $item->total_price,
                'is_return'  => false,
            ]);
        }

        foreach ($returnItems as $item) {
            $netUnitPrice = ($item->quantity > 0) ? ($item->total_price / $item->quantity) : 0;
            $rows->push((object)[
                'type'       => 'Sales Return',
                'date'       => $item->salesReturn->date,
                'invoice_no' => $item->salesReturn->return_invoice_no,
                'quantity'   => -$item->quantity,
                'unit_price' => $netUnitPrice,
                'total'      => -$item->total_price,
                'is_return'  => true,
            ]);
        }

        $rows = $rows->sortBy('date')->values();

        $totalSaleQty   = $salesItems->sum('quantity');
        $totalSaleValue = $salesItems->sum('total_price');
        $totalReturnQty   = $returnItems->sum('quantity');
        $totalReturnValue = $returnItems->sum('total_price');
        $netQty  = $totalSaleQty - $totalReturnQty;
        $netValue = $totalSaleValue - $totalReturnValue;

        $bigUnit   = $product->big_unit_name ?? 'Carton';
        $smallUnit = $product->small_unit_name ?? 'Pcs';
        $pcsPerCarton = $product->pcs_per_carton ?? 1;

        return PdfGenerator::stream(
            'pdf.customer_product_performance',
            [
                'depot'          => $depot,
                'customer'       => $customer,
                'product'        => $product,
                'startDate'      => $startDate,
                'endDate'        => $endDate,
                'bigUnit'        => $bigUnit,
                'smallUnit'      => $smallUnit,
                'pcsPerCarton'   => $pcsPerCarton,
                'rows'           => $rows,
                'totalSaleQty'   => $totalSaleQty,
                'totalSaleValue' => $totalSaleValue,
                'totalReturnQty' => $totalReturnQty,
                'totalReturnValue' => $totalReturnValue,
                'netQty'         => $netQty,
                'netValue'       => $netValue,
            ],
            "customer_{$customer->id}_product_{$product->id}_performance.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $depot->name ?? 'Company',
            0.08
        );
    }


    public function supplierCustomerPerformanceReport(Request $request)
    {
        $request->validate([
            'supplier_id' => 'required|exists:suppliers,id',
            'customer_id' => 'required|exists:customers,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
            'depot_id'    => 'nullable|exists:depots,id',
        ]);

        $depotId = $this->getDepotId($request);
        $supplier = Supplier::where('depot_id', $depotId)->findOrFail($request->supplier_id);
        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        $depot    = Depot::find($depotId);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;

        $productIds = Product::where('supplier_id', $supplier->id)
            ->where('depot_id', $depotId)
            ->pluck('id');

        if ($productIds->isEmpty()) {
            return PdfGenerator::stream(
                'pdf.supplier_customer_performance_report',
                [
                    'supplier' => $supplier,
                    'customer' => $customer,
                    'rows' => collect(),
                    'startDate' => $startDate,
                    'endDate' => $endDate,
                    'totalSaleQty' => 0,
                    'totalSaleValue' => 0,
                    'totalReturnQty' => 0,
                    'totalReturnValue' => 0,
                    'netQty' => 0,
                    'netValue' => 0,
                    'depot' => $depot,
                ],
                "supplier_{$supplier->id}_customer_{$customer->id}_performance.pdf",
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
                $depot->name ?? 'Company',
                0.08
            );
        }

        $salesItems = SalesItem::with(['sale', 'product'])
            ->whereIn('product_id', $productIds)
            ->whereHas('sale', function ($q) use ($customer, $startDate, $endDate, $depotId) {
                $q->where('customer_id', $customer->id)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();


        $returnItems = SalesReturnItem::with(['salesReturn', 'product'])
            ->whereIn('product_id', $productIds)
            ->whereHas('salesReturn', function ($q) use ($customer, $startDate, $endDate, $depotId) {
                $q->where('customer_id', $customer->id)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        $rows = collect();

        foreach ($salesItems as $item) {
            $rows->push((object)[
                'date'            => $item->sale->date,
                'invoice_no'      => $item->sale->invoice_no,
                'product_name'    => $item->product->name,
                'small_unit_name' => $item->product->small_unit_name ?? 'Pcs',
                'quantity'        => $item->quantity,
                'unit_price'      => $item->net_unit_price,
                'total_price'     => $item->total_price,
                'type'            => 'Sale',
                'is_return'       => false,
            ]);
        }

        foreach ($returnItems as $item) {

            $netUnitPrice = ($item->quantity > 0) ? ($item->total_price / $item->quantity) : 0;
            $rows->push((object)[
                'date'            => $item->salesReturn->date,
                'invoice_no'      => $item->salesReturn->return_invoice_no,
                'product_name'    => $item->product->name,
                'small_unit_name' => $item->product->small_unit_name ?? 'Pcs',
                'quantity'        => $item->quantity,
                'unit_price'      => $netUnitPrice,
                'total_price'     => $item->total_price,
                'type'            => 'Return',
                'is_return'       => true,
            ]);
        }

        $rows = $rows->sortByDesc('date')->values();

        $totalSaleQty   = $salesItems->sum('quantity');
        $totalSaleValue = $salesItems->sum('total_price');
        $totalReturnQty   = $returnItems->sum('quantity');
        $totalReturnValue = $returnItems->sum('total_price');
        $netQty  = $totalSaleQty - $totalReturnQty;
        $netValue = $totalSaleValue - $totalReturnValue;

        return PdfGenerator::stream(
            'pdf.supplier_customer_performance_report',
            [
                'supplier' => $supplier,
                'customer' => $customer,
                'rows' => $rows,
                'startDate' => $startDate,
                'endDate' => $endDate,
                'totalSaleQty' => $totalSaleQty,
                'totalSaleValue' => $totalSaleValue,
                'totalReturnQty' => $totalReturnQty,
                'totalReturnValue' => $totalReturnValue,
                'netQty' => $netQty,
                'netValue' => $netValue,
                'depot' => $depot,
            ],
            "supplier_{$supplier->id}_customer_{$customer->id}_performance.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $depot->name ?? 'Company',
            0.08
        );
    }

    public function dateWiseSalesReport(Request $request)
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date'   => 'required|date|after_or_equal:start_date',
            'depot_id'   => 'nullable|exists:depots,id',
            'product_id' => 'nullable|exists:products,id',
        ]);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;
        $depotId   = $this->getDepotId($request);
        $productId = $request->product_id;

        $depot = Depot::find($depotId);

        $salesData = SalesItem::join('sales', 'sales_items.sale_id', '=', 'sales.id')
            ->join('products', 'sales_items.product_id', '=', 'products.id')
            ->whereBetween('sales.date', [$startDate, $endDate])
            ->when($depotId, fn($q) => $q->where('sales.depot_id', $depotId))
            ->when($productId, fn($q) => $q->where('sales_items.product_id', $productId))
            ->select(
                'products.id as product_id',
                'products.name as product_name',
                'products.code as product_code',
                'products.small_unit_name',
                DB::raw('SUM(sales_items.quantity) as total_quantity'),
                DB::raw('SUM(sales_items.total_price) as total_amount')
            )
            ->groupBy('products.id', 'products.name', 'products.code', 'products.small_unit_name')
            ->orderBy('products.name')
            ->get();

        $totalQuantity = $salesData->sum('total_quantity');
        $totalAmount   = $salesData->sum('total_amount');

        return PdfGenerator::stream(
            'pdf.date_wise_sales_report',
            [
                'depot'        => $depot,
                'startDate'    => $startDate,
                'endDate'      => $endDate,
                'salesData'    => $salesData,
                'totalQuantity' => $totalQuantity,
                'totalAmount'  => $totalAmount,
            ],
            "date_wise_sales_{$startDate}_to_{$endDate}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $depot->name ?? 'Company',
            0.08
        );
    }

    public function dateInvoiceWiseSalesReport(Request $request)
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date'   => 'required|date|after_or_equal:start_date',
            'depot_id'   => 'nullable|exists:depots,id',
            'product_id' => 'nullable|exists:products,id',
        ]);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;
        $depotId   = $this->getDepotId($request);
        $productId = $request->product_id;

        $user = auth()->user();
        if ($user && $user->role_id != 1 && $user->depot_id != $depotId) {
            abort(403, 'Access denied to this depot.');
        }

        $depot = Depot::find($depotId);

        $invoices = Sale::with(['customer:id,organization_name,owner_name,address'])
            ->whereBetween('date', [$startDate, $endDate])
            ->when($depotId, fn($q) => $q->where('depot_id', $depotId))
            ->orderBy('date', 'asc')
            ->orderBy('id', 'asc')
            ->get(['id', 'customer_id', 'invoice_no', 'date', 'total_amount']);

        $totalAmount = $invoices->sum('total_amount');

        return PdfGenerator::stream(
            'pdf.date_invoice_wise_sales_report',
            [
                'depot'       => $depot,
                'startDate'   => $startDate,
                'endDate'     => $endDate,
                'invoices'    => $invoices,
                'totalAmount' => $totalAmount,
            ],
            "date_invoice_wise_sales_{$startDate}_to_{$endDate}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $depot->name ?? 'Company',
            0.08
        );
    }


    public function customerProfitReport(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
            'depot_id'    => 'nullable|exists:depots,id',
        ]);

        $depotId = $this->getDepotId($request);
        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        $depot = Depot::find($depotId);
        $startDate = $request->start_date;
        $endDate = $request->end_date;
        $productId = $request->product_id;

        $salesProfit = SalesItem::join('sales', 'sales_items.sale_id', '=', 'sales.id')
            ->join('products', 'sales_items.product_id', '=', 'products.id')
            ->where('sales.customer_id', $customer->id)
            ->whereBetween('sales.date', [$startDate, $endDate])
            ->when($depotId, fn($q) => $q->where('sales.depot_id', $depotId))
            ->when($productId, fn($q) => $q->where('sales_items.product_id', $productId))
            ->select(
                'sales.id as sale_id',
                'sales.invoice_no',
                'sales.date',
                DB::raw('SUM(sales_items.total_price) as total_sale_amount'),
                DB::raw('SUM(sales_items.quantity * products.buy_price_small_unit) as total_cost'),
                DB::raw('SUM(sales_items.total_price) - SUM(sales_items.quantity * products.buy_price_small_unit) as profit')
            )
            ->groupBy('sales.id', 'sales.invoice_no', 'sales.date')
            ->orderBy('sales.date', 'desc')
            ->get();

        $totalSaleAmount = $salesProfit->sum('total_sale_amount');
        $totalCost       = $salesProfit->sum('total_cost');
        $totalProfit     = $salesProfit->sum('profit');

        return PdfGenerator::stream(
            'pdf.customer_profit_report',
            [
                'depot'           => $depot,
                'customer'        => $customer,
                'startDate'       => $startDate,
                'endDate'         => $endDate,
                'salesProfit'     => $salesProfit,
                'totalSaleAmount' => $totalSaleAmount,
                'totalCost'       => $totalCost,
                'totalProfit'     => $totalProfit,
            ],
            "customer_{$customer->id}_profit_{$startDate}_to_{$endDate}.pdf",
            'A4',
            'P',
            ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
            $depot->name ?? 'ERP SYSTEM',
            0.08
        );
    }
}
