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
                // SuperAdminSeeder::class,
                UserSeeder::class,

                SupplierSeeder::class,    
                CustomerSeeder::class,    
                EmployeeSeeder::class,    
                LoanSeeder::class,        

                ProductSeeder::class,

                PurchaseSeeder::class,
                SaleSeeder::class,

                PurchaseReturnSeeder::class,
                SalesReturnSeeder::class,

                SupplierPaymentSeeder::class,
                CustomerPaymentSeeder::class,
                EmployeePaymentSeeder::class,
                LoanPaymentSeeder::class,

                DailyTransactionFlowSeeder::class,
            ]
        );
    }
}
