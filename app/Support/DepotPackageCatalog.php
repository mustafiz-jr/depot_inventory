<?php

namespace App\Support;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class DepotPackageCatalog
{
    public const DEFAULT_PACKAGE = 'full';

    public const FLOWS = [
        'customers' => [
            'name' => 'Customer Flow',
            'bn' => 'কাস্টমার ফ্লো',
            'prefixes' => ['customers.', 'customer_collection.', 'customer_adjustment.', 'customer_ledger.'],
        ],
        'suppliers' => [
            'name' => 'Supplier Flow',
            'bn' => 'সাপ্লায়ার ফ্লো',
            'prefixes' => ['suppliers.', 'supplier_payment.', 'supplier_adjustment.', 'supplier_ledger.'],
        ],
        'products' => [
            'name' => 'Product & Stock Flow',
            'bn' => 'প্রোডাক্ট ও স্টক ফ্লো',
            'prefixes' => ['products.'],
        ],
        'sales' => [
            'name' => 'Sales Flow',
            'bn' => 'সেলস ফ্লো',
            'prefixes' => ['sales.'],
        ],
        'sales_return' => [
            'name' => 'Sales Return Flow',
            'bn' => 'সেলস রিটার্ন ফ্লো',
            'prefixes' => ['sales_return.'],
        ],
        'purchase' => [
            'name' => 'Purchase Flow',
            'bn' => 'পারচেজ ফ্লো',
            'prefixes' => ['purchase.'],
        ],
        'purchase_return' => [
            'name' => 'Purchase Return Flow',
            'bn' => 'পারচেজ রিটার্ন ফ্লো',
            'prefixes' => ['purchase_return.'],
        ],
        'employees' => [
            'name' => 'Employee, Attendance & Payroll Flow',
            'bn' => 'কর্মচারী, হাজিরা ও বেতন ফ্লো',
            'prefixes' => ['employees.', 'attendance.', 'salary.', 'employee_ledger.'],
        ],
        'loans' => [
            'name' => 'Loan Management Flow',
            'bn' => 'লোন ম্যানেজমেন্ট ফ্লো',
            'prefixes' => ['loans.', 'loan_ledger.'],
        ],
        'daily_transaction' => [
            'name' => 'Daily Transaction (Cash & Bank) Flow',
            'bn' => 'দৈনিক লেনদেন (ক্যাশ ও ব্যাংক) ফ্লো',
            'prefixes' => ['daily_transaction.'],
        ],
        'dashboard' => [
            'name' => 'Dashboard & Notifications Flow',
            'bn' => 'ড্যাশবোর্ড ও নোটিফিকেশন ফ্লো',
            'prefixes' => ['dashboard.', 'notifications.'],
        ],
        'reports' => [
            'name' => 'Reports & Profit Analysis Flow',
            'bn' => 'রিপোর্ট ও লাভ-ক্ষতি বিশ্লেষণ ফ্লো',
            'permissions' => [
                'reports.ledger_print',
                'reports.due_customer_supplier',
                'reports.due_loan_employee',
                'reports.monthly_profit',
                'reports.customer_profit',
                'reports.pricing',
                'reports.profit_margin',
            ],
        ],
        'sales_purchase_reports' => [
            'name' => 'Sales & Purchase Reports Flow',
            'bn' => 'সেলস ও পারচেজ রিপোর্ট ফ্লো',
            'permissions' => [
                'reports.customer_product',
                'reports.supplier_customer',
                'reports.date_wise_sales',
                'reports.invoice_wise_sales',
            ],
        ],
        'settings_data' => [
            'name' => 'Settings & Excel Data Flow',
            'bn' => 'সেটিংস ও এক্সেল ডেটা ফ্লো',
            'prefixes' => ['settings.', 'data.'],
        ],
    ];

    public const PACKAGES = [
        'half_inventory' => [
            'key' => 'half_inventory',
            'name' => 'Half Inventory',
            'bn' => 'হাফ ইনভেন্টরি',
            'monthly_price' => 1000.00,
            'yearly_price' => 12000.00,
            'flows' => [
                'dashboard',
                'customers',
                'suppliers',
                'products',
                'sales',
                'sales_return',
                'purchase',
                'purchase_return',
                'sales_purchase_reports',
            ],
        ],
        'full' => [
            'key' => 'full',
            'name' => 'Full ERP',
            'bn' => 'ফুল ERP',
            'monthly_price' => 1250.00,
            'yearly_price' => 15000.00,
            'flows' => [
                'customers',
                'suppliers',
                'products',
                'sales',
                'sales_return',
                'purchase',
                'purchase_return',
                'sales_purchase_reports',
                'employees',
                'loans',
                'daily_transaction',
                'dashboard',
                'reports',
                'settings_data',
            ],
        ],
    ];

