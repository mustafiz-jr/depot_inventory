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
            'salary'       => 'required|numeric|min:0',
            'status'       => 'required|in:active,inactive',
            'phone'        => 'nullable|string|max:20',
            'email'        => 'nullable|email|max:255',
            'address'      => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $this->validateDepotAccess($request->depot_id);

        $employee = Employee::create($request->all());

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
            'salary'       => 'sometimes|required|numeric',
            'status'       => 'sometimes|required|in:active,inactive',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        if ($request->has('depot_id')) {
            $this->validateDepotAccess($request->depot_id);
        }

        $employee->update($request->all());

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

        if (auth()->user()->role_id == 1) {
            $depotId = $request->query('depot_id');
            if (!$depotId) {
                return response()->json([]);
            }
            $this->validateDepotAccess($depotId);
            $query->where('depot_id', $depotId);
        } else {
            $query->where('depot_id', auth()->user()->depot_id);
        }

        return response()->json($query->latest()->get());
    }

    public function getCurrentBalance($id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $totals = EmployeeLedger::where('employee_id', $id)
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
            'payment_type' => 'required|in:salary pay,advance,bonus,ta da,salary generated',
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
            ->where('date', '<', $request->start_date)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->value('balance') ?? 0;

        $ledgers = EmployeeLedger::with('salary')
            ->where('employee_id', $request->employee_id)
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
    private function calculateMonthlyAttendanceAdjustment(Employee $employee, string $month): array
    {
        $dailyRate = round((float) $employee->salary / 30, 2);
        $yearMonth = explode('-', $month);
        $attendances = EmployeeAttendance::where('employee_id', $employee->id)
            ->whereYear('attendance_date', (int) $yearMonth[0])
            ->whereMonth('attendance_date', (int) $yearMonth[1])
            ->get();

        $bonus = 0.0;
        $deduction = 0.0;

        foreach ($attendances as $att) {
            $isFriday = \Carbon\Carbon::parse($att->attendance_date)->isFriday();
            if ($isFriday) {
                if ($att->status === 'full_day') {
                    $bonus += $dailyRate;
                } elseif ($att->status === 'half_day') {
                    $bonus += round($dailyRate / 2, 2);
                }
            } else {
                if ($att->status === 'absent') {
                    $deduction += $dailyRate;
                } elseif ($att->status === 'half_day') {
                    $deduction += round($dailyRate / 2, 2);
                }
            }
        }

        $bonus = round($bonus, 2);
        $deduction = round($deduction, 2);
        $netSalary = max(0, round((float) $employee->salary + $bonus - $deduction, 2));

        return [
            'base_salary' => (float) $employee->salary,
            'bonus'       => $bonus,
            'deduction'   => $deduction,
            'net_salary'  => $netSalary,
        ];
    }

    public function generateSingleSalary(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'month'       => 'nullable|date_format:Y-m',
        ]);

        $employee = Employee::findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        if ($employee->status !== 'active') {
            return response()->json(['status' => 'error', 'message' => 'Employee is not active!'], 403);
        }

        $currentMonth = $request->input('month') ?: now()->format('Y-m');

        $alreadyGenerated = EmployeePayment::where('employee_id', $employee->id)
            ->where('month', $currentMonth)
            ->where('payment_type', 'salary generated')
            ->exists();

        if ($alreadyGenerated) {
            return response()->json(['status' => 'error', 'message' => "Salary already generated for $currentMonth"], 422);
        }

        $calc = $this->calculateMonthlyAttendanceAdjustment($employee, $currentMonth);

        return DB::transaction(function () use ($employee, $currentMonth, $calc) {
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
                'note'         => "Salary Generated for $currentMonth (Base: {$calc['base_salary']}, Bonus: {$calc['bonus']}, Deduction: {$calc['deduction']})",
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
                'description'  => "Salary generated for $currentMonth (Base: {$calc['base_salary']}, Friday Bonus: {$calc['bonus']}, Deduction: {$calc['deduction']})",
                'debit'        => 0,
                'credit'       => $calc['net_salary'],
                'date'         => now(),
            ]);

            return response()->json([
                'status'       => 'success',
                'message'      => "Salary generated {$calc['net_salary']} for $currentMonth",
                'reference_no' => $ref,
                'summary'      => $calc,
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
            'month' => 'nullable|date_format:Y-m',
        ]);

        $user = auth()->user();
        $depotId = $request->input('depot_id');

        $query = Employee::where('status', 'active');

        if ($user->role_id == 1) {
            if ($depotId && $depotId !== 'all') {
                $this->validateDepotAccess($depotId);
                $query->where('depot_id', $depotId);
            }
        } else {
            $query->where('depot_id', $user->depot_id);
        }

        $employees = $query->get();

        if ($employees->isEmpty()) {
            return response()->json(['status' => 'error', 'message' => 'No active employees found!'], 404);
        }

        $currentMonth = $request->input('month') ?: now()->format('Y-m');
        $generatedCount = 0;
        $referenceNos = [];

        return DB::transaction(function () use ($employees, $currentMonth, &$generatedCount, &$referenceNos) {
            foreach ($employees as $employee) {
                $alreadyGenerated = EmployeePayment::where('employee_id', $employee->id)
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
                    'note'         => "Bulk Salary Generated for $currentMonth (Base: {$calc['base_salary']}, Bonus: {$calc['bonus']}, Deduction: {$calc['deduction']})",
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

                $referenceNos[] = $ref;
                $generatedCount++;
            }

            return response()->json([
                'status'        => 'success',
                'message'       => "$generatedCount employees' salary generated successfully for $currentMonth.",
                'reference_nos' => $referenceNos,
            ]);
        });
    }
}
