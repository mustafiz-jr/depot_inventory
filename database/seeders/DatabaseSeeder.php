<?php

namespace Database\Seeders;

use App\Models\User;
use Database\Seeders\PurchaseSeeder as SeedersPurchaseSeeder;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Database\Seeders\PurchaseSeeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(
            [
                RoleSeeder::class,
                DepotSeeder::class,
                UserSeeder::class,
                SupplierSeeder::class,
                CustomerSeeder::class,
                // ProductSeeder::class,
                // LoanSeeder::class,
                EmployeeSeeder::class,
                PurchaseSeeder::class,
                // SaleSeeder::class,
            ]
        );
    }
}
