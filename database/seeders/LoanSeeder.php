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
        $depots = Depot::whereIn('id', [1, 2, 3, 4, 5])->get();

        foreach ($depots as $depot) {

            Loan::create([
                'depot_id'              => $depot->id,
                'loan_reference_no'     => Carbon::now()->subYears(2)->format('m_Y') . '_' . rand(1000, 9999),
                'lender_name'           => 'City Bank PLC',
                'lender_email'          => 'info@citybank.com',
                'principal_amount'      => 500000,
                'annual_interest_rate'  => 9.00,
                'total_amount_payable'  => 545000,
                'total_paid_amount'     => 545000,
                'current_balance_due'   => 0,
                'loan_duration_value'   => 12,
                'loan_duration_unit'    => 'months',
                'repayment_schedule'    => 'monthly',
                'installment_value'     => 45416,
                'disbursement_date'     => Carbon::now()->subYears(2),
                'repayment_start_date'  => Carbon::now()->subYears(2),
                'maturity_date'         => Carbon::now()->subYear(),
                'loan_status'           => 'completed',
                'internal_note'         => 'Initial setup loan fully paid for depot ' . $depot->name,
            ]);

            Loan::create([
                'depot_id'              => $depot->id,
                'loan_reference_no'     => Carbon::now()->subMonths(8)->format('m_Y') . '_' . rand(1000, 9999),
                'lender_name'           => 'Brac Bank PLC',
                'lender_email'          => 'corporate@bracbank.com',
                'principal_amount'      => 1000000,
                'annual_interest_rate'  => 10.00,
                'total_amount_payable'  => 1200000,
                'total_paid_amount'     => 400000,
                'current_balance_due'   => 800000,
                'loan_duration_value'   => 2,
                'loan_duration_unit'    => 'years',
                'repayment_schedule'    => 'monthly',
                'installment_value'     => 50000,
                'disbursement_date'     => Carbon::now()->subMonths(8),
                'repayment_start_date'  => Carbon::now()->subMonths(7),
                'maturity_date'         => Carbon::now()->addMonths(16),
                'loan_status'           => 'running',
                'internal_note'         => 'Operational expansion capital.',
            ]);

            Loan::create([
                'depot_id'              => $depot->id,
                'loan_reference_no'     => Carbon::now()->subMonths(6)->format('m_Y') . '_' . rand(1000, 9999),
                'lender_name'           => 'Private Investor',
                'lender_email'          => 'investor@example.com',
                'principal_amount'      => 300000,
                'annual_interest_rate'  => 5.00,
                'total_amount_payable'  => 315000,
                'total_paid_amount'     => 150000,
                'current_balance_due'   => 165000,
                'loan_duration_value'   => 1,
                'loan_duration_unit'    => 'years',
                'repayment_schedule'    => 'monthly',
                'installment_value'     => 26250,
                'disbursement_date'     => Carbon::now()->subMonths(6),
                'repayment_start_date'  => Carbon::now()->subMonths(5),
                'maturity_date'         => Carbon::now()->addMonths(6),
                'loan_status'           => 'running',
                'internal_note'         => 'Short term emergency working capital.',
            ]);
        }
    }
}
