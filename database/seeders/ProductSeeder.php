<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Product;
use App\Models\Supplier;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class ProductSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();

        $depots = Depot::all();

        foreach ($depots as $depot) {
            for ($i = 1; $i <= 145; $i++) {
                $supplier = Supplier::where('depot_id', $depot->id)->inRandomOrder()->first();

                Product::create([
                    'depot_id' => $depot->id,
                    'supplier_id' => $supplier ? $supplier->id : null,
                    'name' => $faker->word . ' ' . $faker->randomElement(['Rice', 'Oil', 'Sugar', 'Salt', 'Soap', 'Detergent', 'Cement', 'Steel', 'Paint']),
                    'code' => strtoupper($faker->unique()->bothify('???-####')),
                    'pcs_per_carton' => $faker->numberBetween(1, 50),
                    'stock_in_pcs' => $faker->numberBetween(100, 5000),
                    'low_stock_level' => $faker->numberBetween(10, 100),
                    'buy_price_big_unit' => $faker->randomFloat(2, 100, 1000),
                    'sale_price_big_unit' => $faker->randomFloat(2, 150, 1200),
                    'buy_price_small_unit' => $faker->randomFloat(2, 5, 50),
                    'sale_price_small_unit' => $faker->randomFloat(2, 8, 70),
                    'big_unit_name' => 'Carton',
                    'small_unit_name' => 'Pcs',
                ]);
            }
        }
    }
}
