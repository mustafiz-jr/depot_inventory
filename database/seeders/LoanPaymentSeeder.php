<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Loan;
use App\Models\LoanPayment;
use App\Models\LoanLedger;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class LoanPaymentSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            $loans = Loan::where('depot_id', $depot->id)->get();
            foreach ($loans as $loan) {
                // Increase payments: 20–30 per loan
                for ($p = 1; $p <= rand(40, 50); $p++) {
                    $paymentDate = $faker->dateTimeBetween('2026-01-01', '2026-06-30')->format('Y-m-d');
                    $principalPaid = $faker->randomFloat(2, 100, 1000);
                    $interestPaid = $faker->randomFloat(2, 10, 200);
                    $totalAmount = $principalPaid + $interestPaid;

                    $payment = LoanPayment::create([
                        'loan_id' => $loan->id,
                        'depot_id' => $depot->id,
                        'amount' => $totalAmount,
                        'principal_paid' => $principalPaid,
                        'interest_paid' => $interestPaid,
                        'paid_at' => $paymentDate,
                        'payment_method' => $faker->randomElement(['cash', 'bank']),
                        'note' => $faker->sentence,
                    ]);

                    LoanLedger::create([
                        'loan_id' => $loan->id,
                        'depot_id' => $depot->id,
                        'payment_id' => $payment->id,
                        'reference_no' => 'LPL-' . $payment->id,
                        'date' => $paymentDate,
                        'debit' => 0,
                        'credit' => $totalAmount,
                    ]);
                }
            }
        }
    }
}