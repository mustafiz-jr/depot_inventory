<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Faker\Factory as Faker;

class MasterDatabaseSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $faker = Faker::create();
        $now = now();
        $sixMonthsAgo = $now->copy()->subMonths(6);

        // ------------------- GLOBAL COUNTERS (sequential across all depots) -------------------
        $counters = [
            'purchase_invoice'   => 1,
            'purchase_return'    => 1,
            'sales_invoice'      => 1,
            'sales_return'       => 1,
            'supplier_ledger'    => 1,   // for payments & returns (not purchases)
            'customer_ledger'    => 1,   // for payments & returns (not sales)
            'employee_ledger'    => 1,
            'loan_ledger'        => 1,
        ];

        // Helper to get next sequential number (DDMMYY + 6‑digit serial)
        $nextReference = function ($type, $date) use (&$counters) {
            $datePart = \Carbon\Carbon::parse($date)->format('dmy');
            $serial = str_pad($counters[$type]++, 6, '0', STR_PAD_LEFT);
            return $datePart . $serial;
        };

        // Helper for purchase return invoice: 6‑digit serial + ddmmyy
        $purchaseReturnInvoice = function ($date) use (&$counters) {
            $serial = str_pad($counters['purchase_return']++, 6, '0', STR_PAD_LEFT);
            $datePart = \Carbon\Carbon::parse($date)->format('dmy');
            return $serial . $datePart;
        };

        // Helper for sales return invoice: 6‑digit serial + ddmmyy
        $salesReturnInvoice = function ($date) use (&$counters) {
            $serial = str_pad($counters['sales_return']++, 6, '0', STR_PAD_LEFT);
            $datePart = \Carbon\Carbon::parse($date)->format('dmy');
            return $serial . $datePart;
        };

        // Helper for product code
        $productCode = function ($supplierPrefix, $depotIdPadded, $supplierIdPadded, $serial) {
            return $supplierPrefix . '-' . $depotIdPadded . $supplierIdPadded . str_pad($serial, 6, '0', STR_PAD_LEFT);
        };

        // ------------------- ROLES -------------------
        $roles = [
            ['name' => 'super-admin', 'description' => 'Full system access', 'is_active' => true],
            ['name' => 'admin', 'description' => 'Depot admin', 'is_active' => true],
            ['name' => 'manager', 'description' => 'Depot manager', 'is_active' => true],
        ];
        foreach ($roles as $role) {
            DB::table('roles')->insert($role);
        }
        $roleIds = DB::table('roles')->pluck('id', 'name');

        // ------------------- DEPOTS -------------------
        $depots = [];
        for ($i = 1; $i <= 5; $i++) {
            $depot = [
                'name' => "Depot " . $faker->city,
                'username' => $faker->unique()->userName,
                'owner_name' => $faker->name,
                'address' => $faker->address,
                'phone' => $faker->phoneNumber,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            $depotId = DB::table('depots')->insertGetId($depot);
            $depots[] = ['id' => $depotId, 'name' => $depot['name']];
        }

        // ------------------- USERS -------------------
        DB::table('users')->insert([
            'depot_id' => null,
            'role_id' => $roleIds['super-admin'],
            'name' => 'Super Admin',
            'email' => 'superadmin@example.com',
            'password' => Hash::make('password'),
            'status' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach ($depots as $depot) {
            DB::table('users')->insert([
                'depot_id' => $depot['id'],
                'role_id' => $roleIds['admin'],
                'name' => $faker->name,
                'email' => $faker->unique()->safeEmail,
                'password' => Hash::make('password'),
                'status' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            for ($i = 0; $i < 4; $i++) {
                DB::table('users')->insert([
                    'depot_id' => $depot['id'],
                    'role_id' => $roleIds['manager'],
                    'name' => $faker->name,
                    'email' => $faker->unique()->safeEmail,
                    'password' => Hash::make('password'),
                    'status' => 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        // Bangladeshi food suppliers
        $bangladeshiSuppliers = [
            'Pran Agro Ltd',
            'Square Food & Beverage',
            'Akij Food & Beverage',
            'Partex Beverage',
            'Meghna Group',
            'Olympic Industries',
            'Ifad Group',
            'City Group',
            'Kazi Farms',
            'Aftab Foods',
            'Golden Harvest',
            'Rangpur Dairy',
            'Milk Vita',
            'Pran Dairy',
            'Shwapno Agro',
            'Bashundhara Food',
            'Deshbandhu Food',
            'Nabisco Bangladesh',
            'Fresh Cooking Oil',
            'Teer Group'
        ];

        $productNames = [
            'Miniket Rice',
            'Swarna Rice',
            'Nazirshail Rice',
            'IRRI Rice',
            'Chinigura Rice',
            'Wheat Flour',
            'Maida Flour',
            'Semai',
            'Lentil (Masur Dal)',
            'Peanut Oil',
            'Soybean Oil',
            'Palm Oil',
            'Sugar',
            'Salt',
            'Turmeric Powder',
            'Chili Powder',
            'Cumin Powder',
            'Coriander Powder',
            'Garam Masala',
            'Biscuits (Marie)',
            'Biscuits (Butter)',
            'Chips (Potato)',
            'Noodles (Instant)',
            'Soft Drinks',
            'Mineral Water',
            'Ghee',
            'Butter',
            'Cheese',
            'Yogurt',
            'Ice Cream'
        ];

        $sizeVariants = [6, 12, 24, 48, 60, 72, 80, 120];

        foreach ($depots as $depotIdx => $depot) {
            $depotId = $depot['id'];
            $depotIdPadded = str_pad($depotId, 2, '0', STR_PAD_LEFT);

            // ------------------- SUPPLIERS (10 per depot) -------------------
            $suppliers = [];
            $selectedSuppliers = $faker->randomElements($bangladeshiSuppliers, 10);
            foreach ($selectedSuppliers as $supplierName) {
                $supplierId = DB::table('suppliers')->insertGetId([
                    'depot_id' => $depotId,
                    'company_name' => $supplierName,
                    'agent_name' => $faker->name,
                    'email' => $faker->companyEmail,
                    'phone' => $faker->phoneNumber,
                    'address' => $faker->address,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $suppliers[] = $supplierId;
            }

            // ------------------- PRODUCTS (20 per supplier) -------------------
            $products = [];
            foreach ($suppliers as $supplierId) {
                $supplier = DB::table('suppliers')->find($supplierId);
                $supplierPrefix = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $supplier->company_name), 0, 2));
                if (strlen($supplierPrefix) < 2) $supplierPrefix = str_pad($supplierPrefix, 2, 'X');
                $supplierIdPadded = str_pad($supplierId, 2, '0', STR_PAD_LEFT);
                for ($i = 1; $i <= 20; $i++) {
                    $pcsPerCarton = $faker->randomElement($sizeVariants);
                    $buyPriceSmall = $faker->randomFloat(2, 20, 500);
                    $salePriceSmall = $buyPriceSmall + 2;
                    $buyPriceBig = $buyPriceSmall * $pcsPerCarton;
                    $salePriceBig = $salePriceSmall * $pcsPerCarton;
                    $code = $productCode($supplierPrefix, $depotIdPadded, $supplierIdPadded, $i);
                    $productName = $faker->randomElement($productNames) . ' ' . $faker->word;

                    $productId = DB::table('products')->insertGetId([
                        'depot_id' => $depotId,
                        'supplier_id' => $supplierId,
                        'name' => $productName,
                        'code' => $code,
                        'pcs_per_carton' => $pcsPerCarton,
                        'stock_in_pcs' => $faker->randomFloat(2, 100, 5000),
                        'buy_price_big_unit' => $buyPriceBig,
                        'sale_price_big_unit' => $salePriceBig,
                        'buy_price_small_unit' => $buyPriceSmall,
                        'sale_price_small_unit' => $salePriceSmall,
                        'big_unit_name' => 'Carton',
                        'small_unit_name' => 'Pcs',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    $products[] = $productId;
                }
            }

            // ------------------- CUSTOMERS (20 per depot) -------------------
            $customers = [];
            for ($i = 0; $i < 20; $i++) {
                $customerId = DB::table('customers')->insertGetId([
                    'depot_id' => $depotId,
                    'organization_name' => $faker->company,
                    'owner_name' => $faker->name,
                    'phone' => $faker->phoneNumber,
                    'email' => $faker->companyEmail,
                    'address' => $faker->address,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $customers[] = $customerId;
            }

            // ------------------- LOANS (5 per depot) -------------------
            $loans = [];
            for ($i = 0; $i < 5; $i++) {
                $principal = $faker->randomFloat(2, 50000, 500000);
                $annualRate = $faker->randomFloat(3, 5, 15);
                $startDate = $faker->dateTimeBetween($sixMonthsAgo, $now)->format('Y-m-d');
                $durationMonths = $faker->numberBetween(6, 36);
                $endDate = date('Y-m-d', strtotime("+{$durationMonths} months", strtotime($startDate)));

                $loanId = DB::table('loans')->insertGetId([
                    'depot_id' => $depotId,
                    'lender_name' => $faker->company,
                    'lender_email' => $faker->companyEmail,
                    'principal_amount' => $principal,
                    'annual_interest_rate' => $annualRate,
                    'lender_type' => $faker->randomElement(['bank', 'private_investor']),
                    'interest_type' => $faker->randomElement(['flat', 'reducing']),
                    'loan_duration_value' => $durationMonths,
                    'loan_duration_unit' => 'months',
                    'start_date' => $startDate,
                    'end_date' => $endDate,
                    'status' => $faker->randomElement(['active', 'inactive', 'completed']),
                    'note' => $faker->sentence,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $loans[] = $loanId;
            }

            // ------------------- EMPLOYEES (5 per depot) -------------------
            $employees = [];
            for ($i = 0; $i < 5; $i++) {
                $startRange = clone $sixMonthsAgo;
                $joiningDate = $faker->dateTimeBetween($startRange->subMonths(12), $sixMonthsAgo)->format('Y-m-d');
                $salary = $faker->randomFloat(2, 15000, 80000);
                $employeeId = DB::table('employees')->insertGetId([
                    'depot_id' => $depotId,
                    'name' => $faker->name,
                    'designation' => $faker->jobTitle,
                    'phone' => $faker->phoneNumber,
                    'email' => $faker->unique()->safeEmail,
                    'address' => $faker->address,
                    'joining_date' => $joiningDate,
                    'salary' => $salary,
                    'status' => $faker->randomElement(['active', 'inactive']),
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $employees[] = $employeeId;
            }

            // Helper for random date within last 6 months
            $randomDate = function () use ($sixMonthsAgo, $now, $faker) {
                $start = clone $sixMonthsAgo;
                return $faker->dateTimeBetween($start, $now)->format('Y-m-d');
            };

            // ---------- PURCHASES & SUPPLIER LEDGERS ----------
            foreach ($suppliers as $supplierId) {
                $numPurchases = $faker->numberBetween(5, 10);
                for ($p = 0; $p < $numPurchases; $p++) {
                    $purchaseDate = $randomDate();
                    $invoiceNo = $nextReference('purchase_invoice', $purchaseDate); // DDMMYY + serial
                    $subtotal = 0;
                    $items = [];
                    $numItems = $faker->numberBetween(1, 5);
                    $purchaseProducts = $faker->randomElements($products, $numItems);
                    foreach ($purchaseProducts as $productId) {
                        $product = DB::table('products')->find($productId);
                        $quantity = $faker->randomFloat(2, 1, 100);
                        $unitPrice = $product->buy_price_small_unit;
                        $total = $quantity * $unitPrice;
                        $subtotal += $total;
                        $items[] = [
                            'purchase_id' => null,
                            'product_id' => $productId,
                            'quantity' => $quantity,
                            'free_quantity' => 0,
                            'unit_price' => $unitPrice,
                            'discount_amount' => 0,
                            'net_unit_price' => $unitPrice,
                            'total_price' => $total,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                    $discountPercent = $faker->optional(0.3, 0)->randomFloat(2, 0, 10);
                    $discountAmount = $subtotal * ($discountPercent / 100);
                    $totalAmount = $subtotal - $discountAmount;
                    $paidAmount = $faker->randomFloat(2, 0, $totalAmount);
                    $dueAmount = $totalAmount - $paidAmount;

                    $purchaseId = DB::table('purchases')->insertGetId([
                        'depot_id' => $depotId,
                        'supplier_id' => $supplierId,
                        'invoice_no' => $invoiceNo,
                        'date' => $purchaseDate,
                        'subtotal_amount' => $subtotal,
                        'discount_percent' => $discountPercent,
                        'discount_amount' => $discountAmount,
                        'total_amount' => $totalAmount,
                        'paid_amount' => $paidAmount,
                        'due_amount' => $dueAmount,
                        'note' => $faker->sentence,
                        'approved_by' => $faker->name,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    foreach ($items as &$item) {
                        $item['purchase_id'] = $purchaseId;
                    }
                    DB::table('purchase_items')->insert($items);

                    // Supplier ledger for purchase (credit) - use INVOICE NUMBER as reference_no
                    DB::table('supplier_ledgers')->insert([
                        'depot_id' => $depotId,
                        'supplier_id' => $supplierId,
                        'type' => 'purchase',
                        'reference_no' => $invoiceNo,  // use purchase invoice number
                        'payment_id' => null,
                        'debit' => 0,
                        'credit' => $totalAmount,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    if ($paidAmount > 0) {
                        $paymentId = DB::table('supplier_payments')->insertGetId([
                            'depot_id' => $depotId,
                            'supplier_id' => $supplierId,
                            'transaction_type' => 'purchase',
                            'payment_date' => $purchaseDate,
                            'payment_method' => $faker->randomElement(['cash', 'bank', 'check']),
                            'amount' => $paidAmount,
                            'approved_by' => $faker->name,
                            'approved_at' => $purchaseDate . ' 12:00:00',
                            'note' => 'Payment for purchase ' . $invoiceNo,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                        // Payment ledger uses separate sequential reference
                        DB::table('supplier_ledgers')->insert([
                            'depot_id' => $depotId,
                            'supplier_id' => $supplierId,
                            'type' => 'payment',
                            'reference_no' => $nextReference('supplier_ledger', $purchaseDate),
                            'payment_id' => $paymentId,
                            'debit' => $paidAmount,
                            'credit' => 0,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }
            }

            // ---------- PURCHASE RETURNS ----------
            $purchaseItems = DB::table('purchase_items')->whereIn('product_id', $products)->get();
            foreach ($purchaseItems->random(min(20, $purchaseItems->count())) as $item) {
                $purchase = DB::table('purchases')->find($item->purchase_id);
                if (!$purchase) continue;
                $returnDate = $faker->dateTimeBetween($purchase->date, $now)->format('Y-m-d');
                $returnQty = $faker->randomFloat(2, 1, $item->quantity / 2);
                $returnAmount = $returnQty * $item->unit_price;
                $returnInvoiceNo = $purchaseReturnInvoice($returnDate); // serial+ddmmyy

                $returnId = DB::table('purchase_returns')->insertGetId([
                    'depot_id' => $depotId,
                    'supplier_id' => $purchase->supplier_id,
                    'return_invoice_no' => $returnInvoiceNo,
                    'date' => $returnDate,
                    'total_amount' => $returnAmount,
                    'returned_by' => $faker->name,
                    'note' => $faker->sentence,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                DB::table('purchase_return_items')->insert([
                    'purchase_return_id' => $returnId,
                    'product_id' => $item->product_id,
                    'quantity' => $returnQty,
                    'unit_price' => $item->unit_price,
                    'total_price' => $returnAmount,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                // Supplier ledger for return - use return invoice number as reference_no
                DB::table('supplier_ledgers')->insert([
                    'depot_id' => $depotId,
                    'supplier_id' => $purchase->supplier_id,
                    'type' => 'return',
                    'reference_no' => $returnInvoiceNo,
                    'payment_id' => null,
                    'debit' => $returnAmount,
                    'credit' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            // ---------- SALES & CUSTOMER LEDGERS ----------
            foreach ($customers as $customerId) {
                $numSales = $faker->numberBetween(5, 15);
                for ($s = 0; $s < $numSales; $s++) {
                    $saleDate = $randomDate();
                    $invoiceNo = $nextReference('sales_invoice', $saleDate); // DDMMYY + serial
                    $subtotal = 0;
                    $items = [];
                    $numItems = $faker->numberBetween(1, 5);
                    $saleProducts = $faker->randomElements($products, $numItems);
                    foreach ($saleProducts as $productId) {
                        $product = DB::table('products')->find($productId);
                        $quantity = $faker->randomFloat(2, 1, 50);
                        $unitPrice = $product->sale_price_small_unit;
                        $total = $quantity * $unitPrice;
                        $subtotal += $total;
                        $items[] = [
                            'sale_id' => null,
                            'product_id' => $productId,
                            'quantity' => $quantity,
                            'free_quantity' => 0,
                            'unit_price' => $unitPrice,
                            'discount_percent' => 0,
                            'discount_amount' => 0,
                            'net_unit_price' => $unitPrice,
                            'total_price' => $total,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                    $discountPercent = $faker->optional(0.3, 0)->randomFloat(2, 0, 5);
                    $discountAmount = $subtotal * ($discountPercent / 100);
                    $totalAmount = $subtotal - $discountAmount;
                    $paidAmount = $faker->randomFloat(2, 0, $totalAmount);
                    $dueAmount = $totalAmount - $paidAmount;

                    $saleId = DB::table('sales')->insertGetId([
                        'depot_id' => $depotId,
                        'customer_id' => $customerId,
                        'invoice_no' => $invoiceNo,
                        'date' => $saleDate,
                        'subtotal_amount' => $subtotal,
                        'discount_percent' => $discountPercent,
                        'discount_amount' => $discountAmount,
                        'total_amount' => $totalAmount,
                        'paid_amount' => $paidAmount,
                        'due_amount' => $dueAmount,
                        'note' => $faker->sentence,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    foreach ($items as &$item) {
                        $item['sale_id'] = $saleId;
                    }
                    DB::table('sales_items')->insert($items);

                    // Customer ledger for sale (debit) - use SALES INVOICE NUMBER as reference_no
                    DB::table('customer_ledgers')->insert([
                        'depot_id' => $depotId,
                        'customer_id' => $customerId,
                        'type' => 'sale',
                        'reference_no' => $invoiceNo,  // use sales invoice number
                        'payment_id' => null,
                        'date' => $saleDate,
                        'debit' => $totalAmount,
                        'credit' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    if ($paidAmount > 0) {
                        $paymentId = DB::table('customer_payments')->insertGetId([
                            'depot_id' => $depotId,
                            'customer_id' => $customerId,
                            'transaction_type' => 'payment',
                            'payment_date' => $saleDate,
                            'payment_method' => $faker->randomElement(['cash', 'bank', 'check']),
                            'amount' => $paidAmount,
                            'approved_by' => null,
                            'approved_at' => null,
                            'note' => 'Payment for sale ' . $invoiceNo,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                        // Payment ledger uses separate sequential reference
                        DB::table('customer_ledgers')->insert([
                            'depot_id' => $depotId,
                            'customer_id' => $customerId,
                            'type' => 'payment',
                            'reference_no' => $nextReference('customer_ledger', $saleDate),
                            'payment_id' => $paymentId,
                            'date' => $saleDate,
                            'debit' => 0,
                            'credit' => $paidAmount,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }
            }

            // ---------- SALES RETURNS ----------
            $saleItems = DB::table('sales_items')->whereIn('product_id', $products)->get();
            foreach ($saleItems->random(min(15, $saleItems->count())) as $item) {
                $sale = DB::table('sales')->find($item->sale_id);
                if (!$sale) continue;
                $returnDate = $faker->dateTimeBetween($sale->date, $now)->format('Y-m-d');
                $returnQty = $faker->randomFloat(2, 1, $item->quantity / 2);
                $returnAmount = $returnQty * $item->unit_price;
                $returnInvoiceNo = $salesReturnInvoice($returnDate); // serial+ddmmyy

                $returnId = DB::table('sales_returns')->insertGetId([
                    'sale_id' => $sale->id,
                    'depot_id' => $depotId,
                    'customer_id' => $sale->customer_id,
                    'return_invoice_no' => $returnInvoiceNo,
                    'date' => $returnDate,
                    'total_amount' => $returnAmount,
                    'note' => $faker->sentence,
                    'approved_by' => $faker->name,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                DB::table('sales_return_items')->insert([
                    'sales_return_id' => $returnId,
                    'sale_item_id' => $item->id,
                    'product_id' => $item->product_id,
                    'quantity' => $returnQty,
                    'unit_price' => $item->unit_price,
                    'total_price' => $returnAmount,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                // Customer ledger for return - use return invoice number as reference_no
                DB::table('customer_ledgers')->insert([
                    'depot_id' => $depotId,
                    'customer_id' => $sale->customer_id,
                    'type' => 'return',
                    'reference_no' => $returnInvoiceNo,
                    'payment_id' => null,
                    'date' => $returnDate,
                    'debit' => 0,
                    'credit' => $returnAmount,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            // ---------- ADDITIONAL CUSTOMER PAYMENTS (adjustments) ----------
            foreach ($customers as $customerId) {
                $numPayments = $faker->numberBetween(2, 5);
                for ($p = 0; $p < $numPayments; $p++) {
                    $paymentDate = $randomDate();
                    $amount = $faker->randomFloat(2, 500, 20000);
                    $paymentId = DB::table('customer_payments')->insertGetId([
                        'depot_id' => $depotId,
                        'customer_id' => $customerId,
                        'transaction_type' => 'payment',
                        'payment_date' => $paymentDate,
                        'payment_method' => $faker->randomElement(['cash', 'bank', 'check']),
                        'amount' => $amount,
                        'approved_by' => null,
                        'approved_at' => null,
                        'note' => $faker->sentence,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    DB::table('customer_ledgers')->insert([
                        'depot_id' => $depotId,
                        'customer_id' => $customerId,
                        'type' => 'payment',
                        'reference_no' => $nextReference('customer_ledger', $paymentDate),
                        'payment_id' => $paymentId,
                        'date' => $paymentDate,
                        'debit' => 0,
                        'credit' => $amount,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }

            // ---------- ADDITIONAL SUPPLIER PAYMENTS (adjustments) ----------
            foreach ($suppliers as $supplierId) {
                $numPayments = $faker->numberBetween(2, 5);
                for ($p = 0; $p < $numPayments; $p++) {
                    $paymentDate = $randomDate();
                    $amount = $faker->randomFloat(2, 1000, 50000);
                    $paymentId = DB::table('supplier_payments')->insertGetId([
                        'depot_id' => $depotId,
                        'supplier_id' => $supplierId,
                        'transaction_type' => 'payment',
                        'payment_date' => $paymentDate,
                        'payment_method' => $faker->randomElement(['cash', 'bank', 'check']),
                        'amount' => $amount,
                        'approved_by' => $faker->name,
                        'approved_at' => $paymentDate . ' 12:00:00',
                        'note' => $faker->sentence,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    DB::table('supplier_ledgers')->insert([
                        'depot_id' => $depotId,
                        'supplier_id' => $supplierId,
                        'type' => 'payment',
                        'reference_no' => $nextReference('supplier_ledger', $paymentDate),
                        'payment_id' => $paymentId,
                        'debit' => $amount,
                        'credit' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }

            // ---------- EMPLOYEE SALARIES & LEDGERS (6 months cycle) ----------
            foreach ($employees as $employeeId) {
                $employee = DB::table('employees')->find($employeeId);
                $current = clone $sixMonthsAgo;
                $current->startOfMonth();
                $end = clone $now;
                $end->startOfMonth();
                while ($current <= $end) {
                    $monthStr = $current->format('Y-m');
                    $salaryGenDate = (clone $current)->endOfMonth()->format('Y-m-d');
                    if ($employee->joining_date > $salaryGenDate) {
                        $current->addMonth();
                        continue;
                    }
                    $baseSalary = $employee->salary;
                    $bonus = $faker->optional(0.2)->randomFloat(2, 500, 5000) ?: 0;
                    $deduction = $faker->optional(0.1)->randomFloat(2, 200, 2000) ?: 0;
                    $netSalary = $baseSalary + $bonus - $deduction;

                    $salaryGenId = DB::table('employee_payments')->insertGetId([
                        'employee_id' => $employeeId,
                        'depot_id' => $depotId,
                        'month' => $monthStr,
                        'base_salary' => $baseSalary,
                        'bonus' => $bonus,
                        'deduction' => $deduction,
                        'net_salary' => $netSalary,
                        'payment_date' => $salaryGenDate,
                        'payment_type' => 'salary generated',
                        'status' => 'pending',
                        'note' => "Salary generated for {$monthStr}",
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    DB::table('employee_ledgers')->insert([
                        'employee_id' => $employeeId,
                        'depot_id' => $depotId,
                        'reference_no' => $nextReference('employee_ledger', $salaryGenDate),
                        'salary_id' => $salaryGenId,
                        'description' => "Salary generated for {$monthStr}",
                        'debit' => 0,
                        'credit' => $netSalary,
                        'date' => $salaryGenDate,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    $paymentDate = (clone $current)->endOfMonth()->addDays(5)->format('Y-m-d');
                    if ($paymentDate <= $now->format('Y-m-d')) {
                        $salaryPayId = DB::table('employee_payments')->insertGetId([
                            'employee_id' => $employeeId,
                            'depot_id' => $depotId,
                            'month' => $monthStr,
                            'base_salary' => $baseSalary,
                            'bonus' => $bonus,
                            'deduction' => $deduction,
                            'net_salary' => $netSalary,
                            'payment_date' => $paymentDate,
                            'payment_type' => 'salary pay',
                            'status' => 'paid',
                            'note' => "Salary paid for {$monthStr}",
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                        DB::table('employee_ledgers')->insert([
                            'employee_id' => $employeeId,
                            'depot_id' => $depotId,
                            'reference_no' => $nextReference('employee_ledger', $paymentDate),
                            'salary_id' => $salaryPayId,
                            'description' => "Salary payment for {$monthStr}",
                            'debit' => $netSalary,
                            'credit' => 0,
                            'date' => $paymentDate,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    if ($faker->boolean(20)) {
                        $extraType = $faker->randomElement(['advance', 'bonus']);
                        $extraAmount = $faker->randomFloat(2, 1000, 10000);
                        $extraDate = $faker->dateTimeBetween($current->startOfMonth(), $current->endOfMonth())->format('Y-m-d');
                        $extraPaymentId = DB::table('employee_payments')->insertGetId([
                            'employee_id' => $employeeId,
                            'depot_id' => $depotId,
                            'month' => $monthStr,
                            'base_salary' => 0,
                            'bonus' => $extraType == 'bonus' ? $extraAmount : 0,
                            'deduction' => 0,
                            'net_salary' => $extraAmount,
                            'payment_date' => $extraDate,
                            'payment_type' => $extraType,
                            'status' => 'paid',
                            'note' => ucfirst($extraType) . " given for {$monthStr}",
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                        DB::table('employee_ledgers')->insert([
                            'employee_id' => $employeeId,
                            'depot_id' => $depotId,
                            'reference_no' => $nextReference('employee_ledger', $extraDate),
                            'salary_id' => $extraPaymentId,
                            'description' => ucfirst($extraType) . " payment",
                            'debit' => $extraAmount,
                            'credit' => 0,
                            'date' => $extraDate,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                    $current->addMonth();
                }
            }

            // ---------- LOAN PAYMENTS & LEDGERS ----------
            foreach ($loans as $loanId) {
                $loan = DB::table('loans')->find($loanId);
                $principal = $loan->principal_amount;
                $annualRate = $loan->annual_interest_rate;
                $startDate = $loan->start_date;
                $endDate = $loan->end_date;
                $currentPayDate = \Carbon\Carbon::parse($startDate)->startOfMonth();
                $limit = \Carbon\Carbon::parse($now);
                while ($currentPayDate <= $limit && $currentPayDate->format('Y-m') <= $endDate) {
                    if ($currentPayDate->diffInMonths($startDate) > 6) break;
                    $monthlyInterestRate = ($annualRate / 100) / 12;
                    $interestThisMonth = $principal * $monthlyInterestRate;
                    $principalPaid = $faker->randomFloat(2, 1000, min(50000, $principal * 0.2));
                    $totalPayment = $principalPaid + $interestThisMonth;
                    $principal -= $principalPaid;
                    if ($principal <= 0) break;

                    $paymentDate = (clone $currentPayDate)->endOfMonth()->format('Y-m-d');
                    if ($paymentDate > $now->format('Y-m-d')) break;

                    $paymentId = DB::table('loan_payments')->insertGetId([
                        'loan_id' => $loanId,
                        'depot_id' => $depotId,
                        'amount' => $totalPayment,
                        'principal_paid' => $principalPaid,
                        'interest_paid' => $interestThisMonth,
                        'paid_at' => $paymentDate,
                        'payment_method' => $faker->randomElement(['cash', 'bank', 'check']),
                        'note' => "Monthly payment",
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    // Loan ledger for interest (debit)
                    DB::table('loan_ledgers')->insert([
                        'loan_id' => $loanId,
                        'depot_id' => $depotId,
                        'payment_id' => $paymentId,
                        'reference_no' => $nextReference('loan_ledger', $paymentDate),
                        'date' => $paymentDate,
                        'debit' => $interestThisMonth,
                        'credit' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    // Loan ledger for principal payment (credit)
                    DB::table('loan_ledgers')->insert([
                        'loan_id' => $loanId,
                        'depot_id' => $depotId,
                        'payment_id' => $paymentId,
                        'reference_no' => $nextReference('loan_ledger', $paymentDate),
                        'date' => $paymentDate,
                        'debit' => 0,
                        'credit' => $principalPaid,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    $currentPayDate->addMonth();
                    if ($principal <= 0) break;
                }
            }
        }
    }
}
