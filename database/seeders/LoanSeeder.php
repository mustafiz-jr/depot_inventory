<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Loan;
use App\Models\LoanPayment;
use App\Models\LoanLedger;
use Carbon\Carbon;

class LoanSeeder extends Seeder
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

        // Global counter for reference numbers (unique across all ledgers)
        $globalCounter = 1;

        // Helper function to generate unique reference number
        $getReferenceNo = function ($date) use (&$globalCounter) {
            $formattedDate = $date->format('dmy');
            $ref = $formattedDate . str_pad($globalCounter, 6, '0', STR_PAD_LEFT);
            $globalCounter++;
            return $ref;
        };

        foreach ($depots as $depot) {
            // ---------------------------
            // 2 Bank Loans (Flat interest, 2 years, 24% p.a.)
            // ---------------------------
            for ($i = 1; $i <= 2; $i++) {
                $principal = rand(500000, 2000000); // between 500k and 2M
                $annualRate = 24; // 24%
                $durationYears = 2;
                $durationValue = 24; // months
                $durationUnit = 'months';
                $startDate = Carbon::create(2026, 1, 1);
                $endDate = $startDate->copy()->addYears(2); // 2028-01-01 (but last payment is 2027-12)

                // Calculate total payable (flat interest)
                $totalInterest = $principal * ($annualRate / 100) * $durationYears;
                $totalPayable = $principal + $totalInterest;
                $numberOfPayments = 24; // monthly
                $emi = round($totalPayable / $numberOfPayments, 2); // fixed monthly payment

                // Create the loan record
                $loan = Loan::create([
                    'depot_id'           => $depot->id,
                    'lender_name'        => "Bank {$depot->id}_" . ($i == 1 ? 'A' : 'B'),
                    'lender_email'       => "bank{$i}@example.com",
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

                // Debit entry for total payable (loan creation)
                $debitRef = $getReferenceNo($startDate);
                LoanLedger::create([
                    'loan_id'      => $loan->id,
                    'depot_id'     => $depot->id,
                    'reference_no' => $debitRef,
                    'date'         => $startDate->toDateString(),
                    'debit'        => $totalPayable,
                    'credit'       => 0,
                ]);

                // Generate 24 monthly payments (February 2026 to January 2028)
                $paymentDate = Carbon::create(2026, 2, 1); // first payment 1st Feb 2026
                for ($p = 1; $p <= 24; $p++) {
                    // Random day 1-5
                    $day = rand(1, 5);
                    $paymentDate->day($day);
                    $paidAt = $paymentDate->copy();

                    // Create payment record
                    $payment = LoanPayment::create([
                        'loan_id'        => $loan->id,
                        'depot_id'       => $depot->id,
                        'amount'         => $emi,
                        'principal_paid' => round($emi * ($principal / $totalPayable), 2), // approximate split
                        'interest_paid'  => round($emi * ($totalInterest / $totalPayable), 2),
                        'paid_at'        => $paidAt->toDateString(),
                        'payment_method' => 'bank_transfer',
                        'note'           => "EMI payment #{$p}",
                    ]);

                    // Credit entry for payment
                    $creditRef = $getReferenceNo($paidAt);
                    LoanLedger::create([
                        'loan_id'      => $loan->id,
                        'depot_id'     => $depot->id,
                        'payment_id'   => $payment->id,
                        'reference_no' => $creditRef,
                        'date'         => $paidAt->toDateString(),
                        'debit'        => 0,
                        'credit'       => $emi,
                    ]);

                    // Next month
                    $paymentDate->addMonth();
                }
            }

            // ---------------------------
            // 2 Private Investor Loans (18% p.a., interest-only for 5 months)
            // ---------------------------
            for ($i = 1; $i <= 2; $i++) {
                $principal = rand(200000, 1000000);
                $annualRate = 18;
                $durationMonths = 5; // Jan to May 2026 (only interest paid)
                $startDate = Carbon::create(2026, 1, 1);
                $endDate = Carbon::create(2026, 5, 31); // after 5 months

                $monthlyInterestRate = $annualRate / 12 / 100; // 0.015
                $monthlyInterest = round($principal * $monthlyInterestRate, 2);
                $totalInterest = $monthlyInterest * $durationMonths;
                $totalPayable = $principal + $totalInterest;

                // Create loan record
                $loan = Loan::create([
                    'depot_id'           => $depot->id,
                    'lender_name'        => "Private Investor {$depot->id}_" . ($i == 1 ? 'X' : 'Y'),
                    'lender_email'       => "investor{$i}@example.com",
                    'principal_amount'   => $principal,
                    'annual_interest_rate' => $annualRate,
                    'lender_type'        => 'private_investor',
                    'interest_type'      => 'flat',
                    'loan_duration_value' => $durationMonths,
                    'loan_duration_unit' => 'months',
                    'start_date'         => $startDate->toDateString(),
                    'end_date'           => $endDate->toDateString(),
                    'status'             => 'active',
                    'note'               => "Private investor loan (interest-only)",
                ]);

                // Initial debit entry for total payable (principal + total interest)
                $debitRef = $getReferenceNo($startDate);
                LoanLedger::create([
                    'loan_id'      => $loan->id,
                    'depot_id'     => $depot->id,
                    'reference_no' => $debitRef,
                    'date'         => $startDate->toDateString(),
                    'debit'        => $totalPayable,
                    'credit'       => 0,
                ]);

                // Generate monthly interest payments for Jan to May 2026
                $paymentDate = Carbon::create(2026, 1, 1);
                for ($m = 1; $m <= $durationMonths; $m++) {
                    // Payment day between 1st and 5th
                    $day = rand(1, 5);
                    $paymentDate->day($day);
                    $paidAt = $paymentDate->copy();

                    // Payment amount = monthly interest only (principal not yet paid)
                    $paymentAmount = $monthlyInterest;

                    $payment = LoanPayment::create([
                        'loan_id'        => $loan->id,
                        'depot_id'       => $depot->id,
                        'amount'         => $paymentAmount,
                        'principal_paid' => 0,
                        'interest_paid'  => $paymentAmount,
                        'paid_at'        => $paidAt->toDateString(),
                        'payment_method' => 'cash',
                        'note'           => "Monthly interest payment for " . $paidAt->format('F Y'),
                    ]);

                    $creditRef = $getReferenceNo($paidAt);
                    LoanLedger::create([
                        'loan_id'      => $loan->id,
                        'depot_id'     => $depot->id,
                        'payment_id'   => $payment->id,
                        'reference_no' => $creditRef,
                        'date'         => $paidAt->toDateString(),
                        'debit'        => 0,
                        'credit'       => $paymentAmount,
                    ]);

                    // Next month
                    $paymentDate->addMonthNoOverflow();
                }
            }
        }

        $this->command->info('Loans and payments seeded successfully.');
    }
}
