<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\LoanPayment;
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

        $this->filterByDepot($query);

        $loans = $query->latest()->get()->map(function ($loan) {
            $scopedLedgers = $loan->ledgers->where('depot_id', $loan->depot_id);
            $totalPayable = $scopedLedgers->sum('debit');
            $totalPaid = $scopedLedgers->sum('credit');
            $loan->setRelation('ledgers', $scopedLedgers->values());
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

            $durationVal = (float) ($request->loan_duration_value ?? 0);
            $years = match ($request->loan_duration_unit) {
                'years'  => $durationVal,
                'months' => $durationVal / 12,
                'days'   => $durationVal / 365,
            };

            $principal = (float) $request->principal_amount;
            $loanModel = new Loan();
            // For private_investor loans, opening balance starts at principal only because
            // monthly interest is accrued separately via generatePrivateInvestorLoanInterest().
            $interest = $request->lender_type === 'private_investor'
                ? 0.0
                : $loanModel->calculateInterest(
                    $principal,
                    (float) $request->annual_interest_rate,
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

            $durationVal = (float) ($request->loan_duration_value ?? 0);
            $years = match ($request->loan_duration_unit) {
                'years'  => $durationVal,
                'months' => $durationVal / 12,
                'days'   => $durationVal / 365,
            };

            $principal = (float) $request->principal_amount;
            $effectiveLenderType = $request->lender_type ?? $loan->lender_type;
            $interest = $effectiveLenderType === 'private_investor'
                ? 0.0
                : $loan->calculateInterest(
                    $principal,
                    (float) $request->annual_interest_rate,
                    $years,
                    $request->interest_type
                );
            $newTotal = $principal + $interest;

            // Update the opening ledger row directly without creating a duplicate difference row.
            $ledger = LoanLedger::where('loan_id', $id)->whereNull('payment_id')->orderBy('id', 'asc')->first();
            if ($ledger) {
                $ledger->update([
                    'depot_id' => $request->depot_id,
                    'date'     => $request->start_date,
                    'debit'    => $newTotal,
                    'credit'   => 0,
                ]);
            } else {
                $openingRef = $this->generateUniqueReference(
                    $request->depot_id,
                    new LoanLedger(),
                    'reference_no',
                    'LP'
                );

                LoanLedger::create([
                    'loan_id'      => $id,
                    'depot_id'     => $request->depot_id,
                    'reference_no' => $openingRef,
                    'date'         => $request->start_date,
                    'debit'        => $newTotal,
                    'credit'       => 0,
                ]);
            }

            $loan->updateStatusAutomatically();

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

        $loan = Loan::findOrFail($id);
        $this->validateDepotAccess($loan->depot_id);

        try {
            DB::beginTransaction();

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

                $totals = $loan->ledgers()
                    ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
                    ->first();
                $currentBalance = (float) ($totals->total_debit ?? 0) - (float) ($totals->total_credit ?? 0);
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
                $totals = $loan->ledgers()
                    ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
                    ->first();
                $currentBalance = (float) ($totals->total_debit ?? 0) - (float) ($totals->total_credit ?? 0);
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

            if ($this->isSuperAdminUser() && $request->has('depot_id') && !empty($request->depot_id)) {
                $this->validateDepotAccess($request->depot_id);
                if ((int) $loan->depot_id !== (int) $request->depot_id) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Loan does not belong to selected depot',
                    ], 403);
                }
            }

            $openingBalance = LoanLedger::where('loan_id', $request->loan_id)
                ->where('depot_id', $loan->depot_id)
                ->where('date', '<', $request->start_date)
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->value('balance') ?? 0;

            $ledgers = LoanLedger::with('payment')
                ->where('loan_id', $request->loan_id)
                ->where('depot_id', $loan->depot_id)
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

        $loan = Loan::findOrFail($loanId);
        $this->validateDepotAccess($loan->depot_id);

        if ($loan->lender_type !== 'private_investor' || $loan->status !== 'active') {
            return response()->json(['message' => 'Interest generation only allowed for active private investors'], 400);
        }

        $now = now();
        $alreadyGenerated = LoanPayment::where('loan_id', $loan->id)
            ->where('payment_method', 'interest_increase')
            ->whereYear('paid_at', $now->year)
            ->whereMonth('paid_at', $now->month)
            ->exists();

        if ($alreadyGenerated) {
            return response()->json([
                'message' => 'Interest for ' . $now->format('F Y') . ' has already been generated for this loan.',
            ], 422);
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

        $depotId = $request->input('depot_id');

        $query = Loan::where('lender_type', 'private_investor')
            ->where('status', 'active');

        if ($this->isSuperAdminUser($user)) {
            if ($depotId && $depotId !== 'all') {
                $this->validateDepotAccess($depotId);
                $query->where('depot_id', (int) $depotId);
            }
        } else {
            $this->filterByDepot($query);
        }

        $loans = $query->get();

        if ($loans->isEmpty()) {
            return response()->json(['message' => 'No active private investor loans found for the selection'], 404);
        }

        return DB::transaction(function () use ($loans) {
            $now = now();
            $generatedCount = 0;
            $skippedCount = 0;
            $totalInterestAmount = 0;
            $referenceNos = [];

            foreach ($loans as $loan) {
                $alreadyGenerated = LoanPayment::where('loan_id', $loan->id)
                    ->where('payment_method', 'interest_increase')
                    ->whereYear('paid_at', $now->year)
                    ->whereMonth('paid_at', $now->month)
                    ->exists();

                if ($alreadyGenerated) {
                    $skippedCount++;
                    continue;
                }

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
                    'paid_at'        => $now->toDateString(),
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
                    'date'         => $now->toDateString(),
                    'debit'        => $interestAmount,
                    'credit'       => 0,
                ]);

                $loan->updateStatusAutomatically();

                $generatedCount++;
                $totalInterestAmount += $interestAmount;
                $referenceNos[] = $referenceNo;
            }

            $msg = "Interest generated for {$generatedCount} loans.";
            if ($skippedCount > 0) {
                $msg .= " {$skippedCount} skipped (already generated for {$now->format('F Y')}).";
            }

            return response()->json([
                'message' => $msg,
                'generated_count' => $generatedCount,
                'skipped_count' => $skippedCount,
                'total_interest_added' => $totalInterestAmount,
                'reference_nos' => $referenceNos,
            ]);
        });
    }
}
