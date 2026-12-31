<?php

namespace App\Console\Commands;

use App\Models\Loan;
use App\Services\LoanLifecycleService;
use App\Services\LoanScheduleService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ProcessLoanAccruals extends Command
{
    protected $signature = 'loans:process-accruals
        {--depot= : Optional single depot_id}
        {--date= : Optional YYYY-MM-DD date (defaults to today in Asia/Dhaka)}
        {--dry-run : Preview eligible accruals without writing to DB}';

    protected $description = 'Automatically accrue monthly interest for active principal_only loans set to auto_on_due_day';

    public function handle(LoanLifecycleService $lifecycle, LoanScheduleService $scheduleService): int
    {
        $depotId = $this->option('depot') !== null && $this->option('depot') !== ''
            ? (int) $this->option('depot')
            : null;
        $dateInput = $this->option('date') ?: Carbon::now('Asia/Dhaka')->toDateString();
        $asOf = Carbon::parse($dateInput, 'Asia/Dhaka')->startOfDay();
        $isDryRun = (bool) $this->option('dry-run');

        if ($isDryRun) {
            $yearMonth = $asOf->format('Y-m');
            $query = Loan::where('status', 'active')
                ->where('accrual_mode', 'principal_only')
                ->where('accrual_trigger', 'auto_on_due_day');

            if ($depotId !== null) {
                $query->where('depot_id', $depotId);
            }

            $loans = $query->orderBy('id')->get();
            $eligible = 0;
            $skippedNotDue = 0;
            $skippedExisting = 0;

            foreach ($loans as $loan) {
                $dueDay = $loan->due_day ?: ($loan->start_date ? (int) Carbon::parse($loan->start_date)->day : 1);
                $dueDate = $scheduleService->clampDueDate($asOf->copy()->startOfMonth(), $dueDay);
                if ($dueDate->gt($asOf)) {
                    $skippedNotDue++;
                    continue;
                }
                $uniqueKey = "{$loan->id}:{$yearMonth}";
                if (DB::table('loan_ledgers')->where('accrual_unique_key', $uniqueKey)->exists()) {
                    $skippedExisting++;
                    continue;
                }
                $eligible++;
            }

            $this->info("[DRY-RUN] as_of={$asOf->toDateString()} depot=" . ($depotId ?? 'ALL') .
                " | eligible={$eligible}, skipped_not_due={$skippedNotDue}, skipped_existing={$skippedExisting}");
            return 0;
        }

        $accrued = $lifecycle->accrueDueLoansForDate($depotId, $asOf);
        $this->info("loans:process-accruals complete (as_of={$asOf->toDateString()}, depot=" . ($depotId ?? 'ALL') .
            ", accrued=" . count($accrued) . ")");

        foreach ($accrued as $item) {
            $this->line("  + {$item['loan_code']} | {$item['reference_no']} | {$item['amount']}");
        }

        return 0;
    }
}
