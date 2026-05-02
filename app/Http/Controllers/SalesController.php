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
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;
use Spatie\LaravelPdf\Facades\Pdf;

class SalesController extends Controller
{
    public function salesCreate(Request $request)
    {
        $customerId = $request->customer_id;
        $depotId = Auth::user()->depot_id;

        $customer = Customer::findOrFail($customerId);

        $currentBalance = CustomerLedger::where('customer_id', $customerId)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->first()->balance ?? 0;

        $customer->current_balance = $currentBalance;

        $products = Product::where('depot_id', $depotId)
            ->where('stock_in_pcs', '>', 0)
            ->get();

        $users = User::where('depot_id', $depotId)->get(['id', 'name']);


        $datePart = date('ymd');
        $lastInvoice = Sale::where('invoice_no', 'like', $datePart . '%')
            ->orderBy('invoice_no', 'desc')
            ->first();

        $serialNumber = $lastInvoice ? (intval(substr($lastInvoice->invoice_no, 6)) + 1) : 1;
        $invoiceNo = $datePart . str_pad($serialNumber, 6, '0', STR_PAD_LEFT);
        // ---------------------------------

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
            'depot_id' => 'required',
            'customer_id' => 'required',
            'invoice_no' => 'required|unique:sales,invoice_no',
            'date' => 'required|date',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required',
            'items.*.piece_qty' => 'required|numeric',
            'items.*.piece_price' => 'required|numeric',
            'total_amount' => 'required|numeric',
        ]);

        try {
            return DB::transaction(function () use ($request) {


                $invoiceNo = $request->invoice_no;

                $sale = Sale::create([
                    'depot_id' => $request->depot_id,
                    'customer_id' => $request->customer_id,
                    'invoice_no' => $invoiceNo,
                    'date' => $request->date,
                    'subtotal_amount' => $request->subtotal_amount,
                    'discount_amount' => $request->discount_amount ?? 0,
                    'discount_percent' => $request->discount_percent ?? 0,
                    'total_amount' => $request->total_amount,
                    'paid_amount' => $request->paid_amount ?? 0,
                    'due_amount' => $request->total_amount - ($request->paid_amount ?? 0),
                    'note' => $request->note,
                ]);

                foreach ($request->items as $item) {
                    SalesItem::create([
                        'sale_id' => $sale->id,
                        'product_id' => $item['product_id'],
                        'quantity' => $item['piece_qty'],
                        'free_quantity' => $item['bonus_piece'] ?? 0,
                        'unit_price' => $item['piece_price'],
                        'discount_amount' => $item['discount_per_ctn'] ?? 0,
                        'net_unit_price' => $item['net_carton_price'],
                        'total_price' => $item['total'],
                    ]);

                    Product::where('id', $item['product_id'])
                        ->decrement('stock_in_pcs', ($item['piece_qty'] + ($item['bonus_piece'] ?? 0)));
                }

                $lastLedger = CustomerLedger::where('customer_id', $request->customer_id)->latest('id')->first();
                CustomerLedger::create([
                    'depot_id' => $request->depot_id,
                    'customer_id' => $request->customer_id,
                    'type' => 'Sale',
                    'debit' => $sale->total_amount,
                    'credit' => $sale->paid_amount,
                    'balance' => ($lastLedger ? $lastLedger->balance : 0) + $sale->due_amount,
                ]);

                return response()->json(
                    [
                        'status' => 'success',
                        'invoice_no' => $invoiceNo,
                        'sale_id' => $sale->id,
                    ],
                    201
                );
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function downloadPdf($invoice_no)
    {
        $sale = Sale::with(['customer', 'depot', 'items.product'])
            ->where('invoice_no', $invoice_no)
            ->firstOrFail();

        return Pdf::view('pdf.sales_invoice', ['sale' => $sale])
            ->name('Invoice-' . $sale->invoice_no . '.pdf')
            ->format('a4')
            ->inline();
    }


    public function returnCreate(Request $request)
    {
        $invoiceNo = $request->invoice_no;

        $sale = Sale::with(['customer', 'items.product'])
            ->where('invoice_no', $invoiceNo)
            ->first();

        if (!$sale) {
            return response()->json(['status' => 'error', 'message' => 'Invoice not found'], 404);
        }


        $currentBalance = CustomerLedger::where('customer_id', $sale->customer_id)
            ->latest('id')
            ->value('balance') ?? 0;

        $sale->customer->current_balance = $currentBalance;


        $today = date('dmy');


        $lastReturn = SalesReturn::where('return_invoice_no', 'like', '%' . $today)
            ->orderBy('id', 'desc')
            ->first();

        if ($lastReturn) {

            $lastSerial = (int) substr($lastReturn->return_invoice_no, 0, 4);
            $newSerial = str_pad($lastSerial + 1, 6, '0', STR_PAD_LEFT);
        } else {
            $newSerial = '0001';
        }

        $generatedReturnInvoice = $newSerial . $today;

        return response()->json([
            'status' => 'success',
            'data' => [
                'selected_customer' => $sale->customer,
                'sale_details' => $sale,
                'products' => $sale->items->map(function ($item) {
                    return [
                        'id' => $item->product_id,
                        'name' => $item->product->name,
                        'code' => $item->product->code,
                        'sale_item_id' => $item->id,
                        'sold_qty' => $item->quantity,
                        'sale_price' => $item->unit_price,
                        'pcs_per_carton' => $item->product->pcs_per_carton,
                    ];
                }),
                'return_invoice_no' => $generatedReturnInvoice,
                'users' => User::where('depot_id', $sale->depot_id)->get(['id', 'name'])
            ]
        ]);
    }



    public function returnInvoiceData($id)
    {

        $return = SalesReturn::with(['customer', 'depot', 'approvedBy'])
            ->findOrFail($id);


        $items = DB::table('sales_return_items')
            ->join('products', 'sales_return_items.product_id', '=', 'products.id')
            ->where('sales_return_id', $id)
            ->select('sales_return_items.*', 'products.name as product_name', 'products.code as product_code')
            ->get();


        $ledger = CustomerLedger::where('customer_id', $return->customer_id)
            ->where('type', 'Sales Return')
            ->where('invoice_no', $return->return_invoice_no)
            ->first();

        return response()->json([
            'status' => 'success',
            'data' => [
                'return' => $return,
                'items'  => $items,
                'ledger' => $ledger
            ]
        ]);
    }

    public function returnDownloadPdf($invoice_no)
    {
        $salesReturn = SalesReturn::with(['customer', 'depot'])
            ->where('return_invoice_no', $invoice_no)
            ->firstOrFail();

        $items = DB::table('sales_return_items')
            ->join('products', 'sales_return_items.product_id', '=', 'products.id')
            ->where('sales_return_id', $salesReturn->id)
            ->select('sales_return_items.*', 'products.name as product_name', 'products.code as product_code', 'products.small_unit_name', 'products.pcs_per_carton')
            ->get();

        $ledger = CustomerLedger::where('customer_id', $salesReturn->customer_id)
            ->where('reference_no', $invoice_no)
            ->first();

        return Pdf::view('pdf.sales_return_invoice', [
            'salesReturn' => $salesReturn,
            'items' => $items,
            'ledger' => $ledger
        ])
            ->name('Sales-Return-' . $salesReturn->return_invoice_no . '.pdf')
            ->format('a4')
            ->inline();
    }


    public function returnStore(Request $request)
    {

        $request->validate([
            'sale_id'     => 'required|exists:sales,id',
            'customer_id' => 'required|exists:customers,id',
            'date'        => 'required|date',
            'items'       => 'required|array|min:1',
            'items.*.sale_item_id' => 'required|exists:sales_items,id',
            'items.*.product_id'   => 'required|exists:products,id',
            'items.*.return_qty'   => 'required|numeric|min:1',
        ]);

        DB::beginTransaction();

        try {
            $depotId = auth()->user()->depot_id;


            $datePart = date('ymd');
            $lastReturn = SalesReturn::where('return_invoice_no', 'like', 'SR' . $datePart . '%')
                ->orderBy('id', 'desc')
                ->first();
            $serialNumber = $lastReturn ? (intval(substr($lastReturn->return_invoice_no, -3)) + 1) : 1;
            $returnInvoiceNo = 'SR' . $datePart . str_pad($serialNumber, 6, '0', STR_PAD_LEFT);


            $salesReturn = SalesReturn::create([
                'sale_id'           => $request->sale_id,
                'depot_id'          => $depotId,
                'customer_id'       => $request->customer_id,
                'return_invoice_no' => $returnInvoiceNo,
                'date'              => $request->date,
                'total_amount'      => 0,
                'note'              => $request->note,
                'approved_by'       => auth()->user()->name,
            ]);

            $totalReturnAmount = 0;

            foreach ($request->items as $item) {


                $alreadyReturnedQty = DB::table('sales_return_items')
                    ->where('sale_item_id', $item['sale_item_id'])
                    ->sum('quantity');


                $soldItem = DB::table('sales_items')
                    ->where('id', $item['sale_item_id'])
                    ->first();

                $availableToReturn = $soldItem->quantity - $alreadyReturnedQty;


                if ($item['return_qty'] > $availableToReturn) {
                    throw new \Exception("Product ID {$item['product_id']} er jonno matro {$availableToReturn} pcs return kora baki ache.");
                }




                $itemTotal = $item['return_qty'] * $soldItem->unit_price;
                $totalReturnAmount += $itemTotal;

                DB::table('sales_return_items')->insert([
                    'sales_return_id' => $salesReturn->id,
                    'sale_item_id'    => $item['sale_item_id'],
                    'product_id'      => $item['product_id'],
                    'quantity'        => $item['return_qty'],
                    'unit_price'      => $soldItem->unit_price,
                    'total_price'     => $itemTotal,
                    'created_at'      => now(),
                    'updated_at'      => now(),
                ]);


                DB::table('products')
                    ->where('id', $item['product_id'])
                    ->increment('stock_in_pcs', $item['return_qty']);
            }


            $salesReturn->update(['total_amount' => $totalReturnAmount]);


            $previousBalance = DB::table('customer_ledgers')
                ->where('customer_id', $request->customer_id)
                ->orderBy('id', 'desc')
                ->value('balance') ?? 0;

            DB::table('customer_ledgers')->insert([
                'depot_id'     => $depotId,
                'customer_id'  => $request->customer_id,
                'type'         => 'Sales Return',
                'reference_no' => $returnInvoiceNo,
                'date'         => $request->date,
                'debit'        => 0,
                'credit'       => $totalReturnAmount,
                'balance'      => $previousBalance - $totalReturnAmount,
                'created_at'   => now(),
                'updated_at'   => now(),
            ]);

            DB::commit();

            return response()->json([
                'status'  => 'success',
                'message' => 'Sales return processed successfully!',
                'invoice' => $returnInvoiceNo
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'status'  => 'error',
                'message' => $e->getMessage()
            ], 422);
        }
    }
}
