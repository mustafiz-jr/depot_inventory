<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class EmployeeController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }
    public function index()
    {
        $query = Employee::with('depot');
        $this->filterByDepot($query);
        return response()->json($query->latest()->get(), 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'depot_id'     => 'required|exists:depots,id',
            'name'         => 'required|string|max:255',
            'designation'  => 'required|string|max:100',
            'joining_date' => 'required|date',
            'salary'                      => 'required|numeric|min:0',
            'mandatory_fridays_per_month' => 'nullable|integer|min:0|max:5',
            'status'                      => 'required|in:active,inactive',
            'phone'        => 'nullable|string|max:20',
            'email'        => 'nullable|email|max:255',
            'address'      => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $this->validateDepotAccess($request->depot_id);

        $data = $request->all();
        $data['mandatory_fridays_per_month'] = isset($data['mandatory_fridays_per_month']) && $data['mandatory_fridays_per_month'] !== ''
            ? (int) $data['mandatory_fridays_per_month']
            : 0;

        $employee = Employee::create($data);

        return response()->json([
            'message' => 'Personnel Onboarded Successfully',
            'data'    => $employee
        ], 201);
    }

    public function show($id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);
        return response()->json($employee, 200);
    }

    public function update(Request $request, $id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $validator = Validator::make($request->all(), [
            'depot_id'     => 'sometimes|required|exists:depots,id',
            'name'         => 'sometimes|required|string|max:255',
            'designation'  => 'sometimes|required|string',
            'salary'                      => 'sometimes|required|numeric',
            'mandatory_fridays_per_month' => 'nullable|integer|min:0|max:5',
            'status'                      => 'sometimes|required|in:active,inactive',
            'email'                       => 'nullable|email|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        if ($request->has('depot_id')) {
            $this->validateDepotAccess($request->depot_id);
        }

        $data = $request->all();
        if (array_key_exists('mandatory_fridays_per_month', $data)) {
            $data['mandatory_fridays_per_month'] = ($data['mandatory_fridays_per_month'] !== null && $data['mandatory_fridays_per_month'] !== '')
                ? (int) $data['mandatory_fridays_per_month']
                : 0;
        }

        if (array_key_exists('email', $data)) {
            $trimmedEmail = is_string($data['email']) ? trim($data['email']) : $data['email'];
            $data['email'] = $trimmedEmail === '' ? null : $trimmedEmail;
        }

        $employee->update($data);

        return response()->json([
            'message' => 'Core Record Updated Successfully',
            'data'    => $employee
        ], 200);
    }


    public function destroy($id)
    {
        $user = auth()->user();
        $employee = Employee::findOrFail($id);

        $this->validateDepotAccess($employee->depot_id);

        if (!$this->isSuperAdmin($user) && $employee->depot_id != $user->depot_id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete employee from another depot.'
            ], 403);
        }

        try {
            $employee->delete();

            return response()->json([
                'success' => true,
                'message' => 'Personnel Record Terminated Successfully!'
            ], 200);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->getCode() == 23000 && str_contains($e->getMessage(), 'foreign key')) {
                $message = 'Unable to delete this employee. ' .
                    'The employee has existing records linked to sales, purchases, ' .
                    'payments, or other transactions in the system. ' .
                    'Please remove or reassign the related records before deleting this employee.';

                return response()->json([
                    'success' => false,
                    'message' => $message
                ], 409);
            }

            Log::error('Employee deletion error: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Something went wrong. Please try again later.'
            ], 500);
        }
    }

    // ==================== LEDGER ====================
    public function employeeListLedger(Request $request)
    {
        $query = Employee::query();

        if ($this->isSuperAdminUser()) {
            $depotId = $request->query('depot_id');
            if (!$depotId) {
                return response()->json([]);
            }
            $this->validateDepotAccess($depotId);
            $query->where('depot_id', (int) $depotId);
        } else {
            $this->filterByDepot($query);
        }

        return response()->json($query->latest()->get());
    }

    public function getCurrentBalance($id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $totals = EmployeeLedger::where('employee_id', $id)
            ->where('depot_id', $employee->depot_id)
            ->selectRaw('SUM(credit) - SUM(debit) as balance')
            ->first();

        return response()->json(['balance' => $totals->balance ?? 0]);
    }

    // ==================== SALARY PAYMENT ====================
    public function paySalary(Request $request)
    {
        $validated = $request->validate([
            'employee_id'  => 'required|exists:employees,id',
            'depot_id'     => 'required|exists:depots,id',
            'net_salary'   => 'required|numeric|min:0.01',
            'month'        => 'required',
            'payment_type' => 'required|in:salary pay,advance,bonus,ta da',
            'base_salary'  => 'required|numeric|min:0',
            'bonus'        => 'nullable|numeric',
            'deduction'    => 'nullable|numeric',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        $this->validateDepotAccess($request->depot_id);

        $employee = Employee::findOrFail($request->employee_id);
        if ($employee->depot_id != $request->depot_id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Employee does not belong to this depot.'
            ], 400);
        }

        return DB::transaction(function () use ($request, $employee) {
            $payment = EmployeePayment::create([
                'employee_id'  => $request->employee_id,
                'depot_id'     => $request->depot_id,
                'month'        => $request->month,
                'base_salary'  => $request->base_salary,
                'bonus'        => $request->bonus ?? 0,
                'deduction'    => $request->deduction ?? 0,
                'net_salary'   => $request->net_salary,
                'payment_type' => $request->payment_type,
                'status'       => 'paid',
                'payment_date' => $request->payment_date,
                'note'         => $request->note,
            ]);

            $salaryRef = $this->generateUniqueReference(
                $request->depot_id,
                new EmployeeLedger(),
                'reference_no',
                'ES'
            );

            EmployeeLedger::create([
                'employee_id'  => $request->employee_id,
                'depot_id'     => $request->depot_id,
                'salary_id'    => $payment->id,
                'reference_no' => $salaryRef,
                'description'  => "Salary payment ({$request->payment_type}) for {$request->month}",
                'debit'        => $request->net_salary,
                'credit'       => 0,
                'date'         => $request->payment_date,
            ]);

            if ($request->bonus > 0) {
                $bonusRef = $this->generateUniqueReference(
                    $request->depot_id,
                    new EmployeeLedger(),
                    'reference_no',
                    'EB'
                );

                EmployeeLedger::create([
                    'employee_id'  => $request->employee_id,
                    'depot_id'     => $request->depot_id,
                    'salary_id'    => $payment->id,
                    'reference_no' => $bonusRef,
                    'description'  => "Bonus credited for {$request->month}",
                    'debit'        => 0,
                    'credit'       => $request->bonus,
                    'date'         => $request->payment_date,
                ]);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Salary payment processed successfully',
                'reference_no' => $salaryRef,
            ]);
        });
    }

    // ==================== UPDATE SALARY ====================
    public function updateSalary(Request $request, $id)
    {
        $salary = EmployeePayment::findOrFail($id);
        $this->validateDepotAccess($salary->depot_id);

        $validated = $request->validate([
            'month'        => 'required',
            'base_salary'  => 'required|numeric|min:0',
            'bonus'        => 'nullable|numeric',
            'deduction'    => 'nullable|numeric',
            'net_salary'   => 'required|numeric|min:0',
            'status'       => 'required|in:pending,paid',
            'payment_type' => 'required|in:salary pay,advance,bonus,ta da,salary generated,ta da generated',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated, $salary) {
            $salary->update([
                'month'        => $validated['month'],
                'base_salary'  => $validated['base_salary'],
                'bonus'        => $validated['bonus'] ?? 0,
                'deduction'    => $validated['deduction'] ?? 0,
                'net_salary'   => $validated['net_salary'],
                'status'       => $validated['status'],
                'payment_type' => $validated['payment_type'],
                'payment_date' => $validated['payment_date'],
                'note'         => $validated['note'],
            ]);


            EmployeeLedger::where('salary_id', $salary->id)->delete();


            $newRef = $this->generateUniqueReference(
                $salary->depot_id,
                new EmployeeLedger(),
                'reference_no',
                'ES'
            );

            EmployeeLedger::create([
                'employee_id'  => $salary->employee_id,
                'depot_id'     => $salary->depot_id,
                'salary_id'    => $salary->id,
                'reference_no' => $newRef,
                'description'  => "Salary updated for {$validated['month']}",
                'debit'        => $validated['net_salary'],
                'credit'       => 0,
                'date'         => $validated['payment_date'],
            ]);

            if ($validated['bonus'] > 0) {
                $bonusRef = $this->generateUniqueReference(
                    $salary->depot_id,
                    new EmployeeLedger(),
                    'reference_no',
                    'EB'
                );

                EmployeeLedger::create([
                    'employee_id'  => $salary->employee_id,
                    'depot_id'     => $salary->depot_id,
                    'salary_id'    => $salary->id,
                    'reference_no' => $bonusRef,
                    'description'  => "Bonus updated for {$validated['month']}",
                    'debit'        => 0,
                    'credit'       => $validated['bonus'],
                    'date'         => $validated['payment_date'],
                ]);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Salary and Ledger records synchronized successfully.',
                'reference_no' => $newRef,
            ]);
        });
    }

    // ==================== LEDGER SHOW ====================
    public function ledgerShow(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
        ]);

        $employee = Employee::findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        $openingBalance = EmployeeLedger::where('employee_id', $request->employee_id)
            ->where('depot_id', $employee->depot_id)
            ->where('date', '<', $request->start_date)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->value('balance') ?? 0;

        $ledgers = EmployeeLedger::with('salary')
            ->where('employee_id', $request->employee_id)
            ->where('depot_id', $employee->depot_id)
            ->whereBetween('date', [$request->start_date, $request->end_date])
            ->orderBy('date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $ledgerData = $ledgers->map(function ($ledger) {
            if ($ledger->salary) {
                $ledger->payment_type = $ledger->salary->payment_type;
                $ledger->note         = $ledger->salary->note;
                $ledger->base_salary  = $ledger->salary->base_salary;
                $ledger->bonus        = $ledger->salary->bonus;
                $ledger->deduction    = $ledger->salary->deduction;
            }
            return $ledger;
        });

        return response()->json([
            'status'          => 'success',
            'opening_balance' => (float) $openingBalance,
            'ledger_data'     => $ledgerData,
            'meta'            => [
                'employee' => $employee->only(['id', 'name', 'salary', 'designation', 'phone', 'email', 'address', 'joining_date']),
                'period'   => $request->start_date . ' to ' . $request->end_date
            ]
        ]);
    }

    // ==================== DESTROY LEDGER ====================
    public function destroyLedger($id)
    {
        return DB::transaction(function () use ($id) {
            $ledgerEntry = EmployeeLedger::findOrFail($id);
            $this->validateDepotAccess($ledgerEntry->depot_id);

            if ($ledgerEntry->salary_id) {
                EmployeePayment::where('id', $ledgerEntry->salary_id)->delete();
            }

            EmployeeAttendance::where('ledger_id', $ledgerEntry->id)
                ->update(['ledger_id' => null]);

            $ledgerEntry->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Transaction deleted successfully.'
            ]);
        });
    }

    // ==================== SALARY GENERATION (Attendance-based, NO Cash Flow) ====================
    public function calculateMonthlyAttendanceAdjustment(Employee $employee, string $month): array
    {
        $dailyRate = round((float) $employee->salary / 30, 2);
        $mandatoryFridays = max(0, (int) ($employee->mandatory_fridays_per_month ?? 0));
        $yearMonth = explode('-', $month);

        $attendances = EmployeeAttendance::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->whereYear('attendance_date', (int) $yearMonth[0])
            ->whereMonth('attendance_date', (int) $yearMonth[1])
            ->get();

        $workedFridays = 0.0;
        $regularPresentDays = 0;
        $regularHalfDays = 0;
        $regularAbsentCount = 0;
        $regularAbsentDays = 0.0;
        $regularDeduction = 0.0;
        $fridayPresentDays = 0;
        $fridayHalfDays = 0;
        $fridayAbsentDays = 0;

        foreach ($attendances as $att) {
            $isFriday = \Carbon\Carbon::parse($att->attendance_date)->isFriday();
            if ($isFriday) {
                if ($att->status === 'full_day') {
                    $workedFridays += 1.0;
                    $fridayPresentDays++;
                } elseif ($att->status === 'half_day') {
                    $workedFridays += 0.5;
                    $fridayHalfDays++;
                } elseif ($att->status === 'absent') {
                    $fridayAbsentDays++;
                }
            } else {
                if ($att->status === 'full_day') {
                    $regularPresentDays++;
                } elseif ($att->status === 'absent') {
                    $regularDeduction += $dailyRate;
                    $regularAbsentDays += 1.0;
                    $regularAbsentCount++;
                } elseif ($att->status === 'half_day') {
                    $regularDeduction += round($dailyRate / 2, 2);
                    $regularAbsentDays += 0.5;
                    $regularHalfDays++;
                }
            }
        }

        $workedFridays = round($workedFridays, 2);
        $fridayDiff = round($workedFridays - $mandatoryFridays, 2);
        $fridayBonus = 0.0;
        $fridayDeduction = 0.0;

        if ($fridayDiff > 0) {
            $fridayBonus = round($fridayDiff * $dailyRate, 2);
        } elseif ($fridayDiff < 0) {
            $fridayDeduction = round(abs($fridayDiff) * $dailyRate, 2);
        }

        $regularDeduction = round($regularDeduction, 2);
        $bonus = $fridayBonus;
        $deduction = round($regularDeduction + $fridayDeduction, 2);
        $netSalary = max(0, round((float) $employee->salary + $bonus - $deduction, 2));

        return [
            'base_salary'          => round((float) $employee->salary, 2),
            'daily_rate'           => $dailyRate,
            'mandatory_fridays'    => $mandatoryFridays,
            'worked_fridays'       => $workedFridays,
            'friday_present_days'  => $fridayPresentDays,
            'friday_half_days'     => $fridayHalfDays,
            'friday_absent_days'   => $fridayAbsentDays,
            'friday_diff'          => $fridayDiff,
            'friday_bonus'         => $fridayBonus,
            'friday_deduction'     => $fridayDeduction,
            'regular_present_days' => $regularPresentDays,
            'regular_half_days'    => $regularHalfDays,
            'regular_absent_count' => $regularAbsentCount,
            'regular_absent_days'  => round($regularAbsentDays, 2),
            'regular_deduction'    => $regularDeduction,
            'bonus'                => $bonus,
            'deduction'            => $deduction,
            'net_salary'           => $netSalary,
        ];
    }

    /**
     * Build complete monthly summary (earned salary + TA/DA generated + payments/advances + balance).
     */
    public function buildMonthlySummary(Employee $employee, string $month): array
    {
        $calc = $this->calculateMonthlyAttendanceAdjustment($employee, $month);
        $yearMonth = explode('-', $month);
        $monthStart = \Carbon\Carbon::create((int) $yearMonth[0], (int) $yearMonth[1], 1)->startOfMonth()->toDateString();
        $monthEnd = \Carbon\Carbon::create((int) $yearMonth[0], (int) $yearMonth[1], 1)->endOfMonth()->toDateString();

        $generatedSalaryRecord = EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $month)
            ->where('payment_type', 'salary generated')
            ->first();

        $taDaGenerated = (float) EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $month)
            ->where('payment_type', 'ta da generated')
            ->sum('net_salary');

        $paymentRecords = EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $month)
            ->whereIn('payment_type', ['salary pay', 'advance', 'bonus', 'ta da'])
            ->orderBy('payment_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $totalSalaryPaid = (float) $paymentRecords->where('payment_type', 'salary pay')->sum('net_salary');
        $totalAdvancePaid = (float) $paymentRecords->where('payment_type', 'advance')->sum('net_salary');
        $totalBonusPaid = (float) $paymentRecords->where('payment_type', 'bonus')->sum('net_salary');
        $totalTaDaPaid = (float) $paymentRecords->where('payment_type', 'ta da')->sum('net_salary');
        $totalPaidThisMonth = round($totalSalaryPaid + $totalAdvancePaid + $totalBonusPaid + $totalTaDaPaid, 2);

        $openingBalance = (float) (EmployeeLedger::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('date', '<', $monthStart)
            ->selectRaw('COALESCE(SUM(credit), 0) - COALESCE(SUM(debit), 0) as balance')
            ->value('balance') ?? 0);

        $closingBalance = (float) (EmployeeLedger::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('date', '<=', $monthEnd)
            ->selectRaw('COALESCE(SUM(credit), 0) - COALESCE(SUM(debit), 0) as balance')
            ->value('balance') ?? 0);

        $effectiveEarnedSalary = $generatedSalaryRecord
            ? (float) $generatedSalaryRecord->net_salary
            : $calc['net_salary'];

        $totalPayableForMonth = round($effectiveEarnedSalary + $taDaGenerated, 2);
        $monthNetDifference = round($totalPayableForMonth - $totalPaidThisMonth, 2);

        return [
            'month'                   => $month,
            'employee'                => $employee->only(['id', 'depot_id', 'name', 'designation', 'salary', 'mandatory_fridays_per_month', 'phone', 'joining_date']),
            'is_salary_generated'     => (bool) $generatedSalaryRecord,
            'generated_salary_id'     => $generatedSalaryRecord?->id,
            'calculation'             => $calc,
            'effective_earned_salary' => round($effectiveEarnedSalary, 2),
            'ta_da_generated'         => round($taDaGenerated, 2),
            'total_payable_month'     => $totalPayableForMonth,
            'total_salary_paid'       => round($totalSalaryPaid, 2),
            'total_advance_paid'      => round($totalAdvancePaid, 2),
            'total_bonus_paid'        => round($totalBonusPaid, 2),
            'total_ta_da_paid'        => round($totalTaDaPaid, 2),
            'total_paid_month'        => $totalPaidThisMonth,
            'month_net_difference'    => $monthNetDifference,
            'opening_balance'         => round($openingBalance, 2),
            'closing_balance'         => round($closingBalance, 2),
            'closing_status'          => $closingBalance > 0 ? 'payable' : ($closingBalance < 0 ? 'advance' : 'settled'),
            'payments'                => $paymentRecords,
        ];
    }

    /**
     * GET /api/employee-monthly-summary?employee_id=...&month=YYYY-MM
     */
    public function monthlySummary(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'month'       => 'required|date_format:Y-m',
        ]);

        $employee = Employee::with('depot:id,name')->findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        return response()->json([
            'status' => 'success',
            'data'   => $this->buildMonthlySummary($employee, $request->month),
        ]);
    }

    /**
     * GET /api/employee-salary-memo?employee_id=...&month=YYYY-MM&lang=en|bn
     */
    public function salaryMemoPdf(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'month'       => 'required|date_format:Y-m',
        ]);

        $employee = Employee::with('depot')->findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        $summary = $this->buildMonthlySummary($employee, $request->month);
        $depot = $employee->depot;
        $safeMonth = preg_replace('/[^0-9\-]/', '', $request->month);

        return \App\Support\PdfGenerator::stream(
            'pdf.employee_salary_memo',
            [
                'depot'   => $depot,
                'summary' => $summary,
            ],
            "salary_memo_emp_{$employee->id}_{$safeMonth}.pdf",
            'A4',
            'P',
            ['top' => 28, 'right' => 11, 'bottom' => 24, 'left' => 11, 'header' => 6, 'footer' => 6],
            $depot->name ?? 'Company',
            0.07
        );
    }

    public function generateSingleSalary(Request $request)
    {
        $request->validate([
            'employee_id'  => 'required|exists:employees,id',
            'month'        => 'nullable|date_format:Y-m',
            'ta_da_amount' => 'nullable|numeric|min:0',
            'ta_da_note'   => 'nullable|string|max:255',
        ]);

        $employee = Employee::findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        if ($employee->status !== 'active') {
            return response()->json(['status' => 'error', 'message' => 'Employee is not active!'], 403);
        }

        $currentMonth = $request->input('month') ?: now()->format('Y-m');
        $taDaAmount = round((float) $request->input('ta_da_amount', 0), 2);
        $taDaNote = $request->input('ta_da_note');

        $alreadyGenerated = EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $currentMonth)
            ->where('payment_type', 'salary generated')
            ->exists();

        if ($alreadyGenerated) {
            return response()->json(['status' => 'error', 'message' => "Salary already generated for $currentMonth"], 422);
        }

        $calc = $this->calculateMonthlyAttendanceAdjustment($employee, $currentMonth);

        return DB::transaction(function () use ($employee, $currentMonth, $calc, $taDaAmount, $taDaNote) {
            $payment = EmployeePayment::create([
                'employee_id'  => $employee->id,
                'depot_id'     => $employee->depot_id,
                'month'        => $currentMonth,
                'base_salary'  => $calc['base_salary'],
                'bonus'        => $calc['bonus'],
                'deduction'    => $calc['deduction'],
                'net_salary'   => $calc['net_salary'],
                'payment_type' => 'salary generated',
                'status'       => 'pending',
                'payment_date' => now(),
                'note'         => "Salary Generated for $currentMonth (Base: {$calc['base_salary']}, Mandatory Fri: {$calc['mandatory_fridays']}, Worked Fri: {$calc['worked_fridays']}, Fri Bonus: {$calc['friday_bonus']}, Fri Ded: {$calc['friday_deduction']}, Regular Ded: {$calc['regular_deduction']})",
            ]);

            $ref = $this->generateUniqueReference(
                $employee->depot_id,
                new EmployeeLedger(),
                'reference_no',
                'ES'
            );

            EmployeeLedger::create([
                'employee_id'  => $employee->id,
                'depot_id'     => $employee->depot_id,
                'salary_id'    => $payment->id,
                'reference_no' => $ref,
                'description'  => "Salary generated for $currentMonth (Base: {$calc['base_salary']}, Friday Bonus: {$calc['friday_bonus']}, Deduction: {$calc['deduction']})",
                'debit'        => 0,
                'credit'       => $calc['net_salary'],
                'date'         => now(),
            ]);

            $taDaRef = null;
            if ($taDaAmount > 0) {
                $taDaPayment = EmployeePayment::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => $employee->depot_id,
                    'month'        => $currentMonth,
                    'base_salary'  => 0,
                    'bonus'        => 0,
                    'deduction'    => 0,
                    'net_salary'   => $taDaAmount,
                    'payment_type' => 'ta da generated',
                    'status'       => 'pending',
                    'payment_date' => now(),
                    'note'         => $taDaNote ?: "TA/DA generated for $currentMonth",
                ]);

                $taDaRef = $this->generateUniqueReference(
                    $employee->depot_id,
                    new EmployeeLedger(),
                    'reference_no',
                    'ET'
                );

                EmployeeLedger::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => $employee->depot_id,
                    'salary_id'    => $taDaPayment->id,
                    'reference_no' => $taDaRef,
                    'description'  => "TA/DA generated for $currentMonth" . ($taDaNote ? " ({$taDaNote})" : ''),
                    'debit'        => 0,
                    'credit'       => $taDaAmount,
                    'date'         => now(),
                ]);
            }

            $totalGenerated = round($calc['net_salary'] + $taDaAmount, 2);

            return response()->json([
                'status'          => 'success',
                'message'         => "Salary generated {$calc['net_salary']}" . ($taDaAmount > 0 ? " + TA/DA {$taDaAmount}" : '') . " for $currentMonth",
                'reference_no'    => $ref,
                'ta_da_reference' => $taDaRef,
                'ta_da_generated' => $taDaAmount,
                'total_generated' => $totalGenerated,
                'summary'         => $calc,
            ]);
        });
    }

    public function showSalaryDetails($id)
    {
        $salary = EmployeePayment::with('employee')->findOrFail($id);
        $this->validateDepotAccess($salary->depot_id);

        return response()->json($salary);
    }

    public function generateAllSalary(Request $request)
    {
        $request->validate([
            'month'       => 'nullable|date_format:Y-m',
            'ta_da_map'   => 'nullable|array',
            'ta_da_map.*' => 'nullable|numeric|min:0',
        ]);

        $user = auth()->user();
        $depotId = $request->input('depot_id');
        $taDaMap = $request->input('ta_da_map', []);

        $query = Employee::where('status', 'active');

        if ($this->isSuperAdminUser($user)) {
            if ($depotId && $depotId !== 'all') {
                $this->validateDepotAccess($depotId);
                $query->where('depot_id', (int) $depotId);
            }
        } else {
            $this->filterByDepot($query);
        }

        $employees = $query->get();

        if ($employees->isEmpty()) {
            return response()->json(['status' => 'error', 'message' => 'No active employees found!'], 404);
        }

        $currentMonth = $request->input('month') ?: now()->format('Y-m');
        $generatedCount = 0;
        $taDaCount = 0;
        $referenceNos = [];

        return DB::transaction(function () use ($employees, $currentMonth, $taDaMap, &$generatedCount, &$taDaCount, &$referenceNos) {
            foreach ($employees as $employee) {
                $alreadyGenerated = EmployeePayment::where('employee_id', $employee->id)
                    ->where('depot_id', $employee->depot_id)
                    ->where('month', $currentMonth)
                    ->where('payment_type', 'salary generated')
                    ->exists();

                if ($alreadyGenerated) continue;

                $calc = $this->calculateMonthlyAttendanceAdjustment($employee, $currentMonth);

                $payment = EmployeePayment::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => $employee->depot_id,
                    'month'        => $currentMonth,
                    'base_salary'  => $calc['base_salary'],
                    'bonus'        => $calc['bonus'],
                    'deduction'    => $calc['deduction'],
                    'net_salary'   => $calc['net_salary'],
                    'payment_type' => 'salary generated',
                    'status'       => 'pending',
                    'payment_date' => now(),
                    'note'         => "Bulk Salary Generated for $currentMonth (Base: {$calc['base_salary']}, Mandatory Fri: {$calc['mandatory_fridays']}, Worked Fri: {$calc['worked_fridays']}, Fri Bonus: {$calc['friday_bonus']}, Fri Ded: {$calc['friday_deduction']}, Regular Ded: {$calc['regular_deduction']})",
                ]);

                $ref = $this->generateUniqueReference(
                    $employee->depot_id,
                    new EmployeeLedger(),
                    'reference_no',
                    'ES'
                );

                EmployeeLedger::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => $employee->depot_id,
                    'salary_id'    => $payment->id,
                    'reference_no' => $ref,
                    'description'  => "Bulk salary generated for $currentMonth (Base: {$calc['base_salary']}, Friday Bonus: {$calc['bonus']}, Deduction: {$calc['deduction']})",
                    'debit'        => 0,
                    'credit'       => $calc['net_salary'],
                    'date'         => now(),
                ]);

                $taDaAmount = round((float) ($taDaMap[$employee->id] ?? 0), 2);
                if ($taDaAmount > 0) {
                    $taDaPayment = EmployeePayment::create([
                        'employee_id'  => $employee->id,
                        'depot_id'     => $employee->depot_id,
                        'month'        => $currentMonth,
                        'base_salary'  => 0,
                        'bonus'        => 0,
                        'deduction'    => 0,
                        'net_salary'   => $taDaAmount,
                        'payment_type' => 'ta da generated',
                        'status'       => 'pending',
                        'payment_date' => now(),
                        'note'         => "TA/DA generated (bulk) for $currentMonth",
                    ]);

                    $taDaRef = $this->generateUniqueReference(
                        $employee->depot_id,
                        new EmployeeLedger(),
                        'reference_no',
                        'ET'
                    );

                    EmployeeLedger::create([
                        'employee_id'  => $employee->id,
                        'depot_id'     => $employee->depot_id,
                        'salary_id'    => $taDaPayment->id,
                        'reference_no' => $taDaRef,
                        'description'  => "TA/DA generated for $currentMonth",
                        'debit'        => 0,
                        'credit'       => $taDaAmount,
                        'date'         => now(),
                    ]);

                    $taDaCount++;
                }

                $referenceNos[] = $ref;
                $generatedCount++;
            }

            return response()->json([
                'status'        => 'success',
                'message'       => "$generatedCount employees' salary generated" . ($taDaCount > 0 ? " (with TA/DA for $taDaCount)" : '') . " for $currentMonth.",
                'reference_nos' => $referenceNos,
            ]);
        });
    }
}
