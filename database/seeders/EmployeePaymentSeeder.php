<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Employee;
use App\Models\EmployeePayment;
use App\Models\EmployeeLedger;
use Illuminate\Database\Seeder;
use Faker\Factory as Faker;

class EmployeePaymentSeeder extends Seeder
{
    public function run()
    {
        $faker = Faker::create();
        $depots = Depot::all();

        foreach ($depots as $depot) {
            $employees = Employee::where('depot_id', $depot->id)->get();
            foreach ($employees as $employee) {
                // Salary Payment (Jan-June)
                for ($month = 1; $month <= 6; $month++) {
                    $monthName = date('Y-m', strtotime("2026-{$month}-01"));
                    $baseSalary = $employee->salary;
                    $bonus = $faker->randomFloat(2, 0, 500);
                    $deduction = $faker->randomFloat(2, 0, 200);
                    $netSalary = $baseSalary + $bonus - $deduction;

                    $paymentDate = $faker->dateTimeBetween("2026-{$month}-01", "2026-{$month}-28")->format('Y-m-d');

                    $payment = EmployeePayment::create([
                        'employee_id' => $employee->id,
                        'depot_id' => $depot->id,
                        'month' => $monthName,
                        'base_salary' => $baseSalary,
                        'bonus' => $bonus,
                        'deduction' => $deduction,
                        'net_salary' => $netSalary,
                        'payment_date' => $paymentDate,
                        'payment_type' => 'salary pay',
                        'status' => 'paid',
                        'note' => $faker->sentence,
                    ]);

                    EmployeeLedger::create([
                        'employee_id' => $employee->id,
                        'depot_id' => $depot->id,
                        'reference_no' => 'EPL-' . $payment->id,
                        'salary_id' => $payment->id,
                        'description' => 'Salary for ' . $monthName,
                        'debit' => $netSalary,
                        'credit' => 0,
                        'date' => $paymentDate,
                    ]);
                }

                // Advance Payment (3 times)
                for ($i = 0; $i < 3; $i++) {
                    $paymentDate = $faker->dateTimeBetween('2026-01-01', '2026-06-30')->format('Y-m-d');
                    $advance = $faker->randomFloat(2, 100, 500);
                    $payment = EmployeePayment::create([
                        'employee_id' => $employee->id,
                        'depot_id' => $depot->id,
                        'month' => 'january',        
                        'base_salary' => 0,
                        'bonus' => 0,
                        'deduction' => 0,
                        'net_salary' => $advance,
                        'payment_date' => $paymentDate,
                        'payment_type' => 'advance',
                        'status' => 'paid',
                        'note' => $faker->sentence,
                    ]);

                    EmployeeLedger::create([
                        'employee_id' => $employee->id,
                        'depot_id' => $depot->id,
                        'reference_no' => 'EADV-' . $payment->id,
                        'salary_id' => $payment->id,
                        'description' => 'Advance payment',
                        'debit' => $advance,
                        'credit' => 0,
                        'date' => $paymentDate,
                    ]);
                }
            }
        }
    }
}
