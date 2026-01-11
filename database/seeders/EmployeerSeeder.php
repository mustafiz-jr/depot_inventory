<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\Depot;
use Faker\Factory as Faker;

class EmployeeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $faker = Faker::create();
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->info("No depots found. Please seed depots first.");
            return;
        }

        foreach ($depots as $depot) {
            // 1. Ekjon Admin Banano
            DB::table('employees')->insert([
                'depot_id'     => $depot->id,
                'name'         => $faker->name,
                'designation'  => 'Admin',
                'phone'        => $faker->phoneNumber,
                'email'        => $faker->unique()->safeEmail,
                'address'      => $faker->address,
                'joining_date' => $faker->date('Y-m-d', 'now'),
                'salary'       => 50000.00,
                'status'       => 'active',
                'created_at'   => now(),
                'updated_at'   => now(),
            ]);

            // 2. Dui jon Manager Banano
            for ($i = 1; $i <= 2; $i++) {
                DB::table('employees')->insert([
                    'depot_id'     => $depot->id,
                    'name'         => $faker->name,
                    'designation'  => 'Manager',
                    'phone'        => $faker->phoneNumber,
                    'email'        => $faker->unique()->safeEmail,
                    'address'      => $faker->address,
                    'joining_date' => $faker->date('Y-m-d', 'now'),
                    'salary'       => 35000.00,
                    'status'       => 'active',
                    'created_at'   => now(),
                    'updated_at'   => now(),
                ]);
            }
        }

        $this->command->info("Employees seeded successfully: 1 Admin and 2 Managers per Depot.");
    }
}
