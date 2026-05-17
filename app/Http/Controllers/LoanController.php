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

    // loan crud section start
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


            $totalPayable = $loan->ledgers->sum('debit');


            $totalPaid = $loan->ledgers->sum('credit');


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
    // loan crud section end 


    // loan ledger section start 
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





    public function ledgerShow(Request $request)
    {
        try {
            $request->validate([
                'loan_id'    => 'required|exists:loans,id',
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
            ]);

            $loan = Loan::with('depot')->findOrFail($request->loan_id);
            $user = auth()->user();

            if ($user->role_id == 1 && $request->has('depot_id') && !empty($request->depot_id)) {
                if ($loan->depot_id != $request->depot_id) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Loan does not belong to selected depot'
                    ], 403);
                }
            }

            $openingBalance = LoanLedger::where('loan_id', $request->loan_id)
                ->where('date', '<', $request->start_date)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->value('balance') ?? 0;

            $ledgers = LoanLedger::with('payment')
                ->where('loan_id', $request->loan_id)
                ->whereBetween('date', [$request->start_date, $request->end_date])
                ->orderBy('date', 'asc')
                ->orderBy('id', 'asc')
                ->get();

            $ledgerData = $ledgers->map(function ($ledger) {
                $ledger->date = $ledger->date;

                if ($ledger->payment) {
                    $ledger->payment_method = $ledger->payment->payment_method;
                    $ledger->note           = $ledger->payment->note;
                    $ledger->principal_paid = $ledger->payment->principal_paid;
                    $ledger->interest_paid  = $ledger->payment->interest_paid;
                } else {
                    $ledger->payment_method = null;
                    $ledger->note           = null;
                    $ledger->principal_paid = 0;
                    $ledger->interest_paid  = 0;
                }
                return $ledger;
            });

            return response()->json([
                'status'          => 'success',
                'opening_balance' => (float) $openingBalance,
                'ledger_data'     => $ledgerData,
                'meta'            => [
                    'loan' => $loan->only(['id', 'lender_name', 'lender_email', 'annual_interest_rate', 'loan_duration_value', 'loan_duration_unit', 'note', 'lender_type', 'principal_amount', 'start_date', 'end_date']),
                    'period' => $request->start_date . ' to ' . $request->end_date
                ]
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            \Log::error('Loan Ledger Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Server error: ' . $e->getMessage()
            ], 500);
        }
    }


    public function showPaymentDetails($id)
    {
        return response()->json(LoanPayment::with('loan')->findOrFail($id));
    }



    public function generatePrivateInvestorLoanInterest($loanId)
    {
        $loan = Loan::findOrFail($loanId);

        if ($loan->lender_type !== 'private_investor' || $loan->status !== 'active') {
            return response()->json(['message' => 'Interest generation only allowed for active private investors'], 400);
        }


        $monthlyRatePercent = $loan->annual_interest_rate / 12;
        $interestAmount = ($loan->principal_amount * $monthlyRatePercent) / 100;


        $datePart = now()->format('dmy');
        $serialCount = LoanLedger::count() + 1;
        $referenceNo = $datePart . str_pad($serialCount, 6, '0', STR_PAD_LEFT);

        return \DB::transaction(function () use ($loan, $interestAmount, $monthlyRatePercent, $referenceNo) {


            $payment = \App\Models\LoanPayment::create([
                'loan_id'        => $loan->id,
                'depot_id'       => $loan->depot_id,
                'amount'         => $interestAmount,
                'principal_paid' => 0,
                'interest_paid'  => 0,
                'paid_at'        => now()->toDateString(),
                'payment_method' => 'interest_increase',
                'note'           => "Generated monthly interest at " . number_format($monthlyRatePercent, 2) . "%",
            ]);


            $ledger = \App\Models\LoanLedger::create([
                'loan_id'      => $loan->id,
                'depot_id'     => $loan->depot_id,
                'payment_id'   => $payment->id,
                'reference_no' => $referenceNo,
                'date'         => now()->toDateString(),
                'debit'        => $interestAmount,
                'credit'       => 0,
            ]);

            return response()->json([
                'message' => 'Interest generated, Payment and Ledger updated successfully',
                'interest_amount' => $interestAmount,
                'payment_id' => $payment->id,
                'ledger_id' => $ledger->id
            ]);
        });
    }


    public function generateAllPrivateInvestorLoanInterest(Request $request)
    {

        $depotId = $request->input('depot_id');

        $query = Loan::where('lender_type', 'private_investor')
            ->where('status', 'active');


        if ($depotId && $depotId !== 'all') {
            $query->where('depot_id', $depotId);
        }

        $loans = $query->get();

        if ($loans->isEmpty()) {
            return response()->json(['message' => 'No active private investor loans found for the selection'], 404);
        }

        return \DB::transaction(function () use ($loans) {
            $generatedCount = 0;
            $totalInterestAmount = 0;
            $currentSerial = \App\Models\LoanLedger::count();

            foreach ($loans as $loan) {
                $monthlyRatePercent = $loan->annual_interest_rate / 12;
                $interestAmount = ($loan->principal_amount * $monthlyRatePercent) / 100;

                $currentSerial++;
                $datePart = now()->format('dmy');
                $referenceNo = $datePart . str_pad($currentSerial, 6, '0', STR_PAD_LEFT);

                $payment = \App\Models\LoanPayment::create([
                    'loan_id'        => $loan->id,
                    'depot_id'       => $loan->depot_id,
                    'amount'         => $interestAmount,
                    'principal_paid' => 0,
                    'interest_paid'  => 0,
                    'paid_at'        => now()->toDateString(),
                    'payment_method' => 'interest_increase',
                    'note'           => "Bulk generated interest (" . number_format($monthlyRatePercent, 2) . "%)",
                ]);

                \App\Models\LoanLedger::create([
                    'loan_id'      => $loan->id,
                    'depot_id'     => $loan->depot_id,
                    'payment_id'   => $payment->id,
                    'reference_no' => $referenceNo,
                    'date'         => now()->toDateString(),
                    'debit'        => $interestAmount,
                    'credit'       => 0,
                ]);

                $generatedCount++;
                $totalInterestAmount += $interestAmount;
            }

            return response()->json([
                'message' => "Interest generated for $generatedCount loans.",
                'total_interest_added' => $totalInterestAmount
            ]);
        });
    }
}
