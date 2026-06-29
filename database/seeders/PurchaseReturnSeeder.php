<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\PurchaseReturnItem;
use App\Models\Supplier;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class PurchaseReturnSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            // ১০টি Purchase Return
            for ($r = 1; $r <= 10; $r++) {
                $purchase = Purchase::where('depot_id', $depot->id)->inRandomOrder()->first();
                if (!$purchase) continue;

                $supplier = $purchase->supplier;
                $date = $faker->dateTimeBetween($purchase->date, '2026-06-30')->format('Y-m-d');

                $return = PurchaseReturn::create([
                    'depot_id' => $depot->id,
                    'supplier_id' => $supplier->id,
                    'return_invoice_no' => 'PR-' . strtoupper($faker->unique()->bothify('???-#####')),
                    'date' => $date,
                    'total_amount' => 0,
                    'returned_by' => $faker->name,
                    'note' => $faker->sentence,
                ]);

                $total = 0;
                $items = $purchase->items()->inRandomOrder()->take(rand(30, 40))->get();
                foreach ($items as $item) {
                    $qty = $faker->numberBetween(1, $item->quantity);
                    $unitPrice = $item->net_unit_price;
                    $totalPrice = $qty * $unitPrice;
                    $total += $totalPrice;

                    PurchaseReturnItem::create([
                        'purchase_return_id' => $return->id,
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