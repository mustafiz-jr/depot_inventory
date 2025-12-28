<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Shob Depot gulo niye asha hochche
        $depots = DB::table('depots')->get();

        foreach ($depots as $depot) {


            $suppliers = DB::table('suppliers')
                ->where('depot_id', $depot->id)
                ->get();

            foreach ($suppliers as $supplier) {


                for ($i = 1; $i <= 5; $i++) {

                    $big_qty = 12;
                    $buy_price_big = rand(500, 2000);
                    $buy_price_small = $buy_price_big / $big_qty;

                    DB::table('products')->insert([
                        'depot_id'              => $depot->id,
                        'supplier_id'           => $supplier->id,
                        'name'                  => "Product " . $i . " (" . $supplier->company_name . ")",
                        'code'                  => strtoupper(Str::random(8)),

                        // Unit Names
                        'big_unit_name'         => 'Box',
                        'small_unit_name'       => 'Pcs',

                        'big_unit_quantity'     => $big_qty,
                        'big_unit_stock'        => rand(10, 50),
                        'small_unit_stock'      => rand(100, 500),
                        'small_unit_quantity'   => $big_qty,


                        'buy_price_big_unit'    => $buy_price_big,
                        'buy_price_small_unit'  => number_format($buy_price_small, 2, '.', ''),
                        'sale_price_big_unit'   => $buy_price_big + 200,
                        'sale_price_small_unit' => number_format($buy_price_small + 5, 2, '.', ''),

                        'created_at'            => now(),
                        'updated_at'            => now(),
                    ]);
                }
            }
        }
    }
}
