<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $bdFoodItems = [
            ['name' => 'Mango Fruit Drink 250ml', 'pcs_per_carton' => 24, 'base_price' => 600],
            ['name' => 'Tomato Ketchup 340g', 'pcs_per_carton' => 12, 'base_price' => 1440],
            ['name' => 'Mixed Fruit Jam 500g', 'pcs_per_carton' => 12, 'base_price' => 1800],
            ['name' => 'Mango Pickle 400g', 'pcs_per_carton' => 12, 'base_price' => 1500],
            ['name' => 'Turmeric Powder 200g', 'pcs_per_carton' => 50, 'base_price' => 2500],
        ];


        $depot = DB::table('depots')->first();

        if ($depot) {

            $supplier = DB::table('suppliers')->where('depot_id', $depot->id)->first();

            if ($supplier) {

                for ($i = 1; $i <= 50; $i++) {


                    $itemIndex = ($i - 1) % count($bdFoodItems);
                    $item = $bdFoodItems[$itemIndex];

                    $pcsPerCarton = $item['pcs_per_carton'];
                    $buyPriceBig = $item['base_price'] + rand(100, 300);
                    $buyPriceSmall = $buyPriceBig / $pcsPerCarton;

                    $salePriceBig = $buyPriceBig + 150;
                    $salePriceSmall = $salePriceBig / $pcsPerCarton;

                    $productCode = 'BD-' . $depot->id . $supplier->id . $i . strtoupper(Str::random(3));

                    DB::table('products')->insert([
                        'depot_id'              => $depot->id,
                        'supplier_id'           => $supplier->id,
                        'name'                  => "BD Food " . $item['name'] . " - " . $i,
                        'code'                  => $productCode,
                        'big_unit_name'         => 'Carton',
                        'small_unit_name'       => 'Pcs',
                        'pcs_per_carton'        => $pcsPerCarton,
                        'stock_in_pcs'          => 0,
                        'buy_price_big_unit'    => $buyPriceBig,
                        'buy_price_small_unit'  => round($buyPriceSmall, 2),
                        'sale_price_big_unit'   => $salePriceBig,
                        'sale_price_small_unit' => round($salePriceSmall, 2),
                        'created_at'            => now(),
                        'updated_at'            => now(),
                    ]);
                }
            }
        }
    }
}
