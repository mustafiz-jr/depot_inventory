<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Support\PdfGenerator;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EmployeeAttendanceController extends Controller
{
    use DepotAccessTrait;

    /**
     * Load ALL active employees and their attendance for a given date.
     * GET /api/employee-attendance?date=YYYY-MM-DD&depot_id=...
     */
    public function index(Request $request)
    {
        $request->validate([
            'date'     => 'required|date',
            'depot_id' => 'nullable|exists:depots,id',
        ]);

        $user = auth()->user();
        $date = Carbon::parse($request->date)->toDateString();
        $carbonDate = Carbon::parse($date);
        $dayName = $carbonDate->format('l');
        $isFriday = $carbonDate->isFriday();

        $query = Employee::with('depot:id,name')
            ->where('status', 'active');

        $depotScopeId = null;
        if ($this->isSuperAdminUser($user)) {
            if ($request->filled('depot_id')) {
                $this->validateDepotAccess($request->depot_id);
                $depotScopeId = (int) $request->depot_id;
                $query->where('depot_id', $depotScopeId);
            }
        } else {
            $depotScopeId = (int) ($user?->depot_id ?? 0);
            $this->filterByDepot($query);
        }

        $employees = $query->orderBy('name', 'asc')->get();

        $attendances = EmployeeAttendance::whereIn('employee_id', $employees->pluck('id'))
            ->when($depotScopeId !== null, fn($q) => $q->where('depot_id', $depotScopeId))
            ->where('attendance_date', $date)
            ->get()
            ->keyBy('employee_id');

        $rows = $employees->map(function ($employee) use ($attendances) {
            $attendance = $attendances->get($employee->id);
            $dailyRate = round((float) $employee->salary / 30, 2);

            return [
                'employee_id'   => $employee->id,
                'depot_id'      => $employee->depot_id,
                'depot_name'    => $employee->depot?->name,
                'name'          => $employee->name,
                'designation'   => $employee->designation,
                'salary'        => (float) $employee->salary,
                'daily_rate'    => $attendance ? (float) $attendance->daily_rate : $dailyRate,
                'attendance_id' => $attendance?->id,
                'status'        => $attendance?->status,
                'earned_amount' => $attendance ? (float) $attendance->earned_amount : 0.0,
                'note'          => $attendance?->note ?? '',
            ];
        });

        return response()->json([
            'status'    => 'success',
            'date'      => $date,
            'day_name'  => $dayName,
            'is_friday' => $isFriday,
            'data'      => $rows,
        ]);
    }

    /**
     * Save or update bulk/single daily attendance records.
     * No immediate ledger entry — monthly salary is reconciled at month-end
     * against each employee's mandatory_fridays_per_month:
     *   worked_fridays > mandatory -> bonus per extra Friday (+basic/30)
     *   worked_fridays < mandatory -> deduction per missed Friday (-basic/30)
     *   other day absent -> -basic/30, half_day -> -basic/60
     * POST /api/employee-attendance-store
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'attendance_date'           => 'required|date',
            'attendances'               => 'required|array|min:1|max:500',
            'attendances.*.employee_id' => 'required|integer|exists:employees,id',
            'attendances.*.status'      => 'required|in:full_day,half_day,absent,leave',
            'attendances.*.note'        => 'nullable|string|max:255',
        ]);

        $attendanceDate = Carbon::parse($validated['attendance_date'])->toDateString();
        $carbonDate = Carbon::parse($attendanceDate);
        $formattedDate = $carbonDate->format('d M Y');
        $dayName = $carbonDate->format('l');
        $isFriday = $carbonDate->isFriday();

        $savedRecords = DB::transaction(function () use ($validated, $attendanceDate, $isFriday) {
            $results = [];

            foreach ($validated['attendances'] as $entry) {
                $employee = Employee::findOrFail($entry['employee_id']);
                $this->validateDepotAccess($employee->depot_id);
                if ($employee->status !== 'active') {
                    continue;
                }

                $status = $entry['status'];
                $note = $entry['note'] ?? null;
                $dailyRate = round((float) $employee->salary / 30, 2);

                // Friday: present = +bonus (dailyRate), half_day = +dailyRate/2, absent/leave = 0
                // Other days: full_day/leave = 0 impact, half_day = -dailyRate/2, absent = -dailyRate
                if ($isFriday) {
                    $impactAmount = match ($status) {
                        'full_day' => $dailyRate,
                        'half_day' => round($dailyRate / 2, 2),
                        default    => 0.0,
                    };
                } else {
                    $impactAmount = match ($status) {
                        'absent'   => -$dailyRate,
                        'half_day' => -round($dailyRate / 2, 2),
                        default    => 0.0,
                    };
                }

                $attendance = EmployeeAttendance::updateOrCreate(
                    [
                        'employee_id'     => $employee->id,
                        'attendance_date' => $attendanceDate,
                    ],
                    [
                        'depot_id'      => $employee->depot_id,
                        'status'        => $status,
                        'daily_rate'    => $dailyRate,
                        'earned_amount' => $impactAmount,
                        'ledger_id'     => null,
                        'note'          => $note,
                    ]
                );

                $results[] = $attendance;
            }

            return $results;
        });

        return response()->json([
            'status'      => 'success',
            'message'     => count($savedRecords) . " attendance record(s) saved for {$formattedDate} ({$dayName}).",
            'saved_count' => count($savedRecords),
            'data'        => $savedRecords,
        ]);
    }

    /**
     * Generate landscape PDF monthly attendance sheet (days 1-31) with P/A/H/L codes.
     * GET /api/employee-attendance-monthly-report?month=YYYY-MM&depot_id=...
     */
    public function monthlyReport(Request $request)
    {
        $request->validate([
            'month'    => 'required|date_format:Y-m',
            'depot_id' => 'nullable|exists:depots,id',
        ]);

        $user = auth()->user();
        $month = $request->month;
        $carbonMonth = Carbon::createFromFormat('Y-m', $month)->startOfMonth();
        $year = $carbonMonth->year;
        $monthNum = $carbonMonth->month;
        $daysInMonth = $carbonMonth->daysInMonth;
        $monthLabel = $carbonMonth->format('F Y');

        $depotId = null;
        $query = Employee::where('status', 'active');

        if ($this->isSuperAdminUser($user)) {
            if ($request->filled('depot_id')) {
                $this->validateDepotAccess($request->depot_id);
                $depotId = (int) $request->depot_id;
                $query->where('depot_id', $depotId);
            }
        } else {
            $depotId = (int) ($user?->depot_id ?? 0);
            $this->filterByDepot($query);
        }

        $depot = $depotId ? Depot::find($depotId) : null;
        $employees = $query->orderBy('name', 'asc')->get(['id', 'depot_id', 'name', 'designation']);

        $attendanceMap = [];
        if ($employees->isNotEmpty()) {
            $monthStart = $carbonMonth->copy()->startOfMonth()->toDateString();
            $monthEnd = $carbonMonth->copy()->endOfMonth()->toDateString();
            $records = EmployeeAttendance::whereIn('employee_id', $employees->pluck('id'))
                ->when($depotId !== null, fn($q) => $q->where('depot_id', $depotId))
                ->whereBetween('attendance_date', [$monthStart, $monthEnd])
                ->get(['employee_id', 'attendance_date', 'status']);

            foreach ($records as $record) {
                $day = (int) Carbon::parse($record->attendance_date)->day;
                $code = match ($record->status) {
                    'full_day' => 'P',
                    'absent'   => 'A',
                    'half_day' => 'H',
                    'leave'    => 'L',
                    default    => '',
                };
                $attendanceMap[$record->employee_id][$day] = $code;
            }
        }

        $fridayDays = [];
        for ($d = 1; $d <= 31; $d++) {
            if ($d <= $daysInMonth && Carbon::create($year, $monthNum, $d)->isFriday()) {
                $fridayDays[$d] = true;
            }
        }

        return PdfGenerator::stream(
            'pdf.employee_attendance_monthly_report',
            [
                'depot'         => $depot,
                'month'         => $month,
                'monthLabel'    => $monthLabel,
                'daysInMonth'   => $daysInMonth,
                'fridayDays'    => $fridayDays,
                'employees'     => $employees,
                'attendanceMap' => $attendanceMap,
            ],
            "employee_attendance_{$month}.pdf",
            'A4',
            'L',
            ['top' => 28, 'right' => 7, 'bottom' => 24, 'left' => 7, 'header' => 6, 'footer' => 6],
            $depot->name ?? 'Company',
            0.07
        );
    }
}
