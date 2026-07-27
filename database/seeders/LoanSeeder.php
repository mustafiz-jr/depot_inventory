<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Loan;
use Carbon\Carbon;

class LoanSeeder extends Seeder
{
    public function run(): void
    {
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        foreach ($depots as $depot) {
            // 2 Bank Loans
            for ($i = 1; $i <= 2; $i++) {
                $principal = rand(500000, 2000000);
                $annualRate = 24;
                $durationYears = 2;
                $durationValue = 24;
                $durationUnit = 'months';
                $startDate = Carbon::create(2026, 1, 1);
                $endDate = $startDate->copy()->addYears(2);

                Loan::create([
                    'depot_id'           => $depot->id,
                    'lender_name'        => "Bank {$depot->id}_" . ($i == 1 ? 'A' : 'B'),
                    'lender_phone'       => "bank{$i}@example.com",
                    'principal_amount'   => $principal,
                    'annual_interest_rate' => $annualRate,
                    'lender_type'        => 'bank',
                    'interest_type'      => 'flat',
                    'loan_duration_value' => $durationValue,
                    'loan_duration_unit' => $durationUnit,
                    'start_date'         => $startDate->toDateString(),
                    'end_date'           => $endDate->toDateString(),
                    'status'             => 'active',
                    'note'               => "Bank loan seeded",
                ]);
            }

            // 2 Private Investor Loans
            for ($i = 1; $i <= 2; $i++) {
                $principal = rand(200000, 1000000);
                $annualRate = 18;
                $durationMonths = 5;
                $startDate = Carbon::create(2026, 1, 1);
                $endDate = Carbon::create(2026, 5, 31);

                Loan::create([
                    'depot_id'           => $depot->id,
                    'lender_name'        => "Private Investor {$depot->id}_" . ($i == 1 ? 'X' : 'Y'),
                    'lender_phone'       => "investor{$i}@example.com",
                    'principal_amount'   => $principal,
                    'annual_interest_rate' => $annualRate,
                    'lender_type'        => 'private_investor',
                    'interest_type'      => 'flat',
                    'loan_duration_value' => $durationMonths,
                    'loan_duration_unit' => 'months',
                    'start_date'         => $startDate->toDateString(),
                    'end_date'           => $endDate->toDateString(),
                    'status'             => 'active',
                    'note'               => "Private investor loan",
                ]);
            }
        }

        $this->command->info('Loans seeded successfully.');
    }
}
