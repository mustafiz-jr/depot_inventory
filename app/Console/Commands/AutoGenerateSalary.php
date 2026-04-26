<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Employee;
use App\Models\EmployeeSalary;
use App\Models\EmployeeLedger;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class AutoGenerateSalary extends Command
{
    protected $signature = 'salary:generate';
    protected $description = 'Generating Salary for Active Employees';

    public function handle()
    {
        $month = Carbon::now()->format('F Y');
        $date = Carbon::now()->startOfMonth()->format('Y-m-d');

        $employees = Employee::where('status', 'active')->get();

        foreach ($employees as $employee) {

            $exists = EmployeeSalary::where('employee_id', $employee->id)
                ->where('month', $month)
                ->exists();

            if (!$exists) {
                DB::transaction(function () use ($employee, $month, $date) {

                    $depotPart = str_pad($employee->depot_id, 2, '0', STR_PAD_LEFT);
                    $empPart   = str_pad($employee->id, 2, '0', STR_PAD_LEFT);
                    $lastId    = EmployeeSalary::max('id') ?? 0;
                    $serialPart = str_pad($lastId + 1, 8, '0', STR_PAD_LEFT);
                    $reference_no = $depotPart . $empPart . $serialPart;

                    $salary = EmployeeSalary::create([
                        'employee_id'  => $employee->id,
                        'depot_id'     => $employee->depot_id,
                        'reference_no' => $reference_no,
                        'month'        => $month,
                        'base_salary'  => $employee->salary,
                        'net_salary'   => $employee->salary,
                        'status'       => 'pending',
                        'payment_date' => null,
                        'payment_type' => 'salary generated',
                        'note'         => 'Salary Generate for the month of ' . $month,
                    ]);

                    EmployeeLedger::create([
                        'employee_id' => $employee->id,
                        'depot_id'    => $employee->depot_id,
                        'salary_id'   => $salary->id,
                        'description' => "Salary generated for " . $month,
                        'debit'       => 0,
                        'credit'      => $salary->net_salary,
                        'date'        => $date,
                    ]);
                });
            }
        }

        $this->info('Salary generation process completed for ' . $month);
    }
}
