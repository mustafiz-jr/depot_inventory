<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LoanController extends Controller
{

    public function loanList()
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


    public function loanStore(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ($user->role === 'super-admin' || $user->role_id == 1);

        $request->validate([
            'lender_name'          => 'required|string|max:255',
            'principal_amount'     => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'interest_type'        => 'required|in:flat,reducing',
            'loan_duration_value'  => 'required|integer|min:1',
            'loan_duration_unit'   => 'required|in:days,months,years',
            'repayment_schedule'   => 'required|in:daily,weekly,monthly,one_time',
            'disbursement_date'    => 'required|date',
            'depot_id'             => $isSuperAdmin ? 'required|exists:depots,id' : 'nullable',
        ]);

        try {
            DB::beginTransaction();

            $principal = (float)$request->principal_amount;
            $rate = (float)$request->annual_interest_rate;
            $durationValue = (int)$request->loan_duration_value;

            $years = $request->loan_duration_unit === 'years' ? $durationValue : ($request->loan_duration_unit === 'months' ? $durationValue / 12 : $durationValue / 365);

            $interest = ($principal * $rate * $years) / 100;
            $totalPayable = $principal + $interest;

            $loan = new Loan();
            $loan->depot_id = $isSuperAdmin ? $request->depot_id : $user->depot_id;
            $loan->loan_reference_no = 'LOAN-' . strtoupper(uniqid());
            $loan->lender_name = $request->lender_name;
            $loan->lender_email = $request->lender_email;
            $loan->principal_amount = $principal;
            $loan->annual_interest_rate = $rate;
            $loan->interest_type = $request->interest_type;
            $loan->total_amount_payable = $totalPayable;
            $loan->current_balance_due = $totalPayable;
            $loan->loan_duration_value = $durationValue;
            $loan->loan_duration_unit = $request->loan_duration_unit;
            $loan->repayment_schedule = $request->repayment_schedule;
            $loan->disbursement_date = $request->disbursement_date;
            $loan->internal_note = $request->internal_note;
            $loan->loan_status = 'running';
            $loan->save();

            LoanLedger::create([
                'loan_id'  => $loan->id,
                'depot_id' => $loan->depot_id,
                'type'     => 'disbursement',
                'date'     => $request->disbursement_date,
                'debit'    => $totalPayable,
                'credit'   => 0,
                'balance'  => $totalPayable
            ]);

            DB::commit();
            return response()->json(['status' => 'success', 'message' => 'Loan recorded successfully']);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function loanShow($id)
    {
        return response()->json(Loan::findOrFail($id));
    }


    public function loanUpdate(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);
        $user = auth()->user();

        $request->validate([
            'lender_name'          => 'required|string|max:255',
            'principal_amount'     => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'loan_duration_value'  => 'required|integer|min:1',
            'loan_duration_unit'   => 'required|in:days,months,years',
            'repayment_schedule'   => 'required|in:daily,weekly,monthly,one_time',
            'disbursement_date'    => 'required|date',
        ]);

        $calculations = $this->calculateLoanAmounts($request);

        $loan->update([
            'lender_name'          => $request->lender_name,
            'lender_email'         => $request->lender_email,
            'principal_amount'     => $request->principal_amount,
            'annual_interest_rate' => $request->annual_interest_rate,
            'loan_duration_value'  => $request->loan_duration_value,
            'loan_duration_unit'   => $request->loan_duration_unit,
            'repayment_schedule'   => $request->repayment_schedule,
            'installment_value'    => $calculations['installment_value'],
            'disbursement_date'    => $request->disbursement_date,
            'total_amount_payable' => $calculations['total_payable'],
            'current_balance_due'  => $calculations['total_payable'] - $loan->total_paid_amount,
        ]);

        $this->syncLoanAndLedger($loan->id);

        return response()->json(['status' => 'success', 'message' => 'Loan updated and ledger synced', 'data' => $loan]);
    }


    public function loanDestroy($id)
    {
        Loan::findOrFail($id)->delete();
        return response()->json(['message' => 'Loan deleted successfully!']);
    }

    public function storePayment(Request $request)
    {
        $request->validate([
            'loan_id'        => 'required|exists:loans,id',
            'amount'         => 'required|numeric|min:0.01',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|string',
        ]);

        return DB::transaction(function () use ($request) {
            $loan = Loan::lockForUpdate()->findOrFail($request->loan_id);

            $payment = LoanPayment::create([
                'loan_id'        => $loan->id,
                'depot_id'       => $loan->depot_id,
                'amount'         => $request->amount,
                'principal_paid' => $request->principal_paid ?? $request->amount,
                'interest_paid'  => $request->interest_paid ?? 0,
                'paid_at'        => $request->paid_at,
                'payment_method' => $request->payment_method,
                'note'           => $request->note,
            ]);

            $this->syncLoanAndLedger($loan->id);

            return response()->json(['status' => 'success', 'message' => 'Payment posted successfully']);
        });
    }

    public function updatePayment(Request $request, $id)
    {
        $request->validate([
            'amount'  => 'required|numeric|min:0.01',
            'paid_at' => 'required|date',
        ]);

        return DB::transaction(function () use ($request, $id) {
            $payment = LoanPayment::findOrFail($id);
            $payment->update([
                'amount'         => $request->amount,
                'principal_paid' => $request->principal_paid ?? $request->amount,
                'interest_paid'  => $request->interest_paid ?? 0,
                'paid_at'        => $request->paid_at,
                'payment_method' => $request->payment_method,
                'note'           => $request->note,
            ]);

            $this->syncLoanAndLedger($payment->loan_id);

            return response()->json(['status' => 'success', 'message' => 'Payment updated and balances recalculated']);
        });
    }


    public function destroyPayment($id)
    {
        return DB::transaction(function () use ($id) {
            $payment = LoanPayment::findOrFail($id);
            $loanId = $payment->loan_id;

            $payment->delete();
            $this->syncLoanAndLedger($loanId);

            return response()->json(['message' => 'Payment deleted and balances restored']);
        });
    }

    private function syncLoanAndLedger($loanId)
    {
        $loan = Loan::lockForUpdate()->findOrFail($loanId);

        $totalPaid = LoanPayment::where('loan_id', $loanId)->sum('amount');

        $loan->total_paid_amount = $totalPaid;
        $loan->current_balance_due = max(0, $loan->total_amount_payable - $totalPaid);
        $loan->loan_status = ($loan->current_balance_due <= 0) ? 'completed' : 'running';
        $loan->save();

        LoanLedger::where('loan_id', $loanId)->where('type', '!=', 'disbursement')->delete();

        $disbursement = LoanLedger::where('loan_id', $loanId)->where('type', 'disbursement')->first();
        $runningBalance = $disbursement ? $disbursement->balance : $loan->total_amount_payable;

        $payments = LoanPayment::where('loan_id', $loanId)->orderBy('paid_at', 'asc')->orderBy('id', 'asc')->get();

        foreach ($payments as $pay) {
            $runningBalance -= $pay->amount;
            LoanLedger::create([
                'loan_id'    => $loan->id,
                'depot_id'   => $loan->depot_id,
                'payment_id' => $pay->id,
                'type'       => 'payment',
                'date'       => $pay->paid_at,
                'debit'      => 0,
                'credit'     => $pay->amount,
                'balance'    => $runningBalance,
            ]);
        }
    }


    private function calculateLoanAmounts($request)
    {
        $principal = (float)$request->principal_amount;
        $rate      = (float)$request->annual_interest_rate;
        $duration  = (int)$request->loan_duration_value;
        $unit      = $request->loan_duration_unit;
        $schedule  = $request->repayment_schedule;

        $timeInYears = $duration;
        if ($unit === 'months') $timeInYears = $duration / 12;
        elseif ($unit === 'days') $timeInYears = $duration / 365;

        $total_interest = ($principal * ($rate / 100) * $timeInYears);
        $total_payable  = $principal + $total_interest;

        $numberOfInstallments = 1;
        if ($schedule !== 'one_time') {
            $days = $duration;
            if ($unit === 'months') $days = $duration * 30;
            if ($unit === 'years') $days = $duration * 365;

            if ($schedule === 'daily') $numberOfInstallments = $days;
            elseif ($schedule === 'weekly') $numberOfInstallments = $days / 7;
            elseif ($schedule === 'monthly') $numberOfInstallments = $days / 30;
        }

        $numberOfInstallments = max(1, floor($numberOfInstallments));
        return [
            'total_payable' => round($total_payable, 2),
            'installment_value' => round($total_payable / $numberOfInstallments, 2)
        ];
    }


    public function ledgerShow(Request $request, $id)
    {
        $request->validate([
            'start_date' => 'nullable|date',
            'end_date'   => 'nullable|date',
        ]);

        $loanId = $id;
        $fromDate = $request->start_date;

        $openingBalance = LoanLedger::where('loan_id', $loanId)
            ->when($fromDate, function ($q) use ($fromDate) {
                return $q->where('date', '<', $fromDate);
            })
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->value('balance') ?? 0;

        $query = LoanLedger::with(['payment'])->where('loan_id', $loanId);

        if ($request->start_date && $request->end_date) {
            $query->whereBetween('date', [$request->start_date, $request->end_date]);
        }

        $data = $query->orderBy('date', 'asc')->orderBy('id', 'asc')->get();

        return response()->json([
            'status' => 'success',
            'loan' => Loan::with('depot')->find($loanId),
            'opening_balance' => (float)$openingBalance,
            'data' => $data
        ]);
    }


    public function currentLoanBalance($id)
    {
        $loan = Loan::select('current_balance_due', 'loan_reference_no')->findOrFail($id);
        return response()->json([
            'balance'           => $loan->current_balance_due,
            'loan_reference_no' => $loan->loan_reference_no
        ]);
    }


    public function showPaymentDetails($id)
    {
        return response()->json(LoanPayment::with('loan')->findOrFail($id));
    }
}
