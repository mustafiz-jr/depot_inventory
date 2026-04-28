<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('users')->updateOrInsert(
            ['email' => 'superadmin@example.com'],
            [
                'name' => 'Super Admin',
                'password' => Hash::make('12345678'),
                'role_id' => 1,
                'depot_id' => null,
                'status' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        $depots = DB::table('depots')->get();

        foreach ($depots as $depot) {
            DB::table('users')->insert([
                'name' => $depot->name . ' Admin',
                'email' => 'admin_' . $depot->id . '@example.com',
                'password' => Hash::make('password'),
                'role_id' => 2,
                'depot_id' => $depot->id,
                'status' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('users')->insert([
                'name' => $depot->name . ' Manager',
                'email' => 'manager_' . $depot->id . '@example.com',
                'password' => Hash::make('password'),
                'role_id' => 3,
                'depot_id' => $depot->id,
                'status' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
