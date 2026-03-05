<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeLedger;
use App\Models\EmployeeSalary;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class EmployeeController extends Controller
{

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
        $salaries = EmployeeSalary::with('employee')
            ->when($request->status, function ($q) use ($request) {
                return $q->where('status', $request->status);
            })->latest()->get();
        return response()->json($salaries);
    }

    public function showSalaryDetails($id)
    {
        $salary = \App\Models\EmployeeSalary::with('employee')->findOrFail($id);
        return response()->json($salary);
    }

    public function getCurrentBalance($id)
    {
        $balance = \App\Models\EmployeeLedger::where('employee_id', $id)
            ->latest('id')
            ->value('balance') ?? 0;

        return response()->json(['balance' => $balance]);
    }

    public function paySalary(Request $request)
    {
        $request->validate([
            'employee_id' => 'required',
            'depot_id' => 'required',
            'net_salary' => 'required|numeric',
            'month' => 'required',
        ]);

        return \Illuminate\Support\Facades\DB::transaction(function () use ($request) {

            $depotId = str_pad($request->depot_id, 2, '0', STR_PAD_LEFT);
            $empId = str_pad($request->employee_id, 2, '0', STR_PAD_LEFT);

            $lastSalary = \App\Models\EmployeeSalary::latest('id')->first();
            $nextSerial = $lastSalary ? ($lastSalary->id + 1) : 1;
            $serialNumber = str_pad($nextSerial, 8, '0', STR_PAD_LEFT);

            $referenceNo = $depotId . $empId . $serialNumber;
            // ------------------------------------------

            $salary = \App\Models\EmployeeSalary::create([
                'employee_id'  => $request->employee_id,
                'depot_id'     => $request->depot_id,
                'reference_no' => $referenceNo,
                'month'        => $request->month,
                'base_salary'  => $request->base_salary,
                'bonus'        => $request->bonus ?? 0,
                'deduction'    => $request->deduction ?? 0,
                'net_salary'   => $request->net_salary,
                'payment_type' => $request->payment_type,
                'status'       => $request->status,
                'payment_date' => $request->payment_date,
                'note'         => $request->note,
            ]);

            $lastBalance = \App\Models\EmployeeLedger::where('employee_id', $request->employee_id)
                ->latest('id')->value('balance') ?? 0;

            \App\Models\EmployeeLedger::create([
                'employee_id' => $request->employee_id,
                'depot_id'    => $request->depot_id,
                'salary_id'   => $salary->id,
                'description' => "Salary paid for " . $request->month,
                'debit'       => $request->net_salary,
                'credit'      => 0,
                'balance'     => $lastBalance - $request->net_salary,
                'date'        => $request->payment_date ?? now(),
            ]);


            $salary->update(['status' => 'paid']);

            return response()->json([
                'status' => 'success',
                'message' => 'Salary and Ledger created successfully',
                'reference_no' => $referenceNo
            ]);
        });
    }

    public function updateSalary(Request $request, $id)
    {
        $salary = \App\Models\EmployeeSalary::findOrFail($id);

        return \Illuminate\Support\Facades\DB::transaction(function () use ($salary, $request) {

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

            \App\Models\EmployeeLedger::where('salary_id', $salary->id)->delete();

            $lastBalance = \App\Models\EmployeeLedger::where('employee_id', $salary->employee_id)
                ->where('id', '<', $salary->id)
                ->latest('id')
                ->value('balance') ?? 0;

            \App\Models\EmployeeLedger::create([
                'employee_id' => $salary->employee_id,
                'depot_id'    => $salary->depot_id,
                'salary_id'   => $salary->id,
                'description' => "Salary updated for " . $request->month,
                'debit'       => $request->net_salary,
                'credit'      => 0,
                'balance'     => $lastBalance - $request->net_salary,
                'date'        => $request->payment_date ?? now(),
            ]);

            $this->recalculateLedgerBalance($salary->employee_id);

            return response()->json([
                'status' => 'success',
                'message' => 'Previous ledger removed, new entry created, and balances updated successfully.'
            ]);
        });
    }
    private function recalculateLedgerBalance($employee_id)
    {
        $ledgers = \App\Models\EmployeeLedger::where('employee_id', $employee_id)
            ->orderBy('date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $runningBalance = 0;
        foreach ($ledgers as $ledger) {
            $runningBalance = $runningBalance - $ledger->debit + $ledger->credit;
            $ledger->update(['balance' => $runningBalance]);
        }
    }

    public function ledgerShow(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'start_date'  => 'nullable|date',
            'end_date'    => 'nullable|date',
        ]);

        $employeeId = $request->employee_id;
        $fromDate = $request->start_date;
        $toDate = $request->end_date;

        $openingBalance = EmployeeLedger::where('employee_id', $employeeId)
            ->when($fromDate, function ($q) use ($fromDate) {
                return $q->where('date', '<', $fromDate);
            })
            ->selectRaw('SUM(credit) - SUM(debit) as balance')
            ->value('balance') ?? 0;

        $query = EmployeeLedger::with(['salary'])->where('employee_id', $employeeId);

        if ($fromDate && $toDate) {
            $query->whereBetween('date', [$fromDate, $toDate]);
        }

        $data = $query->orderBy('date', 'asc')->orderBy('id', 'asc')->get();

        return response()->json([
            'status' => 'success',
            'employee' => Employee::find($employeeId),
            'opening_balance' => (float)$openingBalance,
            'data' => $data
        ]);
    }

    public function destroyLedger($id)
    {
        return DB::transaction(function () use ($id) {
            $ledgerEntry = EmployeeLedger::findOrFail($id);
            $employeeId = $ledgerEntry->employee_id;

            if ($ledgerEntry->salary_id) {
                EmployeeSalary::where('id', $ledgerEntry->salary_id)->delete();
            }

            $ledgerEntry->delete();

            $this->recalculateEmployeeLedgerBalance($employeeId);

            return response()->json([
                'status' => 'success',
                'message' => 'Transaction deleted and balance updated.'
            ]);
        });
    }

    private function recalculateEmployeeLedgerBalance($employeeId)
    {
        $entries = EmployeeLedger::where('employee_id', $employeeId)
            ->orderBy('date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $runningBalance = 0;
        foreach ($entries as $entry) {
            $runningBalance = $runningBalance + $entry->credit - $entry->debit;
            $entry->update(['balance' => $runningBalance]);
        }
    }

    public function salaryInvoice($id)
    {
        $salary = EmployeeSalary::findOrFail($id);
        $employee = $salary->employee;

        return response()->json([
            'salary' => $salary,
            'employee' => $employee,
        ]);
    }
}
