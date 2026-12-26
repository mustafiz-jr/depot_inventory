<?php

namespace App\Http\Controllers;

use App\Models\DailyTransactionFlow;
use App\Support\PdfGenerator;
use App\Traits\DepotAccessTrait;
use App\Traits\ReferenceNumberGenerator;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DailyTransactionController extends Controller
{
    use DepotAccessTrait, ReferenceNumberGenerator;

    public function index(Request $request)
    {
        $query = DailyTransactionFlow::with('depot');

        $this->filterByDepot($query);

        if ($request->filled('depot_id')) {
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        if ($request->filled('date')) {
            $query->whereDate('date', $request->date);
        } else {
            if ($request->filled('date_from')) {
                $query->whereDate('date', '>=', $request->date_from);
            }
            if ($request->filled('date_to')) {
                $query->whereDate('date', '<=', $request->date_to);
            }
        }

        // Compute reconciliation summary before applying type / payment_method / search filters
        // so day-level Cash-in-Hand and Bank Balance remain accurate when browsing filtered views.
        $summaryRows = (clone $query)
            ->select(
                'type',
                'payment_method',
                DB::raw('SUM(amount) as total')
            )
            ->groupBy('type', 'payment_method')
            ->get();

        $cashInflow = 0.0;
        $cashOutflow = 0.0;
        $bankInflow = 0.0;
        $bankOutflow = 0.0;

        foreach ($summaryRows as $row) {
            $amount = (float) $row->total;
            $method = $row->payment_method ?? 'cash';

            if ($method === 'cash') {
                if ($row->type === 'income') {
                    $cashInflow += $amount;
                } else {
                    $cashOutflow += $amount;
                }
            } else {
                if ($row->type === 'income') {
                    $bankInflow += $amount;
                } else {
                    $bankOutflow += $amount;
                }
            }
        }

        if ($request->filled('type') && in_array($request->type, ['income', 'expense'], true)) {
            $query->where('type', $request->type);
        }

        if ($request->filled('payment_method') && in_array($request->payment_method, DailyTransactionFlow::PAYMENT_METHODS, true)) {
            $query->where('payment_method', $request->payment_method);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('category', 'LIKE', "%{$search}%")
                    ->orWhere('reference_no', 'LIKE', "%{$search}%")
                    ->orWhere('note', 'LIKE', "%{$search}%");
            });
        }

        $data = $query->orderBy('date', 'desc')->orderBy('id', 'desc')->get();

        return response()->json([
            'data' => $data,
            'summary' => [
                'cash_inflow'  => round($cashInflow, 2),
                'cash_outflow' => round($cashOutflow, 2),
                'cash_in_hand' => round($cashInflow - $cashOutflow, 2),
                'bank_inflow'  => round($bankInflow, 2),
                'bank_outflow' => round($bankOutflow, 2),
                'bank_balance' => round($bankInflow - $bankOutflow, 2),
            ],
            'meta' => [
                'categories' => [
                    'income'  => DailyTransactionFlow::INCOME_CATEGORIES,
                    'expense' => DailyTransactionFlow::EXPENSE_CATEGORIES,
                ],
                'payment_methods' => DailyTransactionFlow::PAYMENT_METHODS,
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'depot_id'       => 'required|exists:depots,id',
            'date'           => 'required|date',
            'type'           => 'required|in:income,expense',
            'payment_method' => ['nullable', Rule::in(DailyTransactionFlow::PAYMENT_METHODS)],
            'amount'         => 'required|numeric|min:0.01',
            'category'       => 'required|string|max:255',
            'reference_no'   => 'nullable|string|max:255',
            'note'           => 'nullable|string',
        ]);

        $this->validateDepotAccess($validated['depot_id']);

        $validated['payment_method'] = $validated['payment_method'] ?? 'cash';
        $referenceInput = isset($validated['reference_no']) ? trim($validated['reference_no']) : '';

        if ($referenceInput === '') {
            $validated['reference_no'] = $this->generateUniqueReference(
                (int) $validated['depot_id'],
                new DailyTransactionFlow(),
                'reference_no',
                'DT'
            );
        } else {
            $validated['reference_no'] = $referenceInput;

            $duplicate = DailyTransactionFlow::where('depot_id', $validated['depot_id'])
                ->where('category', $validated['category'])
                ->where('reference_no', $validated['reference_no'])
                ->exists();

            if ($duplicate) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Duplicate entry found! Same category and reference already exists for this depot.',
                ], 422);
            }
        }

        // Intentionally isolated: never touches customer_ledgers, supplier_ledgers, or employee_ledgers.
        $transaction = DailyTransactionFlow::create($validated);

        return response()->json([
            'status'       => 'success',
            'message'      => 'Transaction added successfully.',
            'reference_no' => $transaction->reference_no,
            'data'         => $transaction,
        ], 201);
    }

    public function show($id)
    {
        $transaction = DailyTransactionFlow::with('depot')->findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        return response()->json($transaction);
    }

    public function update(Request $request, $id)
    {
        if ((int) auth()->user()->role_id !== 1) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Only Super Admin can update daily transactions.',
            ], 403);
        }

        $transaction = DailyTransactionFlow::findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        $validated = $request->validate([
            'depot_id'       => 'sometimes|exists:depots,id',
            'date'           => 'sometimes|date',
            'type'           => 'sometimes|in:income,expense',
            'payment_method' => ['sometimes', Rule::in(DailyTransactionFlow::PAYMENT_METHODS)],
            'amount'         => 'sometimes|numeric|min:0.01',
            'category'       => 'sometimes|string|max:255',
            'reference_no'   => 'nullable|string|max:255',
            'note'           => 'nullable|string',
        ]);

        if (isset($validated['depot_id'])) {
            $this->validateDepotAccess($validated['depot_id']);
        }

        $newDepotId = $validated['depot_id'] ?? $transaction->depot_id;
        $newCategory = $validated['category'] ?? $transaction->category;

        if (array_key_exists('reference_no', $validated)) {
            $refTrimmed = trim((string) ($validated['reference_no'] ?? ''));
            $validated['reference_no'] = $refTrimmed === ''
                ? $this->generateUniqueReference((int) $newDepotId, new DailyTransactionFlow(), 'reference_no', 'DT')
                : $refTrimmed;
        }

        $newReference = $validated['reference_no'] ?? $transaction->reference_no;

        if ($newReference !== null && $newReference !== '') {
            $duplicate = DailyTransactionFlow::where('depot_id', $newDepotId)
                ->where('category', $newCategory)
                ->where('reference_no', $newReference)
                ->where('id', '!=', $id)
                ->exists();

            if ($duplicate) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Another entry exists with same category and reference number.',
                ], 422);
            }
        }

        $transaction->update($validated);
        $transaction->refresh();

        return response()->json([
            'status'  => 'success',
            'message' => 'Transaction updated successfully.',
            'data'    => $transaction,
        ]);
    }

    public function destroy($id)
    {
        if ((int) auth()->user()->role_id !== 1) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Only Super Admin can delete daily transactions.',
            ], 403);
        }

        $transaction = DailyTransactionFlow::findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        $transaction->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'Transaction deleted successfully.',
        ]);
    }

    public function report(Request $request)
    {
        $reportDateInput = $request->input('date') ?? $request->input('start_date');

        if (!$reportDateInput) {
            return response()->json([
                'error' => 'Please select a date to generate report.',
            ], 422);
        }

        $request->merge(['date' => $reportDateInput]);
        $request->validate([
            'date' => 'required|date',
        ]);

        $user = auth()->user();
        $depotId = $request->depot_id ?? $user->depot_id;

        if ((int) $user->role_id === 1 && !$request->filled('depot_id')) {
            return response()->json([
                'error' => 'Please select a depot to generate report.',
            ], 400);
        }

        $this->validateDepotAccess($depotId);

        $reportDate = Carbon::parse($request->date)->toDateString();
        $formattedDate = Carbon::parse($reportDate)->format('d-m-Y');

        $transactions = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->whereDate('date', $reportDate)
            ->orderBy('id', 'asc')
            ->get();

        $bankRows = [];
        $cashRows = [];
        $bankSl = 1;
        $cashSl = 1;
        $bankInflow = 0.0;
        $bankOutflow = 0.0;
        $cashInflow = 0.0;
        $cashOutflow = 0.0;
        $allRows = [];
        $allSl = 1;

        foreach ($transactions as $tx) {
            $method = $tx->payment_method ?? 'cash';
            $methodLabel = match ($method) {
                'bank' => 'Online Bank',
                'online' => 'Mobile Bank',
                default => 'Hand Cash',
            };
            $amount = (float) $tx->amount;
            $income = $tx->type === 'income' ? $amount : 0.0;
            $expense = $tx->type === 'expense' ? $amount : 0.0;

            $allRows[] = [
                'sl'             => $allSl++,
                'date'           => $formattedDate,
                'category'       => $tx->category,
                'reference'      => $tx->reference_no ?? '—',
                'payment_method' => $methodLabel,
                'type'           => ucfirst($tx->type),
                'income'         => $income,
                'expense'        => $expense,
                'note'           => $tx->note ?? '',
            ];

            if ($method === 'cash') {
                $cashInflow += $income;
                $cashOutflow += $expense;
                $cashRows[] = [
                    'sl'             => $cashSl++,
                    'reference'      => $tx->reference_no ?? '—',
                    'category'       => $tx->category,
                    'payment_method' => $methodLabel,
                    'income'         => $income,
                    'expense'        => $expense,
                    'note'           => $tx->note ?? '',
                ];
            } else {
                $bankInflow += $income;
                $bankOutflow += $expense;
                $bankRows[] = [
                    'sl'             => $bankSl++,
                    'reference'      => $tx->reference_no ?? '—',
                    'category'       => $tx->category,
                    'payment_method' => $methodLabel,
                    'income'         => $income,
                    'expense'        => $expense,
                    'note'           => $tx->note ?? '',
                ];
            }
        }

        $totalIncome = $cashInflow + $bankInflow;
        $totalExpense = $cashOutflow + $bankOutflow;

        $depot = DB::table('depots')->find($depotId);
        $data = [
            'depot'         => $depot,
            'reportDate'    => $formattedDate,
            'startDate'     => $formattedDate,
            'endDate'       => $formattedDate,
            'bankRows'      => $bankRows,
            'cashRows'      => $cashRows,
            'bankInflow'    => round($bankInflow, 2),
            'bankOutflow'   => round($bankOutflow, 2),
            'bankBalance'   => round($bankInflow - $bankOutflow, 2),
            'cashInflow'    => round($cashInflow, 2),
            'cashOutflow'   => round($cashOutflow, 2),
            'cashInHand'    => round($cashInflow - $cashOutflow, 2),
            'rows'          => $allRows,
            'totalIncome'   => round($totalIncome, 2),
            'totalExpense'  => round($totalExpense, 2),
            'netBalance'    => round($totalIncome - $totalExpense, 2),
            'generatedBy'   => $user->name ?? 'System',
        ];

        return PdfGenerator::stream(
            'pdf.daily_transaction_flow',
            $data,
            'daily_transaction_summary_' . $reportDate . '.pdf',
            'A4',
            'L',
            ['top' => 30, 'right' => 8, 'bottom' => 24, 'left' => 8, 'header' => 6, 'footer' => 6],
            $depot->name ?? 'ERP SYSTEM',
            0.07
        );
    }
}
