<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CustomerSeeder extends Seeder
{
    public function run(): void
    {
        $depots = DB::table('depots')->get();

        foreach ($depots as $depot) {

            DB::table('customers')->insert([
                'depot_id' => $depot->id,
                'organization_name' => $depot->name . ' Customer One',
                'owner_name' => 'Owner One',
                'phone' => '019100000' . $depot->id,
                'email' => 'customer1_depot_' . $depot->id . '@example.com',
                'address' => $depot->address,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('customers')->insert([
                'depot_id' => $depot->id,
                'organization_name' => $depot->name . ' Customer Two',
                'owner_name' => 'Owner Two',
                'phone' => '019200000' . $depot->id,
                'email' => 'customer2_depot_' . $depot->id . '@example.com',
                'address' => $depot->address,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('customers')->insert([
                'depot_id' => $depot->id,
                'organization_name' => $depot->name . ' Customer Three',
                'owner_name' => 'Owner Three',
                'phone' => '019300000' . $depot->id,
                'email' => 'customer3_depot_' . $depot->id . '@example.com',
                'address' => $depot->address,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
