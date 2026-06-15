<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class DashboardController extends Controller
{
    public function dashboardData()
    {
        $depotId = auth()->user()->depot_id ?? 0;
        if (!$depotId) {
            return $this->emptyResponse();
        }

        $today = Carbon::today();
        $currentMonthStart = Carbon::now()->startOfMonth();
        $currentYearStart = Carbon::now()->startOfYear();

        // ---- Aggregates using ledgers ----
        $todayIncome = $this->getIncomeSum($depotId, $today, $today);
        $todayExpense = $this->getExpenseSum($depotId, $today, $today);
        $monthIncome = $this->getIncomeSum($depotId, $currentMonthStart, $today);
        $monthExpense = $this->getExpenseSum($depotId, $currentMonthStart, $today);
        $yearIncome = $this->getIncomeSum($depotId, $currentYearStart, $today);
        $yearExpense = $this->getExpenseSum($depotId, $currentYearStart, $today);

        // ---- Stock Value (based on sale price small unit) ----
        $stockValue = DB::table('products')
            ->where('depot_id', $depotId)
            ->sum(DB::raw('stock_in_pcs * sale_price_small_unit')) / 100;

        // ---- Last 7 days Chart Data ----
        $endDate = Carbon::today();
        $startDate = Carbon::today()->subDays(6);
        $dateRange = [];
        for ($i = 0; $i < 7; $i++) {
            $date = $startDate->copy()->addDays($i)->format('Y-m-d');
            $dateRange[$date] = ['income' => 0, 'expense' => 0];
        }

        $incomeDaily = $this->getIncomeDaily($depotId, $startDate, $endDate);
        $expenseDaily = $this->getExpenseDaily($depotId, $startDate, $endDate);

        foreach ($incomeDaily as $inc) {
            if (isset($dateRange[$inc->date])) {
                $dateRange[$inc->date]['income'] = $inc->total;
            }
        }
        foreach ($expenseDaily as $exp) {
            if (isset($dateRange[$exp->date])) {
                $dateRange[$exp->date]['expense'] = $exp->total;
            }
        }

        $chartData = [];
        foreach ($dateRange as $date => $vals) {
            $chartData[] = ['date' => $date, 'income' => $vals['income'], 'expense' => $vals['expense']];
        }

        // ---- Today's Entries (from original source tables, because ledgers don't store details) ----
        $todayIncomeEntries = $this->getTodayIncomeEntries($depotId, $today);
        $todayExpenseEntries = $this->getTodayExpenseEntries($depotId, $today);

        return response()->json([
            'stats' => [
                'today_income'        => $todayIncome,
                'this_month_income'   => $monthIncome,
                'this_year_income'    => $yearIncome,
                'today_expense'       => $todayExpense,
                'this_month_expense'  => $monthExpense,
                'this_year_expense'   => $yearExpense,
                'total_stock_value'   => (float) $stockValue,
            ],
            'chartData'          => $chartData,
            'todayIncomeEntries' => $todayIncomeEntries,
            'todayExpenseEntries' => $todayExpenseEntries,
        ]);
    }

    /**
     * Income sources (credit):
     * - Customer payments (credit in customer_ledgers)
     * - Purchase returns (money back from supplier) – not in ledgers, query purchase_returns
     * - New loans taken (credit in loan_ledgers)
     */
    private function getIncomeSum($depotId, $startDate, $endDate)
    {
        // Customer payments (credit)
        $customerCredits = DB::table('customer_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('credit');

        // Purchase returns (direct table)
        $purchaseReturns = DB::table('purchase_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('total_amount');

        // Loans taken (credit in loan_ledgers where type = 'loan_taken' or simply sum credit)
        // Note: loan_ledgers credit = principal received
        $loanCredits = DB::table('loan_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('credit');

        return (float) (($customerCredits + $purchaseReturns + $loanCredits) / 100);
    }

    /**
     * Expense sources (debit):
     * - Supplier payments (debit in supplier_ledgers)
     * - Sales returns (refund to customer) – debit in customer_ledgers? Actually sales return reduces customer debit, but we treat as expense separately
     * - Loan repayments (debit in loan_ledgers)
     * - Employee salary payments (debit in employee_ledgers)
     */
    private function getExpenseSum($depotId, $startDate, $endDate)
    {
        // Supplier payments (debit)
        // supplier_ledgers has no 'date' column; use created_at as fallback
        $supplierDebits = DB::table('supplier_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('created_at', [$startDate, $endDate])
            ->sum('debit');

        // Sales returns (refund to customer)
        $salesReturns = DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('total_amount');

        // Loan repayments (debit in loan_ledgers)
        $loanDebits = DB::table('loan_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('debit');

        // Employee salary payments (debit in employee_ledgers)
        $employeeDebits = DB::table('employee_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('debit');

        return (float) (($supplierDebits + $salesReturns + $loanDebits + $employeeDebits) / 100);
    }

    private function getIncomeDaily($depotId, $startDate, $endDate)
    {
        $customerDaily = DB::table('customer_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(credit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $returnDaily = DB::table('purchase_returns')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(total_amount) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $loanDaily = DB::table('loan_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(credit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $combined = [];
        foreach ([$customerDaily, $returnDaily, $loanDaily] as $collection) {
            foreach ($collection as $row) {
                $key = $row->date;
                $combined[$key] = ($combined[$key] ?? 0) + $row->total;
            }
        }
        $result = [];
        foreach ($combined as $date => $total) {
            $result[] = (object) ['date' => $date, 'total' => $total / 100];
        }
        return $result;
    }

    private function getExpenseDaily($depotId, $startDate, $endDate)
    {
        // Supplier ledgers use created_at (no date column)
        $supplierDaily = DB::table('supplier_ledgers')
            ->select(DB::raw('DATE(created_at) as date'), DB::raw('SUM(debit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('created_at', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(created_at)'))
            ->get();

        $salesReturnDaily = DB::table('sales_returns')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(total_amount) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $loanDaily = DB::table('loan_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(debit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $employeeDaily = DB::table('employee_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(debit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $combined = [];
        foreach ([$supplierDaily, $salesReturnDaily, $loanDaily, $employeeDaily] as $collection) {
            foreach ($collection as $row) {
                $key = $row->date;
                $combined[$key] = ($combined[$key] ?? 0) + $row->total;
            }
        }
        $result = [];
        foreach ($combined as $date => $total) {
            $result[] = (object) ['date' => $date, 'total' => $total / 100];
        }
        return $result;
    }

    // ---- Today's Entries (keep as before, using source tables) ----
    private function getTodayIncomeEntries($depotId, $today)
    {
        $entries = collect();

        // 1. Customer Payments (income) – use customer_ledgers.reference_no
        $payments = DB::table('customer_payments as cp')
            ->leftJoin('customer_ledgers as cl', 'cl.payment_id', '=', 'cp.id')
            ->where('cp.depot_id', $depotId)
            ->whereDate('cp.payment_date', $today)
            ->select('cp.id', 'cp.amount', 'cp.payment_date', 'cp.customer_id', 'cl.reference_no')
            ->get();

        foreach ($payments as $p) {
            $customer = DB::table('customers')->where('id', $p->customer_id)->first(['organization_name']);
            $customerName = $customer->organization_name ?? 'Unknown';
            $referenceNo = $p->reference_no ?? "Payment #{$p->id}";
            $entries->push([
                'type'       => 'Customer Collection',
                'reference'  => "{$referenceNo} || {$customerName}",
                'amount'     => (float) ($p->amount / 100),
                'date'       => $p->payment_date,
            ]);
        }

        // 2. Purchase Returns – use return_invoice_no as reference
        $returns = DB::table('purchase_returns')
            ->where('depot_id', $depotId)
            ->whereDate('date', $today)
            ->select('id', 'total_amount', 'return_invoice_no', 'supplier_id')
            ->get();
        foreach ($returns as $r) {
            $supplierName = DB::table('suppliers')->where('id', $r->supplier_id)->value('company_name') ?? 'Unknown';
            $entries->push([
                'type'       => 'Purchase Return',
                'reference'  => "{$r->return_invoice_no} || {$supplierName}",
                'amount'     => (float) ($r->total_amount / 100),
                'date'       => $r->date,
            ]);
        }

        // 3. Loans Taken – use loan ID and lender_name (no separate reference_no)
        $loans = DB::table('loans')
            ->where('depot_id', $depotId)
            ->whereDate('start_date', $today)
            ->select('id', 'principal_amount', 'lender_name')
            ->get();
        foreach ($loans as $l) {
            $entries->push([
                'type'       => 'Loan Received',
                'reference'  => "Loan #{$l->id} || {$l->lender_name}",
                'amount'     => (float) ($l->principal_amount / 100),
                'date'       => $today,
            ]);
        }

        return $entries->sortByDesc('date')->values();
    }

    private function getTodayExpenseEntries($depotId, $today)
    {
        $entries = collect();

        // 1. Supplier Payments – use supplier_ledgers.reference_no
        $payments = DB::table('supplier_payments as sp')
            ->leftJoin('supplier_ledgers as sl', 'sl.payment_id', '=', 'sp.id')
            ->where('sp.depot_id', $depotId)
            ->whereDate('sp.payment_date', $today)
            ->select('sp.id', 'sp.amount', 'sp.payment_date', 'sp.supplier_id', 'sl.reference_no')
            ->get();

        foreach ($payments as $p) {
            $supplierName = DB::table('suppliers')->where('id', $p->supplier_id)->value('company_name') ?? 'Unknown';
            $referenceNo = $p->reference_no ?? "Payment #{$p->id}";
            $entries->push([
                'type'       => 'Supplier Payment',
                'reference'  => "{$referenceNo} || {$supplierName}",
                'amount'     => (float) ($p->amount / 100),
                'date'       => $p->payment_date,
            ]);
        }

        // 2. Sales Returns – use return_invoice_no
        $returns = DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereDate('date', $today)
            ->select('id', 'total_amount', 'return_invoice_no', 'customer_id')
            ->get();
        foreach ($returns as $r) {
            $customerName = DB::table('customers')->where('id', $r->customer_id)->value('organization_name') ?? 'Unknown';
            $entries->push([
                'type'       => 'Sales Return',
                'reference'  => "{$r->return_invoice_no} || {$customerName}",
                'amount'     => (float) ($r->total_amount / 100),
                'date'       => $r->date,
            ]);
        }

        // 3. Loan Repayments – use loan_ledgers.reference_no
        $loanPayments = DB::table('loan_payments as lp')
            ->leftJoin('loan_ledgers as ll', 'll.payment_id', '=', 'lp.id')
            ->where('lp.depot_id', $depotId)
            ->whereDate('lp.paid_at', $today)
            ->select('lp.id', 'lp.amount', 'lp.paid_at', 'lp.loan_id', 'll.reference_no')
            ->get();
        foreach ($loanPayments as $lp) {
            $lenderName = DB::table('loans')->where('id', $lp->loan_id)->value('lender_name') ?? 'Unknown';
            $referenceNo = $lp->reference_no ?? "Repayment #{$lp->id}";
            $entries->push([
                'type'       => 'Loan Repayment',
                'reference'  => "{$referenceNo} || {$lenderName}",
                'amount'     => (float) ($lp->amount / 100),
                'date'       => $lp->paid_at,
            ]);
        }

        // 4. Employee Salary Payments – use employee_ledgers.reference_no
        $employeePayments = DB::table('employee_payments as ep')
            ->leftJoin('employee_ledgers as el', 'el.salary_id', '=', 'ep.id')
            ->where('ep.depot_id', $depotId)
            ->where('ep.status', 'paid')
            ->whereDate('ep.payment_date', $today)
            ->select('ep.id', 'ep.net_salary', 'ep.payment_date', 'ep.employee_id', 'el.reference_no')
            ->get();
        foreach ($employeePayments as $ep) {
            $employee = DB::table('employees')->where('id', $ep->employee_id)->first(['name', 'designation']);
            if ($employee) {
                $employeeName = $employee->name;
                $designation = $employee->designation ? " ({$employee->designation})" : '';
                $referenceNo = $ep->reference_no ?? "Salary #{$ep->id}";
                $entries->push([
                    'type'       => 'Salary Payment',
                    'reference'  => "{$referenceNo} || {$employeeName}{$designation}",
                    'amount'     => (float) ($ep->net_salary / 100),
                    'date'       => $ep->payment_date,
                ]);
            } else {
                $entries->push([
                    'type'       => 'Salary Payment',
                    'reference'  => "Payment #{$ep->id} || Unknown Employee",
                    'amount'     => (float) ($ep->net_salary / 100),
                    'date'       => $ep->payment_date,
                ]);
            }
        }

        return $entries->sortByDesc('date')->values();
    }

    private function emptyResponse()
    {
        return response()->json([
            'stats' => [
                'today_income'        => 0,
                'this_month_income'   => 0,
                'this_year_income'    => 0,
                'today_expense'       => 0,
                'this_month_expense'  => 0,
                'this_year_expense'   => 0,
                'total_stock_value'   => 0,
            ],
            'chartData'          => [],
            'todayIncomeEntries' => [],
            'todayExpenseEntries' => [],
        ]);
    }
}
