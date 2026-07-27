<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
use App\Models\DailyTransactionFlow;
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class LoanController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    // ==================== LIST ====================
    public function loanList()
    {
        $user = auth()->user();
        $query = Loan::with(['depot', 'ledgers']);

        if ($user->role_id != 1) {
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

    // ==================== STORE ====================
    public function loanStore(Request $request)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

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

        $this->validateDepotAccess($request->depot_id);

        try {
            DB::beginTransaction();

            $years = match ($request->loan_duration_unit) {
                'years'  => (float)$request->loan_duration_value,
                'months' => (float)$request->loan_duration_value / 12,
                'days'   => (float)$request->loan_duration_value / 365,
            };

            $principal = (float)$request->principal_amount;
            $loanModel = new Loan();
            $interest = $loanModel->calculateInterest(
                $principal,
                (float)$request->annual_interest_rate,
                $years,
                $request->interest_type
            );
            $totalPayable = $principal + $interest;

            $loan = new Loan();
            $loan->fill($request->all());
            $loan->status = $request->status ?: 'active';
            $loan->save();

            // 🔑 Reference: L = Loan Creation
            $referenceNo = $this->generateUniqueReference(
                $request->depot_id,
                new LoanLedger(),
                'reference_no',
                'LP'
            );

            LoanLedger::create([
                'loan_id'      => $loan->id,
                'depot_id'     => $request->depot_id,
                'reference_no' => $referenceNo,
                'date'         => $request->start_date,
                'debit'        => $totalPayable,
                'credit'       => 0,
            ]);

            $noteText = 'Loan from ' . ($request->lender_name ?? 'Unknown Lender');
            DailyTransactionFlow::updateOrCreate(
                [
                    'depot_id'     => $request->depot_id,
                    'category'     => 'loan_creation',
                    'reference_no' => $referenceNo,
                ],
                [
                    'date'    => $request->start_date,
                    'type'    => 'income',
                    'amount'  => $principal,
                    'note'    => $noteText,
                ]
            );

            DB::commit();

            return response()->json([
                'status' => 'success',
                'message' => 'Loan recorded successfully',
                'reference_no' => $referenceNo,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Loan Store Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // ==================== UPDATE ====================
    public function loanUpdate(Request $request, $id)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        $request->validate([
            'depot_id' => 'required|exists:depots,id',
            'lender_name' => 'required|string|max:255',
            'principal_amount' => 'required|numeric|min:0',
            'annual_interest_rate' => 'required|numeric|min:0',
            'start_date' => 'required|date',
            'interest_type' => 'required|in:flat,reducing',
        ]);

        if ($request->depot_id != $loan->depot_id) {
            $this->validateDepotAccess($request->depot_id);
        }

        try {
            DB::beginTransaction();

            $loan->update($request->all());

            $years = match ($request->loan_duration_unit) {
                'years'  => (float)$request->loan_duration_value,
                'months' => (float)$request->loan_duration_value / 12,
                'days'   => (float)$request->loan_duration_value / 365,
            };

            $principal = (float)$request->principal_amount;
            $interest = $loan->calculateInterest(
                $principal,
                (float)$request->annual_interest_rate,
                $years,
                $request->interest_type
            );
            $newTotal = $principal + $interest;

            $ledger = LoanLedger::where('loan_id', $id)->whereNull('payment_id')->first();
            $oldDebit = $ledger ? $ledger->debit : 0;
            $oldRef = $ledger ? $ledger->reference_no : null;
            if ($ledger) {
                $ledger->update([
                    'depot_id' => $request->depot_id,
                    'date'     => $request->start_date,
                    'debit'    => $newTotal,
                ]);
            }

            if ($oldRef && abs($principal - $oldDebit) > 0.01) {
                DailyTransactionFlow::where('depot_id', $request->depot_id)
                    ->where('category', 'loan_creation')
                    ->where('reference_no', $oldRef)
                    ->update([
                        'date'    => $request->start_date,
                        'amount'  => $principal,
                        'note'    => 'Loan from ' . ($request->lender_name ?? 'Unknown Lender'),
                    ]);
            }

            $difference = $newTotal - $oldDebit;
            if (abs($difference) > 0.01) {
                $adjustmentRef = $this->generateUniqueReference(
                    $request->depot_id,
                    new LoanLedger(),
                    'reference_no',
                    'LP'
                );

                LoanLedger::create([
                    'loan_id'      => $id,
                    'depot_id'     => $request->depot_id,
                    'reference_no' => $adjustmentRef,
                    'date'         => now()->toDateString(),
                    'debit'        => $difference > 0 ? $difference : 0,
                    'credit'       => $difference < 0 ? abs($difference) : 0,
                ]);
            }

            DB::commit();

            return response()->json(['status' => 'success', 'message' => 'Loan updated successfully']);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Loan Update Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // ==================== DESTROY ====================
    public function loanDestroy($id)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        try {
            DB::beginTransaction();

            $ledgers = LoanLedger::where('loan_id', $id)->get();
            foreach ($ledgers as $ledger) {
                DailyTransactionFlow::where('depot_id', $ledger->depot_id)
                    ->whereIn('category', ['loan_creation', 'loan_payment'])
                    ->where('reference_no', $ledger->reference_no)
                    ->delete();
            }

            $payments = LoanPayment::where('loan_id', $id)->get();
            foreach ($payments as $payment) {
                $paymentLedger = LoanLedger::where('payment_id', $payment->id)->first();
                if ($paymentLedger) {
                    DailyTransactionFlow::where('depot_id', $paymentLedger->depot_id)
                        ->where('category', 'loan_payment')
                        ->where('reference_no', $paymentLedger->reference_no)
                        ->delete();
                }
            }

            LoanLedger::where('loan_id', $id)->delete();
            LoanPayment::where('loan_id', $id)->delete();
            $loan->delete();

            DB::commit();
            return response()->json(['message' => 'Loan deleted successfully!']);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Loan Destroy Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => 'Delete failed: ' . $e->getMessage()], 500);
        }
    }

    // ==================== SHOW ====================
    public function loanShow($id)
    {
        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);
        return response()->json($loan);
    }

    // ==================== STORE PAYMENT ====================
    public function storePayment(Request $request)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $request->validate([
            'loan_id'        => 'required|exists:loans,id',
            'depot_id'       => 'required|exists:depots,id',
            'principal_paid' => 'required|numeric|min:0',
            'interest_paid'  => 'required|numeric|min:0',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|string',
            'note'           => 'nullable|string',
        ]);

        $this->validateDepotAccess($request->depot_id);

        try {
            return DB::transaction(function () use ($request) {
                $loan = Loan::findOrFail($request->loan_id);
                $depotId = $request->depot_id;

                if ($loan->depot_id != $depotId) {
                    throw new \Exception('Loan does not belong to this depot.');
                }

                $totalAmount = (float)$request->principal_paid + (float)$request->interest_paid;

                $currentBalance = $loan->ledgers->sum('debit') - $loan->ledgers->sum('credit');
                if ($totalAmount > $currentBalance + 0.01) {
                    throw new \Exception("Payment amount ({$totalAmount}) exceeds current balance ({$currentBalance})");
                }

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

                $referenceNo = $this->generateUniqueReference(
                    $depotId,
                    new LoanLedger(),
                    'reference_no',
                    'LP'
                );

                LoanLedger::create([
                    'loan_id'      => $payment->loan_id,
                    'depot_id'     => $payment->depot_id,
                    'payment_id'   => $payment->id,
                    'reference_no' => $referenceNo,
                    'date'         => $payment->paid_at,
                    'debit'        => 0,
                    'credit'       => $totalAmount,
                ]);

                $noteText = 'Loan payment to ' . ($loan->lender_name ?? 'Unknown Lender');
                DailyTransactionFlow::updateOrCreate(
                    [
                        'depot_id'     => $depotId,
                        'category'     => 'loan_payment',
                        'reference_no' => $referenceNo,
                    ],
                    [
                        'date'    => $request->paid_at,
                        'type'    => 'expense',
                        'amount'  => $totalAmount,
                        'note'    => $noteText,
                    ]
                );

                $loan->updateStatusAutomatically();

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment posted successfully',
                    'data'    => $payment,
                    'reference_no' => $referenceNo,
                ]);
            });
        } catch (\Exception $e) {
            Log::error('Store Payment Error: ' . $e->getMessage());
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // ==================== UPDATE PAYMENT ====================
    public function updatePayment(Request $request, $id)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $payment = LoanPayment::findOrFail($id);
        $this->validateDepotAccess($payment->depot_id);

        $request->validate([
            'principal_paid' => 'required|numeric|min:0',
            'interest_paid'  => 'required|numeric|min:0',
            'paid_at'        => 'required|date',
            'payment_method' => 'required|string',
            'note'           => 'nullable|string',
            'depot_id'       => 'nullable|exists:depots,id',
        ]);

        if ($request->has('depot_id') && $request->depot_id != $payment->depot_id) {
            $this->validateDepotAccess($request->depot_id);
        }

        try {
            return DB::transaction(function () use ($request, $payment) {
                $loan = Loan::findOrFail($payment->loan_id);
                $totalAmount = (float)$request->principal_paid + (float)$request->interest_paid;

                $previousCredit = $payment->amount;
                $currentBalance = $loan->ledgers->sum('debit') - $loan->ledgers->sum('credit');
                $effectiveBalance = $currentBalance + $previousCredit;
                if ($totalAmount > $effectiveBalance + 0.01) {
                    throw new \Exception("Updated payment amount ({$totalAmount}) exceeds available balance ({$effectiveBalance})");
                }

                $payment->update([
                    'amount'         => $totalAmount,
                    'principal_paid' => $request->principal_paid,
                    'interest_paid'  => $request->interest_paid,
                    'paid_at'        => $request->paid_at,
                    'payment_method' => $request->payment_method,
                    'note'           => $request->note,
                    'depot_id'       => $request->depot_id ?? $payment->depot_id,
                ]);

                $ledger = LoanLedger::where('payment_id', $payment->id)->first();
                $oldRef = $ledger ? $ledger->reference_no : null;

                if ($ledger) {
                    $ledger->update([
                        'loan_id'    => $payment->loan_id,
                        'depot_id'   => $payment->depot_id,
                        'date'       => $payment->paid_at,
                        'debit'      => 0,
                        'credit'     => $totalAmount,
                    ]);
                } else {
                    $referenceNo = $this->generateUniqueReference(
                        $payment->depot_id,
                        new LoanLedger(),
                        'reference_no',
                        'LP'
                    );

                    $ledger = LoanLedger::create([
                        'loan_id'      => $payment->loan_id,
                        'depot_id'     => $payment->depot_id,
                        'payment_id'   => $payment->id,
                        'reference_no' => $referenceNo,
                        'date'         => $payment->paid_at,
                        'debit'        => 0,
                        'credit'       => $totalAmount,
                    ]);
                    $oldRef = $referenceNo;
                }

                if ($oldRef) {
                    DailyTransactionFlow::where('depot_id', $payment->depot_id)
                        ->where('category', 'loan_payment')
                        ->where('reference_no', $oldRef)
                        ->update([
                            'date'    => $request->paid_at,
                            'amount'  => $totalAmount,
                            'note'    => 'Loan payment to ' . ($loan->lender_name ?? 'Unknown Lender'),
                        ]);
                }

                $loan->updateStatusAutomatically();

                return response()->json([
                    'status'  => 'success',
                    'message' => 'Payment updated successfully',
                    'data'    => $payment,
                ]);
            });
        } catch (\Exception $e) {
            Log::error('Update Payment Error: ' . $e->getMessage());
            return response()->json([
                'status'  => 'error',
                'message' => 'Update failed: ' . $e->getMessage(),
            ], 500);
        }
    }

    // ==================== DESTROY PAYMENT ====================
    public function destroyLedger($id, Request $request)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $ledger = LoanLedger::findOrFail($id);
        $this->validateDepotAccess($ledger->depot_id);

        $loanId = $request->query('loan_id');
        $depotId = $request->query('depot_id');
        $paymentId = $request->query('payment_id');

        if ($loanId && $ledger->loan_id != $loanId) {
            return response()->json(['message' => 'Loan ID mismatch.'], 400);
        }
        if ($depotId && $ledger->depot_id != $depotId) {
            return response()->json(['message' => 'Depot ID mismatch.'], 400);
        }
        if ($paymentId && $ledger->payment_id != $paymentId) {
            return response()->json(['message' => 'Payment ID mismatch.'], 400);
        }

        return DB::transaction(function () use ($ledger) {
            DailyTransactionFlow::where('depot_id', $ledger->depot_id)
                ->where('category', 'loan_payment')
                ->where('reference_no', $ledger->reference_no)
                ->delete();

            if ($ledger->payment_id) {
                $payment = LoanPayment::find($ledger->payment_id);
                if ($payment) {
                    $payment->delete();
                }
            }

            $ledger->delete();

            $loan = Loan::find($ledger->loan_id);
            if ($loan) {
                $loan->updateStatusAutomatically();
            }

            return response()->json(['message' => 'Ledger entry and payment deleted successfully']);
        });
    }

    // ==================== LEDGER SHOW ====================
    public function ledgerShow(Request $request)
    {
        try {
            $request->validate([
                'loan_id'    => 'required|exists:loans,id',
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
            ]);

            $loan = Loan::with('depot')->findOrFail($request->loan_id);
            $this->validateDepotAccess($loan->depot_id);

            if (auth()->user()->role_id == 1 && $request->has('depot_id') && !empty($request->depot_id)) {
                $this->validateDepotAccess($request->depot_id);
                if ($loan->depot_id != $request->depot_id) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Loan does not belong to selected depot',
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
                    'loan' => $loan->only(['id', 'lender_name', 'lender_phone', 'annual_interest_rate', 'loan_duration_value', 'loan_duration_unit', 'note', 'lender_type', 'principal_amount', 'start_date', 'end_date']),
                    'period' => $request->start_date . ' to ' . $request->end_date,
                ],
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            Log::error('Loan Ledger Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Server error: ' . $e->getMessage(),
            ], 500);
        }
    }

    // ==================== SHOW PAYMENT DETAILS ====================
    public function showPaymentDetails($id)
    {
        $payment = LoanPayment::with('loan')->findOrFail($id);
        $this->validateDepotAccess($payment->depot_id);
        return response()->json($payment);
    }

    // ==================== SINGLE INTEREST GENERATION ====================
    public function generatePrivateInvestorLoanInterest($loanId)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $loan = Loan::findOrFail($loanId);
        $this->validateDepotAccess($loan->depot_id);

        if ($loan->lender_type !== 'private_investor' || $loan->status !== 'active') {
            return response()->json(['message' => 'Interest generation only allowed for active private investors'], 400);
        }

        $years = 1 / 12;
        $interestAmount = $loan->calculateInterest(
            $loan->principal_amount,
            $loan->annual_interest_rate,
            $years,
            $loan->interest_type
        );

        return DB::transaction(function () use ($loan, $interestAmount) {
            $payment = LoanPayment::create([
                'loan_id'        => $loan->id,
                'depot_id'       => $loan->depot_id,
                'amount'         => $interestAmount,
                'principal_paid' => 0,
                'interest_paid'  => 0,
                'paid_at'        => now()->toDateString(),
                'payment_method' => 'interest_increase',
                'note'           => "Generated monthly interest",
            ]);

            $referenceNo = $this->generateUniqueReference(
                $loan->depot_id,
                new LoanLedger(),
                'reference_no',
                'I'
            );

            LoanLedger::create([
                'loan_id'      => $loan->id,
                'depot_id'     => $loan->depot_id,
                'payment_id'   => $payment->id,
                'reference_no' => $referenceNo,
                'date'         => now()->toDateString(),
                'debit'        => $interestAmount,
                'credit'       => 0,
            ]);

            $loan->updateStatusAutomatically();

            return response()->json([
                'message' => 'Interest generated successfully',
                'interest_amount' => $interestAmount,
                'payment_id' => $payment->id,
                'reference_no' => $referenceNo,
            ]);
        });
    }

    // ==================== BULK INTEREST GENERATION ====================
    public function generateAllPrivateInvestorLoanInterest(Request $request)
    {
        $user = auth()->user();
        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $depotId = $request->input('depot_id');

        $query = Loan::where('lender_type', 'private_investor')
            ->where('status', 'active');

        if ($user->role_id == 1) {
            if ($depotId && $depotId !== 'all') {
                $this->validateDepotAccess($depotId);
                $query->where('depot_id', $depotId);
            }
        } else {
            $query->where('depot_id', $user->depot_id);
        }

        $loans = $query->get();

        if ($loans->isEmpty()) {
            return response()->json(['message' => 'No active private investor loans found for the selection'], 404);
        }

        return DB::transaction(function () use ($loans) {
            $generatedCount = 0;
            $totalInterestAmount = 0;
            $referenceNos = [];

            foreach ($loans as $loan) {
                $years = 1 / 12;
                $interestAmount = $loan->calculateInterest(
                    $loan->principal_amount,
                    $loan->annual_interest_rate,
                    $years,
                    $loan->interest_type
                );

                $payment = LoanPayment::create([
                    'loan_id'        => $loan->id,
                    'depot_id'       => $loan->depot_id,
                    'amount'         => $interestAmount,
                    'principal_paid' => 0,
                    'interest_paid'  => 0,
                    'paid_at'        => now()->toDateString(),
                    'payment_method' => 'interest_increase',
                    'note'           => "Bulk generated interest",
                ]);

                $referenceNo = $this->generateUniqueReference(
                    $loan->depot_id,
                    new LoanLedger(),
                    'reference_no',
                    'LI'
                );

                LoanLedger::create([
                    'loan_id'      => $loan->id,
                    'depot_id'     => $loan->depot_id,
                    'payment_id'   => $payment->id,
                    'reference_no' => $referenceNo,
                    'date'         => now()->toDateString(),
                    'debit'        => $interestAmount,
                    'credit'       => 0,
                ]);

                $loan->updateStatusAutomatically();

                $generatedCount++;
                $totalInterestAmount += $interestAmount;
                $referenceNos[] = $referenceNo;
            }

            return response()->json([
                'message' => "Interest generated for $generatedCount loans.",
                'total_interest_added' => $totalInterestAmount,
                'reference_nos' => $referenceNos,
            ]);
        });
    }
}