    public static function normalizePackageKey(?string $key): string
    {
        $normalized = strtolower(trim((string) $key));
        return match ($normalized) {
            'half_inventory', 'basic', 'medium', 'intermediate' => 'half_inventory',
            'custom' => 'custom',
            'full', '' => 'full',
            default => 'custom',
        };
    }

    public static function packageName(?string $key): string
    {
        $normalized = self::normalizePackageKey($key);
        return self::PACKAGES[$normalized]['name'] ?? 'Custom';
    }

    public static function defaultPrices(string $packageKey): array
    {
        $normalized = self::normalizePackageKey($packageKey);
        if (isset(self::PACKAGES[$normalized])) {
            return [
                'monthly_price' => (float) self::PACKAGES[$normalized]['monthly_price'],
                'yearly_price' => (float) self::PACKAGES[$normalized]['yearly_price'],
            ];
        }

        return [
            'monthly_price' => (float) self::PACKAGES[self::DEFAULT_PACKAGE]['monthly_price'],
            'yearly_price' => (float) self::PACKAGES[self::DEFAULT_PACKAGE]['yearly_price'],
        ];
    }

    public static function permissionMatchesFlow(string $permissionName, string $flowKey): bool
    {
        $flow = self::FLOWS[$flowKey] ?? null;
        if (!$flow) {
            return false;
        }
        if (isset($flow['permissions'])) {
            return in_array($permissionName, $flow['permissions'], true);
        }
        foreach ($flow['prefixes'] ?? [] as $prefix) {
            if (str_starts_with($permissionName, $prefix)) {
                return true;
            }
        }
        return false;
    }

    public static function permissionNamesForFlow(string $flowKey, array $allPermissionNames): array
    {
        return array_values(array_filter(
            $allPermissionNames,
            fn(string $name) => self::permissionMatchesFlow($name, $flowKey)
        ));
    }

    public static function permissionNamesForPackage(string $packageKey, array $allPermissionNames): array
    {
        $normalized = self::normalizePackageKey($packageKey);
        $flows = self::PACKAGES[$normalized]['flows'] ?? array_keys(self::FLOWS);

        $matched = [];
        foreach ($flows as $flowKey) {
            foreach (self::permissionNamesForFlow($flowKey, $allPermissionNames) as $permName) {
                $matched[$permName] = true;
            }
        }

        return array_keys($matched);
    }

    public static function enabledFlowsFromPermissions(array $enabledPermissionNames, array $allPermissionNames): array
    {
        $enabledSet = array_flip($enabledPermissionNames);
        $enabledFlows = [];

        foreach (array_keys(self::FLOWS) as $flowKey) {
            $flowPerms = self::permissionNamesForFlow($flowKey, $allPermissionNames);
            if (empty($flowPerms)) {
                continue;
            }
            foreach ($flowPerms as $permName) {
                if (isset($enabledSet[$permName])) {
                    $enabledFlows[] = $flowKey;
                    break;
                }
            }
        }

        return $enabledFlows;
    }

    public static function detectPackageKey(array $enabledPermissionNames, array $allPermissionNames): string
    {
        $enabledSet = array_flip($enabledPermissionNames);

        foreach (['half_inventory', 'full'] as $pkgKey) {
            $pkgPerms = self::permissionNamesForPackage($pkgKey, $allPermissionNames);
            if (count($pkgPerms) !== count($enabledSet)) {
                continue;
            }
            $allMatch = true;
            foreach ($pkgPerms as $permName) {
                if (!isset($enabledSet[$permName])) {
                    $allMatch = false;
                    break;
                }
            }
            if ($allMatch) {
                return $pkgKey;
            }
        }

        return 'custom';
    }

