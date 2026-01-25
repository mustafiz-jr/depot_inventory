<?php

namespace App\Console\Commands;

use Carbon\Month;
use Illuminate\Console\Command;

class AutoGenerateSalary extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'salary:generate';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Command description';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $employees = \App\Models\Employee::where('status', 'active')->get();
        $month = now()->format('F Y');
        $date = now()->startOfMonth()->format('Y-m-d');

        foreach ($employees as $employee) {

            $exists = \App\Models\EmployeeSalary::where('employee_id', $employee->id)
                ->where('month', $month)
                ->exists();

            if (!$exists) {
                \Illuminate\Support\Facades\DB::transaction(function () use ($employee, $month, $date) {

                    $depotPart = str_pad($employee->depot_id, 2, '0', STR_PAD_LEFT);
                    $empPart   = str_pad($employee->id, 2, '0', STR_PAD_LEFT);

                    $lastId = \App\Models\EmployeeSalary::max('id') ?? 0;
                    $serialPart = str_pad($lastId + 1, 8, '0', STR_PAD_LEFT);

                    $reference_no = $depotPart . $empPart . $serialPart;

                    $salary = \App\Models\EmployeeSalary::create([
                        'employee_id'  => $employee->id,
                        'depot_id'     => $employee->depot_id,
                        'reference_no' => $reference_no,
                        'month'        => $month,
                        'base_salary'  => $employee->salary,
                        'net_salary'   => $employee->salary,
                        'status'       => 'pending',
                        'payment_date' => now(),
                        'payment_type' => 'salary generated',
                        'note'         => 'Salary Generate for the month of ' . $month,
                    ]);

                    $lastBalance = \App\Models\EmployeeLedger::where('employee_id', $employee->id)
                        ->latest('id')
                        ->value('balance') ?? 0;

                    \App\Models\EmployeeLedger::create([
                        'employee_id' => $employee->id,
                        'depot_id'    => $employee->depot_id,
                        'salary_id'   => $salary->id,
                        'description' => "Salary generated for " . $month,
                        'debit'       => 0,
                        'credit'      => $salary->net_salary,
                        'balance'     => $lastBalance + $salary->net_salary,
                        'date'        => $date,
                    ]);
                });
            }
        }
        $this->info('Salary generation process completed for ' . $month);
    }
}
