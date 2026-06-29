<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\Depot;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SalesItem;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class SaleSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            for ($s = 1; $s <= 50; $s++) {
                $customer = Customer::where('depot_id', $depot->id)->inRandomOrder()->first();
                if (!$customer) continue;

                $date = $faker->dateTimeBetween('2026-01-01', '2026-06-30')->format('Y-m-d');

                $sale = Sale::create([
                    'depot_id' => $depot->id,
                    'customer_id' => $customer->id,
                    'invoice_no' => 'SAL-' . strtoupper($faker->unique()->bothify('???-#####')),
                    'date' => $date,
                    'subtotal_amount' => 0,
                    'discount_percent' => $faker->randomFloat(2, 0, 10),
                    'discount_amount' => 0,
                    'total_amount' => 0,
                    'paid_amount' => 0,
                    'due_amount' => 0,
                    'note' => $faker->sentence,
                ]);

                $subtotal = 0;
                $productCount = Product::where('depot_id', $depot->id)->count();
                if ($productCount == 0) continue;

                for ($i = 1; $i <= rand(40, 60); $i++) {
                    $product = Product::where('depot_id', $depot->id)->inRandomOrder()->first();
                    if (!$product) continue;

                    $qty = $faker->numberBetween(1, 15);
                    $unitPrice = $product->sale_price_small_unit + $faker->randomFloat(2, -3, 10);
                    if ($unitPrice < 0) $unitPrice = 10;
                    $netUnitPrice = $unitPrice - $faker->randomFloat(2, 0, 2);
                    if ($netUnitPrice < 0) $netUnitPrice = $unitPrice;

                    $totalPrice = $qty * $netUnitPrice;
                    $subtotal += $totalPrice;

                    SalesItem::create([
                        'sale_id' => $sale->id,
                        'product_id' => $product->id,
                        'quantity' => $qty,
                        'free_quantity' => $faker->numberBetween(0, 1),
                        'unit_price' => $unitPrice,
                        'discount_percent' => $faker->randomFloat(2, 0, 5),
                        'discount_amount' => 0,
                        'net_unit_price' => $netUnitPrice,
                        'total_price' => $totalPrice,
                    ]);
                }

                $discountAmount = $subtotal * ($sale->discount_percent / 100);
                $totalAmount = $subtotal - $discountAmount;
                $paidAmount = $faker->randomFloat(2, 0, $totalAmount);
                $dueAmount = $totalAmount - $paidAmount;

                $sale->update([
                    'subtotal_amount' => $subtotal,
                    'discount_amount' => $discountAmount,
                    'total_amount' => $totalAmount,
                    'paid_amount' => $paidAmount,
                    'due_amount' => $dueAmount,
                ]);
            }
        }
    }
}
