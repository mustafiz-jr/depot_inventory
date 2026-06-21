<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Notification;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\Customer;
use App\Models\EmployeePayment;
use App\Models\Loan;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class GenerateNotifications extends Command
{
    protected $signature = 'notifications:generate';
    protected $description = 'Generate all system notifications for all depots';

    public function handle()
    {
        // Get all depot IDs that have at least one user
        $depotIds = User::distinct()->pluck('depot_id')->filter();

        foreach ($depotIds as $depotId) {
            $this->generateAllNotifications($depotId);
        }

        $this->info('Notifications generated for all depots.');
        return 0;
    }

    private function generateAllNotifications($depotId)
    {
        // Get all users for this depot
        $userIds = User::where('depot_id', $depotId)->pluck('id');

        foreach ($userIds as $userId) {
            $this->generateLowStockNotifications($depotId, $userId);
            $this->generateSupplierPayableNotifications($depotId, $userId);
            $this->generateCustomerDueNotifications($depotId, $userId);
            $this->generateEmployeeSalaryNotifications($depotId, $userId);
            $this->generateLoanPayableNotifications($depotId, $userId);
            $this->generateUserDeactivationNotifications($depotId, $userId);
        }
    }

    // ------------------- Individual Generators -------------------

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
        if ($day < 10 || $day > 28) return;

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
            if (!$employee) continue;
            $title = 'Employee Salary Payable';
            $message = "Salary for {$employee->name} ({$month}) of {$salary->net_salary} Taka is pending.";
            $this->createOrUpdateNotification($userId, $depotId, $title, $message, 'warning', 'employee_salary', 'employee_payment', $salary->id);
        }
    }

    private function generateLoanPayableNotifications($depotId, $userId)
    {
        $today = Carbon::today();
        $day = $today->day;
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
}
