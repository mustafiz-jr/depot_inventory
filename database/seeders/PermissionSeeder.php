<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\Permission;
use App\Models\Role;
use App\Support\DepotPackageCatalog;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = [
            // Dashboard & Notifications (7 section permissions)
            ['module' => 'dashboard', 'name' => 'dashboard.view', 'label' => 'View Dashboard & Quick Actions'],
            ['module' => 'dashboard', 'name' => 'dashboard.live_balances', 'label' => 'Live Cash & Bank Balances'],
            ['module' => 'dashboard', 'name' => 'dashboard.today_dues_summary', 'label' => "Dues, Today's Work & Attendance"],
            ['module' => 'dashboard', 'name' => 'dashboard.income_expense_kpis', 'label' => 'Stock Value & Income/Expense'],
            ['module' => 'dashboard', 'name' => 'dashboard.charts', 'label' => 'Charts & Trends'],
            ['module' => 'dashboard', 'name' => 'dashboard.insights', 'label' => 'Top Lists & Due Aging'],
            ['module' => 'dashboard', 'name' => 'notifications.view', 'label' => "Today's Entries & Notifications"],

            // Sales & Sales Return
            ['module' => 'sales', 'name' => 'sales.create', 'label' => 'Create New Sale'],
            ['module' => 'sales', 'name' => 'sales.view', 'label' => 'View Sale List'],
            ['module' => 'sales', 'name' => 'sales.edit', 'label' => 'Edit Sale Invoice'],
            ['module' => 'sales', 'name' => 'sales.invoice_pdf', 'label' => 'Print Sale Invoice PDF'],
            ['module' => 'sales', 'name' => 'sales_return.create', 'label' => 'Create Sales Return'],
            ['module' => 'sales', 'name' => 'sales_return.view', 'label' => 'View Sales Return List'],
            ['module' => 'sales', 'name' => 'sales_return.edit', 'label' => 'Edit Sales Return Invoice'],
            ['module' => 'sales', 'name' => 'sales_return.invoice_pdf', 'label' => 'Print Sales Return Invoice PDF'],

            // Purchase & Purchase Return
            ['module' => 'purchase', 'name' => 'purchase.create', 'label' => 'Create New Purchase'],
            ['module' => 'purchase', 'name' => 'purchase.view', 'label' => 'View Purchase List'],
            ['module' => 'purchase', 'name' => 'purchase.edit', 'label' => 'Edit Purchase Invoice'],
            ['module' => 'purchase', 'name' => 'purchase.invoice_pdf', 'label' => 'Print Purchase Invoice PDF'],
            ['module' => 'purchase', 'name' => 'purchase_return.create', 'label' => 'Create Purchase Return'],
            ['module' => 'purchase', 'name' => 'purchase_return.view', 'label' => 'View Purchase Return List'],
            ['module' => 'purchase', 'name' => 'purchase_return.edit', 'label' => 'Edit Purchase Return Invoice'],
            ['module' => 'purchase', 'name' => 'purchase_return.invoice_pdf', 'label' => 'Print Purchase Return Invoice PDF'],

            // Products & Stock
            ['module' => 'products', 'name' => 'products.view', 'label' => 'View Product List & Stock'],
            ['module' => 'products', 'name' => 'products.view_buy_price', 'label' => 'View Buy Price in Product List'],
            ['module' => 'products', 'name' => 'products.view_sale_price', 'label' => 'View Sale Price in Product List'],
            ['module' => 'products', 'name' => 'products.create', 'label' => 'Create New Product'],
            ['module' => 'products', 'name' => 'products.edit', 'label' => 'Edit Product Details & Price'],
            ['module' => 'products', 'name' => 'products.delete', 'label' => 'Delete Product'],
            ['module' => 'products', 'name' => 'products.report_stock', 'label' => 'Stock & Low Stock Report'],
            ['module' => 'products', 'name' => 'products.report_price', 'label' => 'Product Price List Report'],
            ['module' => 'products', 'name' => 'products.report_movement', 'label' => 'Product Movement Report'],
            ['module' => 'products', 'name' => 'products.report_bonus', 'label' => 'Bonus Tracking Report'],
            ['module' => 'products', 'name' => 'products.report_damage', 'label' => 'Damage Tracking Report'],
            ['module' => 'products', 'name' => 'products.report_performance', 'label' => 'Product / Supplier Performance Report'],

            // Customers & Accounts
            ['module' => 'customers', 'name' => 'customers.view', 'label' => 'View Customer List'],
            ['module' => 'customers', 'name' => 'customers.performance', 'label' => 'View Customer Performance & Speed'],
            ['module' => 'customers', 'name' => 'customers.create', 'label' => 'Create Customer'],
            ['module' => 'customers', 'name' => 'customers.edit', 'label' => 'Edit Customer'],
            ['module' => 'customers', 'name' => 'customers.delete', 'label' => 'Delete Customer'],
            ['module' => 'customers', 'name' => 'customer_collection.create', 'label' => 'Post Customer Collection'],
            ['module' => 'customers', 'name' => 'customer_adjustment.create', 'label' => 'Post Customer Adjustment'],
            ['module' => 'customers', 'name' => 'customer_ledger.view', 'label' => 'View Customer Ledger'],
            ['module' => 'customers', 'name' => 'customer_ledger.edit', 'label' => 'Edit Customer Collection / Adjustment'],
            ['module' => 'customers', 'name' => 'customer_ledger.delete', 'label' => 'Delete Customer Ledger Entry'],

            // Suppliers & Accounts
            ['module' => 'suppliers', 'name' => 'suppliers.view', 'label' => 'View Supplier List'],
            ['module' => 'suppliers', 'name' => 'suppliers.performance', 'label' => 'View Supplier Performance & Speed'],
            ['module' => 'suppliers', 'name' => 'suppliers.create', 'label' => 'Create Supplier'],
            ['module' => 'suppliers', 'name' => 'suppliers.edit', 'label' => 'Edit Supplier'],
            ['module' => 'suppliers', 'name' => 'suppliers.delete', 'label' => 'Delete Supplier'],
            ['module' => 'suppliers', 'name' => 'supplier_payment.create', 'label' => 'Post Supplier Payment'],
            ['module' => 'suppliers', 'name' => 'supplier_adjustment.create', 'label' => 'Post Supplier Adjustment'],
            ['module' => 'suppliers', 'name' => 'supplier_ledger.view', 'label' => 'View Supplier Ledger'],
            ['module' => 'suppliers', 'name' => 'supplier_ledger.edit', 'label' => 'Edit Supplier Payment / Adjustment'],
            ['module' => 'suppliers', 'name' => 'supplier_ledger.delete', 'label' => 'Delete Supplier Ledger Entry'],

            // Employees, Attendance & Payroll
            ['module' => 'employees', 'name' => 'employees.view', 'label' => 'View Employee Portal / List'],
            ['module' => 'employees', 'name' => 'employees.performance', 'label' => 'View Employee Performance & Analysis'],
            ['module' => 'employees', 'name' => 'employees.create', 'label' => 'Create Employee'],
            ['module' => 'employees', 'name' => 'employees.edit', 'label' => 'Edit Employee'],
            ['module' => 'employees', 'name' => 'employees.delete', 'label' => 'Delete Employee'],
            ['module' => 'employees', 'name' => 'attendance.manage', 'label' => 'Take Daily Attendance'],
            ['module' => 'employees', 'name' => 'attendance.report', 'label' => 'Monthly Attendance Report PDF'],
            ['module' => 'employees', 'name' => 'salary.generate', 'label' => 'Generate Single / All Monthly Salary'],
            ['module' => 'employees', 'name' => 'salary.pay', 'label' => 'Post Salary / Advance / Bonus / TA-DA'],
            ['module' => 'employees', 'name' => 'employee_ledger.view', 'label' => 'View Employee Ledger'],
            ['module' => 'employees', 'name' => 'employee_ledger.edit', 'label' => 'Edit Employee Salary Entry'],
            ['module' => 'employees', 'name' => 'employee_ledger.delete', 'label' => 'Delete Employee Ledger Entry'],

            // Loan Management
            ['module' => 'loans', 'name' => 'loans.view', 'label' => 'View Loan List & Ledger'],
            ['module' => 'loans', 'name' => 'loans.create', 'label' => 'Create Loan'],
            ['module' => 'loans', 'name' => 'loans.edit', 'label' => 'Edit Loan'],
            ['module' => 'loans', 'name' => 'loans.delete', 'label' => 'Delete Loan'],
            ['module' => 'loans', 'name' => 'loans.payment', 'label' => 'Post Loan Payment'],
            ['module' => 'loans', 'name' => 'loans.interest_generate', 'label' => 'Generate Private Investor Interest'],
            ['module' => 'loans', 'name' => 'loan_ledger.edit', 'label' => 'Edit Loan Payment Entry'],
            ['module' => 'loans', 'name' => 'loan_ledger.delete', 'label' => 'Delete Loan Ledger Entry'],
            ['module' => 'loans', 'name' => 'loans.settle_renew', 'label' => 'Early Settle, Top-Up, Renew & Adjust Loan'],
            ['module' => 'loans', 'name' => 'loans.performance', 'label' => 'View Loan Performance & Schedule Summary'],

            // Daily Transaction (Cash & Bank)
            ['module' => 'daily_transaction', 'name' => 'daily_transaction.view', 'label' => 'View Daily Transaction List'],
            ['module' => 'daily_transaction', 'name' => 'daily_transaction.create', 'label' => 'Create Income / Expense Entry'],
            ['module' => 'daily_transaction', 'name' => 'daily_transaction.edit', 'label' => 'Edit Transaction Entry'],
            ['module' => 'daily_transaction', 'name' => 'daily_transaction.delete', 'label' => 'Delete Transaction Entry'],
            ['module' => 'daily_transaction', 'name' => 'daily_transaction.report', 'label' => 'Print Daily Cash & Bank PDF Report'],
            ['module' => 'daily_transaction', 'name' => 'daily_transaction.opening_bank_balance', 'label' => 'Manage Opening Bank Balances'],

            // Reports & Profit Analysis
            ['module' => 'reports', 'name' => 'reports.customer_product', 'label' => 'Customer-Product Performance Report'],
            ['module' => 'reports', 'name' => 'reports.supplier_customer', 'label' => 'Supplier-Customer Performance Report'],
            ['module' => 'reports', 'name' => 'reports.date_wise_sales', 'label' => 'Date-Wise Product Sales Report'],
            ['module' => 'reports', 'name' => 'reports.invoice_wise_sales', 'label' => 'Invoice-Wise Sales Report'],
            ['module' => 'reports', 'name' => 'reports.ledger_print', 'label' => 'Universal Ledger Print PDF'],
            ['module' => 'reports', 'name' => 'reports.due_customer_supplier', 'label' => 'Customer & Supplier Due Summary Report'],
            ['module' => 'reports', 'name' => 'reports.due_loan_employee', 'label' => 'Loan & Employee Due Summary Report'],
            ['module' => 'reports', 'name' => 'reports.monthly_profit', 'label' => 'Monthly / Yearly Profit Report'],
            ['module' => 'reports', 'name' => 'reports.customer_profit', 'label' => 'Customer Profit Report'],
            ['module' => 'reports', 'name' => 'reports.pricing', 'label' => 'Master Pricing Report'],
            ['module' => 'reports', 'name' => 'reports.profit_margin', 'label' => 'Profit Margin Report'],

            // Settings & Excel Data
            ['module' => 'settings_data', 'name' => 'settings.view', 'label' => 'Access Settings Page'],
            ['module' => 'settings_data', 'name' => 'settings.depot_profile', 'label' => 'Edit Depot Profile Settings'],
            ['module' => 'settings_data', 'name' => 'data.export', 'label' => 'Excel Export'],
            ['module' => 'settings_data', 'name' => 'data.import', 'label' => 'Excel Import'],
        ];

        $permissionIdsByName = [];
        foreach ($catalog as $item) {
            $perm = Permission::updateOrCreate(
                ['name' => $item['name']],
                ['module' => $item['module'], 'label' => $item['label']]
            );
            $permissionIdsByName[$perm->name] = $perm->id;
        }

        $allNames = array_keys($permissionIdsByName);

        // Role defaults (idempotent syncWithoutDetaching)
        $roleDefaults = [
            'super-admin' => $allNames,
            'admin' => array_values(array_filter(
                $allNames,
                fn($n) => !str_ends_with($n, '.delete')
                    && !in_array($n, [
                        'daily_transaction.edit',
                        'daily_transaction.opening_bank_balance',
                        'customer_ledger.edit',
                        'supplier_ledger.edit',
                        'employee_ledger.edit',
                        'loan_ledger.edit',
                        'sales.edit',
                        'sales_return.edit',
                        'purchase.edit',
                        'purchase_return.edit',
                    ], true)
            )),
            'manager' => [
                'dashboard.view',
                'notifications.view',
                'products.view',
                'products.report_stock',
                'customers.view',
                'customer_ledger.view',
                'suppliers.view',
                'supplier_ledger.view',
                'employees.view',
                'attendance.manage',
                'attendance.report',
                'reports.due_customer_supplier',
            ],
        ];

        foreach (Role::all() as $role) {
            $slug = strtolower(trim($role->name));
            $names = $roleDefaults[$slug] ?? null;
            if ($names === null) continue;

            foreach ($names as $name) {
                $pid = $permissionIdsByName[$name] ?? null;
                if (!$pid) continue;
                DB::table('role_permissions')->updateOrInsert(
                    ['role_id' => $role->id, 'permission_id' => $pid],
                    ['updated_at' => now(), 'created_at' => now()]
                );
            }
        }

        // Default all existing depots without a subscription to 'full' (1,250/mo = 15,000/yr)
        // and keep half_inventory / full depot_permissions synced when new permissions are added
        $defaults = DepotPackageCatalog::defaultPrices(DepotPackageCatalog::DEFAULT_PACKAGE);
        foreach (Depot::all() as $depot) {
            $sub = DepotSubscription::firstOrCreate(
                ['depot_id' => $depot->id],
                [
                    'package_key' => DepotPackageCatalog::DEFAULT_PACKAGE,
                    'yearly_price' => $defaults['yearly_price'],
                ]
            );
            $pkgKey = DepotPackageCatalog::normalizePackageKey($sub->package_key);
            if ($pkgKey === 'half_inventory') {
                DepotPackageCatalog::syncDepotPermissions(
                    $depot->id,
                    DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allNames)
                );
            } elseif ($pkgKey === 'full') {
                DepotPackageCatalog::syncDepotPermissions($depot->id, $allNames);
            }
        }
    }
}
