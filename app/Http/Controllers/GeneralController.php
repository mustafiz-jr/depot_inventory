<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\DepotSubscriptionPayment;
use App\Models\Permission;
use App\Models\User;
use App\Support\DepotPackageCatalog;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class GeneralController extends Controller
{

    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

public function depotList()
{
    $user = auth()->user();

    if (!$user) {
        return response()->json([], 401);
    }

    $columns = [
        'id',
        'name',
        'username',
        'owner_name',
        'phone',
        'address',
        'status',
        'opening_bank_balance',
        'opening_mobile_bank_balance',
        'opening_cash_balance',
        'accounting_spine_cutoff_date',
        'created_at',
        'updated_at',
    ];

    if (\Illuminate\Support\Facades\Schema::hasColumn('depots', 'logo')) {
        $columns[] = 'logo';
    }

    $query = Depot::with([
            'user:id,depot_id,email,status,role_id',
            'subscription:id,depot_id,package_key,yearly_price,start_date,expiry_date,paid_amount,is_active_subscription',
        ])
        ->select($columns)
        ->orderBy('id', 'desc');

    if (!$this->isSuperAdmin($user)) {
        $query->where('id', $user->depot_id);
    }

    return response()->json($query->get());
}

   public function depotStore(Request $request)
{
    $user = auth()->user();

    if (!$this->isSuperAdmin($user)) {
        return response()->json([
            'status' => 'error',
            'message' => 'Unauthorized. Only Super Admin can create depots.'
        ], 403);
    }

    if ($guard = $this->requireSuperAdminPassword($request)) {
        return $guard;
    }

    $generatedUsername = Str::lower(Str::slug((string) $request->name, '_'));
    if ($generatedUsername === '' || in_array($generatedUsername, ['login', 'logout', 'api', 'sanctum', 'dashboard', 'up'], true)) {
        $generatedUsername = 'depot_' . Str::lower(Str::random(6));
    }
    $request->merge(['username' => $generatedUsername]);

    $validated = $request->validate([
        'name' => 'required|string|max:255',
        'username' => [
            'required', 'string', 'max:100',
            'regex:/^[a-z0-9][a-z0-9_-]*$/',
            Rule::notIn(['login', 'logout', 'api', 'sanctum', 'dashboard', 'up']),
            'unique:depots,username',
        ],
        'owner_name' => 'required|string|max:255',
        'phone' => 'required|string|max:20',
        'email' => 'required|email|max:255|unique:users,email',
        'password' => 'required|string|min:6|confirmed',
        'address' => 'nullable|string|max:1000',
        'logo' => 'nullable|image|mimes:jpeg,jpg,png,webp,gif|max:2048',
        'opening_bank_balance' => 'nullable|numeric|min:0|max:99999999999.99',
        'opening_mobile_bank_balance' => 'nullable|numeric|min:0|max:99999999999.99',
        'opening_cash_balance' => 'nullable|numeric|min:0|max:99999999999.99',
        'accounting_spine_cutoff_date' => 'nullable|date',
        'package_key' => 'nullable|in:half_inventory,full,custom',
        'monthly_price' => 'nullable|numeric|min:1|max:9999999.99',
        'initial_paid_amount' => 'required|numeric|min:1|max:99999999.99',
        'payment_date' => 'nullable|date',
        'payment_method' => 'nullable|string|max:30',
        'expiry_date' => 'nullable|date|after_or_equal:payment_date',
        'note' => 'nullable|string|max:500',
    ]);

    $uploadedLogoPath = $this->storeDepotLogoFile($request);

    return DB::transaction(function () use ($validated, $uploadedLogoPath) {
        $depot = Depot::create([
            'name' => $validated['name'],
            'username' => $validated['username'],
            'owner_name' => $validated['owner_name'],
            'phone' => $validated['phone'],
            'address' => $validated['address'] ?? null,
            'logo' => $uploadedLogoPath,
            'status' => 1,
            'opening_bank_balance' => $validated['opening_bank_balance'] ?? 0,
            'opening_mobile_bank_balance' => $validated['opening_mobile_bank_balance'] ?? 0,
            'opening_cash_balance' => $validated['opening_cash_balance'] ?? 0,
            'accounting_spine_cutoff_date' => $validated['accounting_spine_cutoff_date'] ?? null,
        ]);

        User::create([
            'depot_id' => $depot->id,
            'role_id' => 2,
            'name' => $validated['owner_name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'password_encrypted' => \Illuminate\Support\Facades\Crypt::encryptString($validated['password']),
            'status' => 1,
        ]);

        $packageKey = DepotPackageCatalog::normalizePackageKey($validated['package_key'] ?? DepotPackageCatalog::DEFAULT_PACKAGE);
        $prices = DepotPackageCatalog::resolvePrices(
            $packageKey,
            isset($validated['monthly_price']) ? (float) $validated['monthly_price'] : null,
            null, null
        );

        $paymentDate = Carbon::parse($validated['payment_date'] ?? now()->toDateString())->startOfDay();
        $amount = (float) $validated['initial_paid_amount'];
        $calc = DepotPackageCatalog::calculateExpiry($paymentDate, $amount, $prices['monthly_price']);

        $finalExpiry = !empty($validated['expiry_date'])
            ? Carbon::parse($validated['expiry_date'])->startOfDay()
            : Carbon::parse($calc['new_expiry_date'])->startOfDay();
        $finalDaysCovered = max(0, (int) $paymentDate->diffInDays($finalExpiry, false));

        $subscription = DepotSubscription::create([
            'depot_id' => $depot->id,
            'package_key' => $packageKey,
            'yearly_price' => $prices['yearly_price'],
            'start_date' => $paymentDate->toDateString(),
            'expiry_date' => $finalExpiry->toDateString(),
            'paid_amount' => round($amount, 2),
            'advance_months' => $calc['months_covered'],
            'is_active_subscription' => true,
        ]);

        $payment = DepotSubscriptionPayment::create([
            'depot_id' => $depot->id,
            'invoice_no' => DepotPackageCatalog::generateInvoiceNo(),
            'type' => 'initial',
            'package_key' => $packageKey,
            'monthly_price' => $prices['monthly_price'],
            'payment_method' => $validated['payment_method'] ?? 'cash',
            'amount' => round($amount, 2),
            'months_covered' => $calc['months_covered'],
            'days_covered' => $finalDaysCovered,
            'payment_date' => $paymentDate->toDateString(),
            'previous_expiry_date' => null,
            'new_expiry_date' => $finalExpiry->toDateString(),
            'note' => $validated['note'] ?? 'Opening subscription payment',
            'created_by' => auth()->id(),
        ]);

        $allPermissionNames = Permission::pluck('name')->all();
        if (!empty($allPermissionNames)) {
            $enabledNames = $packageKey === 'custom'
                ? $allPermissionNames
                : DepotPackageCatalog::permissionNamesForPackage($packageKey, $allPermissionNames);
            DepotPackageCatalog::syncDepotPermissions($depot->id, $enabledNames);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Depot and admin user created successfully!',
            'data' => [
                'depot' => $depot,
                'role' => 'Admin',
                'package_key' => $packageKey,
                'subscription' => $subscription,
                'payment' => $payment,
                'memo_url' => "/api/super-admin/subscription-payments/{$payment->id}/memo-pdf",
            ]
        ], 201);
    });
}


    public function depotShow($id)
    {
        $user = auth()->user();
        $depot = Depot::with('user:id,depot_id,name,email,status,role_id')->findOrFail($id);

        if (!$this->isSuperAdmin($user) && (empty($user?->depot_id) || (int) $user->depot_id !== (int) $depot->id)) {
            return response()->json([
                'status' => 'error',
                'message' => 'You do not have permission to view this depot.'
            ], 403);
        }

        return response()->json($depot);
    }

  public function depotUpdate(Request $request, $id)
{
    if ($guard = $this->requireSuperAdminPassword($request)) {
        return $guard;
    }

    $user = auth()->user();

    $depot = Depot::findOrFail($id);

    $request->merge(['username' => strtolower(trim((string) $request->input('username', '')))]);

    $validated = $request->validate([
        'name' => 'required|string|max:255',
        'username' => [
            'required', 'string', 'max:100',
            'regex:/^[a-z0-9][a-z0-9_-]*$/',
            Rule::notIn(['login', 'logout', 'api', 'sanctum', 'dashboard', 'up']),
            Rule::unique('depots', 'username')->ignore($depot->id),
        ],
        'owner_name' => 'nullable|string|max:255',
        'phone' => 'nullable|string|max:20',
        'address' => 'nullable|string|max:1000',
        'logo' => 'nullable|image|mimes:jpeg,jpg,png,webp,gif|max:2048',
        'remove_logo' => 'nullable|boolean',
        // ✅ NEW: opening balance + cutoff date
        'opening_bank_balance' => 'nullable|numeric|min:0|max:99999999999.99',
        'opening_mobile_bank_balance' => 'nullable|numeric|min:0|max:99999999999.99',
        'opening_cash_balance' => 'nullable|numeric|min:0|max:99999999999.99',
        'accounting_spine_cutoff_date' => 'nullable|date',
    ]);

    $logoPath = $depot->logo;
    if ($request->hasFile('logo')) {
        $newLogoPath = $this->storeDepotLogoFile($request);
        if ($newLogoPath) {
            $this->deleteDepotLogoFile($depot->logo);
            $logoPath = $newLogoPath;
        }
    } elseif ($request->boolean('remove_logo')) {
        $this->deleteDepotLogoFile($depot->logo);
        $logoPath = null;
    }

    $depot->update([
        'name' => $validated['name'],
        'username' => $validated['username'],
        'owner_name' => $validated['owner_name'] ?? $depot->owner_name,
        'phone' => $validated['phone'] ?? $depot->phone,
        'address' => $validated['address'] ?? $depot->address,
        'logo' => $logoPath,
        // ✅ NEW: opening balance + cutoff date
        'opening_bank_balance' => $validated['opening_bank_balance'] ?? $depot->opening_bank_balance,
        'opening_mobile_bank_balance' => $validated['opening_mobile_bank_balance'] ?? $depot->opening_mobile_bank_balance,
        'opening_cash_balance' => $validated['opening_cash_balance'] ?? $depot->opening_cash_balance,
        'accounting_spine_cutoff_date' => $validated['accounting_spine_cutoff_date'] ?? $depot->accounting_spine_cutoff_date,
    ]);

    return response()->json([
        'status' => 'success',
        'message' => 'Depot updated successfully!',
        'data' => $depot->fresh()
    ]);
}

    private function storeDepotLogoFile(Request $request): ?string
    {
        if (!$request->hasFile('logo')) {
            return null;
        }

        $file = $request->file('logo');
        if (!$file || !$file->isValid()) {
            return null;
        }

        $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
        if (!in_array($ext, ['jpeg', 'jpg', 'png', 'webp', 'gif'], true)) {
            $ext = 'png';
        }

        $dir = public_path('uploads/depot-logos');
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $filename = 'depot_' . date('Ymd_His') . '_' . Str::lower(Str::random(10)) . '.' . $ext;
        $file->move($dir, $filename);

        return 'uploads/depot-logos/' . $filename;
    }

    private function deleteDepotLogoFile(?string $relativePath): void
    {
        if (empty($relativePath) || !str_starts_with($relativePath, 'uploads/depot-logos/')) {
            return;
        }

        $fullPath = public_path($relativePath);
        if (is_file($fullPath)) {
            @unlink($fullPath);
        }
    }


    public function depotToggleStatus(Request $request, $id)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $depot = Depot::findOrFail($id);
        $depot->status = !$depot->status;
        $depot->save();

        $depotUserIds = User::where('depot_id', $id)->pluck('id')->all();
        if (!empty($depotUserIds)) {
            User::whereIn('id', $depotUserIds)->update(['status' => $depot->status ? 1 : 0]);
            if (!$depot->status && config('session.driver') === 'database') {
                DB::table(config('session.table', 'sessions'))->whereIn('user_id', $depotUserIds)->delete();
            }
        }

        return response()->json([
            'status' => 'success',
            'message' => "Depot " . ($depot->status ? 'activated' : 'deactivated') . " successfully.",
            'is_active' => (bool) $depot->status
        ]);
    }


    public function depotScheduleDeactivation(Request $request, $id)
    {
        return response()->json([
            'status' => 'error',
            'message' => 'Manual deactivation scheduling is disabled. Depot deactivation is controlled strictly by subscription expiry date. / ম্যানুয়াল ডিঅ্যাক্টিভেশন শিডিউল বন্ধ রাখা হয়েছে। মেয়াদ শেষ হলে পেমেন্ট ছাড়া ডিপো স্বয়ংক্রিয়ভাবে বন্ধ হবে।',
        ], 403);
    }


    public function depotDestroy($id)
    {
        return response()->json([
            'status' => 'error',
            'message' => 'Depot cannot be deleted. Use deactivation instead.'
        ], 403);
    }


    public function depotProfile(Request $request)
    {
        $user = $request->user();

        if (!$user->depot_id) {
            return response()->json([
                'status' => 'error',
                'message' => 'No depot assigned to this user.'
            ], 404);
        }

        $depot = Depot::with('subscription')->where('id', $user->depot_id)->firstOrFail();
        $sub = $depot->subscription;
        $pkgKey = DepotPackageCatalog::normalizePackageKey($sub?->package_key);
        $defaultPrices = DepotPackageCatalog::defaultPrices($pkgKey);
        $yearlyPrice = (float) ($sub?->yearly_price ?? $defaultPrices['yearly_price']);
        $expiryDate = $sub?->expiry_date ? Carbon::parse($sub->expiry_date)->toDateString() : null;
        $breakdown = DepotPackageCatalog::remainingBreakdown($expiryDate);

        return response()->json([
            'status' => 'success',
            'data' => $depot,
            'subscription' => [
                'package_key' => $pkgKey,
                'package_name' => DepotPackageCatalog::packageName($pkgKey),
                'monthly_price' => round($yearlyPrice / 12, 2),
                'yearly_price' => round($yearlyPrice, 2),
                'start_date' => $sub?->start_date ? Carbon::parse($sub->start_date)->toDateString() : null,
                'expiry_date' => $expiryDate,
                'paid_amount' => (float) ($sub?->paid_amount ?? 0),
                ...$breakdown,
            ],
        ]);
    }


    public function depotUpdateProfile(Request $request)
    {
        $user = $request->user();
        $depot = Depot::where('id', $user->depot_id)->firstOrFail();

        $request->merge(['username' => strtolower(trim((string) $request->input('username', '')))]);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => [
                'required',
                'string',
                'max:100',
                'regex:/^[a-z0-9][a-z0-9_-]*$/',
                Rule::notIn(['login', 'logout', 'api', 'sanctum', 'dashboard', 'up']),
                Rule::unique('depots', 'username')->ignore($depot->id),
            ],
            'owner_name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:1000',
        ]);

        $depot->update($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Depot profile updated successfully.',
            'data' => $depot
        ]);
    }
}
