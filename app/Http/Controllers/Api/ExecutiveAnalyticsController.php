<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DailyTransactionFlow;
use App\Services\AccountingVoucherService;
use App\Services\LoanSurvivalService;
use App\Support\DepotPackageCatalog;
use App\Support\ProfitSummary;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExecutiveAnalyticsController extends Controller
{
    use DepotAccessTrait;

    public function summary(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $depotId = $request->filled('depot_id')
            ? (int) $request->depot_id
            : ($user->depot_id ? (int) $user->depot_id : null);

        if (!$depotId) {
            return response()->json([
                'message' => $isSuperAdmin
                    ? 'Please select a depot to view the business summary.'
                    : 'Depot is required.',
            ], 422);
        }

        $this->validateDepotAccess($depotId);

        $today = Carbon::today();
        $period = $request->query('period', 'this_month');

        if ($request->filled('start_date') && $request->filled('end_date')) {
            try {
                $startDate = Carbon::parse($request->query('start_date'))->startOfDay();
                $endDate = Carbon::parse($request->query('end_date'))->endOfDay();
                if ($endDate->lt($startDate)) {
                    $tmp = $startDate;
                    $startDate = $endDate->copy()->startOfDay();
                    $endDate = $tmp->copy()->endOfDay();
                }
                $period = 'custom';
            } catch (\Throwable $e) {
                $startDate = $today->copy()->startOfMonth();
                $endDate = $today->copy()->endOfDay();
                $period = 'this_month';
            }
        } else {
            switch ($period) {
                case 'last_month':
                    $startDate = $today->copy()->subMonthNoOverflow()->startOfMonth();
                    $endDate = $today->copy()->subMonthNoOverflow()->endOfMonth();
                    break;
                case 'last_3_months':
                    $startDate = $today->copy()->subMonthsNoOverflow(2)->startOfMonth();
                    $endDate = $today->copy()->endOfDay();
                    break;
                case 'this_year':
                    $startDate = $today->copy()->startOfYear();
                    $endDate = $today->copy()->endOfDay();
                    break;
                case 'this_month':
                default:
                    $startDate = $today->copy()->startOfMonth();
                    $endDate = $today->copy()->endOfDay();
                    $period = 'this_month';
                    break;
            }
        }

        $startStr = $startDate->toDateString();
        $endStr = $endDate->toDateString();
        $periodDays = max(1, (int) $startDate->copy()->startOfDay()->diffInDays($endDate->copy()->startOfDay()) + 1);

        // 1. PROFIT & LOSS CORE (shared single source of truth)
        $pnl = ProfitSummary::calculate($depotId, $startStr, $endStr);

        // 2. CASH, STOCK & BUSINESS FUNDS (Cumulative Cash + Bank + MFS, Customer Due, Supplier Due, Stock)
        $depot = DB::table('depots')
            ->where('id', $depotId)
            ->first(['id', 'name', 'opening_cash_balance', 'opening_bank_balance', 'opening_mobile_bank_balance']);

        $liquidBalances = app(AccountingVoucherService::class)->computeAccountBalances($depotId, $endStr);
        $totalLiquidBalance = (float) ($liquidBalances['total_liquid'] ?? $liquidBalances['total'] ?? 0);

        $inventoryCostValue = round((float) DB::table('products')
            ->where('depot_id', $depotId)
            ->selectRaw('COALESCE(SUM(GREATEST(stock_in_pcs, 0) * COALESCE(buy_price_small_unit, 0)), 0) as total')
            ->value('total'), 2);

        $inventorySaleValue = round((float) DB::table('products')
            ->where('depot_id', $depotId)
            ->selectRaw('COALESCE(SUM(GREATEST(stock_in_pcs, 0) * COALESCE(sale_price_small_unit, 0)), 0) as total')
            ->value('total'), 2);

        $receivables = round((float) DB::table('customer_ledgers')
            ->where('depot_id', $depotId)
            ->select('customer_id', DB::raw('SUM(debit) - SUM(credit) as net_due'))
            ->groupBy('customer_id')
            ->get()
            ->filter(fn($r) => (float) $r->net_due > 0)
            ->sum('net_due'), 2);

        $payables = round((float) DB::table('supplier_ledgers')
            ->where('depot_id', $depotId)
            ->select('supplier_id', DB::raw('SUM(credit) - SUM(debit) as net_due'))
            ->groupBy('supplier_id')
            ->get()
            ->filter(fn($r) => (float) $r->net_due > 0)
            ->sum('net_due'), 2);

        $loanPayable = round((float) DB::table('loan_ledgers')
            ->where('depot_id', $depotId)
            ->select('loan_id', DB::raw('SUM(debit) - SUM(credit) as net_due'))
            ->groupBy('loan_id')
            ->get()
            ->filter(fn($r) => (float) $r->net_due > 0)
            ->sum('net_due'), 2);

        $workingCapital = round(($totalLiquidBalance + $inventoryCostValue + $receivables) - $payables, 2);

        // 3. SALES NEEDED TO COVER COSTS & DAILY COST / CASH DAYS LEFT
        $grossMarginRatio = $pnl['net_sales'] > 0 ? ($pnl['gross_profit'] / $pnl['net_sales']) : 0.0;
        $breakEvenSales = ($grossMarginRatio > 0 && $pnl['fixed_costs'] > 0)
            ? round($pnl['fixed_costs'] / $grossMarginRatio, 2)
            : null;
        $breakEvenProgress = ($breakEvenSales && $breakEvenSales > 0)
            ? round(min(999, ($pnl['net_sales'] / $breakEvenSales) * 100), 1)
            : null;

        $dailyBurnRate = $periodDays > 0 ? round($pnl['total_expenses'] / $periodDays, 2) : 0.0;
        $runwayDays = $dailyBurnRate > 0 ? (int) floor(max(0, $totalLiquidBalance) / $dailyBurnRate) : null;

        // 4. CASH RETURN CYCLE (Stock Days + Due Collection Days - Supplier Payment Days) & STOCK PROFIT RETURN
        $netPurchases = $this->computeNetPurchases($depotId, $startStr, $endStr);
        $dio = $pnl['net_cogs'] > 0 ? round(($inventoryCostValue / $pnl['net_cogs']) * $periodDays, 1) : 0.0;
        $dso = $pnl['net_sales'] > 0 ? round(($receivables / $pnl['net_sales']) * $periodDays, 1) : 0.0;
        $dpo = $netPurchases > 0 ? round(($payables / $netPurchases) * $periodDays, 1) : 0.0;
        $cccDays = round($dio + $dso - $dpo, 1);

        $annualizedGrossProfit = ($pnl['gross_profit'] / $periodDays) * 365;
        $gmroi = $inventoryCostValue > 0 ? round($annualizedGrossProfit / $inventoryCostValue, 2) : 0.0;

        // 5. RUNNING COSTS BY CATEGORY (strict OPEX filter matching ProfitSummary)
        $expenseBreakdown = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where('type', 'expense')
            ->whereNull('transfer_group_id')
            ->where(function ($q) {
                $q->whereNull('flow_kind')
                    ->orWhereNotIn('flow_kind', [
                        'contra', 'owner_capital', 'owner_drawings', 'non_cash_memo',
                        'linked_customer_collection', 'linked_supplier_payment',
                        'linked_employee_payment', 'linked_loan_payment', 'linked_loan_disbursement',
                    ]);
            })
            ->where(function ($q) {
                $q->whereNull('system_category_key')
                    ->orWhereNotIn('system_category_key', ['owner_capital', 'owner_drawings']);
            })
            ->where(function ($q) {
                $q->whereNull('cheque_status')
                    ->orWhereNotIn('cheque_status', ['pending', 'bounced']);
            })
            ->whereNotIn('category', DailyTransactionFlow::NON_OPEX_EXPENSE_CATEGORIES)
            ->where('category', 'not like', 'Contra Transfer%')
            ->whereBetween('date', [$startStr, $endStr])
            ->select('category', DB::raw('SUM(amount) as total'))
            ->groupBy('category')
            ->orderByDesc('total')
            ->get()
            ->map(function ($row) use ($pnl) {
                $amount = round((float) $row->total, 2);
                $share = $pnl['operating_expenses'] > 0
                    ? round(($amount / $pnl['operating_expenses']) * 100, 1)
                    : 0.0;
                return [
                    'category' => $row->category,
                    'amount'   => $amount,
                    'share'    => $share,
                    'is_fixed' => in_array($row->category, DailyTransactionFlow::FIXED_COST_CATEGORIES, true),
                ];
            })
            ->values()
            ->toArray();

        // 6. 6-MONTH PROFIT & LOSS TREND
        $monthlyTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $mStart = $today->copy()->subMonthsNoOverflow($i)->startOfMonth();
            $mEnd = $i === 0 ? $today->copy()->endOfDay() : $mStart->copy()->endOfMonth();
            $mPnl = ProfitSummary::calculate($depotId, $mStart->toDateString(), $mEnd->toDateString());
            $monthlyTrend[] = [
                'month_key'    => $mStart->format('Y-m'),
                'label'        => $mStart->format('M Y'),
                'net_sales'    => $mPnl['net_sales'],
                'gross_profit' => $mPnl['gross_profit'],
                'opex'         => $mPnl['total_expenses'],
                'net_profit'   => $mPnl['net_profit'],
                'net_margin'   => $mPnl['net_margin_pct'],
            ];
        }

        // 7. SIMPLE STATUS & ALERTS
        $status = 'green';
        if ($pnl['net_profit'] < 0 || ($runwayDays !== null && $runwayDays < 30)) {
            $status = 'red';
        } elseif (
            ($pnl['net_sales'] > 0 && $pnl['net_margin_pct'] < 8)
            || ($breakEvenSales !== null && $pnl['net_sales'] < $breakEvenSales)
            || ($runwayDays !== null && $runwayDays < 60)
        ) {
            $status = 'yellow';
        }

        $alerts = [];

        $trendCount = count($monthlyTrend);
        if ($trendCount >= 3) {
            $mPrev2 = $monthlyTrend[$trendCount - 3]['net_profit'];
            $mPrev1 = $monthlyTrend[$trendCount - 2]['net_profit'];
            $mCurr = $monthlyTrend[$trendCount - 1]['net_profit'];
            if ($mCurr < $mPrev1 && $mPrev1 < $mPrev2) {
                $topExp = $expenseBreakdown[0]['category'] ?? null;
                $alerts[] = [
                    'level'    => 'red',
                    'code'     => 'profit_downtrend',
                    'title_en' => 'Profit Dropped 2 Months in a Row',
                    'title_bn' => 'পরপর ২ মাস লাভ কমেছে',
                    'msg_en'   => 'Review your running costs to improve profit.' . ($topExp ? " Biggest expense: {$topExp}." : ''),
                    'msg_bn'   => 'লাভ বাড়াতে দৈনন্দিন খরচ পর্যালোচনা করুন।' . ($topExp ? " সবচেয়ে বেশি খরচ হয়েছে: {$topExp}।" : ''),
                ];
            }
        }

        if ($pnl['net_profit'] < 0) {
            $alerts[] = [
                'level'    => 'red',
                'code'     => 'net_loss',
                'title_en' => 'Loss in This Period',
                'title_bn' => 'এই সময়ে লোকসান হয়েছে',
                'msg_en'   => 'Running costs are higher than total profit. Check selling prices and big expenses.',
                'msg_bn'   => 'মোট লাভের চেয়ে দৈনন্দিন খরচ বেশি। বিক্রয় মূল্য ও বড় খরচগুলো চেক করুন।',
            ];
        }

        if ($breakEvenSales !== null && $pnl['net_sales'] < $breakEvenSales) {
            $shortfall = round($breakEvenSales - $pnl['net_sales'], 2);
            $alerts[] = [
                'level'    => 'yellow',
                'code'     => 'below_breakeven',
                'title_en' => 'Need More Sales to Cover Fixed Costs',
                'title_bn' => 'স্থির খরচ তুলতে আরও বিক্রি দরকার',
                'msg_en'   => 'Need BDT ' . number_format($shortfall, 2) . ' more in sales to cover rent, salary, and regular bills.',
                'msg_bn'   => 'ভাড়া, বেতন ও নিয়মিত বিল তুলতে আরও ৳' . number_format($shortfall, 2) . ' বিক্রি প্রয়োজন।',
            ];
        }

        if ($runwayDays !== null && $runwayDays < 45) {
            $alerts[] = [
                'level'    => $runwayDays < 21 ? 'red' : 'yellow',
                'code'     => 'low_runway',
                'title_en' => 'Cash May Run Low Soon',
                'title_bn' => 'হাতের ক্যাশ দ্রুত কমে যেতে পারে',
                'msg_en'   => "Current cash & bank balance can cover about {$runwayDays} days of expenses. Focus on collecting customer dues.",
                'msg_bn'   => "বর্তমান নগদ ও ব্যাংক ব্যালেন্সে প্রায় {$runwayDays} দিনের খরচ চলবে। কাস্টমার বাকি আদায়ে জোর দিন।",
            ];
        }

        if ($pnl['net_profit'] > 0 && $pnl['net_margin_pct'] >= 10 && ($breakEvenSales === null || $pnl['net_sales'] >= $breakEvenSales)) {
            $investCapacity = round($pnl['net_profit'] * 0.6, 2);
            $alerts[] = [
                'level'    => 'green',
                'code'     => 'healthy_growth',
                'title_en' => 'Business Is Doing Well',
                'title_bn' => 'ব্যবসা ভালো অবস্থায় আছে',
                'msg_en'   => 'Safe amount to reinvest (60% of net profit): BDT ' . number_format($investCapacity, 2) . '.',
                'msg_bn'   => 'নিরাপদে নতুন মাল/ব্যবসায় বিনিয়োগ করতে পারবেন (নিট লাভের ৬০%): ৳' . number_format($investCapacity, 2) . '।',
            ];
        }

        // 8. TOP 5 MOST PROFITABLE PRODUCTS
        $topProducts = DB::table('sales_items as si')
            ->join('sales as s', 's.id', '=', 'si.sale_id')
            ->join('products as p', function ($join) use ($depotId) {
                $join->on('p.id', '=', 'si.product_id')
                    ->where('p.depot_id', '=', $depotId);
            })
            ->where('s.depot_id', $depotId)
            ->whereBetween('s.date', [$startStr, $endStr])
            ->select(
                'p.id',
                'p.name',
                'p.code',
                DB::raw('SUM(si.quantity) as sold_qty'),
                DB::raw('SUM(si.total_price) as revenue'),
                DB::raw('SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(p.buy_price_small_unit, 0)) as cogs')
            )
            ->groupBy('p.id', 'p.name', 'p.code')
            ->orderByDesc(DB::raw('SUM(si.total_price) - SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(p.buy_price_small_unit, 0))'))
            ->limit(5)
            ->get()
            ->map(function ($r) {
                $rev = round((float) $r->revenue, 2);
                $cogs = round((float) $r->cogs, 2);
                $profit = round($rev - $cogs, 2);
                $margin = $rev > 0 ? round(($profit / $rev) * 100, 1) : 0.0;
                return [
                    'id'       => (int) $r->id,
                    'name'     => $r->name,
                    'code'     => $r->code,
                    'sold_qty' => (float) $r->sold_qty,
                    'revenue'  => $rev,
                    'profit'   => $profit,
                    'margin'   => $margin,
                ];
            })
            ->values()
            ->toArray();

        // Permission-gated Loan Survival attachment (zero leak for users without loans.performance)
        $canViewLoanSurvival = $isSuperAdmin || $this->hasEffectivePermission($user, 'loans.performance');
        $survivalSummary = $canViewLoanSurvival
            ? app(LoanSurvivalService::class)->calculate($depotId, $startStr, $endStr, false)
            : null;

        return response()->json([
            'meta' => [
                'depot_id'    => $depotId,
                'depot_name'  => $depot->name ?? '',
                'period'      => $period,
                'start_date'  => $startStr,
                'end_date'    => $endStr,
                'period_days' => $periodDays,
                'status'      => $status,
            ],
            'pnl' => $pnl,
            'liquidity' => [
                'total_liquid_balance' => $totalLiquidBalance,
                'inventory_cost_value' => $inventoryCostValue,
                'inventory_sale_value' => $inventorySaleValue,
                'receivables'          => $receivables,
                'payables'             => $payables,
                'loan_payable'         => $loanPayable,
                'working_capital'      => $workingCapital,
                'daily_burn_rate'      => $dailyBurnRate,
                'runway_days'          => $runwayDays,
            ],
            'breakeven' => [
                'break_even_sales' => $breakEvenSales,
                'progress_pct'     => $breakEvenProgress,
                'fixed_costs'      => $pnl['fixed_costs'],
                'variable_costs'   => $pnl['variable_costs'],
            ],
            'efficiency' => [
                'net_purchases' => $netPurchases,
                'dio'           => $dio,
                'dso'           => $dso,
                'dpo'           => $dpo,
                'ccc_days'      => $cccDays,
                'gmroi'         => $gmroi,
            ],
            'expense_breakdown'      => $expenseBreakdown,
            'monthly_trend'          => $monthlyTrend,
            'top_products'           => $topProducts,
            'alerts'                 => $alerts,
            'can_view_loan_survival' => $canViewLoanSurvival,
            'survival_summary'       => $survivalSummary,
        ]);
    }

    /**
     * GET /api/loan-survival
     * Dual-basis Business Survival & DSCR API (monthly or custom range, max 366 days).
     */
    public function survival(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = $this->isSuperAdminUser($user);

        $depotId = $isSuperAdmin && $request->filled('depot_id') && is_numeric($request->query('depot_id'))
            ? (int) $request->query('depot_id')
            : ($user->depot_id ? (int) $user->depot_id : null);

        if (!$depotId) {
            return response()->json([
                'message' => 'Please select a depot to view business survival & DSCR.',
            ], 422);
        }

        $this->validateDepotAccess($depotId);

        if ($request->filled('month')) {
            $request->validate(['month' => 'date_format:Y-m']);
            $data = app(LoanSurvivalService::class)->forMonth($depotId, (string) $request->query('month'));
        } elseif ($request->filled('start_date') && $request->filled('end_date')) {
            $request->validate([
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
            ]);
            $s = Carbon::parse($request->query('start_date'))->startOfDay();
            $e = Carbon::parse($request->query('end_date'))->startOfDay();
            if ($s->diffInDays($e) > 366) {
                return response()->json([
                    'message' => 'Date range cannot exceed 366 days.',
                ], 422);
            }
            $data = app(LoanSurvivalService::class)->calculate($depotId, $s->toDateString(), $e->toDateString(), true);
        } else {
            $data = app(LoanSurvivalService::class)->forMonth($depotId, Carbon::now('Asia/Dhaka')->format('Y-m'));
        }

        return response()->json([
            'status' => 'success',
            'data'   => $data,
        ]);
    }

    /**
     * GET /api/loan-survival-pdf
     * Streams the Monthly Loan Obligation & Business Survival (DSCR) PDF Report.
     */
    public function survivalPdf(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = $this->isSuperAdminUser($user);

        $depotId = $isSuperAdmin && $request->filled('depot_id') && is_numeric($request->query('depot_id'))
            ? (int) $request->query('depot_id')
            : ($user->depot_id ? (int) $user->depot_id : null);

        if (!$depotId) {
            return response()->json([
                'message' => 'Please select a depot to generate the survival PDF report.',
            ], 422);
        }

        $this->validateDepotAccess($depotId);
        $depot = DB::table('depots')->where('id', $depotId)->first(['id', 'name', 'address', 'phone']);

        if ($request->filled('month')) {
            $request->validate(['month' => 'date_format:Y-m']);
            $survival = app(LoanSurvivalService::class)->forMonth($depotId, (string) $request->query('month'));
        } elseif ($request->filled('start_date') && $request->filled('end_date')) {
            $request->validate([
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
            ]);
            $s = Carbon::parse($request->query('start_date'))->startOfDay();
            $e = Carbon::parse($request->query('end_date'))->startOfDay();
            if ($s->diffInDays($e) > 366) {
                return response()->json(['message' => 'Date range cannot exceed 366 days.'], 422);
            }
            $survival = app(LoanSurvivalService::class)->calculate($depotId, $s->toDateString(), $e->toDateString(), false);
        } else {
            $survival = app(LoanSurvivalService::class)->forMonth($depotId, Carbon::now('Asia/Dhaka')->format('Y-m'));
        }

        return \App\Support\PdfGenerator::stream(
            'pdf.loan_survival_report',
            ['depot' => $depot, 'survival' => $survival],
            'Loan_Survival_DSCR_' . date('Ymd_His') . '.pdf',
            'A4',
            'P',
            ['top' => 14, 'right' => 12, 'bottom' => 14, 'left' => 12],
            $depot->name ?? 'Company',
            0.05
        );
    }

    private function hasEffectivePermission($user, string $permissionName): bool
    {
        if (\App\Support\ImpersonationContext::hasFullDepotAccess($user)) return true;
        if (!$user || !$user->depot_id) return false;
        $permId = DB::table('permissions')->where('name', $permissionName)->value('id');
        if (!$permId) return false;

        $hasDepotRows = DB::table('depot_permissions')->where('depot_id', $user->depot_id)->exists();
        if ($hasDepotRows) {
            $flag = DB::table('depot_permissions')
                ->where('depot_id', $user->depot_id)
                ->where('permission_id', $permId)
                ->value('is_enabled');
            if ($flag !== null && !(bool) $flag) return false;
        }
        return DB::table('role_permissions')
            ->where('role_id', $user->role_id)
            ->where('permission_id', $permId)
            ->exists();
    }

    private function computeNetPurchases(int $depotId, string $startStr, string $endStr): float
    {
        $purchases = (float) DB::table('purchases')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $purchaseReturns = (float) DB::table('purchase_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        return round(max(0, $purchases - $purchaseReturns), 2);
    }
}
