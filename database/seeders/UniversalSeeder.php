<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Role;
use App\Models\Depot;
use App\Models\User;
use App\Models\Customer;
use App\Models\Supplier;
use App\Models\Product;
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
use App\Models\CustomerPayment;
use App\Models\CustomerLedger;
use App\Models\SupplierPayment;
use App\Models\SupplierLedger;
use App\Models\EmployeePayment;
use App\Models\EmployeeLedger;
use App\Models\LoanPayment;
use App\Models\LoanLedger;
use Carbon\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;

class UniversalSeeder extends Seeder
{
    // Counters to ensure unique invoice numbers per date
    private $purchaseCounters = [];
    private $saleCounters = [];
    private $purchaseReturnCounters = [];
    private $saleReturnCounters = [];
    private $ledgerCounters = [];

    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        // Truncate in correct order
        LoanLedger::truncate();
        LoanPayment::truncate();
        Loan::truncate();
        EmployeeLedger::truncate();
        EmployeePayment::truncate();
        Employee::truncate();
        SupplierLedger::truncate();
        CustomerLedger::truncate();
        SupplierPayment::truncate();
        CustomerPayment::truncate();
        PurchaseReturnItem::truncate();
        PurchaseReturn::truncate();
        PurchaseItem::truncate();
        Purchase::truncate();
        SalesReturnItem::truncate();
        SalesReturn::truncate();
        SalesItem::truncate();
        Sale::truncate();
        Product::truncate();
        Supplier::truncate();
        Customer::truncate();
        User::truncate();
        Depot::truncate();
        Role::truncate();

        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        // 1. Roles
        $superAdminRole = Role::create(['name' => 'super-admin', 'description' => 'Full system access', 'is_active' => true]);
        $adminRole = Role::create(['name' => 'admin', 'description' => 'Full depot access', 'is_active' => true]);
        $managerRole = Role::create(['name' => 'manager', 'description' => 'Limited depot access', 'is_active' => true]);

        // 2. Depots
        $depots = [];
        for ($i = 1; $i <= 5; $i++) {
            $depots[] = Depot::create([
                'name' => "Depot {$i}",
                'username' => "depot_{$i}",
                'owner_name' => "Owner {$i}",
                'address' => "Address for Depot {$i}, Dhaka",
                'phone' => "01" . rand(11111111, 99999999),
            ]);
        }

        // 3. Super-admin user
        User::create([
            'name' => 'Super Admin',
            'email' => 'superadmin@gmail.com',
            'password' => Hash::make('password'),
            'role_id' => $superAdminRole->id,
            'depot_id' => null,
            'status' => 1,
        ]);

        // 4. Admin & Manager per depot
        foreach ($depots as $depot) {
            User::create([
                'name' => "Admin {$depot->name}",
                'email' => "admin_{$depot->id}@example.com",
                'password' => Hash::make('password'),
                'role_id' => $adminRole->id,
                'depot_id' => $depot->id,
                'status' => 1,
            ]);
            User::create([
                'name' => "Manager {$depot->name}",
                'email' => "manager_{$depot->id}@example.com",
                'password' => Hash::make('password'),
                'role_id' => $managerRole->id,
                'depot_id' => $depot->id,
                'status' => 1,
            ]);
        }

        // Helper functions
        $generateProductCode = function($supplier, $depotId, $seq) {
            $prefix = strtoupper(substr($supplier->company_name, 0, 2));
            $depotPad = str_pad($depotId, 2, '0', STR_PAD_LEFT);
            $supplierPad = str_pad($supplier->id, 2, '0', STR_PAD_LEFT);
            $seqPad = str_pad($seq, 6, '0', STR_PAD_LEFT);
            return "{$prefix}-{$depotPad}{$supplierPad}{$seqPad}";
        };

        $faker = \Faker\Factory::create();

