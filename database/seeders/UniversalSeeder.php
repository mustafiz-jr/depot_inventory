<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\Depot;
use App\Models\User;
use App\Models\Supplier;
use App\Models\Product;
use App\Models\Customer;
use App\Models\Employee;
use App\Models\Loan;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\PurchaseReturnItem;
use App\Models\Sale;
use App\Models\SalesItem;
use App\Models\SalesReturn;
use App\Models\SalesReturnItem;
use App\Models\SupplierPayment;
use App\Models\CustomerPayment;
use App\Models\EmployeePayment;
use App\Models\SupplierLedger;
use App\Models\CustomerLedger;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
use App\Models\EmployeeLedger;
use Carbon\Carbon;
use Faker\Factory as Faker;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UniversalSeeder extends Seeder
{
    // Toggle each feature on/off
    private $enabled = [
        'roles'          => true,
        'depots'         => true,
        'users'          => true,
        'suppliers'      => true,
        'products'       => true,
        'customers'      => true,
        'employees'      => true,
        'loans'          => true,
        'purchases'      => true,
        'purchase_returns' => true,
        'sales'          => true,
        'sales_returns'  => true,
        'supplier_payments' => true,
        'customer_payments' => true,
        'employee_salaries' => true,
        'supplier_ledgers' => true,
        'customer_ledgers' => true,
        'loan_ledgers'   => true,
        'employee_ledgers' => true,
    ];

    // Counters for invoice / reference numbers
    private $purchaseCounter = 1;
    private $purchaseReturnCounter = 1;
    private $saleCounter = 1;
    private $saleReturnCounter = 1;
    private $ledgerRefCounter = 1;

    private $faker;

    public function run()
    {
        $this->faker = Faker::create();

        // 1. Roles
        if ($this->enabled['roles']) {
            $this->createRoles();
        }

        // 2. Depots
        if ($this->enabled['depots']) {
            $this->createDepots();
        }

        // 3. Users
        if ($this->enabled['users']) {
            $this->createUsers();
        }

        // 4. Suppliers
        if ($this->enabled['suppliers']) {
            $this->createSuppliers();
        }

        // 5. Products
        if ($this->enabled['products']) {
            $this->createProducts();
        }

        // 6. Customers
        if ($this->enabled['customers']) {
            $this->createCustomers();
        }

        // 7. Employees
        if ($this->enabled['employees']) {
            $this->createEmployees();
        }

        // 8. Loans (creates loan records, but not payments/ledgers yet)
        if ($this->enabled['loans']) {
            $this->createLoans();
        }

        // 9. Purchases & Purchase Items (updates stock)
        if ($this->enabled['purchases']) {
            $this->createPurchases();
        }

        // 10. Purchase Returns (reduces stock)
        if ($this->enabled['purchase_returns']) {
            $this->createPurchaseReturns();
        }

        // 11. Sales & Sales Items (reduces stock)
        if ($this->enabled['sales']) {
            $this->createSales();
        }

        // 12. Sales Returns (increases stock)
        if ($this->enabled['sales_returns']) {
            $this->createSalesReturns();
        }

        // 13. Supplier Payments
        if ($this->enabled['supplier_payments']) {
            $this->createSupplierPayments();
        }

        // 14. Customer Payments
        if ($this->enabled['customer_payments']) {
            $this->createCustomerPayments();
        }

        // 15. Employee Salaries & Payments
        if ($this->enabled['employee_salaries']) {
            $this->createEmployeeSalaries();
        }

        // 16. Supplier Ledgers
        if ($this->enabled['supplier_ledgers']) {
            $this->createSupplierLedgers();
        }

        // 17. Customer Ledgers
        if ($this->enabled['customer_ledgers']) {
            $this->createCustomerLedgers();
        }

        // 18. Loan Ledgers (generates EMIs and payments automatically)
        if ($this->enabled['loan_ledgers']) {
            $this->createLoanLedgers();
        }

        // 19. Employee Ledgers
        if ($this->enabled['employee_ledgers']) {
            $this->createEmployeeLedgers();
        }
    }

    // ------------------------------------------------------------------
    // Creation Methods
    // ------------------------------------------------------------------

    private function createRoles()
    {
        $roles = ['super-admin', 'admin', 'manager'];
        foreach ($roles as $role) {
            Role::firstOrCreate(['name' => $role]);
        }
    }

    private function createDepots()
    {
        for ($i = 1; $i <= 5; $i++) {
            Depot::firstOrCreate(
                ['username' => "admin_{$i}@example.com"],
                [
                    'name'       => "Depot {$i}",
                    'owner_name' => "Owner {$i}",
                    'address'    => "Address {$i}, Dhaka",
                    'phone'      => "01{$i}xxxxxxxx",
                ]
            );
        }
    }

    private function createUsers()
    {
        $superRole = Role::where('name', 'super-admin')->first();
        User::firstOrCreate(
            ['email' => 'superadmin@gmail.com'],
            [
                'name'     => 'Super Admin',
                'password' => Hash::make('password'),
                'role_id'  => $superRole->id,
                'depot_id' => null,
                'status'   => 1,
            ]
        );

        $adminRole = Role::where('name', 'admin')->first();
        $managerRole = Role::where('name', 'manager')->first();

        foreach (Depot::all() as $depot) {
            User::firstOrCreate(
                ['email' => "admin_{$depot->id}@example.com"],
                [
                    'name'     => "Admin Depot {$depot->id}",
                    'password' => Hash::make('password'),
                    'role_id'  => $adminRole->id,
                    'depot_id' => $depot->id,
                    'status'   => 1,
                ]
            );

            User::firstOrCreate(
                ['email' => "manager_{$depot->id}@example.com"],
                [
                    'name'     => "Manager Depot {$depot->id}",
                    'password' => Hash::make('password'),
                    'role_id'  => $managerRole->id,
                    'depot_id' => $depot->id,
                    'status'   => 1,
                ]
            );
        }
    }

    private function createSuppliers()
    {
        foreach (Depot::all() as $depot) {
            for ($i = 1; $i <= 5; $i++) {
                Supplier::create([
                    'depot_id'      => $depot->id,
                    'company_name'  => $this->faker->company,
                    'agent_name'    => $this->faker->name,
                    'email'         => $this->faker->unique()->safeEmail,
                    'phone'         => $this->faker->phoneNumber,
                    'address'       => $this->faker->address,
                ]);
            }
        }
    }

    private function createProducts()
    {
        foreach (Supplier::with('depot')->get() as $supplier) {
            $depotId = $supplier->depot_id;
            $supplierId = $supplier->id;
            $prefix = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $supplier->company_name), 0, 2));
            if (strlen($prefix) < 2) $prefix = str_pad($prefix, 2, 'X');

            $depotPad = str_pad($depotId, 2, '0', STR_PAD_LEFT);
            $supplierPad = str_pad($supplierId, 2, '0', STR_PAD_LEFT);

            for ($i = 1; $i <= 10; $i++) {
                $serial = str_pad($i, 6, '0', STR_PAD_LEFT);
                $productCode = "{$prefix}-{$depotPad}{$supplierPad}{$serial}";

                $pcsPerCarton = $this->faker->randomElement([12, 24, 30, 50]);
                $buyPriceSmall = $this->faker->randomFloat(2, 20, 200);
                $salePriceSmall = $buyPriceSmall * $this->faker->randomFloat(2, 1.2, 1.8);

                Product::create([
                    'depot_id'            => $depotId,
                    'supplier_id'         => $supplierId,
                    'name'                => $this->faker->word . ' ' . $this->faker->randomElement(['Rice', 'Biscuit', 'Juice', 'Oil', 'Spice']),
                    'code'                => $productCode,
                    'pcs_per_carton'      => $pcsPerCarton,
                    'stock_in_pcs'        => 0, // will be updated via purchases
                    'low_stock_level'     => 50,
                    'buy_price_big_unit'  => $buyPriceSmall * $pcsPerCarton,
                    'sale_price_big_unit' => $salePriceSmall * $pcsPerCarton,
                    'buy_price_small_unit' => $buyPriceSmall,
                    'sale_price_small_unit' => $salePriceSmall,
                    'big_unit_name'       => 'Carton',
                    'small_unit_name'     => 'Pcs',
                ]);
            }
        }
    }

    private function createCustomers()
    {
        foreach (Depot::all() as $depot) {
            for ($i = 1; $i <= 5; $i++) {
                Customer::create([
                    'depot_id'            => $depot->id,
                    'organization_name'   => $this->faker->company,
                    'owner_name'          => $this->faker->name,
                    'phone'               => $this->faker->phoneNumber,
                    'email'               => $this->faker->unique()->safeEmail,
                    'address'             => $this->faker->address,
                ]);
            }
        }
    }

    private function createEmployees()
    {
        foreach (Depot::all() as $depot) {
            for ($i = 1; $i <= 5; $i++) {
                Employee::create([
                    'depot_id'     => $depot->id,
                    'name'         => $this->faker->name,
                    'designation'  => $this->faker->jobTitle,
                    'phone'        => $this->faker->phoneNumber,
                    'email'        => $this->faker->unique()->safeEmail,
                    'address'      => $this->faker->address,
                    'joining_date' => $this->faker->date('Y-m-d', '-2 years'),
                    'salary'       => $this->faker->randomFloat(2, 15000, 50000),
                    'status'       => 'active',
                ]);
            }
        }
    }

    private function createLoans()
    {
        foreach (Depot::all() as $depot) {
            // 3 bank loans, 2 private investor loans
            for ($i = 1; $i <= 3; $i++) {
                $this->createLoan($depot, 'bank');
            }
            for ($i = 1; $i <= 2; $i++) {
                $this->createLoan($depot, 'private_investor');
            }
        }
    }

    private function createLoan($depot, $type)
    {
        $principal = $this->faker->randomFloat(2, 500000, 5000000);
        $interestRate = $type === 'bank' ? $this->faker->randomFloat(3, 8, 14) : $this->faker->randomFloat(3, 12, 20);
        $durationValue = $this->faker->numberBetween(6, 24);
        $startDate = Carbon::now()->subMonths($durationValue);
        $endDate = (clone $startDate)->addMonths($durationValue);

        Loan::create([
            'depot_id'            => $depot->id,
            'lender_name'         => $type === 'bank' ? $this->faker->company . ' Bank' : $this->faker->name,
            'lender_email'        => $this->faker->optional()->safeEmail,
            'principal_amount'    => $principal,
            'annual_interest_rate' => $interestRate,
            'lender_type'         => $type,
            'interest_type'       => 'reducing',
            'loan_duration_value' => $durationValue,
            'loan_duration_unit'  => 'months',
            'start_date'          => $startDate,
            'end_date'            => $endDate,
            'status'              => 'active',
            'note'                => $this->faker->sentence,
        ]);
    }

    private function createPurchases()
    {
        foreach (Supplier::with('depot')->get() as $supplier) {
            for ($i = 1; $i <= 5; $i++) {
                $this->createPurchase($supplier);
            }
        }
    }

    private function createPurchase($supplier)
    {
        $date = Carbon::now()->subDays(rand(1, 365));
        $invoiceNo = $this->generatePurchaseInvoiceNo($date);

        $subtotal = 0;
        $itemsData = [];

        $products = Product::where('supplier_id', $supplier->id)->inRandomOrder()->take(rand(2, 5))->get();

        foreach ($products as $product) {
            $qty = rand(10, 200);
            $freeQty = rand(0, 5);
            $unitPrice = $product->buy_price_small_unit;
            $discountAmount = 0;
            $netUnitPrice = $unitPrice;
            $totalPrice = ($qty + $freeQty) * $netUnitPrice;
            $subtotal += $totalPrice;

            $itemsData[] = [
                'product_id'      => $product->id,
                'quantity'        => $qty,
                'free_quantity'   => $freeQty,
                'unit_price'      => $unitPrice,
                'discount_amount' => $discountAmount,
                'net_unit_price'  => $netUnitPrice,
                'total_price'     => $totalPrice,
                'product_model'   => $product,
            ];
        }

        $discountPercent = $this->faker->randomFloat(2, 0, 5);
        $discountAmount = $subtotal * ($discountPercent / 100);
        $totalAmount = $subtotal - $discountAmount;
        $paidAmount = $this->faker->randomFloat(2, 0, $totalAmount);
        $dueAmount = $totalAmount - $paidAmount;

        $purchase = Purchase::create([
            'depot_id'         => $supplier->depot_id,
            'supplier_id'      => $supplier->id,
            'invoice_no'       => $invoiceNo,
            'date'             => $date,
            'subtotal_amount'  => $subtotal,
            'discount_percent' => $discountPercent,
            'discount_amount'  => $discountAmount,
            'total_amount'     => $totalAmount,
            'paid_amount'      => $paidAmount,
            'due_amount'       => $dueAmount,
            'note'             => $this->faker->sentence,
            'approved_by'      => 'Seeder',
        ]);

        foreach ($itemsData as $data) {
            PurchaseItem::create([
                'purchase_id'     => $purchase->id,
                'product_id'      => $data['product_id'],
                'quantity'        => $data['quantity'],
                'free_quantity'   => $data['free_quantity'],
                'unit_price'      => $data['unit_price'],
                'discount_amount' => $data['discount_amount'],
                'net_unit_price'  => $data['net_unit_price'],
                'total_price'     => $data['total_price'],
            ]);

            $product = $data['product_model'];
            $product->stock_in_pcs += ($data['quantity'] + $data['free_quantity']);
            $product->save();
        }
    }

    private function generatePurchaseInvoiceNo($date)
    {
        $day = $date->format('d');
        $month = $date->format('m');
        $year = $date->format('y');
        $seq = str_pad($this->purchaseCounter++, 6, '0', STR_PAD_LEFT);
        return "{$day}{$month}{$year}{$seq}";
    }

    private function createPurchaseReturns()
    {
        // Group purchases by supplier, create 3 returns per supplier
        $suppliers = Supplier::with('purchases.items.product')->get();
        foreach ($suppliers as $supplier) {
            $purchases = $supplier->purchases->shuffle();
            for ($i = 0; $i < min(3, $purchases->count()); $i++) {
                $this->createReturnForPurchase($purchases[$i]);
            }
        }
    }

    private function createReturnForPurchase($purchase)
    {
        $date = $purchase->date->copy()->addDays(rand(1, 30));
        $returnInvoiceNo = $this->generateReturnInvoiceNo($date);

        $totalReturnAmount = 0;
        $itemsToReturn = [];

        $purchaseItems = $purchase->items->shuffle()->take(rand(1, 2));
        foreach ($purchaseItems as $pItem) {
            $returnQty = min($pItem->quantity, rand(1, $pItem->quantity));
            $unitPrice = $pItem->unit_price;
            $total = $returnQty * $unitPrice;
            $totalReturnAmount += $total;

            $itemsToReturn[] = [
                'product_id'    => $pItem->product_id,
                'quantity'      => $returnQty,
                'unit_price'    => $unitPrice,
                'total_price'   => $total,
                'product_model' => $pItem->product,
            ];
        }

        if ($totalReturnAmount == 0) return;

        $return = PurchaseReturn::create([
            'depot_id'          => $purchase->depot_id,
            'supplier_id'       => $purchase->supplier_id,
            'return_invoice_no' => $returnInvoiceNo,
            'date'              => $date,
            'total_amount'      => $totalReturnAmount,
            'returned_by'       => 'Seeder',
            'note'              => $this->faker->sentence,
        ]);

        foreach ($itemsToReturn as $data) {
            PurchaseReturnItem::create([
                'purchase_return_id' => $return->id,
                'product_id'         => $data['product_id'],
                'quantity'           => $data['quantity'],
                'unit_price'         => $data['unit_price'],
                'total_price'        => $data['total_price'],
            ]);

            $product = $data['product_model'];
            $product->stock_in_pcs -= $data['quantity'];
            $product->save();
        }
    }

    private function generateReturnInvoiceNo($date)
    {
        $seq = str_pad($this->purchaseReturnCounter++, 6, '0', STR_PAD_LEFT);
        $day = $date->format('d');
        $month = $date->format('m');
        $year = $date->format('y');
        return "{$seq}{$day}{$month}{$year}";
    }

    private function createSales()
    {
        foreach (Customer::with('depot')->get() as $customer) {
            for ($i = 1; $i <= 5; $i++) {
                $this->createSale($customer);
            }
        }
    }

    private function createSale($customer)
    {
        $date = Carbon::now()->subDays(rand(1, 365));
        $invoiceNo = $this->generateSaleInvoiceNo($date);
        $subtotal = 0;
        $itemsData = [];

        $products = Product::where('depot_id', $customer->depot_id)->inRandomOrder()->take(rand(2, 5))->get();

        foreach ($products as $product) {
            $qty = rand(1, 50);
            $freeQty = rand(0, 3);
            $unitPrice = $product->sale_price_small_unit;
            $discountPercent = rand(0, 10);
            $discountAmount = ($qty + $freeQty) * $unitPrice * ($discountPercent / 100);
            $netUnitPrice = $unitPrice - ($unitPrice * $discountPercent / 100);
            $totalPrice = ($qty + $freeQty) * $netUnitPrice;
            $subtotal += $totalPrice;

            $itemsData[] = [
                'product_id'       => $product->id,
                'quantity'         => $qty,
                'free_quantity'    => $freeQty,
                'unit_price'       => $unitPrice,
                'discount_percent' => $discountPercent,
                'discount_amount'  => $discountAmount,
                'net_unit_price'   => $netUnitPrice,
                'total_price'      => $totalPrice,
                'product_model'    => $product,
            ];
        }

        $discountPercentGlobal = $this->faker->randomFloat(2, 0, 5);
        $discountAmountGlobal = $subtotal * ($discountPercentGlobal / 100);
        $totalAmount = $subtotal - $discountAmountGlobal;
        $paidAmount = $this->faker->randomFloat(2, 0, $totalAmount);
        $dueAmount = $totalAmount - $paidAmount;

        $sale = Sale::create([
            'depot_id'         => $customer->depot_id,
            'customer_id'      => $customer->id,
            'invoice_no'       => $invoiceNo,
            'date'             => $date,
            'subtotal_amount'  => $subtotal,
            'discount_percent' => $discountPercentGlobal,
            'discount_amount'  => $discountAmountGlobal,
            'total_amount'     => $totalAmount,
            'paid_amount'      => $paidAmount,
            'due_amount'       => $dueAmount,
            'note'             => $this->faker->sentence,
        ]);

        foreach ($itemsData as $data) {
            SalesItem::create([
                'sale_id'           => $sale->id,
                'product_id'        => $data['product_id'],
                'quantity'          => $data['quantity'],
                'free_quantity'     => $data['free_quantity'],
                'unit_price'        => $data['unit_price'],
                'discount_percent'  => $data['discount_percent'],
                'discount_amount'   => $data['discount_amount'],
                'net_unit_price'    => $data['net_unit_price'],
                'total_price'       => $data['total_price'],
            ]);

            $product = $data['product_model'];
            $product->stock_in_pcs -= ($data['quantity'] + $data['free_quantity']);
            $product->save();
        }
    }

    private function generateSaleInvoiceNo($date)
    {
        $day = $date->format('d');
        $month = $date->format('m');
        $year = $date->format('y');
        $seq = str_pad($this->saleCounter++, 6, '0', STR_PAD_LEFT);
        return "{$day}{$month}{$year}{$seq}";
    }

    private function createSalesReturns()
    {
        foreach (Customer::with('sales')->get() as $customer) {
            $sales = $customer->sales->shuffle();
            for ($i = 0; $i < min(3, $sales->count()); $i++) {
                $this->createReturnForSale($sales[$i]);
            }
        }
    }

    private function createReturnForSale($sale)
    {
        $date = $sale->date->copy()->addDays(rand(1, 20));
        $returnInvoiceNo = $this->generateSaleReturnInvoiceNo($date);

        $totalReturnAmount = 0;
        $itemsToReturn = [];

        $saleItems = $sale->items->shuffle()->take(rand(1, 2));
        foreach ($saleItems as $sItem) {
            $returnQty = min($sItem->quantity, rand(1, $sItem->quantity));
            $unitPrice = $sItem->net_unit_price;
            $total = $returnQty * $unitPrice;
            $totalReturnAmount += $total;

            $itemsToReturn[] = [
                'sale_item_id'  => $sItem->id,
                'product_id'    => $sItem->product_id,
                'quantity'      => $returnQty,
                'unit_price'    => $unitPrice,
                'total_price'   => $total,
                'product_model' => $sItem->product,
            ];
        }

        if ($totalReturnAmount == 0) return;

        $return = SalesReturn::create([
            'sale_id'           => $sale->id,
            'depot_id'          => $sale->depot_id,
            'customer_id'       => $sale->customer_id,
            'return_invoice_no' => $returnInvoiceNo,
            'date'              => $date,
            'total_amount'      => $totalReturnAmount,
            'note'              => $this->faker->sentence,
            'approved_by'       => 'Seeder',
        ]);

        foreach ($itemsToReturn as $data) {
            SalesReturnItem::create([
                'sales_return_id' => $return->id,
                'sale_item_id'    => $data['sale_item_id'],
                'product_id'      => $data['product_id'],
                'quantity'        => $data['quantity'],
                'unit_price'      => $data['unit_price'],
                'total_price'     => $data['total_price'],
            ]);

            $product = $data['product_model'];
            $product->stock_in_pcs += $data['quantity'];
            $product->save();
        }
    }

    private function generateSaleReturnInvoiceNo($date)
    {
        $seq = str_pad($this->saleReturnCounter++, 6, '0', STR_PAD_LEFT);
        $day = $date->format('d');
        $month = $date->format('m');
        $year = $date->format('y');
        return "{$seq}{$day}{$month}{$year}";
    }

    private function createSupplierPayments()
    {
        foreach (Supplier::all() as $supplier) {
            $remainingDue = $supplier->purchases->sum('due_amount') - $supplier->purchaseReturns->sum('total_amount');
            if ($remainingDue <= 0) continue;

            for ($i = 1; $i <= 5 && $remainingDue > 0; $i++) {
                $amount = min($this->faker->randomFloat(2, 500, $remainingDue), $remainingDue);
                $paymentDate = $this->faker->dateTimeBetween('-6 months', 'now');

                SupplierPayment::create([
                    'depot_id'         => $supplier->depot_id,
                    'supplier_id'      => $supplier->id,
                    'transaction_type' => 'payment',
                    'payment_date'     => $paymentDate,
                    'payment_method'   => $this->faker->randomElement(['cash', 'bank', 'check']),
                    'amount'           => $amount,
                    'approved_by'      => 'Seeder',
                    'approved_at'      => now(),
                    'note'             => $this->faker->sentence,
                ]);

                $remainingDue -= $amount;
            }
        }
    }

    private function createCustomerPayments()
    {
        foreach (Customer::all() as $customer) {
            $remainingDue = $customer->sales->sum('due_amount') - $customer->salesReturns->sum('total_amount');
            if ($remainingDue <= 0) continue;

            for ($i = 1; $i <= 5 && $remainingDue > 0; $i++) {
                $amount = min($this->faker->randomFloat(2, 500, $remainingDue), $remainingDue);
                $paymentDate = $this->faker->dateTimeBetween('-6 months', 'now');

                CustomerPayment::create([
                    'depot_id'         => $customer->depot_id,
                    'customer_id'      => $customer->id,
                    'transaction_type' => 'payment',
                    'payment_date'     => $paymentDate,
                    'payment_method'   => $this->faker->randomElement(['cash', 'bank', 'check']),
                    'amount'           => $amount,
                    'approved_by'      => 1, // super-admin id (exists)
                    'approved_at'      => now(),
                    'note'             => $this->faker->sentence,
                ]);

                $remainingDue -= $amount;
            }
        }
    }

    private function createEmployeeSalaries()
    {
        foreach (Employee::all() as $employee) {
            $startMonth = Carbon::now()->subMonths(5)->startOfMonth();
            for ($i = 0; $i < 5; $i++) {
                $monthYear = $startMonth->copy()->addMonths($i)->format('Y-m');
                $baseSalary = $employee->salary;
                $bonus = $this->faker->optional(0.3, 0)->randomFloat(2, 500, 5000);
                $deduction = $this->faker->optional(0.2, 0)->randomFloat(2, 200, 2000);
                $netSalary = $baseSalary + $bonus - $deduction;

                // salary generated
                EmployeePayment::create([
                    'employee_id'   => $employee->id,
                    'depot_id'      => $employee->depot_id,
                    'month'         => $monthYear,
                    'base_salary'   => $baseSalary,
                    'bonus'         => $bonus,
                    'deduction'     => $deduction,
                    'net_salary'    => $netSalary,
                    'payment_date'  => null,
                    'payment_type'  => 'salary generated',
                    'status'        => 'pending',
                    'note'          => $this->faker->sentence,
                ]);

                // salary pay (paid)
                $paymentDate = $startMonth->copy()->addMonths($i)->addDays(rand(1, 10));
                EmployeePayment::create([
                    'employee_id'   => $employee->id,
                    'depot_id'      => $employee->depot_id,
                    'month'         => $monthYear,
                    'base_salary'   => $baseSalary,
                    'bonus'         => $bonus,
                    'deduction'     => $deduction,
                    'net_salary'    => $netSalary,
                    'payment_date'  => $paymentDate,
                    'payment_type'  => 'salary pay',
                    'status'        => 'paid',
                    'note'          => "Paid for $monthYear",
                ]);
            }
        }
    }

    private function createSupplierLedgers()
    {
        // Purchases (credit)
        foreach (Purchase::with('supplier')->get() as $purchase) {
            SupplierLedger::create([
                'depot_id'      => $purchase->depot_id,
                'supplier_id'   => $purchase->supplier_id,
                'type'          => 'purchase',
                'reference_no'  => $purchase->invoice_no,
                'payment_id'    => null,
                'debit'         => 0,
                'credit'        => $purchase->total_amount,
                'created_at'    => $purchase->date,
            ]);
        }

        // Payments (debit)
        foreach (SupplierPayment::all() as $payment) {
            SupplierLedger::create([
                'depot_id'      => $payment->depot_id,
                'supplier_id'   => $payment->supplier_id,
                'type'          => 'payment',
                'reference_no'  => $this->generateLedgerRefNo($payment->payment_date),
                'payment_id'    => $payment->id,
                'debit'         => $payment->amount,
                'credit'        => 0,
                'created_at'    => $payment->payment_date,
            ]);
        }

        // Purchase Returns (debit)
        foreach (PurchaseReturn::all() as $return) {
            SupplierLedger::create([
                'depot_id'      => $return->depot_id,
                'supplier_id'   => $return->supplier_id,
                'type'          => 'return',
                'reference_no'  => $return->return_invoice_no,
                'payment_id'    => null,
                'debit'         => $return->total_amount,
                'credit'        => 0,
                'created_at'    => $return->date,
            ]);
        }
    }

    private function createCustomerLedgers()
    {
        // Sales (debit)
        foreach (Sale::with('customer')->get() as $sale) {
            CustomerLedger::create([
                'depot_id'      => $sale->depot_id,
                'customer_id'   => $sale->customer_id,
                'type'          => 'sale',
                'reference_no'  => $sale->invoice_no,
                'payment_id'    => null,
                'date'          => $sale->date,
                'debit'         => $sale->total_amount,
                'credit'        => 0,
            ]);
        }

        // Payments (credit)
        foreach (CustomerPayment::all() as $payment) {
            CustomerLedger::create([
                'depot_id'      => $payment->depot_id,
                'customer_id'   => $payment->customer_id,
                'type'          => 'payment',
                'reference_no'  => $this->generateLedgerRefNo($payment->payment_date),
                'payment_id'    => $payment->id,
                'date'          => $payment->payment_date,
                'debit'         => 0,
                'credit'        => $payment->amount,
            ]);
        }

        // Sales Returns (credit)
        foreach (SalesReturn::all() as $return) {
            CustomerLedger::create([
                'depot_id'      => $return->depot_id,
                'customer_id'   => $return->customer_id,
                'type'          => 'return',
                'reference_no'  => $return->return_invoice_no,
                'payment_id'    => null,
                'date'          => $return->date,
                'debit'         => 0,
                'credit'        => $return->total_amount,
            ]);
        }
    }

    private function createLoanLedgers()
    {
        foreach (Loan::all() as $loan) {
            $this->generateLoanPaymentsAndLedger($loan);
        }
    }

    private function generateLoanPaymentsAndLedger($loan)
    {
        $principal = $loan->principal_amount;
        $rate = $loan->annual_interest_rate / 100 / 12;
        $months = $loan->loan_duration_value;
        if ($months <= 0) return;

        $emi = $principal * $rate * pow(1 + $rate, $months) / (pow(1 + $rate, $months) - 1);
        $remaining = $principal;
        $paymentDate = Carbon::parse($loan->start_date);

        for ($i = 1; $i <= $months && $remaining > 0; $i++) {
            $interest = $remaining * $rate;
            $principalPaid = $emi - $interest;
            if ($principalPaid > $remaining) $principalPaid = $remaining;
            $remaining -= $principalPaid;
            $paymentAmount = $principalPaid + $interest;

            $payment = LoanPayment::create([
                'loan_id'         => $loan->id,
                'depot_id'        => $loan->depot_id,
                'amount'          => round($paymentAmount, 2),
                'principal_paid'  => round($principalPaid, 2),
                'interest_paid'   => round($interest, 2),
                'paid_at'         => $paymentDate,
                'payment_method'  => 'bank',
                'note'            => "Auto generated EMI {$i}",
            ]);

            LoanLedger::create([
                'loan_id'       => $loan->id,
                'depot_id'      => $loan->depot_id,
                'payment_id'    => $payment->id,
                'reference_no'  => $this->generateLedgerRefNo($paymentDate),
                'date'          => $paymentDate,
                'debit'         => round($paymentAmount, 2),
                'credit'        => 0,
            ]);

            $paymentDate->addMonth();
        }
    }

    private function createEmployeeLedgers()
    {
        $salaryPayments = EmployeePayment::where('payment_type', 'salary pay')->get();
        foreach ($salaryPayments as $payment) {
            EmployeeLedger::create([
                'employee_id'   => $payment->employee_id,
                'depot_id'      => $payment->depot_id,
                'reference_no'  => $this->generateLedgerRefNo($payment->payment_date),
                'salary_id'     => $payment->id,
                'description'   => "Salary payment for {$payment->month}",
                'debit'         => $payment->net_salary,
                'credit'        => 0,
                'date'          => $payment->payment_date,
            ]);
        }
    }

    private function generateLedgerRefNo($date)
    {
        $day = $date->format('d');
        $month = $date->format('m');
        $year = $date->format('y');
        $seq = str_pad($this->ledgerRefCounter++, 6, '0', STR_PAD_LEFT);
        return "{$day}{$month}{$year}{$seq}";
    }
}
