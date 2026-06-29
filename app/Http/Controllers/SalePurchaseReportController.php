<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\Depot;
use App\Models\Product;
use App\Models\SalesItem;
use App\Models\SalesReturnItem;
use App\Models\Supplier;
use Illuminate\Support\Facades\DB;
use Spatie\LaravelPdf\Facades\Pdf;

class SalePurchaseReportController extends Controller
{

    private function getDepotId(Request $request): int
    {
        return $request->get('depot_id')
            ?? session('depot_id')
            ?? (auth()->user()->depot_id ?? 1);
    }

    /**
     * Report: Customer + Product performance (sales & returns)
     */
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

        // Sales items
        $salesItems = SalesItem::with('sale')
            ->where('product_id', $product->id)
            ->whereHas('sale', function ($q) use ($customer, $startDate, $endDate) {
                $q->where('customer_id', $customer->id)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        // Return items
        $returnItems = SalesReturnItem::with('salesReturn')
            ->where('product_id', $product->id)
            ->whereHas('salesReturn', function ($q) use ($customer, $startDate, $endDate) {
                $q->where('customer_id', $customer->id)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        // Build rows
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
            $rows->push((object)[
                'type'       => 'Sales Return',
                'date'       => $item->salesReturn->date,
                'invoice_no' => $item->salesReturn->return_invoice_no,
                'quantity'   => -$item->quantity,
                'unit_price' => $item->unit_price,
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

        return Pdf::view('pdf.customer_product_performance', [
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
        ])
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
        ->format('A4')->name("customer_{$customer->id}_product_{$product->id}_performance.pdf");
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
        $supplier = Supplier::findOrFail($request->supplier_id);
        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        $depot    = Depot::find($depotId);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;

        // Get all product IDs belonging to this supplier
        $productIds = Product::where('supplier_id', $supplier->id)
            ->when($depotId, fn($q) => $q->where('depot_id', $depotId))
            ->pluck('id');

        if ($productIds->isEmpty()) {
            // No products from this supplier – return empty report
            return Pdf::view('pdf.supplier_customer_performance_report', [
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
            ])
             ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->format('A4')->name("supplier_{$supplier->id}_customer_{$customer->id}_performance.pdf");
        }

        // Sales items (with product & sale)
        $salesItems = SalesItem::with(['sale', 'product'])
            ->whereIn('product_id', $productIds)
            ->whereHas('sale', function ($q) use ($customer, $startDate, $endDate) {
                $q->where('customer_id', $customer->id)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        // Return items (with salesReturn & product)
        $returnItems = SalesReturnItem::with(['salesReturn', 'product'])
            ->whereIn('product_id', $productIds)
            ->whereHas('salesReturn', function ($q) use ($customer, $startDate, $endDate) {
                $q->where('customer_id', $customer->id)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        // Build rows collection
        $rows = collect();

        foreach ($salesItems as $item) {
            $rows->push((object)[
                'date'            => $item->sale->date,
                'invoice_no'      => $item->sale->invoice_no,
                'product_name'    => $item->product->name,
                'small_unit_name' => $item->product->small_unit_name ?? 'Pcs',
                'quantity'        => $item->quantity,
                'unit_price'      => $item->unit_price,
                'total_price'     => $item->total_price,
                'type'            => 'Sale',
                'is_return'       => false,
            ]);
        }

        foreach ($returnItems as $item) {
            $rows->push((object)[
                'date'            => $item->salesReturn->date,
                'invoice_no'      => $item->salesReturn->return_invoice_no,
                'product_name'    => $item->product->name,
                'small_unit_name' => $item->product->small_unit_name ?? 'Pcs',
                'quantity'        => $item->quantity,
                'unit_price'      => $item->unit_price,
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

        return Pdf::view('pdf.supplier_customer_performance_report', [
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
        ])
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
        ->format('A4')->name("supplier_{$supplier->id}_customer_{$customer->id}_performance.pdf");
    }

    public function dateWiseSalesReport(Request $request)
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date'   => 'required|date|after_or_equal:start_date',
            'depot_id'   => 'nullable|exists:depots,id',
        ]);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;
        $depotId   = $request->depot_id ?? session('depot_id') ?? auth()->user()->depot_id ?? 1;

        $depot = Depot::find($depotId);


        $salesData = SalesItem::join('sales', 'sales_items.sale_id', '=', 'sales.id')
            ->join('products', 'sales_items.product_id', '=', 'products.id')
            ->whereBetween('sales.date', [$startDate, $endDate])
            ->when($depotId, fn($q) => $q->where('sales.depot_id', $depotId))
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

        $pdf = Pdf::view('pdf.date_wise_sales_report', [
            'depot'        => $depot,
            'startDate'    => $startDate,
            'endDate'      => $endDate,
            'salesData'    => $salesData,
            'totalQuantity' => $totalQuantity,
            'totalAmount'  => $totalAmount,
        ])
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
        ->format('A4')->name("date_wise_sales_{$startDate}_to_{$endDate}.pdf");

        return $pdf;
    }


    public function customerProfitReport(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
            'depot_id'    => 'nullable|exists:depots,id',
        ]);

        $depotId = $request->depot_id ?? session('depot_id') ?? auth()->user()->depot_id ?? 1;
        $customer = Customer::where('depot_id', $depotId)->findOrFail($request->customer_id);
        $depot = Depot::find($depotId);
        $startDate = $request->start_date;
        $endDate = $request->end_date;


        $salesProfit = SalesItem::join('sales', 'sales_items.sale_id', '=', 'sales.id')
            ->join('products', 'sales_items.product_id', '=', 'products.id')
            ->where('sales.customer_id', $customer->id)
            ->whereBetween('sales.date', [$startDate, $endDate])
            ->when($depotId, fn($q) => $q->where('sales.depot_id', $depotId))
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

        $pdf = Pdf::view('pdf.customer_profit_report', [
            'depot'           => $depot,
            'customer'        => $customer,
            'startDate'       => $startDate,
            'endDate'         => $endDate,
            'salesProfit'     => $salesProfit,
            'totalSaleAmount' => $totalSaleAmount,
            'totalCost'       => $totalCost,
            'totalProfit'     => $totalProfit,
        ])
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
        ->format('A4')->name("customer_{$customer->id}_profit_{$startDate}_to_{$endDate}.pdf");

        return $pdf;
    }
}
