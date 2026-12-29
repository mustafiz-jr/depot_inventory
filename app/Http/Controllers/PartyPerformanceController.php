<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Depot;
use App\Models\Supplier;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PartyPerformanceController extends Controller
{
    use DepotAccessTrait;

    private const NON_CASH_METHODS = ['discount', 'gift'];

    private const BN_MONTHS = [
        1 => 'জানু', 2 => 'ফেব্রু', 3 => 'মার্চ', 4 => 'এপ্রিল',
        5 => 'মে', 6 => 'জুন', 7 => 'জুলাই', 8 => 'আগস্ট',
        9 => 'সেপ্টে', 10 => 'অক্টো', 11 => 'নভে', 12 => 'ডিসে',
    ];

    // ------------------------------------------------------------------
    // Customer Endpoints
    // ------------------------------------------------------------------

    public function customerSummary(Request $request)
    {
        return $this->partySummary('customer', $request);
    }

    public function customerOverview(Request $request)
    {
        return $this->partyOverview('customer', $request);
    }

    public function customerShow(Request $request, $id)
    {
        return $this->partyShow('customer', (int) $id, $request);
    }

    // ------------------------------------------------------------------
    // Supplier Endpoints
    // ------------------------------------------------------------------

    public function supplierSummary(Request $request)
    {
        return $this->partySummary('supplier', $request);
    }

    public function supplierOverview(Request $request)
    {
        return $this->partyOverview('supplier', $request);
    }

    public function supplierShow(Request $request, $id)
    {
        return $this->partyShow('supplier', (int) $id, $request);
    }

    // ------------------------------------------------------------------
    // Shared Helpers
    // ------------------------------------------------------------------

    private function isSuperAdminUser(): bool
    {
        $user = auth()->user();
        if (!$user) {
            return false;
        }
        return (int) $user->role_id === 1
            || strtolower(trim((string) optional($user->role)->name)) === 'super-admin';
    }

    private function resolveDepotFilter(Request $request): ?int
    {
        $raw = $request->get('depot_id');
        if ($this->isSuperAdminUser()) {
            if ($raw !== null && $raw !== '' && $raw !== 'all') {
                return (int) $raw;
            }
            return null;
        }

        $user = auth()->user();
        if (!$user || $user->depot_id === null) {
            abort(403, 'No depot assigned to this user.');
        }

        if ($raw !== null && $raw !== '' && $raw !== 'all') {
            $this->validateDepotAccess((int) $raw);
        }

        return (int) $user->depot_id;
    }

    private function config(string $kind): array
    {
        if ($kind === 'customer') {
            return [
                'kind' => 'customer',
                'party_table' => 'customers',
                'ledger_table' => 'customer_ledgers',
                'payment_table' => 'customer_payments',
                'party_fk' => 'customer_id',
                'invoice_table' => 'sales',
                'invoice_items_table' => 'sales_items',
                'invoice_fk' => 'sale_id',
                'invoice_no_col' => 'invoice_no',
                'return_table' => 'sales_returns',
                'return_items_table' => 'sales_return_items',
                'return_fk' => 'sales_return_id',
                'return_no_col' => 'return_invoice_no',
                'name_col' => 'organization_name',
                'contact_col' => 'owner_name',
                'gross_type' => 'sale',
                'return_types' => ['sales return', 'return'],
                'gross_side' => 'debit',
                'inline_pay_side' => 'credit',
                'return_side' => 'credit',
                'pay_side' => 'credit',
                'adj_add_side' => 'debit',
                'adj_sub_side' => 'credit',
                'due_expr' => 'SUM(l.debit) - SUM(l.credit)',
            ];
        }

        return [
            'kind' => 'supplier',
            'party_table' => 'suppliers',
            'ledger_table' => 'supplier_ledgers',
            'payment_table' => 'supplier_payments',
            'party_fk' => 'supplier_id',
            'invoice_table' => 'purchases',
            'invoice_items_table' => 'purchase_items',
            'invoice_fk' => 'purchase_id',
            'invoice_no_col' => 'invoice_no',
            'return_table' => 'purchase_returns',
            'return_items_table' => 'purchase_return_items',
            'return_fk' => 'purchase_return_id',
            'return_no_col' => 'return_invoice_no',
            'name_col' => 'company_name',
            'contact_col' => 'agent_name',
            'gross_type' => 'purchase',
            'return_types' => ['return', 'purchase return'],
            'gross_side' => 'credit',
            'inline_pay_side' => 'debit',
            'return_side' => 'debit',
            'pay_side' => 'debit',
            'adj_add_side' => 'credit',
            'adj_sub_side' => 'debit',
            'due_expr' => 'SUM(l.credit) - SUM(l.debit)',
        ];
    }

    private function ledgerSelectExpressions(array $cfg): string
    {
        $gt = $cfg['gross_type'];
        $rts = "'" . implode("','", $cfg['return_types']) . "'";
        $gs = $cfg['gross_side'];
        $ips = $cfg['inline_pay_side'];
        $rs = $cfg['return_side'];
        $ps = $cfg['pay_side'];
        $aas = $cfg['adj_add_side'];
        $ass = $cfg['adj_sub_side'];
        $ncm = "'" . implode("','", self::NON_CASH_METHODS) . "'";

        return "
            COALESCE(SUM(CASE WHEN LOWER(TRIM(l.type)) = '{$gt}' THEN l.{$gs} ELSE 0 END), 0) AS gross_amount,
            COALESCE(SUM(CASE WHEN LOWER(TRIM(l.type)) IN ({$rts}) THEN l.{$rs} ELSE 0 END), 0) AS return_amount,
            COALESCE(SUM(CASE WHEN LOWER(TRIM(l.type)) = 'adjustment' THEN l.{$aas} ELSE 0 END), 0) AS adj_add,
            COALESCE(SUM(CASE WHEN LOWER(TRIM(l.type)) = 'adjustment' THEN l.{$ass} ELSE 0 END), 0) AS adj_sub,
            COALESCE(SUM(CASE
                WHEN LOWER(TRIM(l.type)) = '{$gt}' THEN l.{$ips}
                WHEN LOWER(TRIM(l.type)) = 'payment' AND COALESCE(LOWER(TRIM(p.payment_method)), 'cash') NOT IN ({$ncm}) THEN l.{$ps}
                ELSE 0
            END), 0) AS real_paid,
            COALESCE(SUM(CASE
                WHEN LOWER(TRIM(l.type)) = 'payment' AND COALESCE(LOWER(TRIM(p.payment_method)), 'cash') IN ({$ncm}) THEN l.{$ps}
                ELSE 0
            END), 0) AS discount_adj
        ";
    }

    private function calcSpeedDays(float $closingDue, float $netVolume, int $periodDays): ?float
    {
        if ($closingDue <= 0.01) {
            return 0.0;
        }
        if ($netVolume <= 0.01) {
            return null;
        }
        return round(($closingDue / $netVolume) * max($periodDays, 1), 1);
    }

    private function calcRatio(float $realPaid, float $netVolume): array
    {
        if ($netVolume <= 0.01) {
            if ($realPaid > 0.01) {
                return ['pct' => null, 'note' => 'old_due_recovery'];
            }
            return ['pct' => null, 'note' => 'no_activity'];
        }
        return ['pct' => round(($realPaid / $netVolume) * 100, 1), 'note' => 'normal'];
    }

    private function daysSince(?string $dateStr, Carbon $today): ?int
    {
        if (!$dateStr) {
            return null;
        }
        return max(0, (int) Carbon::parse($dateStr)->startOfDay()->diffInDays($today, false));
    }

    private function classifyStatus(
        float $currentDue,
        ?float $speedDays,
        ?int $daysSincePayment,
        ?int $daysSinceInvoice
    ): string {
        if ($daysSinceInvoice === null && $daysSincePayment === null && $currentDue <= 0.01) {
            return 'inactive';
        }
        if ($currentDue <= 0.01) {
            if ($daysSinceInvoice !== null && $daysSinceInvoice > 90) {
                return 'inactive';
            }
            return 'clear';
        }

        // Has positive due
        if ($daysSincePayment !== null && $daysSincePayment > 30) {
            return 'slow';
        }
        if ($daysSincePayment === null && $daysSinceInvoice !== null && $daysSinceInvoice > 30) {
            return 'slow';
        }
        if ($speedDays !== null && $speedDays > 30) {
            return 'slow';
        }
        if ($daysSinceInvoice !== null && $daysSinceInvoice > 90 && ($daysSincePayment === null || $daysSincePayment > 90)) {
            return 'slow';
        }

        if (($speedDays !== null && $speedDays > 15) || ($speedDays === null && $daysSincePayment !== null && $daysSincePayment > 15)) {
            return 'normal';
        }

        return 'fast';
    }

    private function resolvePeriodWindow(string $period, Request $request): array
    {
        $today = Carbon::today();
        $allowed = ['weekly', 'monthly', 'half_yearly', 'yearly', 'custom'];
        $period = in_array($period, $allowed, true) ? $period : 'monthly';

        if ($period === 'custom') {
            $startStr = $request->get('start_date');
            $endStr = $request->get('end_date');
            $start = $startStr ? Carbon::parse($startStr)->startOfDay() : $today->copy()->subDays(29);
            $end = $endStr ? Carbon::parse($endStr)->startOfDay() : $today->copy();
            if ($end->lt($start)) {
                [$start, $end] = [$end, $start];
            }
            $spanDays = (int) $start->diffInDays($end) + 1;
            $bucketType = $spanDays <= 31 ? 'day' : ($spanDays <= 120 ? 'week' : 'month');
            $prevEnd = $start->copy()->subDay();
            $prevStart = $prevEnd->copy()->subDays($spanDays - 1);
            return [
                'key' => 'custom',
                'start' => $start,
                'end' => $end,
                'prev_start' => $prevStart,
                'prev_end' => $prevEnd,
                'days' => $spanDays,
                'bucket_type' => $bucketType,
            ];
        }

        if ($period === 'weekly') {
            // Last 12 weeks including current week
            $end = $today->copy();
            $start = $today->copy()->startOfWeek(Carbon::MONDAY)->subWeeks(11);
            $days = (int) $start->diffInDays($end) + 1;
            $prevEnd = $start->copy()->subDay();
            $prevStart = $prevEnd->copy()->subDays($days - 1);
            return [
                'key' => 'weekly',
                'start' => $start,
                'end' => $end,
                'prev_start' => $prevStart,
                'prev_end' => $prevEnd,
                'days' => $days,
                'bucket_type' => 'week',
            ];
        }

        if ($period === 'half_yearly') {
            // Last 4 half-years (2 years)
            $end = $today->copy();
            $currentHalfStartMonth = $today->month <= 6 ? 1 : 7;
            $start = Carbon::create($today->year, $currentHalfStartMonth, 1)->subMonths(18)->startOfDay();
            $days = (int) $start->diffInDays($end) + 1;
            $prevEnd = $start->copy()->subDay();
            $prevStart = $prevEnd->copy()->subDays($days - 1);
            return [
                'key' => 'half_yearly',
                'start' => $start,
                'end' => $end,
                'prev_start' => $prevStart,
                'prev_end' => $prevEnd,
                'days' => $days,
                'bucket_type' => 'half_year',
            ];
        }

        if ($period === 'yearly') {
            // Last 3 years including current year
            $end = $today->copy();
            $start = Carbon::create($today->year - 2, 1, 1)->startOfDay();
            $days = (int) $start->diffInDays($end) + 1;
            $prevEnd = $start->copy()->subDay();
            $prevStart = Carbon::create($today->year - 5, 1, 1)->startOfDay();
            return [
                'key' => 'yearly',
                'start' => $start,
                'end' => $end,
                'prev_start' => $prevStart,
                'prev_end' => $prevEnd,
                'days' => $days,
                'bucket_type' => 'year',
            ];
        }

        // Default: monthly (last 12 months including current month)
        $end = $today->copy();
        $start = $today->copy()->startOfMonth()->subMonths(11);
        $days = (int) $start->diffInDays($end) + 1;
        $prevEnd = $start->copy()->subDay();
        $prevStart = $prevEnd->copy()->subDays($days - 1);
        return [
            'key' => 'monthly',
            'start' => $start,
            'end' => $end,
            'prev_start' => $prevStart,
            'prev_end' => $prevEnd,
            'days' => $days,
            'bucket_type' => 'month',
        ];
    }

    private function resolveOverviewRange(string $period): array
    {
        // For overview KPIs & rankings, focus on the exact selected window length
        // (Weekly = last 7 days, Monthly = this month-to-date, Half-Yearly = last 6 months, Yearly = this year-to-date)
        $today = Carbon::today();
        $period = in_array($period, ['weekly', 'monthly', 'half_yearly', 'yearly'], true) ? $period : 'monthly';

        if ($period === 'weekly') {
            $start = $today->copy()->subDays(6);
            $end = $today->copy();
            $prevStart = $start->copy()->subDays(7);
            $prevEnd = $start->copy()->subDay();
            $bucketStart = $today->copy()->startOfWeek(Carbon::MONDAY)->subWeeks(7);
            $bucketType = 'week';
        } elseif ($period === 'half_yearly') {
            $start = $today->copy()->startOfMonth()->subMonths(5);
            $end = $today->copy();
            $prevStart = $start->copy()->subMonths(6);
            $prevEnd = $start->copy()->subDay();
            $bucketStart = $start->copy();
            $bucketType = 'month';
        } elseif ($period === 'yearly') {
            $start = $today->copy()->startOfYear();
            $end = $today->copy();
            $prevStart = $start->copy()->subYear();
            $prevEnd = $today->copy()->subYear();
            $bucketStart = $start->copy();
            $bucketType = 'month';
        } else {
            // monthly
            $start = $today->copy()->startOfMonth();
            $end = $today->copy();
            $prevStart = $today->copy()->subMonthNoOverflow()->startOfMonth();
            $prevEnd = $today->copy()->subMonthNoOverflow()->endOfMonth();
            $bucketStart = $today->copy()->startOfMonth()->subMonths(5);
            $bucketType = 'month';
        }

        $days = max(1, (int) $start->diffInDays($end) + 1);

        return [
            'key' => $period,
            'start' => $start,
            'end' => $end,
            'days' => $days,
            'prev_start' => $prevStart,
            'prev_end' => $prevEnd,
            'bucket_start' => $bucketStart,
            'bucket_type' => $bucketType,
        ];
    }

    private function buildBuckets(Carbon $start, Carbon $end, string $bucketType): array
    {
        $buckets = [];
        $cursor = $start->copy();

        if ($bucketType === 'day') {
            while ($cursor->lte($end)) {
                $key = $cursor->format('Y-m-d');
                $buckets[$key] = [
                    'key' => $key,
                    'label_en' => $cursor->format('d M'),
                    'label_bn' => $cursor->format('d') . ' ' . self::BN_MONTHS[$cursor->month],
                    'start_date' => $key,
                    'end_date' => $key,
                    'days' => 1,
                ];
                $cursor->addDay();
            }
        } elseif ($bucketType === 'week') {
            $cursor = $start->copy()->startOfWeek(Carbon::MONDAY);
            while ($cursor->lte($end)) {
                $bStart = $cursor->lt($start) ? $start->copy() : $cursor->copy();
                $bEnd = $cursor->copy()->endOfWeek(Carbon::SUNDAY);
                if ($bEnd->gt($end)) {
                    $bEnd = $end->copy();
                }
                $key = $cursor->format('o-\WW');
                $buckets[$key] = [
                    'key' => $key,
                    'label_en' => $bStart->format('d M'),
                    'label_bn' => $bStart->format('d') . ' ' . self::BN_MONTHS[$bStart->month],
                    'start_date' => $bStart->toDateString(),
                    'end_date' => $bEnd->toDateString(),
                    'days' => max(1, (int) $bStart->diffInDays($bEnd) + 1),
                ];
                $cursor->addWeek();
            }
        } elseif ($bucketType === 'half_year') {
            $hMonth = $start->month <= 6 ? 1 : 7;
            $cursor = Carbon::create($start->year, $hMonth, 1)->startOfDay();
            while ($cursor->lte($end)) {
                $h = $cursor->month <= 6 ? 1 : 2;
                $bStart = $cursor->copy();
                $bEnd = $h === 1
                    ? Carbon::create($cursor->year, 6, 30)->startOfDay()
                    : Carbon::create($cursor->year, 12, 31)->startOfDay();
                if ($bEnd->gt($end)) {
                    $bEnd = $end->copy();
                }
                $key = $cursor->year . '-H' . $h;
                $buckets[$key] = [
                    'key' => $key,
                    'label_en' => ($h === 1 ? 'Jan–Jun ' : 'Jul–Dec ') . $cursor->year,
                    'label_bn' => ($h === 1 ? 'জানু–জুন ' : 'জুলাই–ডিসে ') . $cursor->year,
                    'start_date' => $bStart->toDateString(),
                    'end_date' => $bEnd->toDateString(),
                    'days' => max(1, (int) $bStart->diffInDays($bEnd) + 1),
                ];
                $cursor->addMonths(6);
            }
        } elseif ($bucketType === 'year') {
            $cursor = Carbon::create($start->year, 1, 1)->startOfDay();
            while ($cursor->lte($end)) {
                $bStart = $cursor->copy();
                $bEnd = Carbon::create($cursor->year, 12, 31)->startOfDay();
                if ($bEnd->gt($end)) {
                    $bEnd = $end->copy();
                }
                $key = (string) $cursor->year;
                $buckets[$key] = [
                    'key' => $key,
                    'label_en' => $key,
                    'label_bn' => $key,
                    'start_date' => $bStart->toDateString(),
                    'end_date' => $bEnd->toDateString(),
                    'days' => max(1, (int) $bStart->diffInDays($bEnd) + 1),
                ];
                $cursor->addYear();
            }
        } else {
            // month
            $cursor = $start->copy()->startOfMonth();
            while ($cursor->lte($end)) {
                $bStart = $cursor->lt($start) ? $start->copy() : $cursor->copy();
                $bEnd = $cursor->copy()->endOfMonth();
                if ($bEnd->gt($end)) {
                    $bEnd = $end->copy();
                }
                $key = $cursor->format('Y-m');
                $buckets[$key] = [
                    'key' => $key,
                    'label_en' => $cursor->format('M Y'),
                    'label_bn' => self::BN_MONTHS[$cursor->month] . ' ' . $cursor->year,
                    'start_date' => $bStart->toDateString(),
                    'end_date' => $bEnd->toDateString(),
                    'days' => max(1, (int) $bStart->diffInDays($bEnd) + 1),
                ];
                $cursor->addMonth();
            }
        }

        return $buckets;
    }

    private function bucketSqlExpr(string $bucketType, string $col = 'l.date'): string
    {
        return match ($bucketType) {
            'day' => "DATE_FORMAT({$col}, '%Y-%m-%d')",
            'week' => "DATE_FORMAT({$col}, '%x-W%v')",
            'half_year' => "CONCAT(YEAR({$col}), '-H', IF(MONTH({$col}) <= 6, 1, 2))",
            'year' => "CAST(YEAR({$col}) AS CHAR)",
            default => "DATE_FORMAT({$col}, '%Y-%m')",
        };
    }

    // ------------------------------------------------------------------
    // 1. Lightweight List Summary (2 SQL queries total)
    // ------------------------------------------------------------------

    private function partySummary(string $kind, Request $request)
    {
        $cfg = $this->config($kind);
        $depotId = $this->resolveDepotFilter($request);
        $today = Carbon::today();
        $since90 = $today->copy()->subDays(89)->toDateString();
        $todayStr = $today->toDateString();
        $fk = $cfg['party_fk'];
        $gt = $cfg['gross_type'];
        $rts = "'" . implode("','", $cfg['return_types']) . "'";
        $gs = $cfg['gross_side'];
        $ips = $cfg['inline_pay_side'];
        $rs = $cfg['return_side'];
        $ps = $cfg['pay_side'];
        $ncm = "'" . implode("','", self::NON_CASH_METHODS) . "'";

        $lifetimeQuery = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->selectRaw("
                l.{$fk} AS party_id,
                COALESCE({$cfg['due_expr']}, 0) AS current_due,
                MAX(CASE WHEN LOWER(TRIM(l.type)) = '{$gt}' THEN l.date ELSE NULL END) AS last_invoice_date,
                MAX(CASE
                    WHEN LOWER(TRIM(l.type)) = '{$gt}' AND l.{$ips} > 0 THEN l.date
                    WHEN LOWER(TRIM(l.type)) = 'payment' AND COALESCE(LOWER(TRIM(p.payment_method)), 'cash') NOT IN ({$ncm}) AND l.{$ps} > 0 THEN l.date
                    ELSE NULL
                END) AS last_payment_date
            ")
            ->groupBy("l.{$fk}");

        $recent90Query = DB::table($cfg['ledger_table'] . ' as l')
            ->whereBetween('l.date', [$since90, $todayStr])
            ->selectRaw("
                l.{$fk} AS party_id,
                COALESCE(SUM(CASE WHEN LOWER(TRIM(l.type)) = '{$gt}' THEN l.{$gs} ELSE 0 END), 0)
                - COALESCE(SUM(CASE WHEN LOWER(TRIM(l.type)) IN ({$rts}) THEN l.{$rs} ELSE 0 END), 0) AS net_90
            ")
            ->groupBy("l.{$fk}");

        if ($depotId !== null) {
            $lifetimeQuery->where('l.depot_id', $depotId);
            $recent90Query->where('l.depot_id', $depotId);
        }

        $lifetime = $lifetimeQuery->get()->keyBy('party_id');
        $recent90 = $recent90Query->get()->keyBy('party_id');

        $partyIdsQuery = DB::table($cfg['party_table'])->select('id');
        if ($depotId !== null) {
            $partyIdsQuery->where('depot_id', $depotId);
        }
        $partyIds = $partyIdsQuery->pluck('id');

        $result = [];
        foreach ($partyIds as $pid) {
            $life = $lifetime->get($pid);
            $net90 = (float) ($recent90->get($pid)->net_90 ?? 0);
            $due = round((float) ($life->current_due ?? 0), 2);
            $lastInv = $life->last_invoice_date ?? null;
            $lastPay = $life->last_payment_date ?? null;
            $daysSinceInv = $this->daysSince($lastInv, $today);
            $daysSincePay = $this->daysSince($lastPay, $today);
            $speedDays = $this->calcSpeedDays($due, $net90, 90);
            $status = $this->classifyStatus($due, $speedDays, $daysSincePay, $daysSinceInv);

            $result[(string) $pid] = [
                'current_due' => $due,
                'last_invoice_date' => $lastInv,
                'last_payment_date' => $lastPay,
                'days_since_invoice' => $daysSinceInv,
                'days_since_payment' => $daysSincePay,
                'speed_days' => $speedDays,
                'status' => $status,
            ];
        }

        return response()->json([
            'kind' => $kind,
            'summaries' => $result,
        ]);
    }

    // ------------------------------------------------------------------
    // 2. Overview Tab (Macro View — 4 SQL queries total)
    // ------------------------------------------------------------------

    private function partyOverview(string $kind, Request $request)
    {
        $cfg = $this->config($kind);
        $depotId = $this->resolveDepotFilter($request);
        $today = Carbon::today();
        $range = $this->resolveOverviewRange((string) $request->get('period', 'monthly'));
        $startStr = $range['start']->toDateString();
        $endStr = $range['end']->toDateString();
        $prevStartStr = $range['prev_start']->toDateString();
        $prevEndStr = $range['prev_end']->toDateString();
        $bucketStartStr = $range['bucket_start']->toDateString();

        $fk = $cfg['party_fk'];
        $gt = $cfg['gross_type'];
        $ips = $cfg['inline_pay_side'];
        $ps = $cfg['pay_side'];
        $ncm = "'" . implode("','", self::NON_CASH_METHODS) . "'";
        $selectExpr = $this->ledgerSelectExpressions($cfg);

        // 1. Parties list
        $partiesQuery = DB::table($cfg['party_table'] . ' as pt')
            ->leftJoin('depots as d', 'd.id', '=', 'pt.depot_id')
            ->select(
                'pt.id',
                "pt.{$cfg['name_col']} as name",
                "pt.{$cfg['contact_col']} as contact_person",
                'pt.phone',
                'pt.depot_id',
                'd.name as depot_name'
            );
        if ($depotId !== null) {
            $partiesQuery->where('pt.depot_id', $depotId);
        }
        $parties = $partiesQuery->orderBy("pt.{$cfg['name_col']}")->get();

        // 2. Lifetime due & last dates per party
        $lifetimeQuery = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->selectRaw("
                l.{$fk} AS party_id,
                COALESCE({$cfg['due_expr']}, 0) AS current_due,
                MAX(CASE WHEN LOWER(TRIM(l.type)) = '{$gt}' THEN l.date ELSE NULL END) AS last_invoice_date,
                MAX(CASE
                    WHEN LOWER(TRIM(l.type)) = '{$gt}' AND l.{$ips} > 0 THEN l.date
                    WHEN LOWER(TRIM(l.type)) = 'payment' AND COALESCE(LOWER(TRIM(p.payment_method)), 'cash') NOT IN ({$ncm}) AND l.{$ps} > 0 THEN l.date
                    ELSE NULL
                END) AS last_payment_date
            ")
            ->groupBy("l.{$fk}");
        if ($depotId !== null) {
            $lifetimeQuery->where('l.depot_id', $depotId);
        }
        $lifetime = $lifetimeQuery->get()->keyBy('party_id');

        // 3. Selected period breakdown per party
        $periodQuery = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->whereBetween('l.date', [$startStr, $endStr])
            ->selectRaw("l.{$fk} AS party_id, {$selectExpr}")
            ->groupBy("l.{$fk}");
        if ($depotId !== null) {
            $periodQuery->where('l.depot_id', $depotId);
        }
        $periodMap = $periodQuery->get()->keyBy('party_id');

        // 4. Previous period totals
        $prevQuery = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->whereBetween('l.date', [$prevStartStr, $prevEndStr])
            ->selectRaw($selectExpr);
        if ($depotId !== null) {
            $prevQuery->where('l.depot_id', $depotId);
        }
        $prevTotals = $prevQuery->first();

        // 5. Trend chart buckets
        $bucketDefs = $this->buildBuckets($range['bucket_start'], $range['end'], $range['bucket_type']);
        $bucketExpr = $this->bucketSqlExpr($range['bucket_type'], 'l.date');
        $trendQuery = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->whereBetween('l.date', [$bucketStartStr, $endStr])
            ->selectRaw("{$bucketExpr} AS bucket_key, {$selectExpr}")
            ->groupByRaw($bucketExpr);
        if ($depotId !== null) {
            $trendQuery->where('l.depot_id', $depotId);
        }
        $trendRaw = $trendQuery->get()->keyBy('bucket_key');

        $trend = [];
        foreach ($bucketDefs as $bKey => $b) {
            $row = $trendRaw->get($bKey);
            $g = round((float) ($row->gross_amount ?? 0), 2);
            $r = round((float) ($row->return_amount ?? 0), 2);
            $n = round($g - $r, 2);
            $trend[] = [
                'key' => $bKey,
                'label_en' => $b['label_en'],
                'label_bn' => $b['label_bn'],
                'gross' => $g,
                'return_amt' => $r,
                'net' => $n,
                'real_paid' => round((float) ($row->real_paid ?? 0), 2),
                'discount_adj' => round((float) ($row->discount_adj ?? 0), 2),
            ];
        }

        // Assemble rows + KPIs
        $rows = [];
        $statusCounts = ['fast' => 0, 'normal' => 0, 'slow' => 0, 'clear' => 0, 'inactive' => 0];
        $totalDue = 0.0;
        $partiesWithDue = 0;
        $totalGross = 0.0;
        $totalReturn = 0.0;
        $totalRealPaid = 0.0;
        $totalDiscount = 0.0;
        $attentionCount = 0;

        foreach ($parties as $party) {
            $life = $lifetime->get($party->id);
            $per = $periodMap->get($party->id);

            $due = round((float) ($life->current_due ?? 0), 2);
            $gross = round((float) ($per->gross_amount ?? 0), 2);
            $ret = round((float) ($per->return_amount ?? 0), 2);
            $net = round($gross - $ret, 2);
            $realPaid = round((float) ($per->real_paid ?? 0), 2);
            $discount = round((float) ($per->discount_adj ?? 0), 2);
            $lastInv = $life->last_invoice_date ?? null;
            $lastPay = $life->last_payment_date ?? null;
            $daysSinceInv = $this->daysSince($lastInv, $today);
            $daysSincePay = $this->daysSince($lastPay, $today);

            // Use 90d fallback only for status if the selected period is short (e.g. weekly) and net is 0
            $speedDays = $this->calcSpeedDays($due, $net, $range['days']);
            $ratio = $this->calcRatio($realPaid, $net);
            $status = $this->classifyStatus($due, $speedDays, $daysSincePay, $daysSinceInv);

            $statusCounts[$status]++;
            if ($due > 0.01) {
                $totalDue += $due;
                $partiesWithDue++;
            }
            if ($status === 'slow') {
                $attentionCount++;
            }

            $totalGross += $gross;
            $totalReturn += $ret;
            $totalRealPaid += $realPaid;
            $totalDiscount += $discount;

            $rows[] = [
                'id' => (int) $party->id,
                'name' => $party->name,
                'contact_person' => $party->contact_person,
                'phone' => $party->phone,
                'depot_id' => (int) $party->depot_id,
                'depot_name' => $party->depot_name,
                'gross' => $gross,
                'return_amt' => $ret,
                'net' => $net,
                'real_paid' => $realPaid,
                'discount_adj' => $discount,
                'current_due' => $due,
                'last_invoice_date' => $lastInv,
                'last_payment_date' => $lastPay,
                'days_since_invoice' => $daysSinceInv,
                'days_since_payment' => $daysSincePay,
                'speed_days' => $speedDays,
                'ratio_pct' => $ratio['pct'],
                'ratio_note' => $ratio['note'],
                'status' => $status,
            ];
        }

        $totalNet = round($totalGross - $totalReturn, 2);
        $totalRatio = $this->calcRatio($totalRealPaid, $totalNet);
        $avgSpeed = $this->calcSpeedDays($totalDue, $totalNet, $range['days']);

        // Action Needed (slow or highest overdue due)
        $actionNeeded = collect($rows)
            ->filter(fn ($r) => $r['status'] === 'slow' || ($r['current_due'] > 0.01 && ($r['days_since_payment'] ?? 0) > 15))
            ->sortByDesc(fn ($r) => ($r['status'] === 'slow' ? 1e12 : 0) + $r['current_due'])
            ->take(5)
            ->values()
            ->all();

        // Best & Regular (fast or clear, highest net volume)
        $bestParties = collect($rows)
            ->filter(fn ($r) => in_array($r['status'], ['fast', 'clear'], true) && $r['net'] > 0)
            ->sortByDesc('net')
            ->take(5)
            ->values()
            ->all();

        // Sort main rows: slow first, then highest due, then highest net
        $sortedRows = collect($rows)
            ->sortByDesc(fn ($r) => ($r['status'] === 'slow' ? 1e13 : ($r['status'] === 'normal' ? 1e12 : 0)) + max(0, $r['current_due']) * 10 + $r['net'])
            ->values()
            ->all();

        $prevNet = round((float) ($prevTotals->gross_amount ?? 0) - (float) ($prevTotals->return_amount ?? 0), 2);
        $prevPaid = round((float) ($prevTotals->real_paid ?? 0), 2);

        return response()->json([
            'kind' => $kind,
            'period' => [
                'key' => $range['key'],
                'start_date' => $startStr,
                'end_date' => $endStr,
                'days' => $range['days'],
            ],
            'kpis' => [
                'total_due' => round($totalDue, 2),
                'parties_with_due' => $partiesWithDue,
                'total_parties' => count($rows),
                'gross_volume' => round($totalGross, 2),
                'return_amount' => round($totalReturn, 2),
                'return_rate_pct' => $totalGross > 0 ? round(($totalReturn / $totalGross) * 100, 1) : 0.0,
                'net_volume' => $totalNet,
                'real_cash_paid' => round($totalRealPaid, 2),
                'discount_adj' => round($totalDiscount, 2),
                'ratio_pct' => $totalRatio['pct'],
                'ratio_note' => $totalRatio['note'],
                'avg_speed_days' => $avgSpeed,
                'attention_count' => $attentionCount,
                'prev_net_volume' => $prevNet,
                'prev_real_cash_paid' => $prevPaid,
            ],
            'status_counts' => $statusCounts,
            'trend' => $trend,
            'action_needed' => $actionNeeded,
            'best_parties' => $bestParties,
            'rows' => $sortedRows,
        ]);
    }

    // ------------------------------------------------------------------
    // 3. Single Party 360° Profile View
    // ------------------------------------------------------------------

    private function partyShow(string $kind, int $id, Request $request)
    {
        $cfg = $this->config($kind);
        $model = $kind === 'customer' ? Customer::findOrFail($id) : Supplier::findOrFail($id);
        $this->validateDepotAccess($model->depot_id);

        $request->validate([
            'start_date' => 'nullable|date',
            'end_date'   => 'nullable|date',
        ]);

        $depotId = (int) $model->depot_id;
        $depot = Depot::find($depotId);
        $today = Carbon::today();
        $window = $this->resolvePeriodWindow((string) $request->get('period', 'monthly'), $request);
        $startStr = $window['start']->toDateString();
        $endStr = $window['end']->toDateString();
        $prevStartStr = $window['prev_start']->toDateString();
        $prevEndStr = $window['prev_end']->toDateString();

        $fk = $cfg['party_fk'];
        $gt = $cfg['gross_type'];
        $ips = $cfg['inline_pay_side'];
        $ps = $cfg['pay_side'];
        $ncm = "'" . implode("','", self::NON_CASH_METHODS) . "'";
        $selectExpr = $this->ledgerSelectExpressions($cfg);

        // 1. Lifetime summary & last dates
        $life = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->where('l.depot_id', $depotId)
            ->where("l.{$fk}", $id)
            ->selectRaw("
                COALESCE({$cfg['due_expr']}, 0) AS current_due,
                MAX(CASE WHEN LOWER(TRIM(l.type)) = '{$gt}' THEN l.date ELSE NULL END) AS last_invoice_date,
                MAX(CASE
                    WHEN LOWER(TRIM(l.type)) = '{$gt}' AND l.{$ips} > 0 THEN l.date
                    WHEN LOWER(TRIM(l.type)) = 'payment' AND COALESCE(LOWER(TRIM(p.payment_method)), 'cash') NOT IN ({$ncm}) AND l.{$ps} > 0 THEN l.date
                    ELSE NULL
                END) AS last_payment_date
            ")
            ->first();

        $currentDue = round((float) ($life->current_due ?? 0), 2);
        $lastInv = $life->last_invoice_date ?? null;
        $lastPay = $life->last_payment_date ?? null;
        $daysSinceInv = $this->daysSince($lastInv, $today);
        $daysSincePay = $this->daysSince($lastPay, $today);

        // 2. Opening balance before start_date
        $openingDue = round((float) DB::table($cfg['ledger_table'] . ' as l')
            ->where('l.depot_id', $depotId)
            ->where("l.{$fk}", $id)
            ->where('l.date', '<', $startStr)
            ->selectRaw("COALESCE({$cfg['due_expr']}, 0) AS due")
            ->value('due'), 2);

        // 3. Bucketed period rows
        $bucketDefs = $this->buildBuckets($window['start'], $window['end'], $window['bucket_type']);
        $bucketExpr = $this->bucketSqlExpr($window['bucket_type'], 'l.date');
        $bucketRaw = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->where('l.depot_id', $depotId)
            ->where("l.{$fk}", $id)
            ->whereBetween('l.date', [$startStr, $endStr])
            ->selectRaw("{$bucketExpr} AS bucket_key, {$selectExpr}")
            ->groupByRaw($bucketExpr)
            ->get()
            ->keyBy('bucket_key');

        $runningDue = $openingDue;
        $buckets = [];
        $periodGross = 0.0;
        $periodReturn = 0.0;
        $periodRealPaid = 0.0;
        $periodDiscount = 0.0;
        $periodAdjAdd = 0.0;
        $periodAdjSub = 0.0;

        foreach ($bucketDefs as $bKey => $b) {
            $r = $bucketRaw->get($bKey);
            $g = round((float) ($r->gross_amount ?? 0), 2);
            $ret = round((float) ($r->return_amount ?? 0), 2);
            $net = round($g - $ret, 2);
            $adjAdd = round((float) ($r->adj_add ?? 0), 2);
            $adjSub = round((float) ($r->adj_sub ?? 0), 2);
            $paid = round((float) ($r->real_paid ?? 0), 2);
            $disc = round((float) ($r->discount_adj ?? 0), 2);

            $bOpen = $runningDue;
            $runningDue = round($runningDue + $g - $ret + $adjAdd - $adjSub - $paid - $disc, 2);
            $bClose = $runningDue;
            $bSpeed = $this->calcSpeedDays($bClose, $net, $b['days']);
            $bRatio = $this->calcRatio($paid, $net);

            $bStatus = $bClose <= 0.01
                ? 'clear'
                : ($bSpeed === null ? 'slow' : ($bSpeed <= 15 ? 'fast' : ($bSpeed <= 30 ? 'normal' : 'slow')));

            $buckets[] = [
                'key' => $bKey,
                'label_en' => $b['label_en'],
                'label_bn' => $b['label_bn'],
                'start_date' => $b['start_date'],
                'end_date' => $b['end_date'],
                'opening_due' => $bOpen,
                'gross' => $g,
                'return_amt' => $ret,
                'net' => $net,
                'real_paid' => $paid,
                'discount_adj' => $disc,
                'adjustments' => round($adjAdd - $adjSub, 2),
                'closing_due' => $bClose,
                'speed_days' => $bSpeed,
                'ratio_pct' => $bRatio['pct'],
                'ratio_note' => $bRatio['note'],
                'status' => $bStatus,
            ];

            $periodGross += $g;
            $periodReturn += $ret;
            $periodRealPaid += $paid;
            $periodDiscount += $disc;
            $periodAdjAdd += $adjAdd;
            $periodAdjSub += $adjSub;
        }

        $closingDue = $runningDue;
        $periodNet = round($periodGross - $periodReturn, 2);
        $periodRatio = $this->calcRatio($periodRealPaid, $periodNet);
        $periodSpeed = $this->calcSpeedDays($closingDue, $periodNet, $window['days']);

        // Previous window speed comparison
        $prevRow = DB::table($cfg['ledger_table'] . ' as l')
            ->leftJoin($cfg['payment_table'] . ' as p', 'p.id', '=', 'l.payment_id')
            ->where('l.depot_id', $depotId)
            ->where("l.{$fk}", $id)
            ->whereBetween('l.date', [$prevStartStr, $prevEndStr])
            ->selectRaw($selectExpr)
            ->first();
        $prevClosingDue = round((float) DB::table($cfg['ledger_table'] . ' as l')
            ->where('l.depot_id', $depotId)
            ->where("l.{$fk}", $id)
            ->where('l.date', '<=', $prevEndStr)
            ->selectRaw("COALESCE({$cfg['due_expr']}, 0) AS due")
            ->value('due'), 2);
        $prevNet = round((float) ($prevRow->gross_amount ?? 0) - (float) ($prevRow->return_amount ?? 0), 2);
        $prevDays = max(1, (int) $window['prev_start']->diffInDays($window['prev_end']) + 1);
        $prevSpeed = $this->calcSpeedDays($prevClosingDue, $prevNet, $prevDays);
        $speedDelta = ($periodSpeed !== null && $prevSpeed !== null) ? round($periodSpeed - $prevSpeed, 1) : null;

        // 4. Average gap between consecutive invoices & payments in period
        $invoiceDates = DB::table($cfg['invoice_table'])
            ->where('depot_id', $depotId)
            ->where($fk, $id)
            ->whereBetween('date', [$startStr, $endStr])
            ->orderBy('date')
            ->pluck('date');

        $paymentDates = DB::table($cfg['payment_table'])
            ->where('depot_id', $depotId)
            ->where($fk, $id)
            ->where('transaction_type', 'payment')
            ->whereNotIn(DB::raw('LOWER(payment_method)'), self::NON_CASH_METHODS)
            ->whereBetween('payment_date', [$startStr, $endStr])
            ->orderBy('payment_date')
            ->pluck('payment_date');

        $inlinePaidRows = DB::table($cfg['invoice_table'])
            ->where('depot_id', $depotId)
            ->where($fk, $id)
            ->whereBetween('date', [$startStr, $endStr])
            ->where('paid_amount', '>', 0)
            ->select('date', 'paid_amount')
            ->get();

        $allPaymentDates = $paymentDates
            ->concat($inlinePaidRows->pluck('date'))
            ->sort()
            ->values();

        $avgInvoiceGap = $this->calcAverageGap($invoiceDates);
        $avgPaymentGap = $this->calcAverageGap($allPaymentDates);

        // 5. Payment method breakdown (includes inline invoice payments as 'invoice_cash')
        $methodRows = DB::table($cfg['payment_table'])
            ->where('depot_id', $depotId)
            ->where($fk, $id)
            ->where('transaction_type', 'payment')
            ->whereBetween('payment_date', [$startStr, $endStr])
            ->selectRaw('LOWER(payment_method) AS method, COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total')
            ->groupByRaw('LOWER(payment_method)')
            ->get()
            ->map(fn ($m) => [
                'method' => $m->method,
                'count' => (int) $m->cnt,
                'total' => round((float) $m->total, 2),
                'is_non_cash' => in_array($m->method, self::NON_CASH_METHODS, true),
            ])
            ->values()
            ->all();

        $inlinePaid = (float) $inlinePaidRows->sum('paid_amount');
        if ($inlinePaid > 0.01) {
            $methodRows[] = [
                'method' => 'invoice_cash',
                'count' => (int) $inlinePaidRows->count(),
                'total' => round($inlinePaid, 2),
                'is_non_cash' => false,
            ];
        }

        // 6. Recent Invoices & Returns (up to 50)
        $invoices = DB::table($cfg['invoice_table'])
            ->where('depot_id', $depotId)
            ->where($fk, $id)
            ->whereBetween('date', [$startStr, $endStr])
            ->select('id', 'date', "{$cfg['invoice_no_col']} as ref_no", 'total_amount', 'paid_amount', 'due_amount')
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->limit(40)
            ->get()
            ->map(fn ($row) => [
                'id' => (int) $row->id,
                'kind' => $kind === 'customer' ? 'sale' : 'purchase',
                'date' => $row->date,
                'ref_no' => $row->ref_no,
                'total_amount' => round((float) $row->total_amount, 2),
                'paid_amount' => round((float) $row->paid_amount, 2),
                'due_amount' => round((float) $row->due_amount, 2),
            ]);

        $returns = DB::table($cfg['return_table'])
            ->where('depot_id', $depotId)
            ->where($fk, $id)
            ->whereBetween('date', [$startStr, $endStr])
            ->select('id', 'date', "{$cfg['return_no_col']} as ref_no", 'total_amount')
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->limit(25)
            ->get()
            ->map(fn ($row) => [
                'id' => (int) $row->id,
                'kind' => 'return',
                'date' => $row->date,
                'ref_no' => $row->ref_no,
                'total_amount' => round((float) $row->total_amount, 2),
                'paid_amount' => 0.0,
                'due_amount' => 0.0,
            ]);

        $recentInvoices = $invoices->concat($returns)
            ->sortByDesc(fn ($r) => $r['date'] . '-' . str_pad((string) $r['id'], 10, '0', STR_PAD_LEFT))
            ->take(50)
            ->values()
            ->all();

        // 7. Recent Payments / Adjustments (up to 50)
        $recentPayments = DB::table($cfg['payment_table'] . ' as p')
            ->where('p.depot_id', $depotId)
            ->where("p.{$fk}", $id)
            ->whereBetween('p.payment_date', [$startStr, $endStr])
            ->select('p.id', 'p.payment_date as date', 'p.transaction_type', 'p.payment_method', 'p.amount', 'p.note')
            ->orderByDesc('p.payment_date')
            ->orderByDesc('p.id')
            ->limit(50)
            ->get()
            ->map(fn ($p) => [
                'id' => (int) $p->id,
                'date' => $p->date,
                'transaction_type' => $p->transaction_type,
                'payment_method' => strtolower((string) $p->payment_method),
                'amount' => round((float) $p->amount, 2),
                'note' => $p->note,
                'is_non_cash' => in_array(strtolower((string) $p->payment_method), self::NON_CASH_METHODS, true)
                    || $p->transaction_type === 'adjustment',
            ])
            ->values()
            ->all();

        // 8. Top Products (no profit/margin exposed here — respects confidentiality rule)
        $itemSaleSub = DB::table($cfg['invoice_items_table'] . ' as it')
            ->join($cfg['invoice_table'] . ' as inv', "inv.id", '=', "it.{$cfg['invoice_fk']}")
            ->where('inv.depot_id', $depotId)
            ->where("inv.{$fk}", $id)
            ->whereBetween('inv.date', [$startStr, $endStr])
            ->selectRaw('it.product_id, COALESCE(SUM(it.quantity), 0) AS qty_pcs, COALESCE(SUM(it.total_price), 0) AS gross_val')
            ->groupBy('it.product_id');

        $itemRetSub = DB::table($cfg['return_items_table'] . ' as rit')
            ->join($cfg['return_table'] . ' as rinv', "rinv.id", '=', "rit.{$cfg['return_fk']}")
            ->where('rinv.depot_id', $depotId)
            ->where("rinv.{$fk}", $id)
            ->whereBetween('rinv.date', [$startStr, $endStr])
            ->selectRaw('rit.product_id, COALESCE(SUM(rit.quantity), 0) AS ret_qty_pcs, COALESCE(SUM(rit.total_price), 0) AS ret_val')
            ->groupBy('rit.product_id');

        $topProducts = DB::table('products as pr')
            ->leftJoinSub($itemSaleSub, 's_agg', 's_agg.product_id', '=', 'pr.id')
            ->leftJoinSub($itemRetSub, 'r_agg', 'r_agg.product_id', '=', 'pr.id')
            ->where('pr.depot_id', $depotId)
            ->where(function ($q) {
                $q->whereRaw('COALESCE(s_agg.gross_val, 0) > 0')
                  ->orWhereRaw('COALESCE(r_agg.ret_val, 0) > 0');
            })
            ->selectRaw('
                pr.id,
                pr.name,
                pr.code,
                pr.pcs_per_carton,
                pr.big_unit_name,
                pr.small_unit_name,
                COALESCE(s_agg.qty_pcs, 0) AS qty_pcs,
                COALESCE(s_agg.gross_val, 0) AS gross_val,
                COALESCE(r_agg.ret_qty_pcs, 0) AS ret_qty_pcs,
                COALESCE(r_agg.ret_val, 0) AS ret_val
            ')
            ->orderByRaw('(COALESCE(s_agg.gross_val, 0) - COALESCE(r_agg.ret_val, 0)) DESC')
            ->limit(15)
            ->get()
            ->map(function ($pr) {
                $ppc = max((float) ($pr->pcs_per_carton ?? 1), 1);
                $netQtyPcs = (float) $pr->qty_pcs - (float) $pr->ret_qty_pcs;
                return [
                    'product_id' => (int) $pr->id,
                    'name' => $pr->name,
                    'code' => $pr->code,
                    'big_unit' => $pr->big_unit_name ?? 'Carton',
                    'small_unit' => $pr->small_unit_name ?? 'Pcs',
                    'pcs_per_carton' => $ppc,
                    'qty_pcs' => round($netQtyPcs, 2),
                    'qty_ctn' => round($netQtyPcs / $ppc, 2),
                    'gross_amount' => round((float) $pr->gross_val, 2),
                    'return_amount' => round((float) $pr->ret_val, 2),
                    'net_amount' => round((float) $pr->gross_val - (float) $pr->ret_val, 2),
                ];
            })
            ->values()
            ->all();

        $status = $this->classifyStatus($currentDue, $periodSpeed, $daysSincePay, $daysSinceInv);
        $verdict = $this->buildVerdict($kind, $status, $currentDue, $periodSpeed, $daysSincePay, $daysSinceInv);

        return response()->json([
            'kind' => $kind,
            'party' => [
                'id' => (int) $model->id,
                'name' => $model->{$cfg['name_col']},
                'contact_person' => $model->{$cfg['contact_col']},
                'phone' => $model->phone,
                'email' => $model->email,
                'address' => $model->address,
                'depot_id' => $depotId,
                'depot_name' => $depot?->name,
                'current_due' => $currentDue,
                'last_invoice_date' => $lastInv,
                'last_payment_date' => $lastPay,
                'days_since_invoice' => $daysSinceInv,
                'days_since_payment' => $daysSincePay,
                'status' => $status,
            ],
            'period' => [
                'key' => $window['key'],
                'start_date' => $startStr,
                'end_date' => $endStr,
                'days' => $window['days'],
                'bucket_type' => $window['bucket_type'],
            ],
            'kpis' => [
                'opening_due' => $openingDue,
                'gross' => round($periodGross, 2),
                'return_amt' => round($periodReturn, 2),
                'return_rate_pct' => $periodGross > 0 ? round(($periodReturn / $periodGross) * 100, 1) : 0.0,
                'net' => $periodNet,
                'real_paid' => round($periodRealPaid, 2),
                'discount_adj' => round($periodDiscount, 2),
                'adjustments' => round($periodAdjAdd - $periodAdjSub, 2),
                'closing_due' => $closingDue,
                'due_change' => round($closingDue - $openingDue, 2),
                'ratio_pct' => $periodRatio['pct'],
                'ratio_note' => $periodRatio['note'],
                'speed_days' => $periodSpeed,
                'prev_speed_days' => $prevSpeed,
                'speed_delta_days' => $speedDelta,
                'invoice_count' => (int) $invoiceDates->count(),
                'payment_count' => (int) ($paymentDates->count() + $inlinePaidRows->count()),
                'avg_invoice_gap_days' => $avgInvoiceGap,
                'avg_payment_gap_days' => $avgPaymentGap,
                'status' => $status,
            ],
            'verdict' => $verdict,
            'buckets' => $buckets,
            'payment_methods' => $methodRows,
            'recent_invoices' => $recentInvoices,
            'recent_payments' => $recentPayments,
            'top_products' => $topProducts,
        ]);
    }

    private function calcAverageGap(Collection $dates): ?float
    {
        $unique = $dates->unique()->sort()->values();
        if ($unique->count() < 2) {
            return null;
        }
        $totalDays = 0;
        $gaps = 0;
        for ($i = 1; $i < $unique->count(); $i++) {
            $d = abs(Carbon::parse($unique[$i - 1])->diffInDays(Carbon::parse($unique[$i])));
            $totalDays += $d;
            $gaps++;
        }
        return $gaps > 0 ? round($totalDays / $gaps, 1) : null;
    }

    private function buildVerdict(
        string $kind,
        string $status,
        float $currentDue,
        ?float $speedDays,
        ?int $daysSincePay,
        ?int $daysSinceInv
    ): array {
        $dueEn = number_format(abs($currentDue), 2);
        $dueBn = number_format(abs($currentDue), 2);

        if ($status === 'clear') {
            if ($currentDue < -0.01) {
                return [
                    'tone' => 'green',
                    'message_en' => $kind === 'customer'
                        ? "Customer has an advance balance of TK {$dueEn} — no due pending."
                        : "Advance paid to supplier: TK {$dueEn} — no payable pending.",
                    'message_bn' => $kind === 'customer'
                        ? "এই কাস্টমারের অগ্রিম জমা আছে ৳{$dueBn} — কোনো বাকি নেই।"
                        : "সাপ্লায়ারকে অগ্রিম দেওয়া আছে ৳{$dueBn} — কোনো বকেয়া নেই।",
                ];
            }
            return [
                'tone' => 'green',
                'message_en' => $kind === 'customer'
                    ? 'All dues are cleared! This customer is active and reliable.'
                    : 'All supplier dues are cleared! Payment standing is excellent.',
                'message_bn' => $kind === 'customer'
                    ? 'কোনো বাকি নেই! এই কাস্টমার নিয়মিত ও বিশ্বস্ত।'
                    : 'কোনো বকেয়া নেই! সাপ্লায়ারের সাথে পেমেন্ট রেকর্ড খুব ভালো।',
            ];
        }

        if ($status === 'inactive') {
            return [
                'tone' => 'gray',
                'message_en' => $daysSinceInv !== null
                    ? "No transactions in the last {$daysSinceInv} days and no pending due."
                    : 'No transactions recorded yet.',
                'message_bn' => $daysSinceInv !== null
                    ? "গত {$daysSinceInv} দিন কোনো লেনদেন হয়নি এবং কোনো বাকি নেই।"
                    : 'এখনো কোনো লেনদেন রেকর্ড হয়নি।',
            ];
        }

        if ($status === 'slow') {
            $payTextEn = $daysSincePay !== null
                ? "no payment in the last {$daysSincePay} days"
                : 'no cash/bank payment recorded yet';
            $payTextBn = $daysSincePay !== null
                ? "গত {$daysSincePay} দিন কোনো টাকা " . ($kind === 'customer' ? 'আসেনি' : 'যায়নি')
                : 'এখনো কোনো ক্যাশ/ব্যাংক ' . ($kind === 'customer' ? 'আদায় হয়নি' : 'পরিশোধ হয়নি');
            $spdEn = $speedDays !== null ? " (avg {$speedDays} days)" : '';
            $spdBn = $speedDays !== null ? " (গড়ে {$speedDays} দিন)" : '';

            return [
                'tone' => 'red',
                'message_en' => $kind === 'customer'
                    ? "Attention needed: {$payTextEn}{$spdEn}. Current due is TK {$dueEn} — follow up soon."
                    : "Attention needed: {$payTextEn}{$spdEn}. Current payable is TK {$dueEn} — plan payment soon.",
                'message_bn' => $kind === 'customer'
                    ? "দ্রুত ফলো-আপ করুন: {$payTextBn}{$spdBn}। এখন বাকি ৳{$dueBn}।"
                    : "সতর্কতা: {$payTextBn}{$spdBn}। সাপ্লায়ারকে বকেয়া ৳{$dueBn} — পরিশোধের পরিকল্পনা করুন।",
            ];
        }

        if ($status === 'normal') {
            $spdEn = $speedDays !== null ? "avg {$speedDays} days" : '16–30 days pace';
            $spdBn = $speedDays !== null ? "গড়ে {$speedDays} দিন" : '১৬–৩০ দিনের গতি';
            return [
                'tone' => 'yellow',
                'message_en' => $kind === 'customer'
                    ? "Moderate speed ({$spdEn}). Current due is TK {$dueEn} — keep regular reminders."
                    : "Moderate payment pace ({$spdEn}). Current payable is TK {$dueEn}.",
                'message_bn' => $kind === 'customer'
                    ? "মাঝারি গতি ({$spdBn})। বর্তমান বাকি ৳{$dueBn} — নিয়মিত যোগাযোগ রাখুন।"
                    : "মাঝারি পরিশোধ গতি ({$spdBn})। বর্তমান বকেয়া ৳{$dueBn}।",
            ];
        }

        // fast
        $spdEn = $speedDays !== null ? "avg {$speedDays} days" : 'within 15 days';
        $spdBn = $speedDays !== null ? "গড়ে {$speedDays} দিন" : '১৫ দিনের ভেতর';
        return [
            'tone' => 'green',
            'message_en' => $kind === 'customer'
                ? "Great speed ({$spdEn})! Current due is TK {$dueEn} — safe for regular business growth."
                : "Healthy payment pace ({$spdEn})! Current payable is TK {$dueEn}.",
            'message_bn' => $kind === 'customer'
                ? "দারুণ গতি ({$spdBn})! বর্তমান বাকি ৳{$dueBn} — ব্যবসা বাড়ানোর জন্য ভালো কাস্টমার।"
                : "সময়মতো পরিশোধ চলছে ({$spdBn})! বর্তমান বকেয়া ৳{$dueBn}।",
        ];
    }
}
