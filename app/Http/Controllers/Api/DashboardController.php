<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use App\Models\Notification;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\Customer;
use App\Models\EmployeePayment;
use App\Models\Loan;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    public function dashboardData()
    {
        $user = auth()->user();
        $depotId = $user->depot_id ?? 0;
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

        // ---- Stock Value ----
        $stockValue = DB::table('products')
            ->where('depot_id', $depotId)
            ->sum(DB::raw('stock_in_pcs * sale_price_small_unit'));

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

        // ---- Today's Entries ----
        $todayIncomeEntries = $this->getTodayIncomeEntries($depotId, $today);
        $todayExpenseEntries = $this->getTodayExpenseEntries($depotId, $today);

        // ---- Notifications ----
        $this->generateAllNotifications($depotId, $user->id);
        $notifications = Notification::where('user_id', $user->id)
            ->where('is_read', false)
            ->orderBy('created_at', 'desc')
            ->get(['id', 'title', 'message', 'type', 'trigger_type', 'created_at']);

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
            'notifications'      => $notifications,
        ]);
    }

    // ---------- Income/Expense Helpers (existing) ----------
    private function getIncomeSum($depotId, $startDate, $endDate)
    {
        $cacheKey = "income_sum_{$depotId}_{$startDate}_{$endDate}";
        return Cache::remember($cacheKey, 300, function () use ($depotId, $startDate, $endDate) {
            $customerCredits = DB::table('customer_ledgers')
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startDate, $endDate])
                ->sum('credit');

            $purchaseReturns = DB::table('purchase_returns')
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startDate, $endDate])
                ->sum('total_amount');

            $loanCredits = DB::table('loan_ledgers')
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startDate, $endDate])
                ->sum('credit');

            return (float) ($customerCredits + $purchaseReturns + $loanCredits);
        });
    }


    private function getExpenseSum($depotId, $startDate, $endDate)
    {
        $supplierDebits = DB::table('supplier_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('debit');

        $salesReturns = DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('total_amount');

        $loanDebits = DB::table('loan_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('debit');

        $employeeDebits = DB::table('employee_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->sum('debit');

        return (float) ($supplierDebits + $salesReturns + $loanDebits + $employeeDebits);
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
            $result[] = (object) ['date' => $date, 'total' => $total];
        }
        return $result;
    }

    private function getExpenseDaily($depotId, $startDate, $endDate)
    {
        $supplierDaily = DB::table('supplier_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(debit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->groupBy(DB::raw('DATE(date)'))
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
            $result[] = (object) ['date' => $date, 'total' => $total];
        }
        return $result;
    }

    private function getTodayIncomeEntries($depotId, $today)
    {
        $entries = collect();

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
                'amount'     => (float) $p->amount,
                'date'       => $p->payment_date,
            ]);
        }

        $returns = DB::table('purchase_returns')
            ->where('depot_id', $depotId)
            ->whereDate('date', $today)
            ->select('id', 'total_amount', 'return_invoice_no', 'supplier_id', 'date')
            ->get();

        foreach ($returns as $r) {
            $supplierName = DB::table('suppliers')->where('id', $r->supplier_id)->value('company_name') ?? 'Unknown';
            $entries->push([
                'type'       => 'Purchase Return',
                'reference'  => "{$r->return_invoice_no} || {$supplierName}",
                'amount'     => (float) $r->total_amount,
                'date'       => $r->date ?? $today->format('Y-m-d'),
            ]);
        }

        $loans = DB::table('loans')
            ->where('depot_id', $depotId)
            ->whereDate('start_date', $today)
            ->select('id', 'principal_amount', 'lender_name', 'start_date')
            ->get();

        foreach ($loans as $l) {
            $entries->push([
                'type'       => 'Loan Received',
                'reference'  => "Loan #{$l->id} || {$l->lender_name}",
                'amount'     => (float) $l->principal_amount,
                'date'       => $l->start_date ?? $today->format('Y-m-d'),
            ]);
        }

        return $entries->sortByDesc('date')->values();
    }

    private function getTodayExpenseEntries($depotId, $today)
    {
        $entries = collect();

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
                'amount'     => (float) $p->amount,
                'date'       => $p->payment_date,
            ]);
        }

        $returns = DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereDate('date', $today)
            ->select('id', 'total_amount', 'return_invoice_no', 'customer_id', 'date')
            ->get();

        foreach ($returns as $r) {
            $customerName = DB::table('customers')->where('id', $r->customer_id)->value('organization_name') ?? 'Unknown';
            $entries->push([
                'type'       => 'Sales Return',
                'reference'  => "{$r->return_invoice_no} || {$customerName}",
                'amount'     => (float) $r->total_amount,
                'date'       => $r->date ?? $today->format('Y-m-d'),
            ]);
        }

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
                'amount'     => (float) $lp->amount,
                'date'       => $lp->paid_at,
            ]);
        }

        $employeePayments = DB::table('employee_payments as ep')
            ->leftJoin('employee_ledgers as el', 'el.salary_id', '=', 'ep.id')
            ->where('ep.depot_id', $depotId)
            ->where('ep.status', 'paid')
            ->whereDate('ep.payment_date', $today)
            ->select('ep.id', 'ep.net_salary', 'ep.payment_date', 'ep.employee_id', 'el.reference_no')
            ->get();

        foreach ($employeePayments as $ep) {
            $employee = DB::table('employees')->where('id', $ep->employee_id)->first(['name', 'designation']);
            $employeeName = $employee->name ?? 'Unknown';
            $designation = isset($employee->designation) ? " ({$employee->designation})" : '';
            $referenceNo = $ep->reference_no ?? "Salary #{$ep->id}";
            $entries->push([
                'type'       => 'Salary Payment',
                'reference'  => "{$referenceNo} || {$employeeName}{$designation}",
                'amount'     => (float) $ep->net_salary,
                'date'       => $ep->payment_date,
            ]);
        }

        return $entries->sortByDesc('date')->values();
    }

    // ---------- Notification Generation ----------
    private function generateAllNotifications($depotId, $userId)
    {
        $this->generateLowStockNotifications($depotId, $userId);
        $this->generateSupplierPayableNotifications($depotId, $userId);
        $this->generateCustomerDueNotifications($depotId, $userId);
        $this->generateEmployeeSalaryNotifications($depotId, $userId);
        $this->generateLoanPayableNotifications($depotId, $userId);
        $this->generateUserDeactivationNotifications($depotId, $userId);
    }

    private function generateLowStockNotifications($depotId, $userId)
    {
        $products = Product::where('depot_id', $depotId)
            ->whereNotNull('stock_in_pcs')
            ->whereNotNull('low_stock_level')
            ->where('stock_in_pcs', '>', 0)
            ->where('low_stock_level', '>', 0)
            ->whereColumn('stock_in_pcs', '<=', 'low_stock_level')
            ->get();

        foreach ($products as $product) {
            $title = 'Low Stock Alert';
            $message = "Product '{$product->name}' has stock of {$product->stock_in_pcs} pcs, which is at or below low stock level ({$product->low_stock_level} pcs).";
            $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'warning', 'low_stock', 'product', $product->id);
        }
    }

    private function generateSupplierPayableNotifications($depotId, $userId)
    {
        $suppliers = DB::table('supplier_ledgers')
            ->select('supplier_id', DB::raw('SUM(credit) - SUM(debit) as payable'))
            ->where('depot_id', $depotId)
            ->groupBy('supplier_id')
            ->having('payable', '>', 0)
            ->get();

        foreach ($suppliers as $item) {
            $supplier = Supplier::find($item->supplier_id);
            if (!$supplier) continue;
            $title = 'Supplier Payable';
            $message = "You owe {$supplier->company_name} an amount of {$item->payable} Taka.";
            $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'warning', 'supplier_payable', 'supplier', $supplier->id);
        }
    }

    private function generateCustomerDueNotifications($depotId, $userId)
    {
        $customers = DB::table('customer_ledgers')
            ->select('customer_id', DB::raw('SUM(debit) - SUM(credit) as due'))
            ->where('depot_id', $depotId)
            ->groupBy('customer_id')
            ->having('due', '>', 0)
            ->get();

        foreach ($customers as $item) {
            $customer = Customer::find($item->customer_id);
            if (!$customer) continue;
            $title = 'Customer Due';
            $message = "{$customer->organization_name} owes you {$item->due} Taka.";
            $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'info', 'customer_due', 'customer', $customer->id);
        }
    }


    private function generateEmployeeSalaryNotifications($depotId, $userId)
    {
        $today = Carbon::today();
        $day = $today->day;

        if ($day < 10 || $day > 28) {
            return;
        }

        $month = $today->format('Y-m');

        $pendingSalaries = EmployeePayment::where('depot_id', $depotId)
            ->where('status', 'pending')
            ->where('month', $month)
            ->whereHas('employee', function ($query) {
                $query->where('status', 'active');
            })
            ->with('employee')
            ->get();

        foreach ($pendingSalaries as $salary) {
            $employee = $salary->employee;

            if (!$employee) {
                continue;
            }

            $title = 'Employee Salary Payable';
            $message = "Salary for {$employee->name} ({$month}) of {$salary->net_salary} Taka is pending.";

            $this->createOrUpdateNotification(
                $userId,
                $depotId,
                $title,
                $message,
                'warning',
                'employee_salary',
                'employee_payment',
                $salary->id
            );
        }
    }

    private function generateLoanPayableNotifications($depotId, $userId)
    {
        $day = Carbon::today()->day;
        if ($day < 10 || $day > 28) return;

        $loans = Loan::where('depot_id', $depotId)
            ->where('status', 'active')
            ->get();

        foreach ($loans as $loan) {
            $totalPaid = DB::table('loan_payments')
                ->where('loan_id', $loan->id)
                ->sum('principal_paid');
            $remaining = $loan->principal_amount - $totalPaid;
            if ($remaining > 0) {
                $title = 'Loan Payment Due';
                $message = "Loan from {$loan->lender_name}: remaining principal {$remaining} Taka. Please make payment.";
                $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'danger', 'loan_payable', 'loan', $loan->id);
            }
        }
    }

    private function generateUserDeactivationNotifications($depotId, $userId)
    {
        $today = Carbon::today();
        $sevenDaysLater = $today->copy()->addDays(7);

        $users = User::where('depot_id', $depotId)
            ->whereNotNull('deactivation_scheduled_at')
            ->whereDate('deactivation_scheduled_at', '>=', $today)
            ->whereDate('deactivation_scheduled_at', '<=', $sevenDaysLater)
            ->get();

        foreach ($users as $user) {
            $daysLeft = $today->diffInDays($user->deactivation_scheduled_at);
            $title = 'Account Deactivation Warning';
            $message = "Your account is scheduled for deactivation on {$user->deactivation_scheduled_at}. Only {$daysLeft} day(s) left.";
            $this->createOrUpdateNotification($user->id, $depotId, $title, $message, 'danger', 'user_deactivation', 'user', $user->id);
        }
    }

    private function createOrUpdateNotification($userId, $depotId, $title, $message, $type, $triggerType, $referenceType, $referenceId)
    {
        $existing = Notification::where('user_id', $userId)
            ->where('trigger_type', $triggerType)
            ->where('reference_type', $referenceType)
            ->where('reference_id', $referenceId)
            ->where('is_read', false)
            ->first();

        if ($existing) {
            if ($existing->message !== $message || $existing->title !== $title) {
                $existing->update(['title' => $title, 'message' => $message]);
            }
            return;
        }

        Notification::create([
            'user_id'       => $userId,
            'depot_id'      => $depotId,
            'title'         => $title,
            'message'       => $message,
            'type'          => $type,
            'trigger_type'  => $triggerType,
            'reference_type' => $referenceType,
            'reference_id'  => $referenceId,
            'is_read'       => false,
        ]);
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
            'notifications'      => [],
        ]);
    }
}
