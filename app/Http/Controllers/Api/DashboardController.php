<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    public function dashboardData(Request $request)
    {
        $user = auth()->user();
        $depotId = $user->depot_id ?? 0;
        if (!$depotId) {
            return $this->emptyResponse();
        }

        $rawDate = $request->input('date');
        try {
            $selectedDate = $rawDate ? Carbon::parse($rawDate)->startOfDay() : Carbon::today();
        } catch (\Throwable $e) {
            $selectedDate = Carbon::today();
        }
        $today = $selectedDate->copy()->startOfDay();
        $currentMonthStart = $today->copy()->startOfMonth()->startOfDay();
        $currentYearStart = $today->copy()->startOfYear()->startOfDay();

        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $rolePermNames = $isSuperAdmin
            ? ['dashboard.charts', 'notifications.view', 'employees.view', 'loans.view']
            : DB::table('role_permissions')
                ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
                ->where('role_permissions.role_id', $user->role_id)
                ->whereIn('permissions.name', ['dashboard.charts', 'notifications.view', 'employees.view', 'loans.view'])
                ->pluck('permissions.name')
                ->all();

        $depotHasRows = !$isSuperAdmin && DB::table('depot_permissions')
            ->where('depot_id', $depotId)
            ->exists();
        $depotDisabled = ($depotHasRows)
            ? DB::table('depot_permissions')
                ->join('permissions', 'depot_permissions.permission_id', '=', 'permissions.id')
                ->where('depot_permissions.depot_id', $depotId)
                ->where('depot_permissions.is_enabled', false)
                ->pluck('permissions.name')
                ->all()
            : [];

        $canViewCharts = $isSuperAdmin || (in_array('dashboard.charts', $rolePermNames, true) && !in_array('dashboard.charts', $depotDisabled, true));
        $canViewNotifications = $isSuperAdmin || (in_array('notifications.view', $rolePermNames, true) && !in_array('notifications.view', $depotDisabled, true));
        $canViewEmployees = $isSuperAdmin || (in_array('employees.view', $rolePermNames, true) && !in_array('employees.view', $depotDisabled, true));
        $canViewLoans = $isSuperAdmin || (in_array('loans.view', $rolePermNames, true) && !in_array('loans.view', $depotDisabled, true));

        $cacheKey = 'dashboard_advanced_depot_' . $depotId . '_date_' . $today->format('Y-m-d');
        $advancedData = Cache::remember($cacheKey, 600, function () use ($depotId, $today) {
            return [
                'top_products'             => $this->getTopProducts($depotId),
                'top_customers'            => $this->getTopCustomers($depotId),
                'customer_aging'           => $this->getCustomerAging($depotId, $today),
                'supplier_aging'           => $this->getSupplierAging($depotId, $today),
                'inventory_turnover'       => $this->getInventoryTurnover($depotId, $today),
                'sales_vs_purchase'        => $this->getSalesVsPurchase($depotId, $today),
                'payment_method_breakdown' => $this->getPaymentMethodBreakdown($depotId, $today),
                'forecast'                 => $this->getForecast($depotId, $today),
            ];
        });

        $todayIncome = $this->getIncomeSum($depotId, $today, $today, $canViewLoans);
        $todayExpense = $this->getExpenseSum($depotId, $today, $today, $canViewLoans, $canViewEmployees);
        $monthIncome = $this->getIncomeSum($depotId, $currentMonthStart, $today, $canViewLoans);
        $monthExpense = $this->getExpenseSum($depotId, $currentMonthStart, $today, $canViewLoans, $canViewEmployees);
        $yearIncome = $this->getIncomeSum($depotId, $currentYearStart, $today, $canViewLoans);
        $yearExpense = $this->getExpenseSum($depotId, $currentYearStart, $today, $canViewLoans, $canViewEmployees);

        $stockValue = DB::table('products')
            ->where('depot_id', $depotId)
            ->sum(DB::raw('stock_in_pcs * sale_price_small_unit'));

        $endDate = $today->copy();
        $startDate = $today->copy()->subDays(6);
        $dateRange = [];
        for ($i = 0; $i < 7; $i++) {
            $date = $startDate->copy()->addDays($i)->format('Y-m-d');
            $dateRange[$date] = ['income' => 0, 'expense' => 0];
        }
        $incomeDaily = $this->getIncomeDaily($depotId, $startDate, $endDate, $canViewLoans);
        $expenseDaily = $this->getExpenseDaily($depotId, $startDate, $endDate, $canViewLoans, $canViewEmployees);
        foreach ($incomeDaily as $inc) {
            if (isset($dateRange[$inc->date])) $dateRange[$inc->date]['income'] = $inc->total;
        }
        foreach ($expenseDaily as $exp) {
            if (isset($dateRange[$exp->date])) $dateRange[$exp->date]['expense'] = $exp->total;
        }
        $chartData = [];
        foreach ($dateRange as $date => $vals) {
            $chartData[] = ['date' => $date, 'income' => $vals['income'], 'expense' => $vals['expense']];
        }

        $todayIncomeEntries = $this->getTodayIncomeEntries($depotId, $today);
        $todayExpenseEntries = $this->getTodayExpenseEntries($depotId, $today);

        $notifications = collect();
        if ($canViewNotifications) {
            $this->generateAllNotifications($depotId, $user->id, $canViewEmployees, $canViewLoans);
            $notifQuery = Notification::where('user_id', $user->id)
                ->where('depot_id', $depotId)
                ->where('is_read', false)
                ->orderBy('created_at', 'desc');
            if (!$canViewEmployees) {
                $notifQuery->where('trigger_type', '!=', 'employee_salary');
            }
            if (!$canViewLoans) {
                $notifQuery->where('trigger_type', '!=', 'loan_payable');
            }
            $notifications = $notifQuery->get(['id', 'title', 'message', 'type', 'trigger_type', 'created_at']);
        }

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
            'chartData'          => $canViewCharts ? $chartData : [],
            'todayIncomeEntries' => $todayIncomeEntries,
            'todayExpenseEntries' => $todayExpenseEntries,
            'notifications'      => $notifications,
            'topProducts'        => $canViewCharts ? $advancedData['top_products'] : [],
            'topCustomers'       => $canViewCharts ? $advancedData['top_customers'] : [],
            'customerAging'      => $canViewCharts ? $advancedData['customer_aging'] : [],
            'supplierAging'      => $canViewCharts ? $advancedData['supplier_aging'] : [],
            'inventoryTurnover'  => $canViewCharts ? $advancedData['inventory_turnover'] : ['turnover' => 0, 'dio' => 0],
            'salesVsPurchase'    => $canViewCharts ? $advancedData['sales_vs_purchase'] : [],
            'paymentMethods'     => $canViewCharts ? $advancedData['payment_method_breakdown'] : [],
            'forecast'           => $canViewCharts ? $advancedData['forecast'] : [],
        ]);
    }

    private function generateAllNotifications($depotId, $userId, bool $includeEmployees = true, bool $includeLoans = true)
    {
        $this->generateLowStockNotifications($depotId, $userId);
        $this->generateSupplierPayableNotifications($depotId, $userId);
        $this->generateCustomerDueNotifications($depotId, $userId);
        if ($includeEmployees) {
            $this->generateEmployeeSalaryNotifications($depotId, $userId);
        }
        if ($includeLoans) {
            $this->generateLoanPayableNotifications($depotId, $userId);
        }
        $this->generateUserDeactivationNotifications($depotId, $userId);
    }

    private function generateLowStockNotifications($depotId, $userId)
    {
        $lowStockProducts = DB::table('products')
            ->where('depot_id', $depotId)
            ->whereNotNull('low_stock_level')
            ->where('stock_in_pcs', '>', 0)
            ->whereColumn('stock_in_pcs', '<=', 'low_stock_level')
            ->get();

        foreach ($lowStockProducts as $product) {
            $title = 'Low Stock Alert';
            $message = "Product {$product->name} is running low on stock. Current stock: {$product->stock_in_pcs} pcs.";
            $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'warning', 'low_stock', 'product', $product->id);
        }

        $lowStockIds = $lowStockProducts->pluck('id')->toArray();
        $deleteQuery = Notification::where('user_id', $userId)
            ->where('depot_id', $depotId)
            ->where('trigger_type', 'low_stock')
            ->where('reference_type', 'product')
            ->where('is_read', false);
        if (!empty($lowStockIds)) {
            $deleteQuery->whereNotIn('reference_id', $lowStockIds);
        }
        $deleteQuery->delete();
    }

    private function generateCustomerDueNotifications($depotId, $userId)
    {
        $customerDues = DB::table('customer_ledgers')
            ->select('customer_id', DB::raw('SUM(debit) - SUM(credit) as net_due'))
            ->where('depot_id', $depotId)
            ->groupBy('customer_id')
            ->get();

        foreach ($customerDues as $item) {
            $customer = DB::table('customers')
                ->where('id', $item->customer_id)
                ->where('depot_id', $depotId)
                ->first();
            if (!$customer) continue;

            if ($item->net_due > 0) {
                $title = 'Pending Customer Due Collection';
                $message = "Pending due Collection to {$customer->organization_name}: " . number_format($item->net_due, 2) . " Taka.";
                $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'warning', 'customer_due', 'customer', $customer->id);
            } else {
                Notification::where('user_id', $userId)
                    ->where('trigger_type', 'customer_due')
                    ->where('reference_type', 'customer')
                    ->where('reference_id', $customer->id)
                    ->where('is_read', false)
                    ->delete();
            }
        }
    }

    private function generateSupplierPayableNotifications($depotId, $userId)
    {
        $supplierPayables = DB::table('supplier_ledgers')
            ->select('supplier_id', DB::raw('SUM(credit) - SUM(debit) as net_payable'))
            ->where('depot_id', $depotId)
            ->groupBy('supplier_id')
            ->get();

        foreach ($supplierPayables as $item) {
            $supplier = DB::table('suppliers')
                ->where('id', $item->supplier_id)
                ->where('depot_id', $depotId)
                ->first();
            if (!$supplier) continue;

            if ($item->net_payable > 0) {
                $title = 'Pending Supplier Payable';
                $message = "Pending payable to {$supplier->company_name}: " . number_format($item->net_payable, 2) . " Taka.";
                $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'warning', 'supplier_payable', 'supplier', $supplier->id);
            } else {
                Notification::where('user_id', $userId)
                    ->where('trigger_type', 'supplier_payable')
                    ->where('reference_type', 'supplier')
                    ->where('reference_id', $supplier->id)
                    ->where('is_read', false)
                    ->delete();
            }
        }
    }

    private function generateEmployeeSalaryNotifications($depotId, $userId)
    {
        $employeeSalaries = DB::table('employee_ledgers')
            ->select('employee_id', DB::raw('SUM(credit) - SUM(debit) as net_due'))
            ->where('depot_id', $depotId)
            ->groupBy('employee_id')
            ->get();

        foreach ($employeeSalaries as $item) {
            $employee = DB::table('employees')
                ->where('id', $item->employee_id)
                ->where('depot_id', $depotId)
                ->first();
            if (!$employee || $employee->status !== 'active') continue;

            if ($item->net_due > 0) {
                $title = 'Pending Employee Salary';
                $message = "Outstanding salary for {$employee->name} ({$employee->designation}): " . number_format($item->net_due, 2) . " Taka.";
                $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'info', 'employee_salary', 'employee', $employee->id);
            } else {
                Notification::where('user_id', $userId)
                    ->where('trigger_type', 'employee_salary')
                    ->where('reference_type', 'employee')
                    ->where('reference_id', $employee->id)
                    ->where('is_read', false)
                    ->delete();
            }
        }
    }

    private function generateLoanPayableNotifications($depotId, $userId)
    {
        $loanPayables = DB::table('loan_ledgers')
            ->select('loan_id', DB::raw('SUM(credit) - SUM(debit) as net_payable'))
            ->where('depot_id', $depotId)
            ->groupBy('loan_id')
            ->get();

        foreach ($loanPayables as $item) {
            $loan = DB::table('loans')
                ->where('id', $item->loan_id)
                ->where('depot_id', $depotId)
                ->first();
            if (!$loan || $loan->status === 'completed') continue;

            if ($item->net_payable > 0) {
                $title = 'Pending Loan Repayment';
                $message = "Pending loan payment to {$loan->lender_name}: " . number_format($item->net_payable, 2) . " Taka.";
                $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'danger', 'loan_payable', 'loan', $loan->id);
            } else {
                Notification::where('user_id', $userId)
                    ->where('trigger_type', 'loan_payable')
                    ->where('reference_type', 'loan')
                    ->where('reference_id', $loan->id)
                    ->where('is_read', false)
                    ->delete();
            }
        }
    }

    private function generateUserDeactivationNotifications($depotId, $userId)
    {
        $today = Carbon::today();
        $user = User::find($userId);

        if ($user && $user->deactivation_scheduled_at) {
            $deactivationDate = Carbon::parse($user->deactivation_scheduled_at);

            if ($deactivationDate->isAfter($today)) {
                $daysLeft = $today->diffInDays($deactivationDate);

                if ($daysLeft <= 7) {
                    $title = 'Account Deactivation Warning';
                    $message = "Account expires in {$daysLeft} day(s) ({$user->deactivation_scheduled_at}).";
                    $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'danger', 'user_deactivation', 'user', $userId);
                }
            }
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
            if ($existing->message !== $message || $existing->title !== $title || $existing->type !== $type) {
                $existing->update([
                    'title'   => $title,
                    'message' => $message,
                    'type'    => $type
                ]);
            }
            return;
        }

        Notification::create([
            'user_id'        => $userId,
            'depot_id'       => $depotId,
            'title'          => $title,
            'message'        => $message,
            'type'           => $type,
            'trigger_type'   => $triggerType,
            'reference_type' => $referenceType,
            'reference_id'   => $referenceId,
            'is_read'        => false,
        ]);
    }


    private function getTopProducts($depotId, $limit = 5)
    {
        return DB::table('sales_items')
            ->join('sales', 'sales_items.sale_id', '=', 'sales.id')
            ->join('products', 'sales_items.product_id', '=', 'products.id')
            ->where('sales.depot_id', $depotId)
            ->where('products.depot_id', $depotId)
            ->select(
                'products.name',
                DB::raw('SUM(sales_items.quantity) as total_quantity'),
                DB::raw('SUM(sales_items.total_price) as revenue')
            )
            ->groupBy('products.id', 'products.name')
            ->orderByDesc('revenue')
            ->limit($limit)
            ->get();
    }

    private function getTopCustomers($depotId, $limit = 5)
    {
        return DB::table('sales')
            ->join('customers', 'sales.customer_id', '=', 'customers.id')
            ->where('sales.depot_id', $depotId)
            ->where('customers.depot_id', $depotId)
            ->select(
                'customers.organization_name',
                DB::raw('COUNT(sales.id) as order_count'),
                DB::raw('SUM(sales.total_amount) as total_spent')
            )
            ->groupBy('customers.id', 'customers.organization_name')
            ->orderByDesc('total_spent')
            ->limit($limit)
            ->get();
    }

    private function getCustomerAging($depotId, $today)
    {
        $aging = DB::table('customer_ledgers')
            ->select('customer_id', DB::raw('SUM(debit) - SUM(credit) as balance'))
            ->where('depot_id', $depotId)
            ->groupBy('customer_id')
            ->having('balance', '>', 0)
            ->get();

        $result = ['0-30' => 0, '31-60' => 0, '61-90' => 0, '90+' => 0];
        foreach ($aging as $item) {
            $lastPayment = DB::table('customer_payments')
                ->where('customer_id', $item->customer_id)
                ->where('depot_id', $depotId)
                ->orderByDesc('payment_date')
                ->value('payment_date');
            if (!$lastPayment) {
                $result['90+'] += $item->balance;
                continue;
            }
            $days = max(0, (int) Carbon::parse($lastPayment)->startOfDay()->diffInDays($today->copy()->startOfDay(), false));
            if ($days <= 30) $result['0-30'] += $item->balance;
            elseif ($days <= 60) $result['31-60'] += $item->balance;
            elseif ($days <= 90) $result['61-90'] += $item->balance;
            else $result['90+'] += $item->balance;
        }
        return $result;
    }

    private function getSupplierAging($depotId, $today)
    {
        $aging = DB::table('supplier_ledgers')
            ->select('supplier_id', DB::raw('SUM(credit) - SUM(debit) as balance'))
            ->where('depot_id', $depotId)
            ->groupBy('supplier_id')
            ->having('balance', '>', 0)
            ->get();

        $result = ['0-30' => 0, '31-60' => 0, '61-90' => 0, '90+' => 0];
        foreach ($aging as $item) {
            $lastPayment = DB::table('supplier_payments')
                ->where('supplier_id', $item->supplier_id)
                ->where('depot_id', $depotId)
                ->orderByDesc('payment_date')
                ->value('payment_date');
            if (!$lastPayment) {
                $result['90+'] += $item->balance;
                continue;
            }
            $days = max(0, (int) Carbon::parse($lastPayment)->startOfDay()->diffInDays($today->copy()->startOfDay(), false));
            if ($days <= 30) $result['0-30'] += $item->balance;
            elseif ($days <= 60) $result['31-60'] += $item->balance;
            elseif ($days <= 90) $result['61-90'] += $item->balance;
            else $result['90+'] += $item->balance;
        }
        return $result;
    }

    private function getInventoryTurnover($depotId, $today)
    {
        $cogs = DB::table('purchase_items')
            ->join('purchases', 'purchase_items.purchase_id', '=', 'purchases.id')
            ->where('purchases.depot_id', $depotId)
            ->whereDate('purchases.date', '<=', $today)
            ->sum(DB::raw('purchase_items.quantity * purchase_items.net_unit_price'));

        $avgInventory = DB::table('products')
            ->where('depot_id', $depotId)
            ->sum(DB::raw('stock_in_pcs * sale_price_small_unit'));

        if ($avgInventory == 0) return ['turnover' => 0, 'dio' => 0];

        $start = $today->copy()->subMonths(12);
        $cogs12 = DB::table('purchase_items')
            ->join('purchases', 'purchase_items.purchase_id', '=', 'purchases.id')
            ->where('purchases.depot_id', $depotId)
            ->whereBetween('purchases.date', [$start, $today])
            ->sum(DB::raw('purchase_items.quantity * purchase_items.net_unit_price'));

        $turnover = ($cogs12 > 0) ? ($cogs12 / $avgInventory) : 0;
        $dio = ($turnover > 0) ? (365 / $turnover) : 0;

        return [
            'turnover' => round($turnover, 2),
            'dio'      => round($dio, 2),
        ];
    }

    private function getSalesVsPurchase($depotId, $today, $days = 30)
    {
        $start = $today->copy()->subDays($days - 1);
        $sales = DB::table('sales')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(total_amount) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$start->toDateString(), $today->toDateString()])
            ->groupBy(DB::raw('DATE(date)'))
            ->get()
            ->keyBy('date');

        $purchases = DB::table('purchases')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(total_amount) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$start->toDateString(), $today->toDateString()])
            ->groupBy(DB::raw('DATE(date)'))
            ->get()
            ->keyBy('date');

        $dates = [];
        for ($i = 0; $i < $days; $i++) {
            $d = $start->copy()->addDays($i)->format('Y-m-d');
            $dates[] = [
                'date'     => $d,
                'sales'    => $sales->has($d) ? $sales[$d]->total : 0,
                'purchase' => $purchases->has($d) ? $purchases[$d]->total : 0,
            ];
        }
        return $dates;
    }

    private function getPaymentMethodBreakdown($depotId, $today)
    {
        $customer = DB::table('customer_payments')
            ->select('payment_method', DB::raw('SUM(amount) as total'))
            ->where('depot_id', $depotId)
            ->whereDate('payment_date', '<=', $today)
            ->groupBy('payment_method')
            ->get();

        $supplier = DB::table('supplier_payments')
            ->select('payment_method', DB::raw('SUM(amount) as total'))
            ->where('depot_id', $depotId)
            ->whereDate('payment_date', '<=', $today)
            ->groupBy('payment_method')
            ->get();

        $combined = [];
        foreach ($customer as $c) {
            $combined[$c->payment_method] = ($combined[$c->payment_method] ?? 0) + $c->total;
        }
        foreach ($supplier as $s) {
            $combined[$s->payment_method] = ($combined[$s->payment_method] ?? 0) + $s->total;
        }

        $result = [];
        foreach ($combined as $method => $amount) {
            $result[] = ['method' => $method, 'amount' => (float) $amount];
        }
        usort($result, fn($a, $b) => $b['amount'] <=> $a['amount']);
        return $result;
    }

    private function getForecast($depotId, $today, $days = 7)
    {
        $start = $today->copy()->subDays(6);
        $sales = DB::table('sales')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$start->toDateString(), $today->toDateString()])
            ->sum('total_amount');

        $avg = ($sales > 0) ? round($sales / 7, 2) : 0;

        $forecast = [];
        for ($i = 1; $i <= 7; $i++) {
            $date = $today->copy()->addDays($i)->format('Y-m-d');
            $forecast[] = ['date' => $date, 'forecast' => $avg];
        }
        return $forecast;
    }


    private function getIncomeSum($depotId, $startDate, $endDate, bool $includeLoans = true)
    {
        $startStr = $startDate->toDateString();
        $endStr = $endDate->toDateString();

        $customerCredits = DB::table('customer_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('credit');

        $purchaseReturns = DB::table('purchase_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $loanCredits = $includeLoans
            ? DB::table('loan_ledgers')
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startStr, $endStr])
                ->sum('credit')
            : 0;

        return (float) ($customerCredits + $purchaseReturns + $loanCredits);
    }

    private function getExpenseSum($depotId, $startDate, $endDate, bool $includeLoans = true, bool $includeEmployees = true)
    {
        $startStr = $startDate->toDateString();
        $endStr = $endDate->toDateString();

        $supplierDebits = DB::table('supplier_ledgers')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('debit');

        $salesReturns = DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $loanDebits = $includeLoans
            ? DB::table('loan_ledgers')
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startStr, $endStr])
                ->sum('debit')
            : 0;

        $employeeDebits = $includeEmployees
            ? DB::table('employee_ledgers')
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startStr, $endStr])
                ->sum('debit')
            : 0;

        return (float) ($supplierDebits + $salesReturns + $loanDebits + $employeeDebits);
    }

    private function getIncomeDaily($depotId, $startDate, $endDate, bool $includeLoans = true)
    {
        $startStr = $startDate->toDateString();
        $endStr = $endDate->toDateString();

        $customerDaily = DB::table('customer_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(credit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $returnDaily = DB::table('purchase_returns')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(total_amount) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $loanDaily = $includeLoans
            ? DB::table('loan_ledgers')
                ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(credit) as total'))
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startStr, $endStr])
                ->groupBy(DB::raw('DATE(date)'))
                ->get()
            : collect();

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

    private function getExpenseDaily($depotId, $startDate, $endDate, bool $includeLoans = true, bool $includeEmployees = true)
    {
        $startStr = $startDate->toDateString();
        $endStr = $endDate->toDateString();

        $supplierDaily = DB::table('supplier_ledgers')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(debit) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $salesReturnDaily = DB::table('sales_returns')
            ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(total_amount) as total'))
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->groupBy(DB::raw('DATE(date)'))
            ->get();

        $loanDaily = $includeLoans
            ? DB::table('loan_ledgers')
                ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(debit) as total'))
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startStr, $endStr])
                ->groupBy(DB::raw('DATE(date)'))
                ->get()
            : collect();

        $employeeDaily = $includeEmployees
            ? DB::table('employee_ledgers')
                ->select(DB::raw('DATE(date) as date'), DB::raw('SUM(debit) as total'))
                ->where('depot_id', $depotId)
                ->whereBetween('date', [$startStr, $endStr])
                ->groupBy(DB::raw('DATE(date)'))
                ->get()
            : collect();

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
        return DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->whereDate('date', $today->toDateString())
            ->where('type', 'income')
            ->select(
                'category as type',
                'reference_no as reference',
                'amount',
                'note'
            )
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($item) {
                return (array) $item;
            })
            ->toArray();
    }

    /**
     * Get today's expense entries from daily_transaction_flows.
     */
    private function getTodayExpenseEntries($depotId, $today)
    {
        return DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->whereDate('date', $today->toDateString())
            ->where('type', 'expense')
            ->select(
                'category as type',
                'reference_no as reference',
                'amount',
                'note'
            )
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($item) {
                return (array) $item;
            })
            ->toArray();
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
            'topProducts'        => [],
            'topCustomers'       => [],
            'customerAging'      => [],
            'supplierAging'      => [],
            'inventoryTurnover'  => ['turnover' => 0, 'dio' => 0],
            'salesVsPurchase'    => [],
            'paymentMethods'     => [],
            'forecast'           => [],
        ]);
    }
}
