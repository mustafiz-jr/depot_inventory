<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Loan;
use App\Models\Notification;
use App\Models\User;
use App\Services\LoanLifecycleService;
use App\Services\LoanScheduleService;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class GenerateNotifications extends Command
{
    protected $signature = 'notifications:generate
        {--date= : Optional YYYY-MM-DD reference date (defaults to today in Asia/Dhaka)}
        {--dry-run : Preview loan reminders without writing to DB}';

    protected $description = 'Generate all system notifications for all depots based on ledger entries and loan schedules';

    private Carbon $today;
    private bool $isDryRun = false;
    private int $dryRunReminderCount = 0;

    public function handle()
    {
        $dateOpt = $this->option('date');
        $this->today = $dateOpt
            ? Carbon::parse($dateOpt, 'Asia/Dhaka')->startOfDay()
            : Carbon::now('Asia/Dhaka')->startOfDay();
        $this->isDryRun = (bool) $this->option('dry-run');

        if ($this->isDryRun) {
            $depotIds = DB::table('loans')->where('status', 'active')->distinct()->pluck('depot_id')->filter();
            foreach ($depotIds as $depotId) {
                $this->generatePhase2LoanReminders((int) $depotId, []);
            }
            $this->info("[DRY-RUN] date={$this->today->toDateString()} | loan_reminders_previewed={$this->dryRunReminderCount}");
            return 0;
        }

        $depotIds = User::distinct()->pluck('depot_id')->filter();

        foreach ($depotIds as $depotId) {
            $this->generateAllNotifications((int) $depotId);
        }

        $this->info('Notifications generated successfully for all depots.');
        return 0;
    }

    private function generateAllNotifications($depotId)
    {
        $userIds = User::where('depot_id', $depotId)->pluck('id')->all();

        foreach ($userIds as $userId) {
            $this->generateLowStockNotifications($depotId, $userId);
            $this->generateSupplierPayableNotifications($depotId, $userId);
            $this->generateCustomerDueNotifications($depotId, $userId);
            $this->generateEmployeeSalaryNotifications($depotId, $userId);
            $this->generateLoanPayableNotifications($depotId, $userId);
            $this->generateUserDeactivationNotifications($depotId, $userId);
        }

        // Batched Phase 2 Loan Schedule Reminders (4 tiers + manual interest review)
        $this->generatePhase2LoanReminders((int) $depotId, $userIds);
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
            ->select('loan_id', DB::raw('SUM(debit) - SUM(credit) as net_payable'))
            ->where('depot_id', $depotId)
            ->groupBy('loan_id')
            ->get();

        foreach ($loanPayables as $item) {
            $loan = DB::table('loans')->where('id', $item->loan_id)->first();
            if (!$loan || $loan->status === 'completed') continue;

            if ($item->net_payable > 0.01) {
                $code = !empty($loan->loan_code) ? $loan->loan_code : 'LN-#' . $loan->id;
                $title = 'Pending Loan Repayment';
                $message = "Pending loan payment to {$loan->lender_name} ({$code}): " . number_format($item->net_payable, 2) . " Taka.";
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

    /**
     * Phase 2 4-Tier Loan Reminders (Asia/Dhaka):
     *   - loan_due_7d    : due in exactly 7 days
     *   - loan_due_3d    : due in exactly 3 days
     *   - loan_due_today : due today
     *   - loan_overdue   : past due date (updates schedule status 'pending' -> 'overdue' safely)
     *   - loan_interest_review : manual_review principal_only loans missing current month's accrual
     *
     * Deduplication: unique per (user_id, depot_id, trigger_type, reference_type, reference_id).
     * Never flips already-read notifications back to unread inside the same tier.
     */
    private function generatePhase2LoanReminders(int $depotId, array $userIds): void
    {
        $scheduleService = app(LoanScheduleService::class);
        $lifecycleService = app(LoanLifecycleService::class);
        $today = $this->today;
        $yearMonth = $today->format('Y-m');

        $activeLoans = Loan::where('depot_id', $depotId)
            ->where('status', 'active')
            ->get()
            ->keyBy('id');

        if ($activeLoans->isEmpty()) {
            return;
        }

        $loanIds = $activeLoans->keys()->all();

        // Source A: Non-superseded unpaid loan_schedules rows
        $schedules = DB::table('loan_schedules')
            ->where('depot_id', $depotId)
            ->whereIn('loan_id', $loanIds)
            ->whereIn('status', ['pending', 'partial', 'overdue'])
            ->get();

        foreach ($schedules as $sched) {
            $loan = $activeLoans->get($sched->loan_id);
            if (!$loan) continue;

            $remaining = round((float) $sched->expected_total - (float) $sched->paid_total, 2);
            if ($remaining <= 0.01) continue;

            $dueDate = Carbon::parse($sched->due_date, 'Asia/Dhaka')->startOfDay();
            $daysUntil = $today->diffInDays($dueDate, false);
            $code = $scheduleService->loanCodeDisplay($loan);
            $amtStr = number_format($remaining, 2);
            $dateStr = $dueDate->toDateString();

            $tier = null;
            $type = 'info';
            $title = '';
            $message = '';

            if ($daysUntil === 7) {
                $tier = 'loan_due_7d';
                $type = 'info';
                $title = 'Loan Installment Due in 7 Days';
                $message = "{$loan->lender_name} ({$code}): EMI {$amtStr} TK due in 7 days ({$dateStr}).";
            } elseif ($daysUntil === 3) {
                $tier = 'loan_due_3d';
                $type = 'warning';
                $title = 'Loan Installment Due in 3 Days';
                $message = "{$loan->lender_name} ({$code}): EMI {$amtStr} TK due in 3 days ({$dateStr}).";
            } elseif ($daysUntil === 0) {
                $tier = 'loan_due_today';
                $type = 'warning';
                $title = 'Loan Installment Due Today';
                $message = "{$loan->lender_name} ({$code}): EMI {$amtStr} TK is due today ({$dateStr}).";
            } elseif ($daysUntil < 0) {
                $tier = 'loan_overdue';
                $type = 'danger';
                $overdueDays = abs($daysUntil);
                $title = 'Loan Installment Overdue';
                $message = "{$loan->lender_name} ({$code}): EMI {$amtStr} TK is overdue by {$overdueDays} day(s) ({$dateStr}).";

                if (!$this->isDryRun && $sched->status === 'pending') {
                    DB::table('loan_schedules')
                        ->where('id', $sched->id)
                        ->update(['status' => 'overdue', 'updated_at' => now()]);
                }
            }

            if ($tier) {
                if ($this->isDryRun) {
                    $this->dryRunReminderCount++;
                    $this->line("  [{$tier}] {$message}");
                } else {
                    foreach ($userIds as $userId) {
                        $this->createReminderOnce($userId, $depotId, $title, $message, $type, $tier, 'loan_schedule', (int) $sched->id);
                    }
                }
            }
        }

        // Source B: manual_review principal_only loans missing current month interest_increase
        $accruedLoanIds = DB::table('loan_ledgers')
            ->where('depot_id', $depotId)
            ->whereIn('loan_id', $loanIds)
            ->where('entry_type', 'interest_increase')
            ->where('accrual_month', $yearMonth)
            ->pluck('loan_id')
            ->flip();

        $principalSums = DB::table('loan_ledgers')
            ->where('depot_id', $depotId)
            ->whereIn('loan_id', $loanIds)
            ->selectRaw('loan_id, COALESCE(SUM(principal_delta), 0) as rem_p')
            ->groupBy('loan_id')
            ->pluck('rem_p', 'loan_id');

        foreach ($activeLoans as $loan) {
            if ($loan->accrual_mode !== 'principal_only' || $loan->accrual_trigger !== 'manual_review') {
                continue;
            }
            if (isset($accruedLoanIds[$loan->id])) {
                continue;
            }

            $remP = max(0.0, (float) ($principalSums[$loan->id] ?? 0));
            if ($remP <= 0.01) continue;

            $dueDay = $loan->due_day ?: ($loan->start_date ? (int) Carbon::parse($loan->start_date)->day : 1);
            $dueDate = $scheduleService->clampDueDate($today->copy()->startOfMonth(), $dueDay);
            $daysUntil = $today->diffInDays($dueDate, false);

            if (in_array($daysUntil, [7, 3, 0], true) || $daysUntil < 0) {
                $rateInfo = $lifecycleService->resolveRateForMonth($loan, $yearMonth);
                $monthlyRate = $scheduleService->monthlyPeriodicRate($rateInfo['rate'], $rateInfo['rate_period']);
                $estInterest = round($remP * $monthlyRate, 2);
                $code = $scheduleService->loanCodeDisplay($loan);
                $title = 'Monthly Loan Interest Needs Review';
                $message = "{$loan->lender_name} ({$code}): Est. {$yearMonth} interest " . number_format($estInterest, 2) . " TK needs 1-click confirmation (due {$dueDate->toDateString()}).";

                if ($this->isDryRun) {
                    $this->dryRunReminderCount++;
                    $this->line("  [loan_interest_review] {$message}");
                } else {
                    foreach ($userIds as $userId) {
                        $this->createReminderOnce($userId, $depotId, $title, $message, 'warning', 'loan_interest_review', 'loan', (int) $loan->id);
                    }
                }
            }
        }
    }

    /**
     * Tier-scoped idempotent reminder creator:
     * Never duplicates or flips an already-read notification back to unread within the same tier.
     */
    private function createReminderOnce(int $userId, int $depotId, string $title, string $message, string $type, string $triggerType, string $referenceType, int $referenceId): void
    {
        $exists = Notification::where('user_id', $userId)
            ->where('depot_id', $depotId)
            ->where('trigger_type', $triggerType)
            ->where('reference_type', $referenceType)
            ->where('reference_id', $referenceId)
            ->first();

        if ($exists) {
            if (!$exists->is_read && ($exists->message !== $message || $exists->title !== $title)) {
                $exists->update(['title' => $title, 'message' => $message, 'type' => $type]);
            }
            return;
        }

        Notification::create([
            'user_id' => $userId,
            'depot_id' => $depotId,
            'title' => $title,
            'message' => $message,
            'type' => $type,
            'trigger_type' => $triggerType,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
            'is_read' => false,
        ]);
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
