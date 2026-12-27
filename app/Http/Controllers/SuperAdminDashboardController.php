<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\DepotSubscriptionPayment;
use App\Models\Permission;
use App\Support\DepotPackageCatalog;
use App\Support\PdfGenerator;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuperAdminDashboardController extends Controller
{
    private function isSuperAdmin($user): bool
    {
        return ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    public function index()
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $today = Carbon::today();
        $depots = Depot::orderBy('id')->get();
        $subscriptions = DepotSubscription::all()->keyBy('depot_id');
        $paymentsByDepot = DepotSubscriptionPayment::select(
            'depot_id',
            DB::raw('SUM(amount) as total_paid'),
            DB::raw('COUNT(*) as payment_count'),
            DB::raw('MAX(payment_date) as last_payment_date')
        )
            ->groupBy('depot_id')
            ->get()
            ->keyBy('depot_id');

        $totalDepots = $depots->count();
        $activeCount = 0;
        $expiringSoonCount = 0;
        $expiredCount = 0;
        $monthlyRecurringRevenue = 0.0;
        $totalCollected = (float) DepotSubscriptionPayment::sum('amount');

        $packageCounts = [
            'half_inventory' => 0,
            'full' => 0,
            'custom' => 0,
        ];

        $clients = [];

        foreach ($depots as $depot) {
            $sub = $subscriptions->get($depot->id);
            $packageKey = DepotPackageCatalog::normalizePackageKey($sub?->package_key);
            $defaultPrices = DepotPackageCatalog::defaultPrices($packageKey);
            $yearlyPrice = (float) ($sub?->yearly_price ?? $defaultPrices['yearly_price']);
            $monthlyPrice = round($yearlyPrice / 12, 2);
            $startDate = $sub?->start_date
                ? Carbon::parse($sub->start_date)->toDateString()
                : Carbon::parse($depot->created_at)->toDateString();
            $expiryDate = $sub?->expiry_date ? Carbon::parse($sub->expiry_date)->toDateString() : null;

            $breakdown = DepotPackageCatalog::remainingBreakdown($expiryDate, $today);
            $paidInfo = $paymentsByDepot->get($depot->id);
            $totalPaid = (float) ($paidInfo?->total_paid ?? $sub?->paid_amount ?? 0);

            if ($expiryDate === null) {
                $billingStatus = (int) $depot->status === 1 ? 'active' : 'locked';
            } elseif ($breakdown['is_expired']) {
                $billingStatus = 'expired';
                $expiredCount++;
            } elseif ($breakdown['status'] === 'expiring_soon') {
                $billingStatus = 'expiring_soon';
                $expiringSoonCount++;
            } else {
                $billingStatus = (int) $depot->status === 1 ? 'active' : 'locked';
            }

            if ((int) $depot->status === 1 && !$breakdown['is_expired']) {
                $activeCount++;
                $monthlyRecurringRevenue += $monthlyPrice;
            }

            if (isset($packageCounts[$packageKey])) {
                $packageCounts[$packageKey]++;
            }

            $clients[] = [
                'id' => $depot->id,
                'name' => $depot->name,
                'owner_name' => $depot->owner_name,
                'phone' => $depot->phone,
                'depot_status' => (int) $depot->status,
                'package_key' => $packageKey,
                'package_name' => DepotPackageCatalog::packageName($packageKey),
                'yearly_price' => round($yearlyPrice, 2),
                'monthly_price' => $monthlyPrice,
                'start_date' => $startDate,
                'expiry_date' => $expiryDate,
                'days_left' => $breakdown['days_left'],
                'remaining_years' => $breakdown['years'],
                'remaining_months' => $breakdown['months'],
                'remaining_days' => $breakdown['days'],
                'advance_months' => (float) ($sub?->advance_months ?? 0),
                'total_paid' => round($totalPaid, 2),
                'payment_count' => (int) ($paidInfo?->payment_count ?? 0),
                'last_payment_date' => $paidInfo?->last_payment_date ?? null,
                'billing_status' => $billingStatus,
            ];
        }

        return response()->json([
            'summary' => [
                'total_depots' => $totalDepots,
                'active_depots' => $activeCount,
                'expiring_soon' => $expiringSoonCount,
                'expired_depots' => $expiredCount,
                'monthly_revenue' => round($monthlyRecurringRevenue, 2),
                'total_collected' => round($totalCollected, 2),
            ],
            'package_counts' => $packageCounts,
            'clients' => $clients,
        ]);
    }

    public function renew(Request $request, $depotId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validated = $request->validate([
            'amount' => 'required|numeric|min:1',
            'payment_date' => 'required|date',
            'package_key' => 'nullable|in:half_inventory,full,custom',
            'monthly_price' => 'nullable|numeric|min:1',
            'payment_method' => 'nullable|string|max:30',
            'expiry_date' => 'nullable|date',
            'note' => 'nullable|string|max:500',
        ]);

        $depot = Depot::findOrFail($depotId);

        return DB::transaction(function () use ($depot, $validated) {
            $defaults = DepotPackageCatalog::defaultPrices(DepotPackageCatalog::DEFAULT_PACKAGE);
            $sub = DepotSubscription::firstOrCreate(
                ['depot_id' => $depot->id],
                [
                    'package_key' => DepotPackageCatalog::DEFAULT_PACKAGE,
                    'yearly_price' => $defaults['yearly_price'],
                ]
            );

            $previousPackageKey = DepotPackageCatalog::normalizePackageKey($sub->package_key);
            $newPackageKey = !empty($validated['package_key'])
                ? DepotPackageCatalog::normalizePackageKey($validated['package_key'])
                : $previousPackageKey;

            $prices = DepotPackageCatalog::resolvePrices(
                $newPackageKey,
                isset($validated['monthly_price']) ? (float) $validated['monthly_price'] : null,
                null,
                (float) $sub->yearly_price
            );

            $amount = (float) $validated['amount'];
            $paymentDate = Carbon::parse($validated['payment_date'])->startOfDay();
            $prevExpiry = $sub->expiry_date ? Carbon::parse($sub->expiry_date)->startOfDay() : null;

            // Prepaid rule: extend from previous expiry if still active/future, otherwise from payment_date
            $baseDate = ($prevExpiry && $prevExpiry->greaterThan($paymentDate))
                ? $prevExpiry->copy()
                : $paymentDate->copy();

            $calc = DepotPackageCatalog::calculateExpiry($baseDate, $amount, $prices['monthly_price']);

            $newExpiry = !empty($validated['expiry_date'])
                ? Carbon::parse($validated['expiry_date'])->startOfDay()
                : Carbon::parse($calc['new_expiry_date'])->startOfDay();
            $finalDaysCovered = max(0, (int) $baseDate->diffInDays($newExpiry, false));

            $payment = DepotSubscriptionPayment::create([
                'depot_id' => $depot->id,
                'invoice_no' => DepotPackageCatalog::generateInvoiceNo(),
                'type' => 'renew',
                'package_key' => $newPackageKey,
                'monthly_price' => $prices['monthly_price'],
                'payment_method' => $validated['payment_method'] ?? 'cash',
                'amount' => round($amount, 2),
                'months_covered' => $calc['months_covered'],
                'days_covered' => $finalDaysCovered,
                'payment_date' => $paymentDate->toDateString(),
                'previous_expiry_date' => $prevExpiry?->toDateString(),
                'new_expiry_date' => $newExpiry->toDateString(),
                'note' => $validated['note'] ?? null,
                'created_by' => auth()->id(),
            ]);

            $sub->update([
                'package_key' => $newPackageKey,
                'yearly_price' => $prices['yearly_price'],
                'start_date' => $sub->start_date ?? $paymentDate->toDateString(),
                'expiry_date' => $newExpiry->toDateString(),
                'paid_amount' => round((float) $sub->paid_amount + $amount, 2),
                'advance_months' => $calc['months_covered'],
                'is_active_subscription' => true,
            ]);

            // Sync depot permissions if package changed to Half Inventory or Full ERP
            if ($newPackageKey !== $previousPackageKey && in_array($newPackageKey, ['half_inventory', 'full'], true)) {
                $allPermissionNames = Permission::pluck('name')->all();
                if (!empty($allPermissionNames)) {
                    $enabledNames = DepotPackageCatalog::permissionNamesForPackage($newPackageKey, $allPermissionNames);
                    DepotPackageCatalog::syncDepotPermissions($depot->id, $enabledNames);
                }
            }

            // Re-activate depot if renewed date is today or in the future
            $isStillValid = !Carbon::today()->greaterThan($newExpiry);
            if ($isStillValid && (int) $depot->status !== 1) {
                $depot->update(['status' => 1]);
            }

            return response()->json([
                'status' => 'success',
                'message' => "Renewed for {$calc['months_covered']} months (until {$newExpiry->toDateString()}).",
                'payment' => $payment,
                'memo_url' => "/api/super-admin/subscription-payments/{$payment->id}/memo-pdf",
                'subscription' => $sub->fresh(),
            ]);
        });
    }

    public function paymentHistory($depotId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $depot = Depot::with('subscription')->findOrFail($depotId);
        $payments = DepotSubscriptionPayment::with('creator:id,name')
            ->where('depot_id', $depot->id)
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get()
            ->map(function ($p) {
                $pkgKey = DepotPackageCatalog::normalizePackageKey($p->package_key);
                return [
                    ...$p->toArray(),
                    'package_name' => $p->package_key ? DepotPackageCatalog::packageName($pkgKey) : null,
                    'memo_url' => "/api/super-admin/subscription-payments/{$p->id}/memo-pdf",
                    'created_by_name' => $p->creator?->name,
                ];
            });

        $sub = $depot->subscription;
        $expiryDate = $sub?->expiry_date ? Carbon::parse($sub->expiry_date)->toDateString() : null;
        $breakdown = DepotPackageCatalog::remainingBreakdown($expiryDate);

        return response()->json([
            'depot' => [
                'id' => $depot->id,
                'name' => $depot->name,
                'owner_name' => $depot->owner_name,
                'phone' => $depot->phone,
            ],
            'subscription' => $sub ? [
                ...$sub->toArray(),
                'package_key' => DepotPackageCatalog::normalizePackageKey($sub->package_key),
                'package_name' => DepotPackageCatalog::packageName($sub->package_key),
                'start_date' => $sub->start_date ? Carbon::parse($sub->start_date)->toDateString() : null,
                'expiry_date' => $expiryDate,
                ...$breakdown,
            ] : null,
            'payments' => $payments,
        ]);
    }

    public function updateDates(Request $request, $depotId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validated = $request->validate([
            'start_date' => 'nullable|date',
            'expiry_date' => 'required|date',
        ]);

        $depot = Depot::findOrFail($depotId);
        $defaults = DepotPackageCatalog::defaultPrices(DepotPackageCatalog::DEFAULT_PACKAGE);
        $sub = DepotSubscription::firstOrCreate(
            ['depot_id' => $depot->id],
            [
                'package_key' => DepotPackageCatalog::DEFAULT_PACKAGE,
                'yearly_price' => $defaults['yearly_price'],
            ]
        );

        $newExpiry = Carbon::parse($validated['expiry_date'])->startOfDay();
        $isExpired = Carbon::today()->greaterThan($newExpiry);

        $sub->update([
            'start_date' => $validated['start_date']
                ? Carbon::parse($validated['start_date'])->toDateString()
                : $sub->start_date,
            'expiry_date' => $newExpiry->toDateString(),
            'is_active_subscription' => !$isExpired,
        ]);

        if (!$isExpired && (int) $depot->status !== 1) {
            $depot->update(['status' => 1]);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Contract dates updated successfully.',
            'subscription' => $sub->fresh(),
        ]);
    }

    public function memoPdf(Request $request, $paymentId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $lang = strtolower(trim((string) $request->query('lang', 'en'))) === 'bn' ? 'bn' : 'en';

        $payment = DepotSubscriptionPayment::with(['depot.subscription', 'creator:id,name'])->findOrFail($paymentId);
        $depot = $payment->depot;
        $sub = $depot->subscription;

        $pkgKey = DepotPackageCatalog::normalizePackageKey($payment->package_key ?? $sub?->package_key);
        $packageName = $lang === 'bn'
            ? (DepotPackageCatalog::PACKAGES[$pkgKey]['bn'] ?? ($pkgKey === 'custom' ? 'কাস্টম' : DepotPackageCatalog::packageName($pkgKey)))
            : DepotPackageCatalog::packageName($pkgKey);
        $defaultPrices = DepotPackageCatalog::defaultPrices($pkgKey);
        $monthlyRate = $payment->monthly_price !== null
            ? (float) $payment->monthly_price
            : ($sub ? round(((float) $sub->yearly_price) / 12, 2) : $defaultPrices['monthly_price']);
        $approvedBy = $payment->creator?->name ?? auth()->user()->name;

        $logoPath = public_path('favicon/android-chrome-192x192.png');
        $logoDataUri = is_file($logoPath)
            ? 'data:image/png;base64,' . base64_encode((string) file_get_contents($logoPath))
            : null;

        $viewData = [
            'lang' => $lang,
            'payment' => $payment,
            'depot' => $depot,
            'packageName' => $packageName,
            'monthlyRate' => $monthlyRate,
            'approvedBy' => $approvedBy,
            'logoDataUri' => $logoDataUri,
        ];

        $filename = ($payment->invoice_no ?? ('SUB-' . $payment->id)) . '.pdf';

        $watermarkLogo = public_path('favicon/android-chrome-192x192.png');

        return PdfGenerator::stream(
            'pdf.subscription_memo',
            $viewData,
            $filename,
            'A4',
            'P',
            ['top' => 14, 'right' => 16, 'bottom' => 14, 'left' => 16, 'header' => 0, 'footer' => 0],
            null,
            0.07,
            $lang,
            is_file($watermarkLogo) ? $watermarkLogo : null
        );
    }
}
