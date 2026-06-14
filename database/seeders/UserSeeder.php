<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Role;
use App\Models\Depot;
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
        | Create Super Admin User (no depot)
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

        /*
        |--------------------------------------------------------------------------
        | Create 3 Depots and their Admin Users
        |--------------------------------------------------------------------------
        */

        $depotData = [
            ['name' => 'Depot 1', 'username' => 'depot1', 'owner_name' => 'Owner One', 'phone' => '0111111111', 'address' => 'Dhaka, Bangladesh'],
            ['name' => 'Depot 2', 'username' => 'depot2', 'owner_name' => 'Owner Two', 'phone' => '0222222222', 'address' => 'Chittagong, Bangladesh'],
            ['name' => 'Depot 3', 'username' => 'depot3', 'owner_name' => 'Owner Three', 'phone' => '0333333333', 'address' => 'Rajshahi, Bangladesh'],
        ];

        foreach ($depotData as $index => $data) {
            $depot = Depot::create([
                'name' => $data['name'],
                'username' => $data['username'],
                'owner_name' => $data['owner_name'],
                'phone' => $data['phone'],
                'address' => $data['address'],
            ]);

            User::create([
                'depot_id' => $depot->id,
                'role_id' => $adminRole->id,   
                'name' => $data['owner_name'],
                'email' => "admin_" . ($index + 1) . "@example.com",
                'password' => Hash::make('password'),
                'status' => true,
            ]);
        }
    }
}
