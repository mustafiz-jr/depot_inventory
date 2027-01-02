<?php

namespace App\Http\Controllers;

use App\Models\CustomerLedger;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EmployeeCommissionAdjustment;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
use App\Models\EmployeeSalaryHistory;
use App\Models\EmployeeSalarySnapshot;
use App\Models\Sale;
use App\Models\SalesReturn;
use App\Support\EmployeePayrollCalculator;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Http\Request;

class EmployeeAnalysisController extends Controller
{
    use DepotAccessTrait;

    public function analysis(Request $request, $id)
    {
        $employee = Employee::with('depot:id,name')->findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $tz = config('app.timezone', 'Asia/Dhaka');
        $now = Carbon::now($tz);
        $currentMonth = $now->format('Y-m');
        $selectedMonth = $request->input('month');
        if (!$selectedMonth || !preg_match('/^\d{4}-\d{2}$/', $selectedMonth)) {
            $selectedMonth = $currentMonth;
        }
        $archiveYear = $request->input('year');
        if ($archiveYear && !preg_match('/^\d{4}$/', (string) $archiveYear)) {
            $archiveYear = null;
        }

        $depotId = (int) $employee->depot_id;
        $empId = (int) $employee->id;

        $monthStart = Carbon::createFromFormat('Y-m', $selectedMonth, $tz)->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();
        $startStr = $monthStart->toDateString();
        $endStr = $monthEnd->toDateString();

        $effectiveConfig = EmployeePayrollCalculator::resolveConfigForMonth($employee, $selectedMonth);

        // Current overall ledger balance & total advances (including product sale advances)
        $currentBalance = round((float) EmployeeLedger::where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->selectRaw('COALESCE(SUM(credit) - SUM(debit), 0) as balance')
            ->value('balance'), 2);

        $totalAdvance = round((float) EmployeePayment::where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->where('month', $selectedMonth)
            ->where('payment_type', 'advance')
            ->sum('net_salary'), 2);

        // Daily attendance & Friday summary for selected month
        $attendanceRows = EmployeeAttendance::where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->whereBetween('attendance_date', [$startStr, $endStr])
            ->orderBy('attendance_date')
            ->get();

        $attSummary = ['P' => 0, 'A' => 0, 'H' => 0, 'L' => 0, 'worked_fridays' => 0, 'earned_amount' => 0.0];
        foreach ($attendanceRows as $row) {
            $isFriday = Carbon::parse($row->attendance_date)->isFriday();
            if ($row->status === 'full_day') {
                $attSummary['P']++;
                if ($isFriday) $attSummary['worked_fridays']++;
            } elseif ($row->status === 'half_day') {
                $attSummary['H']++;
                if ($isFriday) $attSummary['worked_fridays']++;
            } elseif ($row->status === 'absent') {
                $attSummary['A']++;
            } elseif ($row->status === 'leave') {
                $attSummary['L']++;
            }
            $attSummary['earned_amount'] += (float) $row->earned_amount;
        }
        $attSummary['earned_amount'] = round($attSummary['earned_amount'], 2);

        // Attendance Performance (primary metric for Fixed employees)
        $evaluatedDays = $attSummary['P'] + $attSummary['H'] + $attSummary['A'];
        $effectivePresentDays = round($attSummary['P'] + ($attSummary['H'] * 0.5), 2);
        $mandatoryFridays = (int) ($effectiveConfig['mandatory_fridays'] ?? 0);
        if ($evaluatedDays > 0) {
            $attendanceRate = round(($effectivePresentDays / $evaluatedDays) * 100, 2);
            $attendanceStatus = $attendanceRate >= 90 ? 'good' : ($attendanceRate >= 75 ? 'normal' : 'risky');
        } else {
            $attendanceRate = null;
            $attendanceStatus = 'na';
        }
        $fridayComplianceMet = $mandatoryFridays <= 0 || $attSummary['worked_fridays'] >= $mandatoryFridays;
        $attSummary['evaluated_days'] = $evaluatedDays;
        $attSummary['effective_present_days'] = $effectivePresentDays;
        $attSummary['total_recorded_days'] = $evaluatedDays + $attSummary['L'];
        $attSummary['attendance_rate'] = $attendanceRate;
        $attSummary['attendance_status'] = $attendanceStatus;
        $attSummary['friday_compliance_met'] = $fridayComplianceMet;

        // Sales, Returns & Collections for selected month
        $salesRows = Sale::with('customer:id,organization_name')
            ->where('depot_id', $depotId)
            ->where('sales_by_employee_id', $empId)
            ->whereBetween('date', [$startStr, $endStr])
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->get();

        $returnRows = \App\Models\SalesReturnItem::join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')
            ->join('sales_items', 'sales_items.id', '=', 'sales_return_items.sale_item_id')
            ->join('sales', 'sales.id', '=', 'sales_items.sale_id')
            ->leftJoin('customers', 'customers.id', '=', 'sales_returns.customer_id')
            ->where('sales_returns.depot_id', $depotId)
            ->whereBetween('sales_returns.date', [$startStr, $endStr])
            ->where('sales.sales_by_employee_id', $empId)
            ->selectRaw('sales_returns.id, sales_returns.date, sales_returns.return_invoice_no, customers.organization_name as customer_name, SUM(sales_return_items.total_price) as total_amount')
            ->groupBy('sales_returns.id', 'sales_returns.date', 'sales_returns.return_invoice_no', 'customers.organization_name')
            ->orderByDesc('sales_returns.date')
            ->orderByDesc('sales_returns.id')
            ->get();

        $grossSale = round((float) $salesRows->sum('total_amount'), 2);
        $salesReturn = round((float) $returnRows->sum('total_amount'), 2);
        $netSale = round($grossSale - $salesReturn, 2);

        $commissionEarned = $effectiveConfig['salary_type'] === 'commission'
            ? max(0.0, round($netSale * ($effectiveConfig['commission_rate'] / 100), 2))
            : 0.0;

        $collectionSummary = EmployeePayrollCalculator::calculateCollectionSummary($depotId, $empId, $startStr, $endStr);
        $efficiency = EmployeePayrollCalculator::calculateEfficiency($collectionSummary['total'], $netSale);

        $saleAndReturnHistory = collect()
            ->concat($salesRows->map(fn ($s) => [
                'date' => Carbon::parse($s->date)->toDateString(),
                'reference_no' => $s->invoice_no,
                'customer_name' => $s->customer?->organization_name ?? 'N/A',
                'entry_type' => 'sale',
                'amount' => round((float) $s->total_amount, 2),
            ]))
            ->concat($returnRows->map(fn ($r) => [
                'date' => Carbon::parse($r->date)->toDateString(),
                'reference_no' => $r->return_invoice_no ?? ('SR-' . $r->id),
                'customer_name' => $r->customer_name ?? 'N/A',
                'entry_type' => 'return',
                'amount' => -round((float) $r->total_amount, 2),
            ]))
            ->sortByDesc('date')
            ->values();

        $collectionRows = CustomerLedger::with('customer:id,organization_name')
            ->where('depot_id', $depotId)
            ->where('collected_by_employee_id', $empId)
            ->where('type', 'Payment')
            ->whereBetween('date', [$startStr, $endStr])
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($cl) => [
                'date' => Carbon::parse($cl->date)->toDateString(),
                'reference_no' => $cl->reference_no ?? ('CL-' . $cl->id),
                'customer_name' => $cl->customer?->organization_name ?? 'N/A',
                'method' => $cl->collection_method ?: 'unspecified',
                'amount' => round((float) $cl->credit, 2),
            ]);

