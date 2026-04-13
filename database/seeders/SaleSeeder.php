<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Sale;
use App\Models\SalesItem;
use App\Models\CustomerLedger;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class SaleSeeder extends Seeder
{
    public function run(): void
    {

        $datePart = "260412";
        $saleDate = "2026-04-12";


        for ($i = 1; $i <= 5; $i++) {


            $invoiceNo = $datePart . str_pad($i, 4, '0', STR_PAD_LEFT);

            DB::transaction(function () use ($i, $invoiceNo, $saleDate) {


                $sale = Sale::create([
                    'depot_id'         => $i,
                    'customer_id'      => 1,
                    'invoice_no'       => $invoiceNo,
                    'date'             => $saleDate,
                    'subtotal_amount'  => 5500.00,
                    'discount_percent' => 5.00,
                    'discount_amount'  => 275.00,
                    'total_amount'     => 5225.00,
                    'paid_amount'      => 3000.00,
                    'due_amount'       => 2225.00,
                    'note'             => "Regular monthly order for Depot " . $i,
                ]);

                SalesItem::create([
                    'sale_id'          => $sale->id,
                    'product_id'       => 1,
                    'quantity'         => 10.00,
                    'free_quantity'    => 1.00,
                    'unit_price'       => 550.00,
                    'discount_amount'  => 0.00,
                    'net_unit_price'   => 550.00,
                    'total_price'      => 5500.00,
                ]);


                Product::where('id', 1)->decrement('stock_in_pcs', 11);

                $lastLedger = CustomerLedger::where('customer_id', 1)->latest('id')->first();
                $previousBalance = $lastLedger ? $lastLedger->balance : 0;

                CustomerLedger::create([
                    'depot_id'    => $i,
                    'customer_id' => 1,
                    'type'        => 'Sale',
                    'reference_no'  => $invoiceNo,
                    'date'        => $saleDate,
                    'debit'       => 5225.00,
                    'credit'      => 3000.00,
                    'balance'     => $previousBalance + 2225.00,
                ]);
            });
        }
    }
}
