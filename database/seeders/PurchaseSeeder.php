<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Supplier;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class PurchaseSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            // Increase number of purchases to 30 per depot
            for ($p = 1; $p <= 30; $p++) {
                $supplier = Supplier::where('depot_id', $depot->id)->inRandomOrder()->first();
                if (!$supplier) continue;

                $date = $faker->dateTimeBetween('2026-01-01', '2026-06-30')->format('Y-m-d');

                $purchase = Purchase::create([
                    'depot_id' => $depot->id,
                    'supplier_id' => $supplier->id,
                    'invoice_no' => 'PUR-' . strtoupper($faker->unique()->bothify('???-#####')),
                    'date' => $date,
                    'subtotal_amount' => 0,
                    'discount_percent' => $faker->randomFloat(2, 0, 10),
                    'discount_amount' => 0,
                    'total_amount' => 0,
                    'paid_amount' => 0,
                    'due_amount' => 0,
                    'note' => $faker->sentence,
                    'approved_by' => $faker->name,
                ]);

                $subtotal = 0;
                $productCount = Product::where('depot_id', $depot->id)->count();
                if ($productCount == 0) continue;

                // Increase items per purchase: now 20–40 items
                for ($i = 1; $i <= rand(50, 60); $i++) {
                    $product = Product::where('depot_id', $depot->id)->inRandomOrder()->first();
                    if (!$product) continue;

                    $qty = $faker->numberBetween(1, 20);
                    $unitPrice = $product->buy_price_small_unit + $faker->randomFloat(2, -5, 10);
                    if ($unitPrice < 0) $unitPrice = 10;
                    $netUnitPrice = $unitPrice - $faker->randomFloat(2, 0, 2);
                    if ($netUnitPrice < 0) $netUnitPrice = $unitPrice;

                    $totalPrice = $qty * $netUnitPrice;
                    $subtotal += $totalPrice;

                    PurchaseItem::create([
                        'purchase_id' => $purchase->id,
                        'product_id' => $product->id,
                        'quantity' => $qty,
                        'free_quantity' => $faker->numberBetween(0, 2),
                        'unit_price' => $unitPrice,
                        'discount_amount' => 0,
                        'net_unit_price' => $netUnitPrice,
                        'total_price' => $totalPrice,
                    ]);
                }

                $discountAmount = $subtotal * ($purchase->discount_percent / 100);
                $totalAmount = $subtotal - $discountAmount;
                $paidAmount = $faker->randomFloat(2, 0, $totalAmount);
                $dueAmount = $totalAmount - $paidAmount;

                $purchase->update([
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
