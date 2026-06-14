<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\CustomerLedger;
use Faker\Factory as Faker;

class CustomerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $faker = Faker::create();

        // Get all depots (assuming they already exist from UserSeeder)
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        // Amount options (exact thousands)
        $amountOptions = [50000, 60000, 70000, 75000, 80000, 90000, 100000];

        // Global counter for reference number (6-digit sequential)
        $globalCounter = 1;

        foreach ($depots as $depot) {
            // Create 5 customers for this depot
            for ($c = 1; $c <= 5; $c++) {
                $customer = Customer::create([
                    'depot_id'          => $depot->id,
                    'organization_name' => "Customer {$depot->id}_{$c}",
                    'owner_name'        => $faker->name,
                    'phone'             => $faker->phoneNumber,
                    'email'             => $faker->optional()->email,
                    'address'           => $faker->address,
                ]);

                // Generate 10 payments for this customer
                // Start from 2026-01-01 and add 5 days each time
                $paymentDate = \Carbon\Carbon::create(2026, 1, 1);

                for ($p = 1; $p <= 10; $p++) {
                    // Pick a random amount from the predefined list
                    $amount = $amountOptions[array_rand($amountOptions)];

                    // Create the payment record
                    $payment = CustomerPayment::create([
                        'depot_id'         => $depot->id,
                        'customer_id'      => $customer->id,
                        'transaction_type' => 'payment',
                        'payment_date'     => $paymentDate->toDateString(),
                        'payment_method'   => 'cash',
                        'amount'           => $amount,
                        'approved_by'      => null,
                        'approved_at'      => null,
                        'note'             => "Auto-generated payment #{$p}",
                    ]);

                    // Build reference number: ddmmyy + 6-digit counter
                    $day   = $paymentDate->format('d');
                    $month = $paymentDate->format('m');
                    $year  = $paymentDate->format('y');
                    $referenceNo = sprintf('%02s%02s%02s%06d', $day, $month, $year, $globalCounter);
                    $globalCounter++;

                    // Create corresponding ledger entry
                    CustomerLedger::create([
                        'depot_id'     => $depot->id,
                        'customer_id'  => $customer->id,
                        'type'         => 'payment',
                        'reference_no' => $referenceNo,
                        'payment_id'   => $payment->id,
                        'date'         => $paymentDate->toDateString(),
                        'debit'        => 0,
                        'credit'       => $amount,
                    ]);

                    // Increase date by 5 days for next payment
                    $paymentDate->addDays(5);
                }
            }
        }

        $this->command->info('Customers and payments seeded successfully.');
    }
}
