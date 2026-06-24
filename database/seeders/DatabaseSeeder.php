<?php

namespace Database\Seeders;


use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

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
                SuperAdminSeeder::class,
                //   UserSeeder::class,
                // SupplierSeeder::class,
                // CustomerSeeder::class,
                // ProductSeeder::class,
                // EmployeeSeeder::class,
                // LoanSeeder::class,
                // PurchaseSeeder::class,
                // SaleSeeder::class,
            ]
        );
    }
}
