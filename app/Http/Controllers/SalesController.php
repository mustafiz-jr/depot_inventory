<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use App\Models\Sale;
use App\Models\CustomerLedger;
use App\Models\SalesItem;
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
        $invoiceNo = $datePart . str_pad($serialNumber, 4, '0', STR_PAD_LEFT);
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

                return response()->json(['status' => 'success', 'invoice_no' => $invoiceNo], 201);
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
}
