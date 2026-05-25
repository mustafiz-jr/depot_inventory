<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        /*
        |--------------------------------------------------------------------------
        | Create Roles
        |--------------------------------------------------------------------------
        */

        $superAdminRole = Role::create([
            'name' => 'Super Admin',
            'description' => 'System Super Administrator',
            'is_active' => true,
        ]);

        $adminRole = Role::create([
            'name' => 'Admin',
            'description' => 'System Administrator',
            'is_active' => true,
        ]);

        $managerRole = Role::create([
            'name' => 'Manager',
            'description' => 'Depot Manager',
            'is_active' => true,
        ]);

        /*
        |--------------------------------------------------------------------------
        | Create Super Admin User
        |--------------------------------------------------------------------------
        */

        User::create([
            'depot_id' => null,
            'role_id' => $superAdminRole->id,
            'name' => 'Super Admin',
            'email' => 'superadmin@example.com',
            'password' => Hash::make('password'),
            'status' => true,
        ]);
    }
}
