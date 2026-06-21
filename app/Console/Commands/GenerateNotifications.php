<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Notification;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class GenerateNotifications extends Command
{
    protected $signature = 'notifications:generate';
    protected $description = 'Generate all system notifications for all depots based on ledger entries';

    public function handle()
    {
        $depotIds = User::distinct()->pluck('depot_id')->filter();

        foreach ($depotIds as $depotId) {
            $this->generateAllNotifications($depotId);
        }

        $this->info('Notifications generated successfully for all depots.');
        return 0;
    }

    private function generateAllNotifications($depotId)
    {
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

    // 1. Low Stock Notification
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
        Notification::where('user_id', $userId)
            ->where('trigger_type', 'low_stock')
            ->where('reference_type', 'product')
            ->whereNotIn('reference_id', $lowStockIds)
            ->where('is_read', false)
            ->delete();
    }

    private function generateCustomerDueNotifications($depotId, $userId)
    {
        $customerDues = DB::table('customer_ledgers')
            ->select('customer_id', DB::raw('SUM(debit) - SUM(credit) as net_due'))
            ->where('depot_id', $depotId)
            ->groupBy('customer_id')
            ->get();

        foreach ($customerDues as $item) {
            $customer = DB::table('customers')->where('id', $item->customer_id)->first();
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
            $supplier = DB::table('suppliers')->where('id', $item->supplier_id)->first();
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
            $employee = DB::table('employees')->where('id', $item->employee_id)->first();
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
            $loan = DB::table('loans')->where('id', $item->loan_id)->first();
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
}
