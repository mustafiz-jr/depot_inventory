<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class SuperAdminSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $superAdminRole = Role::firstOrCreate(
            ['name' => 'Super Admin'],
            ['description' => 'System Super Administrator', 'is_active' => true]
        );

        $adminRole = Role::firstOrCreate(
            ['name' => 'Admin'],
            ['description' => 'System Administrator', 'is_active' => true]
        );

        $managerRole = Role::firstOrCreate(
            ['name' => 'Manager'],
            ['description' => 'Depot Manager', 'is_active' => true]
        );

        User::firstOrCreate(
            ['email' => 'mustafijjr@gmail.com'],
            [
                'depot_id' => null,
                'role_id' => $superAdminRole->id,
                'name' => 'Mustafizur Rahman',
                'password' => Hash::make('mustafizjr'),
                'status' => true,
            ]
        );
    }
}
