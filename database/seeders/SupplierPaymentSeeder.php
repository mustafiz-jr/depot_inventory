<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Supplier;
use App\Models\SupplierPayment;
use App\Models\SupplierLedger;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class SupplierPaymentSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            $suppliers = Supplier::where('depot_id', $depot->id)->get();
            foreach ($suppliers as $supplier) {
                // Increase payments: 20–30 per supplier
                for ($p = 1; $p <= rand(40, 50); $p++) {
                    $paymentDate = $faker->dateTimeBetween('2026-01-01', '2026-06-30')->format('Y-m-d');
                    $amount = $faker->randomFloat(2, 100, 5000);

                    $payment = SupplierPayment::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'transaction_type' => $faker->randomElement(['payment', 'adjustment']),
                        'payment_date' => $paymentDate,
                        'payment_method' => $faker->randomElement(['cash', 'bank', 'cheque']),
                        'amount' => $amount,
                        'approved_by' => $faker->name,
                        'approved_at' => $paymentDate,
                        'note' => $faker->sentence,
                    ]);

                    SupplierLedger::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'type' => 'payment',
                        'reference_no' => $payment->id . '-SPL',
                        'payment_id' => $payment->id,
                        'date' => $paymentDate,
                        'debit' => $amount,
                        'credit' => 0,
                    ]);
                }
            }
        }
    }
}
