<?php

namespace Database\Seeders;

use App\Models\DailyTransactionFlow;
use App\Models\Depot;
use App\Models\Purchase;
use App\Models\Sale;
use App\Models\CustomerPayment;
use App\Models\SupplierPayment;
use App\Models\EmployeePayment;
use App\Models\LoanPayment;
use Illuminate\Database\Seeder;

class DailyTransactionFlowSeeder extends Seeder
{
    public function run()
    {
        $depots = Depot::all();

        foreach ($depots as $depot) {
            // Sales => Income
            $sales = Sale::where('depot_id', $depot->id)->get();
            foreach ($sales as $sale) {
                DailyTransactionFlow::create([
                    'depot_id' => $depot->id,
                    'date' => $sale->date,
                    'type' => 'income',
                    'amount' => $sale->total_amount,
                    'category' => 'Sale',
                    'reference_no' => $sale->invoice_no,
                    'note' => 'Sale invoice ' . $sale->invoice_no,
                ]);
            }

            // Purchases => Expense
            $purchases = Purchase::where('depot_id', $depot->id)->get();
            foreach ($purchases as $purchase) {
                DailyTransactionFlow::create([
                    'depot_id' => $depot->id,
                    'date' => $purchase->date,
                    'type' => 'expense',
                    'amount' => $purchase->total_amount,
                    'category' => 'Purchase',
                    'reference_no' => $purchase->invoice_no,
                    'note' => 'Purchase invoice ' . $purchase->invoice_no,
                ]);
            }

            // Customer Payments => Income
            $customerPayments = CustomerPayment::where('depot_id', $depot->id)->get();
            foreach ($customerPayments as $payment) {
                DailyTransactionFlow::create([
                    'depot_id' => $depot->id,
                    'date' => $payment->payment_date,
                    'type' => 'income',
                    'amount' => $payment->amount,
                    'category' => 'Customer Payment',
                    'reference_no' => 'CP-' . $payment->id,
                    'note' => $payment->note,
                ]);
            }

            $supplierPayments = SupplierPayment::where('depot_id', $depot->id)->get();
            foreach ($supplierPayments as $payment) {
                DailyTransactionFlow::create([
                    'depot_id' => $depot->id,
                    'date' => $payment->payment_date,
                    'type' => 'expense',
                    'amount' => $payment->amount,
                    'category' => 'Supplier Payment',
                    'reference_no' => 'SP-' . $payment->id,
                    'note' => $payment->note,
                ]);
            }

            $employeePayments = EmployeePayment::where('depot_id', $depot->id)->where('payment_type', 'salary pay')->get();
            foreach ($employeePayments as $payment) {
                DailyTransactionFlow::create([
                    'depot_id' => $depot->id,
                    'date' => $payment->payment_date,
                    'type' => 'expense',
                    'amount' => $payment->net_salary,
                    'category' => 'Employee Salary',
                    'reference_no' => 'EP-' . $payment->id,
                    'note' => $payment->note,
                ]);
            }

            $loanPayments = LoanPayment::where('depot_id', $depot->id)->get();
            foreach ($loanPayments as $payment) {
                DailyTransactionFlow::create([
                    'depot_id' => $depot->id,
                    'date' => $payment->paid_at,
                    'type' => 'expense',
                    'amount' => $payment->amount,
                    'category' => 'Loan Payment',
                    'reference_no' => 'LP-' . $payment->id,
                    'note' => $payment->note,
                ]);
            }
        }
    }
}
