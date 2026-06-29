<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\Depot;
use App\Models\Sale;
use App\Models\SalesItem;
use App\Models\SalesReturn;
use App\Models\SalesReturnItem;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class SalesReturnSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            // ১০টি Sales Return
            for ($r = 1; $r <= 10; $r++) {
                $sale = Sale::where('depot_id', $depot->id)->inRandomOrder()->first();
                if (!$sale) continue;

                $customer = $sale->customer;
                $date = $faker->dateTimeBetween($sale->date, '2026-06-30')->format('Y-m-d');

                $return = SalesReturn::create([
                    'depot_id' => $depot->id,
                    'customer_id' => $customer->id,
                    'return_invoice_no' => 'SR-' . strtoupper($faker->unique()->bothify('???-#####')),
                    'date' => $date,
                    'total_amount' => 0,
                    'note' => $faker->sentence,
                    'approved_by' => $faker->name,
                ]);

                $total = 0;
                $items = $sale->items()->inRandomOrder()->take(rand(20, 30))->get();
                foreach ($items as $item) {
                    $qty = $faker->numberBetween(1, $item->quantity);
                    $unitPrice = $item->net_unit_price;
                    $totalPrice = $qty * $unitPrice;
                    $total += $totalPrice;

                    SalesReturnItem::create([
                        'sales_return_id' => $return->id,
                        'sale_item_id' => $item->id,
                        'product_id' => $item->product_id,
                        'quantity' => $qty,
                        'unit_price' => $unitPrice,
                        'total_price' => $totalPrice,
                    ]);
                }

                $return->update(['total_amount' => $total]);
            }
        }
    }
}
