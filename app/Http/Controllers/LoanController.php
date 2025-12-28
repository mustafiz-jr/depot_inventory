<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Loan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class LoanController extends Controller
{
    public function index()
    {
        $user = auth()->user();

        $roleName = strtolower(trim($user->role ?? ''));
        $roleId = $user->role_id;

        $query = Loan::with('depot');

        if ($roleName !== 'super-admin' && $roleId != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        return response()->json($query->latest()->get());
    }

    public function getDepots()
    {
        $depots = \App\Models\Depot::select('id', 'name')->get();
        return response()->json($depots);
    }

    public function show($id)
    {
        $loan = Loan::findOrFail($id);
        return response()->json($loan);
    }

    public function store(Request $request)
    {
        $user = auth()->user();

        $request->validate([
            'lender_name'          => 'required|string|max:255',
            'principal_amount'     => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'loan_duration_value'  => 'required|integer|min:1',
            'loan_duration_unit'   => 'required|in:days,months,years',
            'repayment_schedule'   => 'required|in:daily,weekly,monthly,quarterly,one_time',
            'disbursement_date'    => 'required|date',
        ]);

        // 1. Depot Logic
        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $depot_id = $isSuperAdmin ? $request->depot_id : $user->depot_id;

        if (!$depot_id) {
            return response()->json(['message' => 'Depot ID is required'], 422);
        }

        // 2. Auto Reference Number (Format: MM_YYYY_0001)
        $month = date('m');
        $year = date('Y');
        $lastLoan = Loan::whereYear('created_at', $year)->whereMonth('created_at', $month)->latest()->first();
        $serial = $lastLoan ? (int)substr($lastLoan->loan_reference_no, -4) + 1 : 1;
        $reference_no = $month . '_' . $year . '_' . str_pad($serial, 4, '0', STR_PAD_LEFT);

        // 3. Calculation
        $calculations = $this->calculateLoanAmounts($request);

        $loan = Loan::create([
            'loan_reference_no'    => $reference_no,
            'lender_name'          => $request->lender_name,
            'lender_email'         => $request->lender_email,
            'principal_amount'     => $request->principal_amount,
            'annual_interest_rate' => $request->annual_interest_rate,
            'loan_duration_value'  => $request->loan_duration_value,
            'loan_duration_unit'   => $request->loan_duration_unit,
            'repayment_schedule'   => $request->repayment_schedule,
            'disbursement_date'    => $request->disbursement_date,
            'loan_status'          => 'running',
            'total_amount_payable' => $calculations['total_payable'],
            'current_balance_due'  => $calculations['total_payable'],
            'internal_note'        => $request->internal_note,
            'depot_id'             => $depot_id,
        ]);

        return response()->json(['status' => 'success', 'data' => $loan], 201);
    }

    public function update(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $user = auth()->user();

        $request->validate([
            'lender_name'          => 'required|string|max:255',
            'principal_amount'     => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'loan_duration_value'  => 'required|integer|min:1',
            'loan_duration_unit'   => 'required|in:days,months,years',
            'repayment_schedule'   => 'required|in:daily,weekly,monthly,quarterly,one_time',
            'disbursement_date'    => 'required|date',
        ]);

        $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
        $depot_id = $isSuperAdmin ? ($request->depot_id ?? $loan->depot_id) : $user->depot_id;

        $calculations = $this->calculateLoanAmounts($request);

        $loan->update([
            'lender_name'          => $request->lender_name,
            'lender_email'         => $request->lender_email,
            'principal_amount'     => $request->principal_amount,
            'annual_interest_rate' => $request->annual_interest_rate,
            'loan_duration_value'  => $request->loan_duration_value,
            'loan_duration_unit'   => $request->loan_duration_unit,
            'repayment_schedule'   => $request->repayment_schedule,
            'disbursement_date'    => $request->disbursement_date,
            'loan_status'          => $request->loan_status ?? $loan->loan_status,
            'total_amount_payable' => $calculations['total_payable'],
            'current_balance_due'  => $calculations['total_payable'] - $loan->total_paid_amount,
            'internal_note'        => $request->internal_note,
            'depot_id'             => $depot_id,
        ]);

        return response()->json([
            'status'  => 'success',
            'message' => 'Loan updated successfully!',
            'data'    => $loan
        ]);
    }

    public function destroy($id)
    {
        $loan = Loan::findOrFail($id);
        $loan->delete();
        return response()->json(['message' => 'Loan deleted successfully!']);
    }


    private function calculateLoanAmounts($request)
    {
        $principal = (float)$request->principal_amount;
        $rate      = (float)$request->annual_interest_rate;
        $duration  = (int)$request->loan_duration_value;
        $unit      = $request->loan_duration_unit;

        $timeInYears = $duration;
        if ($unit === 'months') $timeInYears = $duration / 12;
        elseif ($unit === 'days') $timeInYears = $duration / 365;

        $total_interest = ($principal * ($rate / 100) * $timeInYears);
        $total_payable  = $principal + $total_interest;

        return [
            'total_payable' => round($total_payable, 2)
        ];
    }
}
