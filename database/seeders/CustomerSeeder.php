<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Customer;
use Faker\Factory as Faker;

class CustomerSeeder extends Seeder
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
            for ($c = 1; $c <= 5; $c++) {
                Customer::create([
                    'depot_id'          => $depot->id,
                    'organization_name' => "Customer {$depot->id}_{$c}",
                    'owner_name'        => $faker->name,
                    'phone'             => $faker->phoneNumber,
                    'email'             => $faker->optional()->email,
                    'address'           => $faker->address,
                ]);
            }
        }

        $this->command->info('Customers seeded successfully.');
    }
}