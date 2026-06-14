<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Supplier;
use App\Models\Product;

class ProductSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        // Possible pieces per carton values
        $pcsPerCartonOptions = [6, 12, 24, 48, 60, 72, 144];

        foreach ($depots as $depot) {
            // Get all suppliers for this depot
            $suppliers = Supplier::where('depot_id', $depot->id)->get();

            if ($suppliers->isEmpty()) {
                $this->command->warn("No suppliers found for depot ID {$depot->id}. Skipping.");
                continue;
            }

            foreach ($suppliers as $supplier) {
                // Generate supplier code: first 3 letters of company name, uppercase, no spaces
                $supplierCode = strtoupper(substr(preg_replace('/\s+/', '', $supplier->company_name), 0, 3));
                $depotIdPadded = str_pad($depot->id, 2, '0', STR_PAD_LEFT);
                $prefix = $supplierCode . '_' . $depotIdPadded . '_';

                // Find max serial for this prefix
                $lastProduct = Product::where('code', 'LIKE', $prefix . '%')
                    ->orderBy('id', 'desc')
                    ->first();

                if ($lastProduct) {
                    $parts = explode('_', $lastProduct->code);
                    $lastSerial = (int) end($parts);
                    $serial = $lastSerial + 1;
                } else {
                    $serial = 1;
                }

                // Create 10 products for this supplier
                for ($i = 1; $i <= 10; $i++) {
                    // Randomly pick pieces per carton
                    $pcsPerCarton = $pcsPerCartonOptions[array_rand($pcsPerCartonOptions)];

                    // Buy price per carton (between 500 and 1000)
                    $buyPriceBigUnit = rand(500, 1000);

                    // Calculate per‑piece values
                    $buyPriceSmallUnit = $buyPriceBigUnit / $pcsPerCarton;
                    $salePriceSmallUnit = $buyPriceSmallUnit + 2;
                    $salePriceBigUnit = $salePriceSmallUnit * $pcsPerCarton;


                    $productName = "Product {$supplier->company_name} " . chr(64 + $i);


                    $productCode = $prefix . str_pad($serial, 5, '0', STR_PAD_LEFT);
                    $serial++;

                    Product::create([
                        'depot_id'              => $depot->id,
                        'supplier_id'           => $supplier->id,
                        'name'                  => $productName,
                        'code'                  => $productCode,
                        'pcs_per_carton'        => $pcsPerCarton,
                        'stock_in_pcs'          => 0,
                        'low_stock_level'       => rand(10, 50),
                        'buy_price_big_unit'    => $buyPriceBigUnit,
                        'sale_price_big_unit'   => $salePriceBigUnit,
                        'buy_price_small_unit'  => round($buyPriceSmallUnit, 2),
                        'sale_price_small_unit' => round($salePriceSmallUnit, 2),
                        'big_unit_name'         => 'Carton',
                        'small_unit_name'       => 'Pcs',
                    ]);
                }
            }
        }

        $this->command->info('Products seeded successfully.');
    }
}
