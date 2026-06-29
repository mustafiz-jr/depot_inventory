<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\CustomerLedger;
use App\Models\Depot;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class CustomerPaymentSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            $customers = Customer::where('depot_id', $depot->id)->get();
            foreach ($customers as $customer) {
                // Increase payments: 20–30 per customer
                for ($p = 1; $p <= rand(40, 50); $p++) {
                    $paymentDate = $faker->dateTimeBetween('2026-01-01', '2026-06-30')->format('Y-m-d');
                    $amount = $faker->randomFloat(2, 100, 5000);

                    $payment = CustomerPayment::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'transaction_type' => $faker->randomElement(['payment', 'adjustment']),
                        'payment_date' => $paymentDate,
                        'payment_method' => $faker->randomElement(['cash', 'bank', 'cheque']),
                        'amount' => $amount,
                        'approved_by' => null,
                        'note' => $faker->sentence,
                    ]);

                    CustomerLedger::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'type' => 'payment',
                        'reference_no' => 'CPL-' . $payment->id,
                        'payment_id' => $payment->id,
                        'date' => $paymentDate,
                        'debit' => 0,
                        'credit' => $amount,
                    ]);
                }
            }
        }
    }
}