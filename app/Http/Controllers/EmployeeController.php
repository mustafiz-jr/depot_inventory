<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
use App\Models\DailyTransactionFlow;
use App\Traits\ReferenceNumberGenerator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class EmployeeController extends Controller
{
    use ReferenceNumberGenerator;

    // employee crud section start
    public function index()
    {
        $user = auth()->user();

        if ($user->role_id === 1) {
            $employees = Employee::with('depot')->latest()->get();
        } else {
            $employees = Employee::where('depot_id', $user->depot_id)->latest()->get();
        }
        return response()->json($employees, 200);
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

        $employee = Employee::create($request->all());

        return response()->json([
            'message' => 'Personnel Onboarded Successfully',
            'data'    => $employee
        ], 201);
    }

    public function show($id)
    {
        $employee = Employee::find($id);

        if (!$employee) {
            return response()->json(['message' => 'Employee not found'], 404);
        }

        return response()->json($employee, 200);
    }


    public function update(Request $request, $id)
    {
        $employee = Employee::find($id);

        if (!$employee) {
            return response()->json(['message' => 'Employee record not found'], 404);
        }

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

        $employee->update($request->all());

        return response()->json([
            'message' => 'Core Record Updated Successfully',
            'data'    => $employee
        ], 200);
    }


    public function destroy($id)
    {
        $employee = Employee::find($id);

        if (!$employee) {
            return response()->json(['message' => 'Record already deleted or not found'], 404);
        }

        $employee->delete();

        return response()->json(['message' => 'Personnel Record Terminated'], 200);
    }
    // employee crud section end 




    // ledger handling section start 
    public function employeeListLedger(Request $request)
    {
        $user = auth()->user();
        $query = Employee::query();

        if ($user->role_id === 1) {
            $depotId = $request->query('depot_id');

            if (!$depotId) {
                return response()->json([]);
            }

            $query->where('depot_id', $depotId);
        } else {
            $query->where('depot_id', $user->depot_id);
        }

        $employees = $query->select('id', 'name', 'designation', 'email', 'phone', 'address', 'joining_date', 'salary', 'status')->latest()->get();
        return response()->json($employees);
    }

    public function salaryList(Request $request)
    {
        $salaries = EmployeePayment::with('employee')
            ->when($request->status, function ($q) use ($request) {
                return $q->where('status', $request->status);
            })->latest()->get();
        return response()->json($salaries);
    }

    public function showSalaryDetails($id)
    {
        $salary = \App\Models\EmployeePayment::with('employee')->findOrFail($id);
        return response()->json($salary);
    }

    public function getCurrentBalance($id)
    {
        $totals = \App\Models\EmployeeLedger::where('employee_id', $id)
            ->selectRaw('SUM(credit) - SUM(debit) as balance')
            ->first();

        return response()->json(['balance' => $totals->balance ?? 0]);
    }

    public function paySalary(Request $request)
    {
        $request->validate([
            'employee_id'  => 'required|exists:employees,id',
            'depot_id'     => 'required|exists:depots,id',
            'net_salary'   => 'required|numeric',
            'month'        => 'required',
            'payment_type' => 'required|in:salary pay,advance,bonus',
        ]);

        return DB::transaction(function () use ($request) {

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
                'payment_date' => $request->payment_date ?? now(),
                'note'         => $request->note,
            ]);

            if ($request->bonus > 0) {
                $bonusRef = $this->generatePattern3(new EmployeeLedger(), 'reference_no');
                EmployeeLedger::create([
                    'employee_id'  => $request->employee_id,
                    'depot_id'     => $request->depot_id,
                    'salary_id'    => $payment->id,
                    'reference_no' => $bonusRef,
                    'description'  => "Bonus credited for " . $request->month,
                    'debit'        => 0,
                    'credit'       => $request->bonus,
                    'date'         => $request->payment_date ?? now(),
                ]);
            }

            $salaryRef = $this->generatePattern3(new EmployeeLedger(), 'reference_no');
            EmployeeLedger::create([
                'employee_id'  => $request->employee_id,
                'depot_id'     => $request->depot_id,
                'salary_id'    => $payment->id,
                'reference_no' => $salaryRef,
                'description'  => "Salary payment ({$request->payment_type}) for " . $request->month,
                'debit'        => $request->net_salary,
                'credit'       => 0,
                'date'         => $request->payment_date ?? now(),
            ]);


            $noteText = "Salary payment ({$request->payment_type}) for {$request->month} - " . ($request->note ?: '');
            DailyTransactionFlow::updateOrCreate(
                [
                    'depot_id'     => $request->depot_id,
                    'category'     => 'employee_salary_payment',
                    'reference_no' => $salaryRef,
                ],
                [
                    'date'    => $request->payment_date ?? now(),
                    'type'    => 'expense',
                    'amount'  => $request->net_salary,
                    'note'    => "Salary payment ({$request->payment_type}) for " . $request->month,
                ]
            );

            return response()->json([
                'status' => 'success',
                'message' => 'Salary payment processed successfully',
                'reference_no' => $salaryRef,
            ]);
        });
    }

    public function updateSalary(Request $request, $id)
    {
        $salary = EmployeePayment::findOrFail($id);

        return DB::transaction(function () use ($salary, $request) {

            $salary->update([
                'month'        => $request->month,
                'base_salary'  => $request->base_salary,
                'bonus'        => $request->bonus ?? 0,
                'deduction'    => $request->deduction ?? 0,
                'net_salary'   => $request->net_salary,
                'status'       => $request->status,
                'payment_type' => $request->payment_type,
                'payment_date' => $request->payment_date,
                'note'         => $request->note,
            ]);

            // Delete old ledgers
            EmployeeLedger::where('salary_id', $salary->id)->delete();

            if ($request->bonus > 0) {
                $bonusRef = $this->generatePattern3(new EmployeeLedger(), 'reference_no');
                EmployeeLedger::create([
                    'employee_id'  => $salary->employee_id,
                    'depot_id'     => $salary->depot_id,
                    'salary_id'    => $salary->id,
                    'reference_no' => $bonusRef,
                    'description'  => "Bonus updated for " . $request->month,
                    'debit'        => 0,
                    'credit'       => $request->bonus,
                    'date'         => $request->payment_date ?? now(),
                ]);
            }

            $salaryRef = $this->generatePattern3(new EmployeeLedger(), 'reference_no');
            EmployeeLedger::create([
                'employee_id'  => $salary->employee_id,
                'depot_id'     => $salary->depot_id,
                'salary_id'    => $salary->id,
                'reference_no' => $salaryRef,
                'description'  => "Salary payment updated for " . $request->month,
                'debit'        => $request->net_salary,
                'credit'       => 0,
                'date'         => $request->payment_date ?? now(),
            ]);


            $noteText = "Salary payment ({$request->payment_type}) for {$request->month} - " . ($request->note ?: '');
            DailyTransactionFlow::updateOrCreate(
                [
                    'depot_id'     => $salary->depot_id,
                    'category'     => 'employee_salary_payment',
                    'reference_no' => $salaryRef,
                ],
                [
                    'date'    => $request->payment_date ?? now(),
                    'type'    => 'expense',
                    'amount'  => $request->net_salary,
                    'note'    => $noteText,
                ]
            );

            $oldLedger = EmployeeLedger::where('salary_id', $salary->id)->where('debit', '>', 0)->first();
            $oldRef = $oldLedger ? $oldLedger->reference_no : null;

            if ($oldRef) {
                DailyTransactionFlow::where('depot_id', $salary->depot_id)
                    ->where('category', 'employee_salary_payment')
                    ->where('reference_no', $oldRef)
                    ->delete();
            }


            $noteText = "Salary payment ({$request->payment_type}) for {$request->month} - " . ($request->note ?: '');
            DailyTransactionFlow::updateOrCreate(
                [
                    'depot_id'     => $salary->depot_id,
                    'category'     => 'employee_salary_payment',
                    'reference_no' => $salaryRef,
                ],
                [
                    'date'    => $request->payment_date ?? now(),
                    'type'    => 'expense',
                    'amount'  => $request->net_salary,
                    'note'    => $noteText,
                ]
            );

            return response()->json([
                'status' => 'success',
                'message' => 'Salary and Ledger records synchronized successfully.',
                'reference_no' => $salaryRef,
            ]);
        });
    }


    public function ledgerShow(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
        ]);

        $employee = Employee::findOrFail($request->employee_id);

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

            $ledger->date = $ledger->date;

            if ($ledger->salary) {
                $ledger->payment_type = $ledger->salary->payment_type;
                $ledger->note         = $ledger->salary->note;
                $ledger->base_salary  = $ledger->salary->base_salary;
                $ledger->bonus        = $ledger->salary->bonus;
                $ledger->deduction    = $ledger->salary->deduction;
            } else {
                $ledger->payment_type = null;
                $ledger->note         = null;
                $ledger->base_salary  = 0;
                $ledger->bonus        = 0;
                $ledger->deduction    = 0;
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

    public function destroyLedger($id)
    {
        return DB::transaction(function () use ($id) {
            $ledgerEntry = EmployeeLedger::findOrFail($id);

            // Delete daily transaction flow associated with this ledger
            DailyTransactionFlow::where('depot_id', $ledgerEntry->depot_id)
                ->where('category', 'employee_salary_payment')
                ->where('reference_no', $ledgerEntry->reference_no)
                ->delete();

            if ($ledgerEntry->salary_id) {
                EmployeePayment::where('id', $ledgerEntry->salary_id)->delete();
            }

            $ledgerEntry->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Transaction deleted successfully.'
            ]);
        });
    }
    // ledger handling section end 




    // salary generation section start
    public function generateSingleSalary(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
        ]);

        try {
            DB::beginTransaction();

            $employee = Employee::where('id', $request->employee_id)
                ->where('status', 'active')
                ->first();

            if (!$employee) {
                return response()->json(['status' => 'error', 'message' => 'Employee is not active!'], 403);
            }

            $currentMonth = now()->format('Y-m');

            $alreadyGenerated = EmployeePayment::where('employee_id', $employee->id)
                ->where('month', $currentMonth)
                ->where('payment_type', 'salary generated')
                ->exists();

            if ($alreadyGenerated) {
                return response()->json(['status' => 'error', 'message' => "Salary already generated for $currentMonth"], 422);
            }

            $payment = EmployeePayment::create([
                'employee_id'  => $employee->id,
                'depot_id'     => $employee->depot_id,
                'month'        => $currentMonth,
                'base_salary'  => $employee->salary,
                'bonus'        => 0,
                'deduction'    => 0,
                'net_salary'   => $employee->salary,
                'payment_type' => 'salary generated',
                'status'       => 'pending',
                'payment_date' => now(),
                'note'         => "Salary Generated for $currentMonth",
            ]);

            $referenceNo = $this->generatePattern3(new EmployeeLedger(), 'reference_no');

            EmployeeLedger::create([
                'employee_id'  => $employee->id,
                'depot_id'     => $employee->depot_id,
                'salary_id'    => $payment->id,
                'reference_no' => $referenceNo,
                'description'  => "Salary generated for $currentMonth",
                'debit'        => 0,
                'credit'       => $employee->salary,
                'date'         => now(),
            ]);

            DB::commit();
            return response()->json([
                'status' => 'success',
                'message' => "Salary generated $employee->salary for the month $currentMonth",
                'reference_no' => $referenceNo,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function generateAllSalary(Request $request)
    {
        try {
            DB::beginTransaction();

            $depotId = $request->input('depot_id');
            $currentMonth = now()->format('Y-m');

            $query = Employee::where('status', 'active');

            if ($depotId && $depotId !== 'all') {
                $query->where('depot_id', $depotId);
            }

            $employees = $query->get();

            if ($employees->isEmpty()) {
                return response()->json(['status' => 'error', 'message' => 'No active employees found for the selection!'], 404);
            }

            $generatedCount = 0;
            $referenceNos = [];

            foreach ($employees as $employee) {

                $alreadyGenerated = EmployeePayment::where('employee_id', $employee->id)
                    ->where('month', $currentMonth)
                    ->where('payment_type', 'salary generated')
                    ->exists();

                if ($alreadyGenerated) continue;

                $payment = EmployeePayment::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => $employee->depot_id,
                    'month'        => $currentMonth,
                    'base_salary'  => $employee->salary,
                    'bonus'        => 0,
                    'deduction'    => 0,
                    'net_salary'   => $employee->salary,
                    'payment_type' => 'salary generated',
                    'status'       => 'pending',
                    'payment_date' => now(),
                    'note'         => "Bulk Salary Generated for $currentMonth",
                ]);

                $referenceNo = $this->generatePattern3(new EmployeeLedger(), 'reference_no');

                EmployeeLedger::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => $employee->depot_id,
                    'salary_id'    => $payment->id,
                    'reference_no' => $referenceNo,
                    'description'  => "Bulk salary generated for $currentMonth",
                    'debit'        => 0,
                    'credit'       => $employee->salary,
                    'date'         => now(),
                ]);

                $referenceNos[] = $referenceNo;
                $generatedCount++;
            }

            DB::commit();
            return response()->json([
                'status' => 'success',
                'message' => "$generatedCount employees' salary generated successfully for $currentMonth.",
                'reference_nos' => $referenceNos,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }
    // salary generation section end
}