        // Memo archive (Joining Date -> current month, batch loaded — zero N+1)
        $startMonthCursor = $this->resolveArchiveStartMonth($employee, $depotId, $empId, $currentMonth);
        $snapshotsByMonth = EmployeeSalarySnapshot::where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->get()
            ->keyBy('year_month');

        $paymentsByMonth = EmployeePayment::where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->selectRaw("
                month,
                SUM(CASE WHEN payment_type IN ('salary generated','commission generated','ta da generated') THEN net_salary ELSE 0 END) as generated_total,
                SUM(CASE WHEN payment_type IN ('salary pay','advance','bonus','ta da') THEN net_salary ELSE 0 END) as paid_total
            ")
            ->groupBy('month')
            ->get()
            ->keyBy('month');

        $histories = EmployeeSalaryHistory::with('changedBy:id,name')
            ->where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->orderByDesc('effective_from_month')
            ->orderByDesc('id')
            ->get();

        $memoArchive = [];
        $cursor = Carbon::createFromFormat('Y-m', $currentMonth, $tz)->startOfMonth();
        $minCursor = Carbon::createFromFormat('Y-m', $startMonthCursor, $tz)->startOfMonth();
        $safety = 0;
        while ($cursor->gte($minCursor) && $safety < 120) {
            $ym = $cursor->format('Y-m');
            if (!$archiveYear || str_starts_with($ym, $archiveYear . '-')) {
                $snap = $snapshotsByMonth->get($ym);
                $pm = $paymentsByMonth->get($ym);
                $hist = $histories->first(fn ($h) => $h->effective_from_month <= $ym);
                $typeUsed = $snap?->salary_type ?? $hist?->salary_type ?? ($employee->salary_type ?? 'fixed');
                $genAmt = $snap ? round((float) $snap->calculated_salary + (float) $snap->ta_da_amount, 2) : round((float) ($pm?->generated_total ?? 0), 2);
                $paidAmt = round((float) ($pm?->paid_total ?? 0), 2);

                if (!$snap && $genAmt <= 0.001) {
                    $status = 'not_generated';
                } elseif ($snap?->is_paid_locked || ($genAmt > 0 && $paidAmt + 0.01 >= $genAmt)) {
                    $status = 'paid';
                } else {
                    $status = 'due';
                }

                $memoArchive[] = [
                    'year_month' => $ym,
                    'type_used' => $typeUsed,
                    'commission_rate' => $snap ? (float) $snap->commission_rate : (float) ($hist?->commission_rate ?? 0),
                    'attendance_or_net_sale' => $typeUsed === 'commission'
                        ? ($snap ? round((float) $snap->net_sale, 2) : null)
                        : ($snap?->attendance_summary_json ?? null),
                    'generated_amount' => $genAmt,
                    'paid_amount' => $paidAmt,
                    'status' => $status,
                    'has_snapshot' => $snap !== null,
                    'is_paid_locked' => (bool) ($snap?->is_paid_locked ?? false),
                ];
            }
            $cursor->subMonth();
            $safety++;
        }

        $adjustments = EmployeeCommissionAdjustment::with(['adjustedBy:id,name', 'oldSalesByEmployee:id,name', 'newSalesByEmployee:id,name'])
            ->where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->orderByDesc('id')
            ->get();

        // Build KPI summary block
        $fixedController = app(EmployeeController::class);
        $fixedEst = $effectiveConfig['salary_type'] === 'fixed'
            ? $fixedController->calculateMonthlyAttendanceAdjustment($employee, $selectedMonth)
            : null;

        return response()->json([
            'employee' => [
                'id' => $employee->id,
                'depot_id' => $employee->depot_id,
                'depot_name' => $employee->depot?->name,
                'name' => $employee->name,
                'designation' => $employee->designation,
                'phone' => $employee->phone,
                'email' => $employee->email,
                'joining_date' => $employee->joining_date,
                'status' => $employee->status,
                'salary' => round((float) $employee->salary, 2),
                'salary_type' => $employee->salary_type ?? 'fixed',
                'commission_rate' => round((float) ($employee->commission_rate ?? 0), 2),
                'mandatory_fridays_per_month' => (int) ($employee->mandatory_fridays_per_month ?? 0),
                'salary_type_change_window' => EmployeeController::getSalaryTypeChangeWindow($now),
            ],
            'effective_config' => $effectiveConfig,
            'current_month' => $currentMonth,
            'selected_month' => $selectedMonth,
            'kpis' => [
                'salary_type' => $effectiveConfig['salary_type'],
                'mtd_salary' => $effectiveConfig['salary_type'] === 'commission'
                    ? $commissionEarned
                    : round((float) ($fixedEst['net_salary'] ?? 0), 2),
                'gross_sale' => $grossSale,
                'sales_return' => $salesReturn,
                'net_sale' => $netSale,
                'negative_net_sale_warning' => $netSale < 0,
                'earned_commission' => $commissionEarned,
                'total_collection' => $collectionSummary['total'],
                'efficiency_pct' => $efficiency['pct'],
                'efficiency_status' => $efficiency['status'],
                'is_excess_recovery' => $efficiency['is_excess_recovery'],
                'total_advance' => $totalAdvance,
                'current_balance' => $currentBalance,
                'mandatory_fridays' => $mandatoryFridays,
                'worked_fridays' => $attSummary['worked_fridays'],
                'attendance_rate' => $attendanceRate,
                'attendance_status' => $attendanceStatus,
                'evaluated_days' => $evaluatedDays,
                'effective_present_days' => $effectivePresentDays,
                'friday_compliance_met' => $fridayComplianceMet,
                'performance_basis' => $effectiveConfig['salary_type'] === 'commission' ? 'sale_and_collection' : 'attendance',
            ],
            'memo_archive' => $memoArchive,
            'attendance' => [
                'summary' => $attSummary,
                'mandatory_fridays' => (int) ($effectiveConfig['mandatory_fridays'] ?? 0),
                'records' => $attendanceRows->map(fn ($a) => [
                    'date' => Carbon::parse($a->attendance_date)->toDateString(),
                    'is_friday' => Carbon::parse($a->attendance_date)->isFriday(),
                    'status' => $a->status,
                    'daily_rate' => round((float) $a->daily_rate, 2),
                    'earned_amount' => round((float) $a->earned_amount, 2),
                    'note' => $a->note,
                ])->values(),
            ],
            'sales_and_collection' => [
                'gross_sale' => $grossSale,
                'sales_return' => $salesReturn,
                'net_sale' => $netSale,
                'earned_commission' => $commissionEarned,
                'collection_summary' => $collectionSummary,
                'efficiency_pct' => $efficiency['pct'],
                'efficiency_status' => $efficiency['status'],
                'is_excess_recovery' => $efficiency['is_excess_recovery'],
                'sale_and_return_history' => $saleAndReturnHistory,
                'collection_history' => $collectionRows,
            ],
            'history_and_adjustments' => [
                'salary_histories' => $histories,
                'commission_adjustments' => $adjustments,
            ],
        ]);
    }

