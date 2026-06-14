<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Supplier;
use App\Models\SupplierPayment;
use App\Models\SupplierLedger;
use Faker\Factory as Faker;

class SupplierSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $faker = Faker::create();

        // Get all depots (must already exist from UserSeeder)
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
            // Create 5 suppliers for this depot
            for ($s = 1; $s <= 5; $s++) {
                $supplier = Supplier::create([
                    'depot_id'     => $depot->id,
                    'company_name' => "Supplier {$depot->id}_{$s}",
                    'agent_name'   => $faker->name,
                    'email'        => $faker->optional()->email,
                    'phone'        => $faker->phoneNumber,
                    'address'      => $faker->address,
                ]);

                // Generate 10 payments for this supplier
                $paymentDate = \Carbon\Carbon::create(2026, 1, 1);

                for ($p = 1; $p <= 10; $p++) {
                    $amount = $amountOptions[array_rand($amountOptions)];

                    // Create payment record
                    $payment = SupplierPayment::create([
                        'depot_id'         => $depot->id,
                        'supplier_id'      => $supplier->id,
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

                    // Create ledger entry (payment → credit, because paying supplier reduces liability)
                    SupplierLedger::create([
                        'depot_id'     => $depot->id,
                        'supplier_id'  => $supplier->id,
                        'type'         => 'payment',
                        'reference_no' => $referenceNo,
                        'payment_id'   => $payment->id,
                        'debit'        => 0,
                        'credit'       => $amount,
                    ]);

                    // Next payment after 5 days
                    $paymentDate->addDays(5);
                }
            }
        }

        $this->command->info('Suppliers and payments seeded successfully.');
    }
}
