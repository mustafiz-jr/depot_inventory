<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DepotSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('depots')->insert([
            [
                'name' => 'Dhaka Central Depot',
                'username' => 'dhaka_depot',
                'owner_name' => 'Abdur Rahman',
                'address' => 'Dhaka',
                'phone' => '01710000001',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Chittagong Depot',
                'username' => 'ctg_depot',
                'owner_name' => 'Kamal Hossain',
                'address' => 'Chittagong',
                'phone' => '01710000002',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Khulna Depot',
                'username' => 'khulna_depot',
                'owner_name' => 'Asaduzzaman',
                'address' => 'Khulna',
                'phone' => '01710000003',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Rajshahi Depot',
                'username' => 'rajshahi_depot',
                'owner_name' => 'Mehedi Hasan',
                'address' => 'Rajshahi',
                'phone' => '01710000004',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Sylhet Depot',
                'username' => 'sylhet_depot',
                'owner_name' => 'Sabbir Ahmed',
                'address' => 'Sylhet',
                'phone' => '01710000005',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }
}
