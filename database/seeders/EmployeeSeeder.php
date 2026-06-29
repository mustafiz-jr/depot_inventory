<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Employee;

class EmployeeSeeder extends Seeder
{
    public function run(): void
    {
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        $salaries = [40000, 35000, 30000];
        $designations = ['Manager', 'Sales Executive', 'Accountant'];

        foreach ($depots as $depot) {
            for ($i = 0; $i < 3; $i++) {
                Employee::create([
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
            }
        }

        $this->command->info('Employees seeded successfully.');
    }
}