<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SupplierSeeder extends Seeder
{
    public function run(): void
    {
        $depots = DB::table('depots')->get();

        foreach ($depots as $depot) {


            DB::table('suppliers')->insert([
                'depot_id' => $depot->id,
                'company_name' => $depot->name . ' Supplier One',
                'agent_name' => 'Agent One',
                'email' => 'supplier1_depot_' . $depot->id . '@example.com',
                'phone' => '018100000' . $depot->id,
                'address' => $depot->address,
                'created_at' => now(),
                'updated_at' => now(),
            ]);


            DB::table('suppliers')->insert([
                'depot_id' => $depot->id,
                'company_name' => $depot->name . ' Supplier Two',
                'agent_name' => 'Agent Two',
                'email' => 'supplier2_depot_' . $depot->id . '@example.com',
                'phone' => '018200000' . $depot->id,
                'address' => $depot->address,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
