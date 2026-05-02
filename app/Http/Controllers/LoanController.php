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


        $query = Loan::with(['depot', 'ledgers']);

        if ($roleName !== 'super-admin' && $roleId != 1) {
            $query->where('depot_id', $user->depot_id);
        }

        $loans = $query->latest()->get()->map(function ($loan) {

            $totalPayable = $loan->ledgers->whereNull('payment_id')->sum('debit');
            $totalPaid = $loan->ledgers->whereNotNull('payment_id')->sum('credit');

            $loan->total_payable_computed = $totalPayable;
            $loan->total_paid_amount = $totalPaid;
            $loan->current_balance_due = $totalPayable - $totalPaid;

            return $loan;
        });

        return response()->json($loans);
    }



    public function loanStore(Request $request)
    {
        $request->validate([
            'depot_id' => 'required|exists:depots,id',
            'lender_name' => 'required|string|max:255',
            'principal_amount' => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'interest_type' => 'required|in:flat,reducing',
            'loan_duration_value' => 'nullable',
            'loan_duration_unit' => 'required|in:days,months,years',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
        ]);

        try {
            DB::beginTransaction();

            $datePart = date('dmy');
            $serialCount = Loan::whereDate('created_at', today())->count() + 1;
            $referenceNo = $datePart . str_pad($serialCount, 6, '0', STR_PAD_LEFT);

            $years = match ($request->loan_duration_unit) {
                'years'  => (float)$request->loan_duration_value,
                'months' => (float)$request->loan_duration_value / 12,
                'days'   => (float)$request->loan_duration_value / 365,
            };

            $principal = (float)$request->principal_amount;
            $interest = ($principal * (float)$request->annual_interest_rate * $years) / 100;
            $totalPayable = $principal + $interest;

            $loan = new Loan();
            $loan->fill($request->all());
            $loan->status = $request->status ?: 'active';
            $loan->save();

            LoanLedger::create([
                'loan_id'      => $loan->id,
                'depot_id'     => $request->depot_id,
                'reference_no' => $referenceNo,
                'date'         => $request->start_date,
                'debit'        => $totalPayable,
                'credit'       => 0,
            ]);

            DB::commit();
            return response()->json(['status' => 'success', 'message' => 'Loan recorded successfully']);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    public function loanUpdate(Request $request, $id)
    {
        $loan = Loan::findOrFail($id);

        $request->validate([
            'depot_id' => 'required|exists:depots,id',
            'lender_name' => 'required|string|max:255',
            'principal_amount' => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'start_date' => 'required|date',
        ]);

        try {
            DB::beginTransaction();

            $loan->update($request->all());

            $years = match ($request->loan_duration_unit) {
                'years'  => (float)$request->loan_duration_value,
                'months' => (float)$request->loan_duration_value / 12,
                'days'   => (float)$request->loan_duration_value / 365,
            };

            $principal = (float)$request->principal_amount;
            $interest = ($principal * (float)$request->annual_interest_rate * $years) / 100;
            $newTotal = $principal + $interest;

            LoanLedger::where('loan_id', $id)
                ->whereNull('payment_id')
                ->update([
                    'depot_id' => $request->depot_id,
                    'date'     => $request->start_date,
                    'debit'    => $newTotal,
                ]);

            DB::commit();
            return response()->json(['status' => 'success', 'message' => 'Loan updated successfully']);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    public function loanDestroy($id)
    {
        try {
            DB::beginTransaction();
            LoanLedger::where('loan_id', $id)->delete();
            Loan::findOrFail($id)->delete();
            DB::commit();
            return response()->json(['message' => 'Loan deleted successfully!']);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['status' => 'error', 'message' => 'Delete failed'], 500);
        }
    }

    public function loanShow($id)
    {
        return response()->json(Loan::findOrFail($id));
    }


    public function storePayment(Request $request)
    {
        $request->validate([
            'loan_id'        => 'required|exists:loans,id',
            'depot_id'       => 'required',
            'principal_paid' => 'required|numeric|min:0',
            'interest_paid'  => 'required|numeric|min:0',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|string',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($request) {
                $user = auth()->user();

                $loan = Loan::findOrFail($request->loan_id);
                $depotId = $loan->depot_id;

                $totalAmount = (float)$request->principal_paid + (float)$request->interest_paid;

                $payment = LoanPayment::create([
                    'loan_id'        => $request->loan_id,
                    'depot_id'       => $depotId,
                    'amount'         => $totalAmount,
                    'principal_paid' => $request->principal_paid,
                    'interest_paid'  => $request->interest_paid,
                    'paid_at'        => $request->paid_at,
                    'payment_method' => $request->payment_method,
                    'note'           => $request->note,
                ]);
                $datePart = date('dmy', strtotime($request->paid_at));
                $serialCount = LoanLedger::whereNotNull('payment_id')->count() + 1;
                $referenceNo = $datePart . str_pad($serialCount, 6, '0', STR_PAD_LEFT);

                while (LoanLedger::where('reference_no', $referenceNo)->exists()) {
                    $serialCount++;
                    $referenceNo = $datePart . str_pad($serialCount, 6, '0', STR_PAD_LEFT);
                }

                LoanLedger::create([
                    'loan_id'      => $payment->loan_id,
                    'depot_id'     => $payment->depot_id,
                    'payment_id'   => $payment->id,
                    'reference_no' => $referenceNo,
                    'date'         => $payment->paid_at,
                    'debit'        => 0,
                    'credit'       => $totalAmount,
                ]);

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment posted successfully',
                    'data'    => $payment
                ]);
            });
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }


    public function updatePayment(Request $request, $id)
    {

        $request->validate([
            'principal_paid' => 'required|numeric|min:0',
            'interest_paid'  => 'required|numeric|min:0',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|string',
            'note'           => 'nullable|string',
        ]);

        try {
            return DB::transaction(function () use ($request, $id) {

                $payment = LoanPayment::findOrFail($id);


                $totalAmount = (float)$request->principal_paid + (float)$request->interest_paid;


                $payment->update([
                    'amount'         => $totalAmount,
                    'principal_paid' => $request->principal_paid,
                    'interest_paid'  => $request->interest_paid,
                    'paid_at'        => $request->paid_at,
                    'payment_method' => $request->payment_method,
                    'note'           => $request->note,
                    'depot_id'       => $request->depot_id ?? $payment->depot_id,
                ]);


                $datePart = date('dmy', strtotime($payment->paid_at));
                $serialPart = str_pad($payment->id, 6, '0', STR_PAD_LEFT);
                $referenceNo = $datePart . $serialPart;


                LoanLedger::updateOrCreate(
                    ['payment_id' => $payment->id],
                    [
                        'loan_id'      => $payment->loan_id,
                        'depot_id'     => $payment->depot_id,
                        'reference_no' => $referenceNo,
                        'type'         => 'Payment',
                        'date'         => $payment->paid_at,
                        'debit'        => 0,
                        'credit'       => $totalAmount,
                    ]
                );

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment updated and ledger synchronized successfully',
                    'data'    => $payment
                ]);
            });
        } catch (\Exception $e) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Update failed: ' . $e->getMessage()
            ], 500);
        }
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
