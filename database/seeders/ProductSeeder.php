<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $depots = DB::table('depots')->get();

        foreach ($depots as $depot) {


            $supplier = DB::table('suppliers')
                ->where('depot_id', $depot->id)
                ->first();

            if (!$supplier) {
                continue;
            }

            for ($i = 1; $i <= 5; $i++) {
                DB::table('products')->insert([
                    'depot_id' => $depot->id,
                    'supplier_id' => $supplier->id,
                    'name' => $depot->name . ' Product ' . $i,
                    'code' => 'D' . $depot->id . 'P' . $i,
                    'pack_quantity' => 12,
                    'stock_quantity' => 100 * $i,
                    'buy_price' => 50 * $i,
                    'sale_price' => 65 * $i,
                    'pack_unit_name' => 'Carton',
                    'stock_unit_name' => 'Piece',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }
}