    public function leaderboard(Request $request)
    {
        $tz = config('app.timezone', 'Asia/Dhaka');
        $month = $request->input('month');
        if (!$month || !preg_match('/^\d{4}-\d{2}$/', $month)) {
            $month = Carbon::now($tz)->format('Y-m');
        }

        $start = Carbon::createFromFormat('Y-m', $month, $tz)->startOfMonth()->toDateString();
        $end = Carbon::createFromFormat('Y-m', $month, $tz)->endOfMonth()->toDateString();

        $empQuery = Employee::with('depot:id,name')->where('salary_type', 'commission');
        $this->filterByDepot($empQuery);

        if ($this->isSuperAdminUser() && $request->filled('depot_id') && $request->depot_id !== 'all') {
            $this->validateDepotAccess((int) $request->depot_id);
            $empQuery->where('depot_id', (int) $request->depot_id);
        }

        $employees = $empQuery->orderBy('name')->get();
        if ($employees->isEmpty()) {
            return response()->json(['month' => $month, 'rows' => []]);
        }

        $empIds = $employees->pluck('id')->all();

        // Batch GROUP BY queries (zero N+1)
        $grossByEmp = Sale::whereIn('sales_by_employee_id', $empIds)
            ->whereBetween('date', [$start, $end])
            ->selectRaw('sales_by_employee_id as emp_id, SUM(total_amount) as gross')
            ->groupBy('sales_by_employee_id')
            ->pluck('gross', 'emp_id');

        $returnByEmp = \App\Models\SalesReturnItem::join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')
            ->join('sales_items', 'sales_items.id', '=', 'sales_return_items.sale_item_id')
            ->join('sales', 'sales.id', '=', 'sales_items.sale_id')
            ->whereBetween('sales_returns.date', [$start, $end])
            ->whereIn('sales.sales_by_employee_id', $empIds)
            ->selectRaw('sales.sales_by_employee_id as emp_id, SUM(sales_return_items.total_price) as ret')
            ->groupBy('sales.sales_by_employee_id')
            ->pluck('ret', 'emp_id');

        $collectionRows = CustomerLedger::whereIn('collected_by_employee_id', $empIds)
            ->where('type', 'Payment')
            ->whereBetween('date', [$start, $end])
            ->selectRaw("collected_by_employee_id as emp_id, COALESCE(NULLIF(collection_method, ''), 'unspecified') as method, SUM(credit) as total")
            ->groupByRaw("collected_by_employee_id, COALESCE(NULLIF(collection_method, ''), 'unspecified')")
            ->get();

        $mixByEmp = [];
        foreach ($collectionRows as $r) {
            $eid = (int) $r->emp_id;
            if (!isset($mixByEmp[$eid])) {
                $mixByEmp[$eid] = ['cash' => 0.0, 'mobile_bank' => 0.0, 'corporate_bank' => 0.0, 'unspecified' => 0.0];
            }
            $m = array_key_exists($r->method, $mixByEmp[$eid]) ? $r->method : 'unspecified';
            $mixByEmp[$eid][$m] = round((float) $r->total, 2);
        }

        $rows = $employees->map(function ($emp) use ($grossByEmp, $returnByEmp, $mixByEmp) {
            $eid = (int) $emp->id;
            $gross = round((float) ($grossByEmp[$eid] ?? 0), 2);
            $ret = round((float) ($returnByEmp[$eid] ?? 0), 2);
            $net = round($gross - $ret, 2);
            $rate = round((float) ($emp->commission_rate ?? 0), 2);
            $earned = max(0.0, round($net * ($rate / 100), 2));

            $mix = $mixByEmp[$eid] ?? ['cash' => 0.0, 'mobile_bank' => 0.0, 'corporate_bank' => 0.0, 'unspecified' => 0.0];
            $totalCol = round(array_sum($mix), 2);
            $eff = EmployeePayrollCalculator::calculateEfficiency($totalCol, $net);

            return [
                'employee_id' => $eid,
                'name' => $emp->name,
                'designation' => $emp->designation,
                'depot_name' => $emp->depot?->name,
                'status' => $emp->status,
                'commission_rate' => $rate,
                'gross_sale' => $gross,
                'sales_return' => $ret,
                'net_sale' => $net,
                'earned_commission' => $earned,
                'total_collection' => $totalCol,
                'payment_mix' => $mix,
                'efficiency_pct' => $eff['pct'],
                'efficiency_status' => $eff['status'],
                'is_excess_recovery' => $eff['is_excess_recovery'],
            ];
        })->sortByDesc('net_sale')->values()->map(function ($row, $idx) {
            $row['rank'] = $idx + 1;
            return $row;
        });

        return response()->json([
            'month' => $month,
            'start_date' => $start,
            'end_date' => $end,
            'rows' => $rows,
        ]);
    }

    private function resolveArchiveStartMonth(Employee $employee, int $depotId, int $empId, string $fallbackMonth): string
    {
        if (!empty($employee->joining_date)) {
            return Carbon::parse($employee->joining_date)->format('Y-m');
        }
        $firstPayment = EmployeePayment::where('depot_id', $depotId)->where('employee_id', $empId)->min('month');
        if ($firstPayment && preg_match('/^\d{4}-\d{2}$/', $firstPayment)) {
            return $firstPayment;
        }
        return $fallbackMonth;
    }
}
