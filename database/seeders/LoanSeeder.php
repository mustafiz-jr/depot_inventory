<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Loan;
use App\Models\Depot;
use Carbon\Carbon;

class LoanSeeder extends Seeder
{
    public function run(): void
    {
        $depots = Depot::all();

        foreach ($depots as $depot) {

            Loan::create([
                'depot_id' => $depot->id,
                'loan_no' => 'LN-' . $depot->id . '-COMP',
                'lender_name' => 'City Bank',
                'loan_amount' => 500000,
                'interest_rate' => 9.00,
                'total_payable' => 545000,
                'paid_amount' => 545000,
                'due_amount' => 0,
                'duration_value' => 12,
                'duration_unit' => 'months',
                'repayment_cycle' => 'monthly',
                'installment_amount' => 45416,
                'loan_date' => Carbon::now()->subYears(2),
                'start_date' => Carbon::now()->subYears(2),
                'end_date' => Carbon::now()->subYear(),
                'status' => 'completed',
            ]);


            $loanAmount2 = 1000000;
            Loan::create([
                'depot_id' => $depot->id,
                'loan_no' => 'LN-' . $depot->id . '-RUN2Y',
                'lender_name' => 'Brac Bank',
                'loan_amount' => $loanAmount2,
                'interest_rate' => 10.00,
                'total_payable' => 1200000,
                'paid_amount' => 300000,
                'due_amount' => 900000,
                'duration_value' => 2,
                'duration_unit' => 'years',
                'repayment_cycle' => 'monthly',
                'installment_amount' => 50000,
                'loan_date' => Carbon::now()->subMonths(6),
                'start_date' => Carbon::now()->subMonths(6),
                'end_date' => Carbon::now()->addMonths(18),
                'status' => 'running',
            ]);


            Loan::create([
                'depot_id' => $depot->id,
                'loan_no' => 'LN-' . $depot->id . '-ONGOING',
                'lender_name' => 'Private Investor',
                'loan_amount' => 200000,
                'interest_rate' => 5.00,
                'total_payable' => 210000,
                'paid_amount' => 100000,
                'due_amount' => 110000,
                'duration_value' => 1,
                'duration_unit' => 'years',
                'repayment_cycle' => 'monthly',
                'installment_amount' => 17500,
                'loan_date' => Carbon::now()->subYear(),
                'start_date' => Carbon::now()->subYear(),
                'end_date' => Carbon::now(),
                'status' => 'running',
            ]);
        }
    }
}
