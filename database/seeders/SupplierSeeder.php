<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Supplier;
use Faker\Factory as Faker;

class SupplierSeeder extends Seeder
{
    public function run(): void
    {
        $faker = Faker::create();
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        foreach ($depots as $depot) {
            for ($s = 1; $s <= 5; $s++) {
                Supplier::create([
                    'depot_id'     => $depot->id,
                    'company_name' => "Supplier {$depot->id}_{$s}",
                    'agent_name'   => $faker->name,
                    'email'        => $faker->optional()->email,
                    'phone'        => $faker->phoneNumber,
                    'address'      => $faker->address,
                ]);
            }
        }

        $this->command->info('Suppliers seeded successfully.');
    }
}