        foreach ($depots as $depot) {
            // Customers
            $customers = [];
            for ($i = 1; $i <= 5; $i++) {
                $customers[] = Customer::create([
                    'depot_id' => $depot->id,
                    'organization_name' => $faker->company,
                    'owner_name' => $faker->name,
                    'phone' => $faker->phoneNumber,
                    'email' => $faker->email,
                    'address' => $faker->address,
                ]);
            }

            // Suppliers
            $suppliers = [];
            for ($i = 1; $i <= 5; $i++) {
                $suppliers[] = Supplier::create([
                    'depot_id' => $depot->id,
                    'company_name' => $faker->company,
                    'agent_name' => $faker->name,
                    'email' => $faker->email,
                    'phone' => $faker->phoneNumber,
                    'address' => $faker->address,
                ]);
            }

            // Products (10 per supplier)
            foreach ($suppliers as $supplier) {
                for ($i = 1; $i <= 10; $i++) {
                    $buyBig = rand(200, 500);
                    $sellBig = $buyBig + rand(50, 150);
                    $buySmall = rand(10, 30);
                    $sellSmall = $buySmall + rand(5, 15);
                    $pcsPerCarton = rand(20, 50);
                    Product::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'name' => $faker->word . ' ' . $faker->word,
                        'code' => $generateProductCode($supplier, $depot->id, $i),
                        'pcs_per_carton' => $pcsPerCarton,
                        'stock_in_pcs' => rand(100, 1000),
                        'low_stock_level' => rand(10, 50),
                        'buy_price_big_unit' => $buyBig,
                        'sale_price_big_unit' => $sellBig,
                        'buy_price_small_unit' => $buySmall,
                        'sale_price_small_unit' => $sellSmall,
                        'big_unit_name' => 'Carton',
                        'small_unit_name' => 'Pcs',
                    ]);
                }
            }

            // Loans (5 per depot)
            $loans = [];
            for ($i = 1; $i <= 5; $i++) {
                $lenderType = $i % 2 == 0 ? 'bank' : 'private_investor';
                $principal = rand(100000, 500000);
                $interestRate = $lenderType == 'bank' ? rand(8, 12) : rand(10, 18);
                $durationValue = rand(6, 24);
                $durationUnit = 'months';
                $startDate = Carbon::now()->subMonths(rand(1, 6));
                $endDate = $startDate->copy()->addMonths($durationValue);
                $loans[] = Loan::create([
                    'depot_id' => $depot->id,
                    'lender_name' => $faker->company,
                    'lender_email' => $faker->email,
                    'principal_amount' => $principal,
                    'annual_interest_rate' => $interestRate,
                    'lender_type' => $lenderType,
                    'interest_type' => 'flat',
                    'loan_duration_value' => $durationValue,
                    'loan_duration_unit' => $durationUnit,
                    'start_date' => $startDate,
                    'end_date' => $endDate,
                    'status' => 'active',
                    'note' => null,
                ]);
            }

            // Employees (5 per depot)
            $employees = [];
            for ($i = 1; $i <= 5; $i++) {
                $employees[] = Employee::create([
                    'depot_id' => $depot->id,
                    'name' => $faker->name,
                    'designation' => $faker->jobTitle,
                    'phone' => $faker->phoneNumber,
                    'email' => $faker->email,
                    'address' => $faker->address,
                    'joining_date' => Carbon::now()->subMonths(rand(1, 12)),
                    'salary' => rand(20000, 50000),
                    'status' => 'active',
                ]);
            }

            // -------------------- PURCHASES & PURCHASE RETURNS --------------------
            foreach ($suppliers as $supplier) {
                $purchases = [];
                // 5 purchases
                for ($p = 1; $p <= 5; $p++) {
                    $date = Carbon::now()->subDays(rand(1, 180));
                    $dateKey = $date->format('dmy');
                    // Increment counter for this date
                    $this->purchaseCounters[$dateKey] = ($this->purchaseCounters[$dateKey] ?? 0) + 1;
                    $invoiceNo = $dateKey . str_pad($this->purchaseCounters[$dateKey], 6, '0', STR_PAD_LEFT);

                    $subtotal = 0;
                    $itemsData = [];
                    $supplierProducts = Product::where('supplier_id', $supplier->id)->inRandomOrder()->limit(rand(2, 5))->get();
                    foreach ($supplierProducts as $product) {
                        $qty = rand(5, 50);
                        $unitPrice = $product->buy_price_big_unit;
                        $total = $qty * $unitPrice;
                        $subtotal += $total;
                        $itemsData[] = [
                            'product_id' => $product->id,
                            'quantity' => $qty,
                            'free_quantity' => 0,
                            'unit_price' => $unitPrice,
                            'discount_amount' => 0,
                            'net_unit_price' => $unitPrice,
                            'total_price' => $total,
                        ];
                    }
                    $discountPercent = rand(0, 5);
                    $discountAmount = ($subtotal * $discountPercent) / 100;
                    $total = $subtotal - $discountAmount;
                    $paid = rand(0, $total);
                    $due = $total - $paid;

                    $purchase = Purchase::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'invoice_no' => $invoiceNo,
                        'date' => $date,
                        'subtotal_amount' => $subtotal,
                        'discount_percent' => $discountPercent,
                        'discount_amount' => $discountAmount,
                        'total_amount' => $total,
                        'paid_amount' => $paid,
                        'due_amount' => $due,
                        'note' => null,
                        'approved_by' => null,
                    ]);
                    foreach ($itemsData as $item) {
                        $purchaseItem = PurchaseItem::create(array_merge($item, ['purchase_id' => $purchase->id]));
                        $product = Product::find($item['product_id']);
                        $product->increment('stock_in_pcs', $item['quantity'] * $product->pcs_per_carton);
                    }
                    $purchases[] = $purchase;

                    // Supplier ledger (debit)
                    SupplierLedger::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'type' => 'purchase',
                        'reference_no' => $purchase->invoice_no,
                        'payment_id' => null,
                        'debit' => $total,
                        'credit' => 0,
                        'created_at' => $date,
                        'updated_at' => $date,
                    ]);
                }

                // 3 purchase returns (no purchase_id column)
                $returnSeq = 1;
                foreach ($purchases as $purchase) {
                    if ($returnSeq > 3) break;
                    $returnDate = Carbon::parse($purchase->date)->addDays(rand(1, 30));
                    $dateKey = $returnDate->format('dmy');
                    $this->purchaseReturnCounters[$dateKey] = ($this->purchaseReturnCounters[$dateKey] ?? 0) + 1;
                    $returnInvoiceNo = str_pad($this->purchaseReturnCounters[$dateKey], 6, '0', STR_PAD_LEFT) . $dateKey;

                    $totalReturnAmount = 0;
                    $returnItems = [];
                    $purchaseItems = $purchase->items()->inRandomOrder()->limit(rand(1, 3))->get();
                    foreach ($purchaseItems as $pi) {
                        $returnQty = rand(1, min(5, $pi->quantity));
                        $amount = $returnQty * $pi->unit_price;
                        $totalReturnAmount += $amount;
                        $returnItems[] = [
                            'product_id' => $pi->product_id,
                            'quantity' => $returnQty,
                            'unit_price' => $pi->unit_price,
                            'total_price' => $amount,
                        ];
                        $product = $pi->product;
                        $product->decrement('stock_in_pcs', $returnQty * $product->pcs_per_carton);
                    }
                    $purchaseReturn = PurchaseReturn::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'return_invoice_no' => $returnInvoiceNo,
                        'date' => $returnDate,
                        'total_amount' => $totalReturnAmount,
                        'returned_by' => null,
                        'note' => null,
                    ]);
                    foreach ($returnItems as $ritem) {
                        PurchaseReturnItem::create(array_merge($ritem, ['purchase_return_id' => $purchaseReturn->id]));
                    }
                    // Supplier ledger (credit)
                    SupplierLedger::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'type' => 'return',
                        'reference_no' => $purchaseReturn->return_invoice_no,
                        'payment_id' => null,
                        'debit' => 0,
                        'credit' => $totalReturnAmount,
                        'created_at' => $returnDate,
                        'updated_at' => $returnDate,
                    ]);
                    $returnSeq++;
                }

                // 5 supplier payments
                $totalDue = SupplierLedger::where('supplier_id', $supplier->id)->sum(DB::raw('debit - credit'));
                $paymentAmount = $totalDue / 5;
                for ($pay = 1; $pay <= 5; $pay++) {
                    $payDate = Carbon::now()->subDays(rand(1, 90));
                    $amount = ($pay == 5) ? $totalDue - ($paymentAmount * 4) : $paymentAmount;
                    $payment = SupplierPayment::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'transaction_type' => 'payment',
                        'payment_date' => $payDate,
                        'payment_method' => 'cash',
                        'amount' => $amount,
                        'approved_by' => null,
                        'approved_at' => null,
                        'note' => null,
                    ]);
                    SupplierLedger::create([
                        'depot_id' => $depot->id,
                        'supplier_id' => $supplier->id,
                        'type' => 'payment',
                        'reference_no' => (string) $payment->id,
                        'payment_id' => $payment->id,
                        'debit' => 0,
                        'credit' => $amount,
                        'created_at' => $payDate,
                        'updated_at' => $payDate,
                    ]);
                }
            }

            // -------------------- SALES & SALES RETURNS --------------------
            foreach ($customers as $customer) {
                $sales = [];
                for ($s = 1; $s <= 5; $s++) {
                    $date = Carbon::now()->subDays(rand(1, 180));
                    $dateKey = $date->format('dmy');
                    $this->saleCounters[$dateKey] = ($this->saleCounters[$dateKey] ?? 0) + 1;
                    $invoiceNo = $dateKey . str_pad($this->saleCounters[$dateKey], 6, '0', STR_PAD_LEFT);

                    $subtotal = 0;
                    $itemsData = [];
                    $depotProducts = Product::where('depot_id', $depot->id)->inRandomOrder()->limit(rand(2, 5))->get();
                    foreach ($depotProducts as $product) {
                        $qty = rand(1, 20);
                        $unitPrice = $product->sale_price_big_unit;
                        $total = $qty * $unitPrice;
                        $subtotal += $total;
                        $itemsData[] = [
                            'product_id' => $product->id,
                            'quantity' => $qty,
                            'free_quantity' => 0,
                            'unit_price' => $unitPrice,
                            'discount_percent' => 0,
                            'discount_amount' => 0,
                            'net_unit_price' => $unitPrice,
                            'total_price' => $total,
                        ];
                        $product->decrement('stock_in_pcs', $qty * $product->pcs_per_carton);
                    }
                    $discountPercent = rand(0, 5);
                    $discountAmount = ($subtotal * $discountPercent) / 100;
                    $total = $subtotal - $discountAmount;
                    $paid = rand(0, $total);
                    $due = $total - $paid;

                    $sale = Sale::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'invoice_no' => $invoiceNo,
                        'date' => $date,
                        'subtotal_amount' => $subtotal,
                        'discount_percent' => $discountPercent,
                        'discount_amount' => $discountAmount,
                        'total_amount' => $total,
                        'paid_amount' => $paid,
                        'due_amount' => $due,
                        'note' => null,
                    ]);
                    foreach ($itemsData as $item) {
                        SalesItem::create(array_merge($item, ['sale_id' => $sale->id]));
                    }
                    $sales[] = $sale;

                    CustomerLedger::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'type' => 'sale',
                        'reference_no' => $sale->invoice_no,
                        'payment_id' => null,
                        'date' => $date,
                        'debit' => $total,
                        'credit' => 0,
                    ]);
                }

                // 3 sales returns (table has sale_id)
                $retSeq = 1;
                foreach ($sales as $sale) {
                    if ($retSeq > 3) break;
                    $returnDate = Carbon::parse($sale->date)->addDays(rand(1, 30));
                    $dateKey = $returnDate->format('dmy');
                    $this->saleReturnCounters[$dateKey] = ($this->saleReturnCounters[$dateKey] ?? 0) + 1;
                    $returnInvoiceNo = str_pad($this->saleReturnCounters[$dateKey], 6, '0', STR_PAD_LEFT) . $dateKey;

                    $totalReturnAmount = 0;
                    $returnItems = [];
                    $saleItems = $sale->items()->inRandomOrder()->limit(rand(1, 2))->get();
                    foreach ($saleItems as $si) {
                        $returnQty = rand(1, min(3, $si->quantity));
                        $amount = $returnQty * $si->unit_price;
                        $totalReturnAmount += $amount;
                        $returnItems[] = [
                            'product_id' => $si->product_id,
                            'sale_item_id' => $si->id,
                            'quantity' => $returnQty,
                            'unit_price' => $si->unit_price,
                            'total_price' => $amount,
                        ];
                        $product = $si->product;
                        $product->increment('stock_in_pcs', $returnQty * $product->pcs_per_carton);
                    }
                    $salesReturn = SalesReturn::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'sale_id' => $sale->id,
                        'return_invoice_no' => $returnInvoiceNo,
                        'date' => $returnDate,
                        'total_amount' => $totalReturnAmount,
                        'note' => null,
                        'approved_by' => null,
                    ]);
                    foreach ($returnItems as $ritem) {
                        SalesReturnItem::create(array_merge($ritem, ['sales_return_id' => $salesReturn->id]));
                    }
                    CustomerLedger::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'type' => 'return',
                        'reference_no' => $salesReturn->return_invoice_no,
                        'payment_id' => null,
                        'date' => $returnDate,
                        'debit' => 0,
                        'credit' => $totalReturnAmount,
                    ]);
                    $retSeq++;
                }

                // 5 customer payments
                $totalCustomerDue = CustomerLedger::where('customer_id', $customer->id)->sum(DB::raw('debit - credit'));
                $paymentAmount = $totalCustomerDue / 5;
                for ($pay = 1; $pay <= 5; $pay++) {
                    $payDate = Carbon::now()->subDays(rand(1, 90));
                    $amount = ($pay == 5) ? $totalCustomerDue - ($paymentAmount * 4) : $paymentAmount;
                    $payment = CustomerPayment::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'transaction_type' => 'payment',
                        'payment_date' => $payDate,
                        'payment_method' => 'cash',
                        'amount' => $amount,
                        'approved_by' => null,
                        'approved_at' => null,
                        'note' => null,
                    ]);
                    CustomerLedger::create([
                        'depot_id' => $depot->id,
                        'customer_id' => $customer->id,
                        'type' => 'payment',
                        'reference_no' => (string) $payment->id,
                        'payment_id' => $payment->id,
                        'date' => $payDate,
                        'debit' => 0,
                        'credit' => $amount,
                    ]);
                }
            }

            // -------------------- LOAN PAYMENTS --------------------
            foreach ($loans as $loan) {
                $principal = $loan->principal_amount;
                $rate = $loan->annual_interest_rate / 100;
                $months = $loan->loan_duration_value;
                $monthlyInterest = ($principal * $rate) / 12;
                $monthlyPrincipal = $principal / $months;
                $balance = $principal;
                $seq = 1;
                for ($m = 1; $m <= min($months, 5); $m++) {
                    $paymentDate = Carbon::parse($loan->start_date)->addMonths($m);
                    if ($m == $months) {
                        $principalPaid = $balance;
                    } else {
                        $principalPaid = $monthlyPrincipal;
                    }
                    $interestPaid = $monthlyInterest;
                    $amount = $principalPaid + $interestPaid;
                    $balance -= $principalPaid;

                    $loanPayment = LoanPayment::create([
                        'loan_id' => $loan->id,
                        'depot_id' => $depot->id,
                        'amount' => $amount,
                        'principal_paid' => $principalPaid,
                        'interest_paid' => $interestPaid,
                        'paid_at' => $paymentDate,
                        'payment_method' => 'cash',
                        'note' => null,
                    ]);

                    // Unique ledger reference per date
                    $dateKey = $paymentDate->format('dmy');
                    $this->ledgerCounters[$dateKey] = ($this->ledgerCounters[$dateKey] ?? 0) + 1;
                    $refNo = $dateKey . str_pad($this->ledgerCounters[$dateKey], 6, '0', STR_PAD_LEFT);

                    LoanLedger::create([
                        'loan_id' => $loan->id,
                        'depot_id' => $depot->id,
                        'payment_id' => $loanPayment->id,
                        'reference_no' => $refNo,
                        'date' => $paymentDate,
                        'debit' => $amount,
                        'credit' => 0,
                    ]);
                    $seq++;
                }
                if ($balance <= 0) {
                    $loan->status = 'completed';
                    $loan->save();
                }
            }

            // -------------------- EMPLOYEE SALARIES --------------------
            foreach ($employees as $employee) {
                $salaryEntries = [];
                for ($i = 1; $i <= 5; $i++) {
                    $month = Carbon::now()->subMonths(6 - $i)->format('Y-m');
                    $baseSalary = $employee->salary;
                    $bonus = ($i % 2 == 0) ? rand(1000, 5000) : 0;
                    $deduction = ($i % 3 == 0) ? rand(500, 2000) : 0;
                    $net = $baseSalary + $bonus - $deduction;
                    $salaryEntries[] = EmployeePayment::create([
                        'employee_id' => $employee->id,
                        'depot_id' => $depot->id,
                        'month' => $month,
                        'base_salary' => $baseSalary,
                        'bonus' => $bonus,
                        'deduction' => $deduction,
                        'net_salary' => $net,
                        'payment_date' => null,
                        'payment_type' => 'salary generated',
                        'status' => 'pending',
                        'note' => null,
                    ]);
                }
                foreach ($salaryEntries as $idx => $salaryEntry) {
                    $paymentDate = Carbon::parse($salaryEntry->created_at)->addDays(rand(5, 30));
                    $salaryEntry->payment_date = $paymentDate;
                    $salaryEntry->payment_type = 'salary pay';
                    $salaryEntry->status = 'paid';
                    $salaryEntry->save();

                    $dateKey = $paymentDate->format('dmy');
                    $this->ledgerCounters[$dateKey] = ($this->ledgerCounters[$dateKey] ?? 0) + 1;
                    $refNo = $dateKey . str_pad($this->ledgerCounters[$dateKey], 6, '0', STR_PAD_LEFT);

                    EmployeeLedger::create([
                        'employee_id' => $employee->id,
                        'depot_id' => $depot->id,
                        'reference_no' => $refNo,
                        'salary_id' => $salaryEntry->id,
                        'description' => "Salary payment for {$salaryEntry->month}",
                        'debit' => 0,
                        'credit' => $salaryEntry->net_salary,
                        'date' => $paymentDate,
                    ]);
                }
            }
        }

        $this->command->info('Seeding completed successfully.');
    }
}