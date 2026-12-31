<?php

namespace App\Support;

use App\Models\CustomerLedger;
use App\Models\Employee;
use App\Models\EmployeeCommissionAdjustment;
use App\Models\EmployeeSalaryHistory;
use App\Models\EmployeeSalarySnapshot;
use App\Models\Sale;
use App\Models\SalesReturn;
use Carbon\Carbon;

class EmployeePayrollCalculator
{
    public static function resolveConfigForMonth(Employee $employee, string $yearMonth): array
    {
        $history = EmployeeSalaryHistory::where('depot_id', $employee->depot_id)
            ->where('employee_id', $employee->id)
            ->where('effective_from_month', '<=', $yearMonth)
            ->orderByDesc('effective_from_month')
            ->orderByDesc('id')
            ->first();

        if ($history) {
            return [
                'salary_type' => $history->salary_type ?? 'fixed',
                'base_salary' => round((float) $history->base_salary, 2),
                'commission_rate' => round((float) $history->commission_rate, 2),
                'mandatory_fridays' => (int) ($history->mandatory_fridays_per_month ?? 0),
                'source' => 'history',
                'effective_from_month' => $history->effective_from_month,
            ];
        }

        return [
            'salary_type' => $employee->salary_type ?? 'fixed',
            'base_salary' => round((float) ($employee->salary ?? 0), 2),
            'commission_rate' => round((float) ($employee->commission_rate ?? 0), 2),
            'mandatory_fridays' => (int) ($employee->mandatory_fridays_per_month ?? 0),
            'source' => 'employee',
            'effective_from_month' => null,
        ];
    }

    public static function calculateCollectionSummary(int $depotId, int $employeeId, string $start, string $end): array
    {
        $rows = CustomerLedger::where('depot_id', $depotId)
            ->where('collected_by_employee_id', $employeeId)
            ->where('type', 'Payment')
            ->whereBetween('date', [$start, $end])
            ->selectRaw("COALESCE(NULLIF(collection_method, ''), 'unspecified') as method, SUM(credit) as total")
            ->groupByRaw("COALESCE(NULLIF(collection_method, ''), 'unspecified')")
            ->get();

        $buckets = [
            'cash' => 0.0,
            'mobile_bank' => 0.0,
            'corporate_bank' => 0.0,
            'unspecified' => 0.0,
        ];

        foreach ($rows as $row) {
            $rawMethod = strtolower(trim((string) $row->method));
            if ($rawMethod === 'bank') {
                $rawMethod = 'corporate_bank';
            }
            $key = array_key_exists($rawMethod, $buckets) ? $rawMethod : 'unspecified';
            $buckets[$key] = round($buckets[$key] + (float) $row->total, 2);
        }

        $total = round(array_sum($buckets), 2);
        $pct = fn (float $amt) => $total > 0 ? round(($amt / $total) * 100, 2) : 0.0;

        return [
            'total' => $total,
            'cash' => $buckets['cash'],
            'cash_pct' => $pct($buckets['cash']),
            'mobile_bank' => $buckets['mobile_bank'],
            'mobile_bank_pct' => $pct($buckets['mobile_bank']),
            'corporate_bank' => $buckets['corporate_bank'],
            'corporate_bank_pct' => $pct($buckets['corporate_bank']),
            'unspecified' => $buckets['unspecified'],
            'unspecified_pct' => $pct($buckets['unspecified']),
        ];
    }

    public static function calculateEfficiency(float $totalCollection, float $netSale): array
    {
        if ($netSale <= 0.001) {
            return [
                'pct' => null,
                'status' => 'na',
                'is_excess_recovery' => false,
            ];
        }

        $pct = round(($totalCollection / $netSale) * 100, 2);
        $status = $pct >= 90 ? 'good' : ($pct >= 50 ? 'normal' : 'risky');

        return [
            'pct' => $pct,
            'status' => $status,
            'is_excess_recovery' => $pct > 100,
        ];
    }

    public static function calculateCommissionForRange(
        Employee $employee,
        string $yearMonth,
        float $commissionRate,
        ?string $endDateOverride = null
    ): array {
        $monthStart = Carbon::createFromFormat('Y-m', $yearMonth)->startOfMonth();
        $start = $monthStart->toDateString();
        $end = $endDateOverride ?: $monthStart->copy()->endOfMonth()->toDateString();
        $depotId = (int) $employee->depot_id;

        $grossSale = round((float) Sale::where('depot_id', $depotId)
            ->where('sales_by_employee_id', $employee->id)
            ->whereBetween('date', [$start, $end])
            ->sum('total_amount'), 2);

        $salesReturn = round((float) \App\Models\SalesReturnItem::join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')
            ->join('sales_items', 'sales_items.id', '=', 'sales_return_items.sale_item_id')
            ->join('sales', 'sales.id', '=', 'sales_items.sale_id')
            ->where('sales_returns.depot_id', $depotId)
            ->whereBetween('sales_returns.date', [$start, $end])
            ->where('sales.sales_by_employee_id', $employee->id)
            ->sum('sales_return_items.total_price'), 2);

        $netSale = round($grossSale - $salesReturn, 2);
        $rate = round(max(0.0, $commissionRate), 2);
        $calculatedSalary = max(0.0, round($netSale * ($rate / 100), 2));

        $pendingAdjustments = EmployeeCommissionAdjustment::where('depot_id', $depotId)
            ->where('employee_id', $employee->id)
            ->where('is_applied', false)
            ->where(function ($q) use ($yearMonth) {
                $q->whereNull('target_month')
                    ->orWhere('target_month', '<=', $yearMonth);
            })
            ->orderBy('id')
            ->get();

        $adjustmentTotal = round((float) $pendingAdjustments->sum('adjustment_amount'), 2);
        $collection = self::calculateCollectionSummary($depotId, (int) $employee->id, $start, $end);
        $efficiency = self::calculateEfficiency($collection['total'], $netSale);

        return [
            'salary_type' => 'commission',
            'year_month' => $yearMonth,
            'start_date' => $start,
            'end_date' => $end,
            'commission_rate' => $rate,
            'gross_sale' => $grossSale,
            'sales_return' => $salesReturn,
            'net_sale' => $netSale,
            'negative_net_sale_warning' => $netSale < 0,
            'calculated_salary' => $calculatedSalary,
            'commission_adjustment' => $adjustmentTotal,
            'pending_adjustments' => $pendingAdjustments,
            'collection' => $collection,
            'collection_efficiency_pct' => $efficiency['pct'],
            'efficiency_status' => $efficiency['status'],
            'is_excess_recovery' => $efficiency['is_excess_recovery'],
        ];
    }

    public static function saveSnapshot(array $payload): EmployeeSalarySnapshot
    {
        return EmployeeSalarySnapshot::updateOrCreate(
            [
                'depot_id' => $payload['depot_id'],
                'employee_id' => $payload['employee_id'],
                'year_month' => $payload['year_month'],
            ],
            $payload
        );
    }
}
