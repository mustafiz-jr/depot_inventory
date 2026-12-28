<?php

namespace Database\Seeders;

use App\Models\DailyTransactionFlow;
use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\DepotSubscriptionPayment;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Support\DepotPackageCatalog;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * LOCAL TESTING ONLY SEEDER (3 Depots × 3 Months Full Relational Data)
 *
 * SAFETY GUARANTEES:
 * 1. Refuses to run outside `APP_ENV=local`.
 * 2. Intentionally NOT registered in DatabaseSeeder.php.
 * 3. Never truncates, deletes, or modifies any existing records.
 * 4. Fully idempotent per depot username (`tst_alpha`, `tst_beta`, `tst_gamma`).
 *
 * Usage (LOCAL ONLY):
 *   php artisan db:seed --class=LocalThreeDepotTestSeeder
 */
class LocalThreeDepotTestSeeder extends Seeder
{
    public function run(): void
    {
        if (!app()->environment('local')) {
            throw new \RuntimeException(
                'ABORTED: LocalThreeDepotTestSeeder can ONLY run when APP_ENV=local!'
            );
        }

        // Ensure canonical roles & all 89 RBAC permissions exist first (idempotent)
        $superAdminRole = Role::firstOrCreate(['name' => 'super-admin'], ['description' => 'Super Administrator', 'is_active' => true]);
        $adminRole = Role::firstOrCreate(['name' => 'admin'], ['description' => 'Depot Administrator', 'is_active' => true]);
        $managerRole = Role::firstOrCreate(['name' => 'manager'], ['description' => 'Depot Manager', 'is_active' => true]);

        $this->call(PermissionSeeder::class);
        $allPermissionNames = Permission::pluck('name')->all();

        $today = Carbon::today();
        $monthStarts = [
            $today->copy()->subMonths(2)->startOfMonth(),
            $today->copy()->subMonth()->startOfMonth(),
            $today->copy()->startOfMonth(),
        ];

        $depotsConfig = [
            [
                'code' => 'D1',
                'name' => 'Test Alpha Enterprise',
                'username' => 'tst_alpha',
                'owner_name' => 'Rafiqul Islam',
                'phone' => '01711000101',
                'address' => 'House 12, Road 4, Uttara, Dhaka',
                'package_key' => 'full',
                'opening_bank_balance' => 250000.00,
                'opening_mobile_bank_balance' => 45000.00,
                'admin_email' => 'alpha.admin@torvexpos.local',
                'manager_email' => 'alpha.manager@torvexpos.local',
                'expiry_days_from_now' => 60, // Active full ERP
                'seed_months_paid' => 5,
            ],
            [
                'code' => 'D2',
                'name' => 'Test Beta Traders',
                'username' => 'tst_beta',
                'owner_name' => 'Kamrul Hasan',
                'phone' => '01812000202',
                'address' => 'Station Road, Sadar, Bogura',
                'package_key' => 'half_inventory',
                'opening_bank_balance' => 120000.00,
                'opening_mobile_bank_balance' => 25000.00,
                'admin_email' => 'beta.admin@torvexpos.local',
                'manager_email' => 'beta.manager@torvexpos.local',
                'expiry_days_from_now' => 10, // Triggers 15-day marquee warning!
                'seed_months_paid' => 3,
            ],
            [
                'code' => 'D3',
                'name' => 'Test Gamma Distribution',
                'username' => 'tst_gamma',
                'owner_name' => 'Mahmudul Haque',
                'phone' => '01913000303',
                'address' => 'Agrabad C/A, Chattogram',
                'package_key' => 'full',
                'opening_bank_balance' => 400000.00,
                'opening_mobile_bank_balance' => 75000.00,
                'admin_email' => 'gamma.admin@torvexpos.local',
                'manager_email' => 'gamma.manager@torvexpos.local',
                'expiry_days_from_now' => 90, // Active full ERP
                'seed_months_paid' => 6,
            ],
        ];

        $productCategories = [
            'Rice 5kg Pack', 'Mustard Oil 1L', 'Sugar 1kg', 'Lentil Dal 1kg', 'Wheat Flour 2kg',
            'Salt 1kg', 'Tea Leaf 200g', 'Milk Powder 500g', 'Biscuit Box', 'Cooking Oil 2L',
        ];
        $supplierBrands = [
            'Padma Foods', 'Meghna Traders', 'Jamuna Consumer', 'Bengal Agro', 'FreshLine BD',
            'Karnafuli Supply', 'Shapla Goods', 'Rupsha Distributors', 'Surma Foods', 'Tista Enterprise',
        ];
        $customerOrgs = [
            'Rahman Grocery', 'Bhuiyan Mart', 'City Super Shop', 'Al-Madina Store', 'New Bazar Traders',
            'Sajib Enterprise', 'Mita Variety Store', 'Haque Traders', 'Karim General Store', 'Delta Mart',
        ];
        $employeeSpecs = [
            ['name' => 'Sohel Rana',     'designation' => 'Sales Executive',  'salary' => 18000, 'mode' => 'monthly'],
            ['name' => 'Farhana Akter',  'designation' => 'Accountant',       'salary' => 22000, 'mode' => 'monthly'],
            ['name' => 'Imran Hossain',  'designation' => 'Store Keeper',     'salary' => 15000, 'mode' => 'monthly'],
            ['name' => 'Rubel Mia',      'designation' => 'Delivery Driver',  'salary' => 13500, 'mode' => 'daily_attendance'],
            ['name' => 'Nayeem Uddin',   'designation' => 'Loader Helper',    'salary' => 10500, 'mode' => 'daily_attendance'],
            ['name' => 'Tariqul Islam',  'designation' => 'Sales Assistant',  'salary' => 12000, 'mode' => 'daily_attendance'],
        ];

        $payMethodsParty = ['cash', 'bank', 'cheque', 'card', 'discount', 'other'];
        $incomeCats = DailyTransactionFlow::INCOME_CATEGORIES;
        $expenseCats = DailyTransactionFlow::EXPENSE_CATEGORIES;
        $dtMethods = DailyTransactionFlow::PAYMENT_METHODS; // ['cash', 'bank', 'mobile_bank']
        $now = now();

        foreach ($depotsConfig as $dIdx => $cfg) {
            if (Depot::where('username', $cfg['username'])->exists()) {
                $this->command?->warn("Skipping {$cfg['username']} — already exists.");
                continue;
            }

            $code = $cfg['code'];
            $pkgKey = $cfg['package_key'];
            $prices = DepotPackageCatalog::defaultPrices($pkgKey);
            $this->command?->info("Seeding {$cfg['name']} ({$pkgKey})...");

            DB::transaction(function () use (
                $cfg, $code, $pkgKey, $prices, $adminRole, $managerRole, $superAdminRole,
                $allPermissionNames, $monthStarts, $today, $productCategories, $supplierBrands,
                $customerOrgs, $employeeSpecs, $payMethodsParty, $incomeCats, $expenseCats,
                $dtMethods, $dIdx, $now
            ) {
                // 1. DEPOT
                $depot = Depot::create([
                    'name' => $cfg['name'],
                    'username' => $cfg['username'],
                    'owner_name' => $cfg['owner_name'],
                    'phone' => $cfg['phone'],
                    'address' => $cfg['address'],
                    'status' => 1,
                    'opening_bank_balance' => $cfg['opening_bank_balance'],
                    'opening_mobile_bank_balance' => $cfg['opening_mobile_bank_balance'],
                ]);

                // 2. USERS (Admin + Manager for RBAC testing)
                $adminUser = User::create([
                    'depot_id' => $depot->id,
                    'role_id' => $adminRole->id,
                    'name' => $cfg['owner_name'],
                    'email' => $cfg['admin_email'],
                    'password' => Hash::make('password'),
                    'status' => 1,
                ]);
                User::create([
                    'depot_id' => $depot->id,
                    'role_id' => $managerRole->id,
                    'name' => $cfg['code'] . ' Manager',
                    'email' => $cfg['manager_email'],
                    'password' => Hash::make('password'),
                    'status' => 1,
                ]);

                $superAdminId = User::where('role_id', $superAdminRole->id)->value('id') ?? $adminUser->id;

                // 3. SUBSCRIPTION, PAYMENTS & DEPOT PERMISSIONS
                $startDate = $monthStarts[0]->copy();
                $expiryDate = $today->copy()->addDays($cfg['expiry_days_from_now']);
                $initialAmount = $prices['monthly_price'] * 3;
                $renewAmount = $prices['monthly_price'] * max(1, $cfg['seed_months_paid'] - 3);
                $midDate = $startDate->copy()->addMonths(2);

                DepotSubscription::create([
                    'depot_id' => $depot->id,
                    'package_key' => $pkgKey,
                    'yearly_price' => $prices['yearly_price'],
                    'start_date' => $startDate->toDateString(),
                    'expiry_date' => $expiryDate->toDateString(),
                    'paid_amount' => $initialAmount + $renewAmount,
                    'advance_months' => $cfg['seed_months_paid'],
                    'is_active_subscription' => true,
                ]);

                DepotSubscriptionPayment::create([
                    'depot_id' => $depot->id,
                    'invoice_no' => "TST-SUB-{$code}-001",
                    'type' => 'initial',
                    'package_key' => $pkgKey,
                    'monthly_price' => $prices['monthly_price'],
                    'payment_method' => 'bank',
                    'amount' => $initialAmount,
                    'months_covered' => 3.00,
                    'days_covered' => 90,
                    'payment_date' => $startDate->toDateString(),
                    'previous_expiry_date' => null,
                    'new_expiry_date' => $midDate->toDateString(),
                    'note' => 'Initial local test subscription payment',
                    'created_by' => $superAdminId,
                ]);

                DepotSubscriptionPayment::create([
                    'depot_id' => $depot->id,
                    'invoice_no' => "TST-SUB-{$code}-002",
                    'type' => 'renew',
                    'package_key' => $pkgKey,
                    'monthly_price' => $prices['monthly_price'],
                    'payment_method' => 'bkash',
                    'amount' => $renewAmount,
                    'months_covered' => max(1, $cfg['seed_months_paid'] - 3),
                    'days_covered' => max(30, $midDate->diffInDays($expiryDate, false)),
                    'payment_date' => $midDate->toDateString(),
                    'previous_expiry_date' => $midDate->toDateString(),
                    'new_expiry_date' => $expiryDate->toDateString(),
                    'note' => 'Contract renewal local test payment',
                    'created_by' => $superAdminId,
                ]);

                $enabledPerms = $pkgKey === 'half_inventory'
                    ? DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allPermissionNames)
                    : $allPermissionNames;
                DepotPackageCatalog::syncDepotPermissions($depot->id, $enabledPerms);

                // 4. SUPPLIERS (10 per depot)
                $supplierIds = [];
                foreach ($supplierBrands as $sIdx => $brand) {
                    $num = str_pad((string) ($sIdx + 1), 2, '0', STR_PAD_LEFT);
                    $supplierIds[] = DB::table('suppliers')->insertGetId([
                        'depot_id' => $depot->id,
                        'company_name' => "{$brand} ({$code})",
                        'agent_name' => "Agent {$code}-{$num}",
                        'email' => "sup{$num}.{$cfg['username']}@example.test",
                        'phone' => "01720{$dIdx}00{$num}",
                        'address' => "Supplier Zone {$num}, {$cfg['address']}",
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }

                // 5. CUSTOMERS (10 per depot)
                $customerIds = [];
                foreach ($customerOrgs as $cIdx => $org) {
                    $num = str_pad((string) ($cIdx + 1), 2, '0', STR_PAD_LEFT);
                    $customerIds[] = DB::table('customers')->insertGetId([
                        'depot_id' => $depot->id,
                        'organization_name' => "{$org} ({$code})",
                        'owner_name' => "Owner {$code}-{$num}",
                        'phone' => "01820{$dIdx}00{$num}",
                        'email' => "cus{$num}.{$cfg['username']}@example.test",
                        'address' => "Market Road {$num}, {$cfg['address']}",
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }

                // 6. PRODUCTS (10 per supplier = 100 per depot)
                $products = []; // each entry tracks id, supplier_id, buy_small, sale_small, stock
                foreach ($supplierIds as $sIdx => $supplierId) {
                    $sNum = str_pad((string) ($sIdx + 1), 2, '0', STR_PAD_LEFT);
                    foreach ($productCategories as $pIdx => $catName) {
                        $pNum = str_pad((string) ($pIdx + 1), 2, '0', STR_PAD_LEFT);
                        $pcsPerCarton = [12, 24, 10, 20][$pIdx % 4];
                        $buySmall = 80 + ($sIdx * 12) + ($pIdx * 15);
                        $saleSmall = round($buySmall * 1.14, 2); // ~14% healthy margin
                        $buyBig = round($buySmall * $pcsPerCarton, 2);
                        $saleBig = round($saleSmall * $pcsPerCarton, 2);
                        $openingStock = ($pIdx === 9) ? 12 : 240; // keep one item low-stock friendly
                        $lowLevel = ($pIdx === 9) ? 20 : 30;

                        $pid = DB::table('products')->insertGetId([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'name' => "{$catName} - {$supplierBrands[$sIdx]}",
                            'code' => "TST-{$code}-S{$sNum}-P{$pNum}",
                            'pcs_per_carton' => $pcsPerCarton,
                            'stock_in_pcs' => $openingStock,
                            'low_stock_level' => $lowLevel,
                            'buy_price_big_unit' => $buyBig,
                            'sale_price_big_unit' => $saleBig,
                            'buy_price_small_unit' => $buySmall,
                            'sale_price_small_unit' => $saleSmall,
                            'big_unit_name' => 'Carton',
                            'small_unit_name' => 'Pcs',
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        $products[] = [
                            'id' => $pid,
                            'supplier_id' => $supplierId,
                            'buy_small' => $buySmall,
                            'sale_small' => $saleSmall,
                            'stock' => $openingStock,
                        ];
                    }
                }

                // 7. EMPLOYEES (6 per depot: 3 monthly + 3 daily_attendance)
                $employees = [];
                foreach ($employeeSpecs as $eIdx => $spec) {
                    $num = str_pad((string) ($eIdx + 1), 2, '0', STR_PAD_LEFT);
                    $eid = DB::table('employees')->insertGetId([
                        'depot_id' => $depot->id,
                        'name' => "{$spec['name']} ({$code})",
                        'designation' => $spec['designation'],
                        'phone' => "01920{$dIdx}00{$num}",
                        'email' => "emp{$num}.{$cfg['username']}@example.test",
                        'address' => $cfg['address'],
                        'joining_date' => $monthStarts[0]->copy()->subMonths(4)->toDateString(),
                        'salary' => $spec['salary'],
                        'salary_mode' => $spec['mode'],
                        'status' => 'active',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    $employees[] = ['id' => $eid, ...$spec];
                }

                // 8. LOANS (4 per depot: 2 bank + 2 private_investor)
                $loanSpecs = [
                    ['lender' => "Pubali Bank PLC ({$code})",       'phone' => '02-9551100', 'type' => 'bank',             'principal' => 500000, 'rate' => 11.500, 'int_type' => 'reducing', 'dur' => 24, 'unit' => 'months'],
                    ['lender' => "IBBL SME Branch ({$code})",       'phone' => '02-9562200', 'type' => 'bank',             'principal' => 300000, 'rate' => 10.000, 'int_type' => 'flat',     'dur' => 12, 'unit' => 'months'],
                    ['lender' => "Investor Hamidul Haque ({$code})", 'phone' => '01715000111','type' => 'private_investor', 'principal' => 200000, 'rate' => 14.000, 'int_type' => 'flat',     'dur' => 12, 'unit' => 'months'],
                    ['lender' => "Investor Nasir Uddin ({$code})",   'phone' => '01815000222','type' => 'private_investor', 'principal' => 150000, 'rate' => 12.000, 'int_type' => 'flat',     'dur' => 12, 'unit' => 'months'],
                ];

                $loans = [];
                foreach ($loanSpecs as $lIdx => $ls) {
                    $lNum = str_pad((string) ($lIdx + 1), 2, '0', STR_PAD_LEFT);
                    $loanStart = $monthStarts[0]->copy()->toDateString();
                    $loanEnd = $monthStarts[0]->copy()->addMonths($ls['dur'])->toDateString();
                    $interestTotal = round($ls['principal'] * ($ls['rate'] / 100) * ($ls['dur'] / 12), 2);
                    $totalPayable = $ls['principal'] + $interestTotal;

                    $loanId = DB::table('loans')->insertGetId([
                        'depot_id' => $depot->id,
                        'lender_name' => $ls['lender'],
                        'lender_phone' => $ls['phone'],
                        'principal_amount' => $ls['principal'],
                        'annual_interest_rate' => $ls['rate'],
                        'lender_type' => $ls['type'],
                        'interest_type' => $ls['int_type'],
                        'loan_duration_value' => $ls['dur'],
                        'loan_duration_unit' => $ls['unit'],
                        'start_date' => $loanStart,
                        'end_date' => $loanEnd,
                        'status' => 'active',
                        'note' => "Local test {$ls['type']} loan",
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    // Initial loan creation ledger entry (debit = total payable)
                    DB::table('loan_ledgers')->insert([
                        'loan_id' => $loanId,
                        'depot_id' => $depot->id,
                        'payment_id' => null,
                        'reference_no' => "TST-{$code}-LL-INIT-{$lNum}",
                        'date' => $loanStart,
                        'debit' => $totalPayable,
                        'credit' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    $loans[] = ['id' => $loanId, ...$ls];
                }

                // Helper to clamp date within the month and not exceed today
                $safeDate = function (Carbon $mStart, int $dayOffset) use ($today): string {
                    $maxDay = min($mStart->daysInMonth, $mStart->isSameMonth($today) ? $today->day : $mStart->daysInMonth);
                    $day = max(1, min($maxDay, $dayOffset));
                    return $mStart->copy()->day($day)->toDateString();
                };

                // Counters for unique refs
                $piSeq = 1; $siSeq = 1; $prSeq = 1; $srSeq = 1;
                $spSeq = 1; $cpSeq = 1; $epSeq = 1; $lpSeq = 1; $dtSeq = 1;

                // Track sale items for valid sales_returns foreign keys
                $saleItemsByCustomer = []; // customerId => [ [sale_item_id, product_id, unit_price, max_qty, date] ]

                // 9. 3 MONTHS OF RELATIONAL TRANSACTIONS (~20 entries/month/flow/depot)
                foreach ($monthStarts as $mIdx => $mStart) {
                    $monthLabel = $mStart->format('Y-m');

                    // 9a. PURCHASES (20 / month) + PURCHASE ITEMS + SUPPLIER LEDGERS
                    for ($i = 0; $i < 20; $i++) {
                        $date = $safeDate($mStart, 1 + $i);
                        $sIdx = ($i + $mIdx * 3) % count($supplierIds);
                        $supplierId = $supplierIds[$sIdx];

                        // Pick 2 products belonging to this supplier
                        $pOffset1 = ($sIdx * 10) + ($i % 10);
                        $pOffset2 = ($sIdx * 10) + (($i + 3) % 10);
                        $pickedIdxs = array_unique([$pOffset1, $pOffset2]);

                        $subtotal = 0.0;
                        $itemsPayload = [];
                        foreach ($pickedIdxs as $pKey) {
                            $qty = 20 + (($i * 3 + $mIdx * 5) % 40);
                            $freeQty = ($i % 5 === 0) ? 2 : 0;
                            $unitPrice = $products[$pKey]['buy_small'];
                            $lineTotal = round($qty * $unitPrice, 2);
                            $subtotal += $lineTotal;
                            $products[$pKey]['stock'] += ($qty + $freeQty);

                            $itemsPayload[] = [
                                'product_id' => $products[$pKey]['id'],
                                'quantity' => $qty,
                                'free_quantity' => $freeQty,
                                'unit_price' => $unitPrice,
                                'discount_amount' => 0,
                                'net_unit_price' => $unitPrice,
                                'total_price' => $lineTotal,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ];
                        }

                        $discPct = ($i % 4 === 0) ? 2.0 : 0.0;
                        $discAmt = round($subtotal * ($discPct / 100), 2);
                        $total = round($subtotal - $discAmt, 2);
                        $invNo = sprintf('TST-%s-PI-%04d', $code, $piSeq++);

                        $purchaseId = DB::table('purchases')->insertGetId([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'invoice_no' => $invNo,
                            'date' => $date,
                            'subtotal_amount' => $subtotal,
                            'discount_percent' => $discPct,
                            'discount_amount' => $discAmt,
                            'total_amount' => $total,
                            'paid_amount' => 0,
                            'due_amount' => $total,
                            'note' => "Local test purchase M" . ($mIdx + 1),
                            'approved_by' => $cfg['owner_name'],
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        foreach ($itemsPayload as &$it) {
                            $it['purchase_id'] = $purchaseId;
                        }
                        DB::table('purchase_items')->insert($itemsPayload);

                        DB::table('supplier_ledgers')->insert([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'type' => 'purchase',
                            'reference_no' => $invNo,
                            'payment_id' => null,
                            'date' => $date,
                            'debit' => 0,
                            'credit' => $total,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9b. SALES (20 / month) + SALES ITEMS + CUSTOMER LEDGERS
                    for ($i = 0; $i < 20; $i++) {
                        $date = $safeDate($mStart, 1 + $i);
                        $customerId = $customerIds[($i + $mIdx * 2) % count($customerIds)];

                        $pKey1 = ($i * 5 + $mIdx * 7) % count($products);
                        $pKey2 = ($pKey1 + 11) % count($products);
                        $pickedIdxs = array_unique([$pKey1, $pKey2]);

                        $subtotal = 0.0;
                        $itemsPayload = [];
                        foreach ($pickedIdxs as $pKey) {
                            $desired = 10 + (($i * 2 + $mIdx * 3) % 20);
                            $qty = min($desired, max(1, (int) floor($products[$pKey]['stock'] / 2)));
                            $freeQty = ($i % 6 === 0 && $products[$pKey]['stock'] > $qty + 5) ? 1 : 0;
                            $unitPrice = $products[$pKey]['sale_small'];
                            $lineTotal = round($qty * $unitPrice, 2);
                            $subtotal += $lineTotal;
                            $products[$pKey]['stock'] -= ($qty + $freeQty);

                            $itemsPayload[] = [
                                'product_id' => $products[$pKey]['id'],
                                'quantity' => $qty,
                                'free_quantity' => $freeQty,
                                'unit_price' => $unitPrice,
                                'discount_percent' => 0,
                                'discount_amount' => 0,
                                'net_unit_price' => $unitPrice,
                                'total_price' => $lineTotal,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ];
                        }

                        $discPct = ($i % 5 === 0) ? 1.5 : 0.0;
                        $discAmt = round($subtotal * ($discPct / 100), 2);
                        $total = round($subtotal - $discAmt, 2);
                        $paid = ($i % 3 === 0) ? round($total * 0.4, 2) : 0.0;
                        $invNo = sprintf('TST-%s-SI-%04d', $code, $siSeq++);

                        $saleId = DB::table('sales')->insertGetId([
                            'depot_id' => $depot->id,
                            'customer_id' => $customerId,
                            'invoice_no' => $invNo,
                            'date' => $date,
                            'subtotal_amount' => $subtotal,
                            'discount_percent' => $discPct,
                            'discount_amount' => $discAmt,
                            'total_amount' => $total,
                            'paid_amount' => $paid,
                            'due_amount' => round($total - $paid, 2),
                            'note' => "Local test sale M" . ($mIdx + 1),
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        foreach ($itemsPayload as $it) {
                            $it['sale_id'] = $saleId;
                            $saleItemId = DB::table('sales_items')->insertGetId($it);
                            if ($it['quantity'] >= 4) {
                                $saleItemsByCustomer[$customerId][] = [
                                    'sale_item_id' => $saleItemId,
                                    'product_id' => $it['product_id'],
                                    'unit_price' => $it['unit_price'],
                                    'max_qty' => $it['quantity'],
                                ];
                            }
                        }

                        DB::table('customer_ledgers')->insert([
                            'depot_id' => $depot->id,
                            'customer_id' => $customerId,
                            'type' => 'Sale',
                            'reference_no' => $invNo,
                            'payment_id' => null,
                            'date' => $date,
                            'debit' => $total,
                            'credit' => $paid,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9c. PURCHASE RETURNS (3 / month)
                    for ($r = 0; $r < 3; $r++) {
                        $date = $safeDate($mStart, 10 + $r * 6);
                        $sIdx = ($r + $mIdx) % count($supplierIds);
                        $supplierId = $supplierIds[$sIdx];
                        $pKey = $sIdx * 10 + $r;
                        $qty = 2;
                        if ($products[$pKey]['stock'] < $qty) continue;
                        $unitPrice = $products[$pKey]['buy_small'];
                        $total = round($qty * $unitPrice, 2);
                        $products[$pKey]['stock'] -= $qty;

                        $retNo = sprintf('TST-%s-PR-%04d', $code, $prSeq++);
                        $prId = DB::table('purchase_returns')->insertGetId([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'return_invoice_no' => $retNo,
                            'date' => $date,
                            'total_amount' => $total,
                            'returned_by' => $cfg['owner_name'],
                            'note' => 'Damaged carton return (local test)',
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('purchase_return_items')->insert([
                            'purchase_return_id' => $prId,
                            'product_id' => $products[$pKey]['id'],
                            'quantity' => $qty,
                            'unit_price' => $unitPrice,
                            'total_price' => $total,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('supplier_ledgers')->insert([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'type' => 'return',
                            'reference_no' => $retNo,
                            'payment_id' => null,
                            'date' => $date,
                            'debit' => $total,
                            'credit' => 0,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9d. SALES RETURNS (3 / month — linked to valid sale_item_id)
                    for ($r = 0; $r < 3; $r++) {
                        $customerId = $customerIds[($r + $mIdx) % count($customerIds)];
                        if (empty($saleItemsByCustomer[$customerId])) continue;
                        $src = array_pop($saleItemsByCustomer[$customerId]);
                        $date = $safeDate($mStart, 12 + $r * 6);
                        $qty = min(2, max(1, (int) floor($src['max_qty'] / 2)));
                        $total = round($qty * $src['unit_price'], 2);

                        // Increment local stock tracker
                        foreach ($products as &$pTrack) {
                            if ($pTrack['id'] === $src['product_id']) {
                                $pTrack['stock'] += $qty;
                                break;
                            }
                        }
                        unset($pTrack);

                        $retNo = sprintf('TST-%s-SR-%04d', $code, $srSeq++);
                        $srId = DB::table('sales_returns')->insertGetId([
                            'depot_id' => $depot->id,
                            'customer_id' => $customerId,
                            'return_invoice_no' => $retNo,
                            'date' => $date,
                            'total_amount' => $total,
                            'note' => 'Customer quality return (local test)',
                            'approved_by' => $cfg['owner_name'],
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('sales_return_items')->insert([
                            'sales_return_id' => $srId,
                            'sale_item_id' => $src['sale_item_id'],
                            'product_id' => $src['product_id'],
                            'quantity' => $qty,
                            'unit_price' => $src['unit_price'],
                            'total_price' => $total,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('customer_ledgers')->insert([
                            'depot_id' => $depot->id,
                            'customer_id' => $customerId,
                            'type' => 'Sales Return',
                            'reference_no' => $retNo,
                            'payment_id' => null,
                            'date' => $date,
                            'debit' => 0,
                            'credit' => $total,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9e. SUPPLIER PAYMENTS & ADJUSTMENTS (20 / month)
                    for ($i = 0; $i < 20; $i++) {
                        $date = $safeDate($mStart, 1 + $i);
                        $supplierId = $supplierIds[$i % count($supplierIds)];
                        $isAdj = ($i >= 18);
                        $amount = $isAdj ? (500 + $i * 25) : (4000 + (($i * 350 + $mIdx * 500) % 9000));
                        $refNo = sprintf('TST-%s-SL-%04d', $code, $spSeq++);

                        $payId = DB::table('supplier_payments')->insertGetId([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'transaction_type' => $isAdj ? 'adjustment' : 'payment',
                            'payment_date' => $date,
                            'payment_method' => $isAdj ? 'other' : $payMethodsParty[$i % count($payMethodsParty)],
                            'amount' => $amount,
                            'approved_by' => (string) $adminUser->id,
                            'approved_at' => $date . ' 12:00:00',
                            'note' => $isAdj ? 'Supplier balance adjustment (local test)' : 'Supplier payment (local test)',
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('supplier_ledgers')->insert([
                            'depot_id' => $depot->id,
                            'supplier_id' => $supplierId,
                            'type' => $isAdj ? 'adjustment' : 'payment',
                            'reference_no' => $refNo,
                            'payment_id' => $payId,
                            'date' => $date,
                            'debit' => $isAdj ? 0 : $amount,
                            'credit' => $isAdj ? $amount : 0,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9f. CUSTOMER COLLECTIONS & ADJUSTMENTS (20 / month)
                    for ($i = 0; $i < 20; $i++) {
                        $date = $safeDate($mStart, 1 + $i);
                        $customerId = $customerIds[$i % count($customerIds)];
                        $isAdj = ($i >= 18);
                        $amount = $isAdj ? (300 + $i * 20) : (3500 + (($i * 420 + $mIdx * 300) % 8500));
                        $refNo = sprintf('TST-%s-CL-%04d', $code, $cpSeq++);

                        $payId = DB::table('customer_payments')->insertGetId([
                            'depot_id' => $depot->id,
                            'customer_id' => $customerId,
                            'transaction_type' => $isAdj ? 'adjustment' : 'payment',
                            'payment_date' => $date,
                            'payment_method' => $isAdj ? 'other' : $payMethodsParty[$i % count($payMethodsParty)],
                            'amount' => $amount,
                            'approved_by' => $adminUser->id,
                            'note' => $isAdj ? 'Customer balance adjustment (local test)' : 'Customer collection (local test)',
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('customer_ledgers')->insert([
                            'depot_id' => $depot->id,
                            'customer_id' => $customerId,
                            'type' => $isAdj ? 'Adjustment' : 'Payment',
                            'reference_no' => $refNo,
                            'payment_id' => $payId,
                            'date' => $date,
                            'debit' => $isAdj ? $amount : 0,
                            'credit' => $isAdj ? 0 : $amount,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9g. LOAN LEDGER & PAYMENTS (20 entries / month across the 4 loans)
                    for ($i = 0; $i < 20; $i++) {
                        $loan = $loans[$i % count($loans)];
                        $date = $safeDate($mStart, 1 + $i);
                        $refNo = sprintf('TST-%s-LP-%04d', $code, $lpSeq++);

                        // Periodically add monthly private investor interest entry
                        if ($loan['type'] === 'private_investor' && $i < 4) {
                            $monthlyInt = round($loan['principal'] * ($loan['rate'] / 100) / 12, 2);
                            DB::table('loan_ledgers')->insert([
                                'loan_id' => $loan['id'],
                                'depot_id' => $depot->id,
                                'payment_id' => null,
                                'reference_no' => $refNo,
                                'date' => $date,
                                'debit' => $monthlyInt,
                                'credit' => 0,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ]);
                        } else {
                            $pPaid = 2000 + (($i * 150) % 2500);
                            $iPaid = 300 + (($i * 50) % 600);
                            $total = $pPaid + $iPaid;

                            $lpId = DB::table('loan_payments')->insertGetId([
                                'loan_id' => $loan['id'],
                                'depot_id' => $depot->id,
                                'amount' => $total,
                                'principal_paid' => $pPaid,
                                'interest_paid' => $iPaid,
                                'paid_at' => $date,
                                'payment_method' => $i % 2 === 0 ? 'bank' : 'cash',
                                'note' => "Loan installment {$monthLabel} (local test)",
                                'created_at' => $now,
                                'updated_at' => $now,
                            ]);

                            DB::table('loan_ledgers')->insert([
                                'loan_id' => $loan['id'],
                                'depot_id' => $depot->id,
                                'payment_id' => $lpId,
                                'reference_no' => $refNo,
                                'date' => $date,
                                'debit' => 0,
                                'credit' => $total,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ]);
                        }
                    }

                    // 9h. EMPLOYEE SALARY / PAYMENTS / LEDGERS (~20 entries / month)
                    for ($i = 0; $i < 20; $i++) {
                        $emp = $employees[$i % count($employees)];
                        $date = $safeDate($mStart, 1 + $i);
                        $refNo = sprintf('TST-%s-EP-%04d', $code, $epSeq++);

                        if ($i < 6) {
                            $payType = 'salary generated';
                            $base = $emp['salary'];
                            $bonus = 0;
                            $ded = 0;
                            $net = $base;
                            $debit = 0;
                            $credit = $net;
                            $status = 'pending';
                        } elseif ($i < 12) {
                            $payType = 'salary pay';
                            $base = $emp['salary'];
                            $bonus = 500;
                            $ded = 0;
                            $net = $base + $bonus;
                            $debit = $net;
                            $credit = 0;
                            $status = 'paid';
                        } else {
                            $payType = ($i % 2 === 0) ? 'advance' : 'ta da';
                            $base = 0;
                            $bonus = 0;
                            $ded = 0;
                            $net = 500 + (($i * 150) % 1500);
                            $debit = $net;
                            $credit = 0;
                            $status = 'paid';
                        }

                        $empPayId = DB::table('employee_payments')->insertGetId([
                            'employee_id' => $emp['id'],
                            'depot_id' => $depot->id,
                            'month' => $monthLabel,
                            'base_salary' => $base,
                            'bonus' => $bonus,
                            'deduction' => $ded,
                            'net_salary' => $net,
                            'payment_date' => $date,
                            'payment_type' => $payType,
                            'status' => $status,
                            'note' => "Local test {$payType} ({$monthLabel})",
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                        DB::table('employee_ledgers')->insert([
                            'employee_id' => $emp['id'],
                            'depot_id' => $depot->id,
                            'reference_no' => $refNo,
                            'salary_id' => $empPayId,
                            'description' => ucfirst($payType) . " for {$monthLabel}",
                            'debit' => $debit,
                            'credit' => $credit,
                            'date' => $date,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }

                    // 9i. DAILY TRANSACTION FLOWS (20 / month across cash, bank, mobile_bank)
                    for ($i = 0; $i < 20; $i++) {
                        $date = $safeDate($mStart, 1 + $i);
                        $type = ($i % 2 === 0) ? 'income' : 'expense';
                        $method = $dtMethods[$i % 3]; // 'cash', 'bank', 'mobile_bank'
                        $cat = $type === 'income'
                            ? $incomeCats[$i % count($incomeCats)]
                            : $expenseCats[$i % count($expenseCats)];
                        $amount = $type === 'income'
                            ? (8000 + (($i * 1250 + $mIdx * 700) % 15000))
                            : (1500 + (($i * 600 + $mIdx * 400) % 6000));
                        $refNo = sprintf('TST-%s-DT-%04d', $code, $dtSeq++);

                        DB::table('daily_transaction_flows')->insert([
                            'depot_id' => $depot->id,
                            'date' => $date,
                            'type' => $type,
                            'payment_method' => $method,
                            'amount' => $amount,
                            'category' => $cat,
                            'reference_no' => $refNo,
                            'note' => "Local test {$method} {$type} ({$cat})",
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }

                // 10. EMPLOYEE ATTENDANCES (Last ~30 days up to today for all 6 employees)
                $attSeq = 1;
                $attStart = $monthStarts[1]->copy();
                for ($cursor = $attStart->copy(); $cursor->lte($today); $cursor->addDay()) {
                    $isFriday = $cursor->isFriday();
                    $dateStr = $cursor->toDateString();

                    foreach ($employees as $eIdx => $emp) {
                        $dailyRate = round($emp['salary'] / 30, 2);
                        $roll = ($cursor->day + $eIdx) % 10;
                        $status = $isFriday
                            ? ($roll === 0 ? 'full_day' : 'leave')
                            : ($roll === 8 ? 'absent' : ($roll === 9 ? 'half_day' : 'full_day'));

                        $earned = 0.0;
                        if ($emp['mode'] === 'daily_attendance') {
                            if ($isFriday) {
                                $earned = $status === 'full_day' ? $dailyRate : ($status === 'half_day' ? round($dailyRate / 2, 2) : 0);
                            } else {
                                $earned = $status === 'absent' ? -$dailyRate : ($status === 'half_day' ? -round($dailyRate / 2, 2) : 0);
                            }
                        }

                        $ledgerId = null;
                        if ($earned != 0.0) {
                            $ledgerId = DB::table('employee_ledgers')->insertGetId([
                                'employee_id' => $emp['id'],
                                'depot_id' => $depot->id,
                                'reference_no' => sprintf('TST-%s-AT-%05d', $code, $attSeq++),
                                'salary_id' => null,
                                'description' => "Attendance ({$status}) on {$dateStr}",
                                'debit' => $earned < 0 ? abs($earned) : 0,
                                'credit' => $earned > 0 ? $earned : 0,
                                'date' => $dateStr,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ]);
                        }

                        DB::table('employee_attendances')->insert([
                            'employee_id' => $emp['id'],
                            'depot_id' => $depot->id,
                            'attendance_date' => $dateStr,
                            'status' => $status,
                            'daily_rate' => $dailyRate,
                            'earned_amount' => $earned,
                            'ledger_id' => $ledgerId,
                            'note' => null,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }

                // 11. Sync final stock_in_pcs back onto products table
                foreach ($products as $pTrack) {
                    DB::table('products')
                        ->where('id', $pTrack['id'])
                        ->update(['stock_in_pcs' => max(0, round($pTrack['stock'], 2))]);
                }
            });
        }

        $this->command?->info('LocalThreeDepotTestSeeder completed safely!');
    }
}
