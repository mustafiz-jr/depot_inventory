<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class EmployeeSeeder extends Seeder
{
    public function run(): void
    {
        $depots = DB::table('depots')->get();

        foreach ($depots as $depot) {

            DB::table('employees')->insert([
                'depot_id' => $depot->id,
                'name' => $depot->name . ' Manager',
                'designation' => 'Manager',
                'phone' => '017300000' . $depot->id,
                'email' => 'manager_' . $depot->id . '@example.com',
                'address' => $depot->address,
                'joining_date' => now()->subYears(2)->toDateString(),
                'salary' => 40000,
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('employees')->insert([
                'depot_id' => $depot->id,
                'name' => $depot->name . ' Warehouse Keeper',
                'designation' => 'Warehouse Keeper',
                'phone' => '017400000' . $depot->id,
                'email' => 'warehouse_' . $depot->id . '@example.com',
                'address' => $depot->address,
                'joining_date' => now()->subYears(1)->toDateString(),
                'salary' => 25000,
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('employees')->insert([
                'depot_id' => $depot->id,
                'name' => $depot->name . ' Accountant',
                'designation' => 'Accountant',
                'phone' => '017500000' . $depot->id,
                'email' => 'accountant_' . $depot->id . '@example.com',
                'address' => $depot->address,
                'joining_date' => now()->subYears(3)->toDateString(),
                'salary' => 35000,
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
