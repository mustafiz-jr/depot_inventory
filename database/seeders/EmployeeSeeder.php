<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Employee;
use App\Models\EmployeePayment;
use App\Models\EmployeeLedger;
use Carbon\Carbon;

class EmployeeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        $globalCounter = 1;

        $salaries = [40000, 35000, 30000];
        $designations = ['Manager', 'Sales Executive', 'Accountant'];

        foreach ($depots as $depot) {
            for ($i = 0; $i < 3; $i++) {
                $employee = Employee::create([
                    'depot_id'     => $depot->id,
                    'name'         => "Employee {$depot->id}_" . ($i + 1),
                    'designation'  => $designations[$i],
                    'phone'        => '01' . rand(100000000, 999999999),
                    'email'        => "emp{$depot->id}_" . ($i + 1) . "@example.com",
                    'address'      => "Address for Employee {$depot->id}_" . ($i + 1),
                    'joining_date' => '2026-01-01',
                    'salary'       => $salaries[$i],
                    'status'       => 'active',
                ]);

                for ($month = 1; $month <= 5; $month++) {
                    $monthName = Carbon::create(2026, $month, 1)->format('F Y');
                    $baseSalary = $employee->salary;
                    $bonus = 0;

                    if ($month == 3 || $month == 5) {
                        $bonus = $baseSalary * 0.5;
                    }

                    $netSalary = $baseSalary + $bonus;

                    $paymentDate = Carbon::create(2026, $month, 1)->endOfMonth();

                    $payment = EmployeePayment::create([
                        'employee_id'   => $employee->id,
                        'depot_id'      => $depot->id,
                        'month'         => $monthName,
                        'base_salary'   => $baseSalary,
                        'bonus'         => $bonus,
                        'deduction'     => 0,
                        'net_salary'    => $netSalary,
                        'payment_date'  => $paymentDate->toDateString(),
                        'payment_type'  => 'salary pay',
                        'status'        => 'paid',
                        'note'          => "Salary for {$monthName}",
                    ]);

                    $day   = $paymentDate->format('d');
                    $monthNum = $paymentDate->format('m');
                    $year  = $paymentDate->format('y');
                    $referenceNo = sprintf('%02s%02s%02s%06d', $day, $monthNum, $year, $globalCounter);
                    $globalCounter++;

                    EmployeeLedger::create([
                        'employee_id'   => $employee->id,
                        'depot_id'      => $depot->id,
                        'reference_no'  => $referenceNo,
                        'salary_id'     => $payment->id,
                        'description'   => "Salary payment for {$monthName}",
                        'debit'         => 0,
                        'credit'        => $netSalary,
                        'date'          => $paymentDate->toDateString(),
                    ]);
                }
            }
        }

        $this->command->info('Employees and salary payments seeded successfully.');
    }
}
