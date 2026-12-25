<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\DepotSubscriptionPayment;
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
            'basic' => 0,
            'medium' => 0,
            'full' => 0,
            'custom' => 0,
        ];

        $clients = [];

        foreach ($depots as $depot) {
            $sub = $subscriptions->get($depot->id);
            $packageKey = $sub?->package_key ?? 'full';
            $yearlyPrice = (float) ($sub?->yearly_price ?? 16000.00);
            $monthlyPrice = round($yearlyPrice / 12, 2);
            $startDate = $sub?->start_date
                ? Carbon::parse($sub->start_date)->toDateString()
                : Carbon::parse($depot->created_at)->toDateString();
            $expiryDate = $sub?->expiry_date ? Carbon::parse($sub->expiry_date) : null;

            $daysLeft = $expiryDate ? (int) $today->diffInDays($expiryDate, false) : null;
            $paidInfo = $paymentsByDepot->get($depot->id);
            $totalPaid = (float) ($paidInfo?->total_paid ?? $sub?->paid_amount ?? 0);

            if ($expiryDate === null) {
                $billingStatus = (int) $depot->status === 1 ? 'active' : 'locked';
            } elseif ($daysLeft < 0) {
                $billingStatus = 'expired';
                $expiredCount++;
            } elseif ($daysLeft <= 15) {
                $billingStatus = 'expiring_soon';
                $expiringSoonCount++;
            } else {
                $billingStatus = 'active';
            }

            if ((int) $depot->status === 1 && $billingStatus !== 'expired') {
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
                'yearly_price' => round($yearlyPrice, 2),
                'monthly_price' => $monthlyPrice,
                'start_date' => $startDate,
                'expiry_date' => $expiryDate ? $expiryDate->toDateString() : null,
                'days_left' => $daysLeft,
                'advance_months' => (float) ($sub?->advance_months ?? 0),
                'total_paid' => round($totalPaid, 2),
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
            'note' => 'nullable|string|max:500',
        ]);

        $depot = Depot::findOrFail($depotId);

        return DB::transaction(function () use ($depot, $validated) {
            $sub = DepotSubscription::firstOrCreate(
                ['depot_id' => $depot->id],
                ['package_key' => 'full', 'yearly_price' => 16000.00]
            );

            $yearlyPrice = max((float) $sub->yearly_price, 1);
            $amount = (float) $validated['amount'];
            $monthsCovered = round(($amount / $yearlyPrice) * 12, 2);
            $daysCovered = (int) round(($amount / $yearlyPrice) * 365);

            $paymentDate = Carbon::parse($validated['payment_date']);
            $prevExpiry = $sub->expiry_date ? Carbon::parse($sub->expiry_date) : null;

            // Prepaid rule: extend from previous expiry if still active, otherwise from payment_date
            $baseDate = ($prevExpiry && $prevExpiry->greaterThan($paymentDate))
                ? $prevExpiry->copy()
                : $paymentDate->copy();

            $newExpiry = $baseDate->addDays($daysCovered);

            $payment = DepotSubscriptionPayment::create([
                'depot_id' => $depot->id,
                'amount' => $amount,
                'months_covered' => $monthsCovered,
                'days_covered' => $daysCovered,
                'payment_date' => $paymentDate->toDateString(),
                'previous_expiry_date' => $prevExpiry?->toDateString(),
                'new_expiry_date' => $newExpiry->toDateString(),
                'note' => $validated['note'] ?? null,
                'created_by' => auth()->id(),
            ]);

            $sub->update([
                'start_date' => $sub->start_date ?? $paymentDate->toDateString(),
                'expiry_date' => $newExpiry->toDateString(),
                'paid_amount' => round((float) $sub->paid_amount + $amount, 2),
                'advance_months' => $monthsCovered,
                'is_active_subscription' => true,
            ]);

            // Ensure depot is active once prepaid payment is received
            if ((int) $depot->status !== 1) {
                $depot->update(['status' => 1]);
            }

            return response()->json([
                'status' => 'success',
                'message' => "Renewed for {$monthsCovered} months (until {$newExpiry->toDateString()}).",
                'payment' => $payment,
                'subscription' => $sub->fresh(),
            ]);
        });
    }
}