    public static function resolvePrices(
        string $detectedPackageKey,
        ?float $monthlyInput = null,
        ?float $yearlyInput = null,
        ?float $fallbackYearlyPrice = null
    ): array {
        if (isset(self::PACKAGES[$detectedPackageKey])) {
            return self::defaultPrices($detectedPackageKey);
        }

        if ($monthlyInput !== null && $monthlyInput >= 0) {
            $monthly = round($monthlyInput, 2);
            return [
                'monthly_price' => $monthly,
                'yearly_price' => round($monthly * 12, 2),
            ];
        }

        if ($yearlyInput !== null && $yearlyInput >= 0) {
            $yearly = round($yearlyInput, 2);
            return [
                'monthly_price' => round($yearly / 12, 2),
                'yearly_price' => $yearly,
            ];
        }

        $yearly = $fallbackYearlyPrice ?? self::PACKAGES[self::DEFAULT_PACKAGE]['yearly_price'];
        return [
            'monthly_price' => round($yearly / 12, 2),
            'yearly_price' => round($yearly, 2),
        ];
    }

    public static function calculateExpiry(Carbon $baseDate, float $amount, float $monthlyPrice): array
    {
        $safeMonthly = max($monthlyPrice, 0.01);
        $rawMonths = max(0, $amount / $safeMonthly);
        $monthsCovered = round($rawMonths, 2);

        $wholeMonths = (int) floor($rawMonths);
        $fraction = $rawMonths - $wholeMonths;

        $cursor = $baseDate->copy()->startOfDay();
        if ($wholeMonths > 0) {
            $cursor->addMonthsNoOverflow($wholeMonths);
        }

        $extraDays = (int) round($fraction * $cursor->daysInMonth);
        if ($extraDays > 0) {
            $cursor->addDays($extraDays);
        }

        $daysCovered = (int) $baseDate->copy()->startOfDay()->diffInDays($cursor, false);

        return [
            'months_covered' => $monthsCovered,
            'days_covered' => max(0, $daysCovered),
            'new_expiry_date' => $cursor->toDateString(),
        ];
    }

    public static function remainingBreakdown(?string $expiryDate, ?Carbon $today = null): array
    {
        if (!$expiryDate) {
            return [
                'status' => 'not_set',
                'is_expired' => false,
                'days_left' => null,
                'years' => 0,
                'months' => 0,
                'days' => 0,
            ];
        }

        $today = ($today ?? Carbon::today())->copy()->startOfDay();
        $expiry = Carbon::parse($expiryDate)->startOfDay();

        // Locks strictly after expiry date passes (midnight 12:00 AM of the following day)
        $daysLeft = (int) $today->diffInDays($expiry, false);

        if ($daysLeft < 0) {
            $diff = $expiry->diff($today);
            return [
                'status' => 'expired',
                'is_expired' => true,
                'days_left' => $daysLeft,
                'years' => $diff->y,
                'months' => $diff->m,
                'days' => $diff->d,
            ];
        }

        $diff = $today->diff($expiry);
        return [
            'status' => $daysLeft <= 15 ? 'expiring_soon' : 'active',
            'is_expired' => false,
            'days_left' => $daysLeft,
            'years' => $diff->y,
            'months' => $diff->m,
            'days' => $diff->d,
        ];
    }

    public static function generateInvoiceNo(): string
    {
        $prefix = 'SUB-' . now()->format('Ymd') . '-';
        $count = DB::table('depot_subscription_payments')
            ->where('invoice_no', 'like', $prefix . '%')
            ->count();

        $next = $count + 1;
        do {
            $candidate = $prefix . str_pad((string) $next, 4, '0', STR_PAD_LEFT);
            $exists = DB::table('depot_subscription_payments')
                ->where('invoice_no', $candidate)
                ->exists();
            $next++;
        } while ($exists);

        return $candidate;
    }

    public static function syncDepotPermissions(int $depotId, array $enabledPermissionNames): void
    {
        $enabledSet = array_flip($enabledPermissionNames);
        $allPermissions = DB::table('permissions')->select('id', 'name')->get();
        $now = now();

        $rows = [];
        foreach ($allPermissions as $perm) {
            $rows[] = [
                'depot_id' => $depotId,
                'permission_id' => $perm->id,
                'is_enabled' => isset($enabledSet[$perm->name]),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (!empty($rows)) {
            DB::table('depot_permissions')->upsert(
                $rows,
                ['depot_id', 'permission_id'],
                ['is_enabled', 'updated_at']
            );
        }
    }
}
