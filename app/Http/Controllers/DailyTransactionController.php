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

    private function computeOpeningBalances(?int $depotId, ?string $beforeDate): array
    {
        $depotQuery = DB::table('depots');
        if ($depotId !== null) {
            $depotQuery->where('id', $depotId);
        }

        $baseBank = (float) (clone $depotQuery)->sum('opening_bank_balance');
        $baseMobile = (float) (clone $depotQuery)->sum('opening_mobile_bank_balance');

        $priorBankNet = 0.0;
        $priorMobileNet = 0.0;

        if ($beforeDate !== null && $beforeDate !== '') {
            $priorRows = DB::table('daily_transaction_flows')
                ->when($depotId !== null, fn($q) => $q->where('depot_id', $depotId))
                ->whereDate('date', '<', $beforeDate)
                ->whereIn('payment_method', ['bank', 'mobile_bank'])
                ->select(
                    'payment_method',
                    'type',
                    DB::raw('SUM(amount) as total')
                )
                ->groupBy('payment_method', 'type')
                ->get();

            foreach ($priorRows as $row) {
                $amt = (float) $row->total;
                $signed = $row->type === 'income' ? $amt : -$amt;
                if ($row->payment_method === 'bank') {
                    $priorBankNet += $signed;
                } elseif ($row->payment_method === 'mobile_bank') {
                    $priorMobileNet += $signed;
                }
            }
        }

        return [
            'bank_base_opening'           => round($baseBank, 2),
            'mobile_bank_base_opening'    => round($baseMobile, 2),
            'bank_opening_balance'        => round($baseBank + $priorBankNet, 2),
            'mobile_bank_opening_balance' => round($baseMobile + $priorMobileNet, 2),
        ];
    }

    public function getOpeningBalances(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);

        if (!$depotId) {
            if ($isSuperAdmin) {
                return response()->json([
                    'depot_id'                    => null,
                    'opening_bank_balance'        => 0.00,
                    'opening_mobile_bank_balance' => 0.00,
                ]);
            }
            return response()->json(['message' => 'Depot is required.'], 422);
        }

        $this->validateDepotAccess($depotId);

        $depot = DB::table('depots')
            ->where('id', $depotId)
            ->first(['id', 'name', 'opening_bank_balance', 'opening_mobile_bank_balance']);

        if (!$depot) {
            return response()->json(['message' => 'Depot not found.'], 404);
        }

        return response()->json([
            'depot_id'                    => (int) $depot->id,
            'depot_name'                  => $depot->name,
            'opening_bank_balance'        => round((float) $depot->opening_bank_balance, 2),
            'opening_mobile_bank_balance' => round((float) $depot->opening_mobile_bank_balance, 2),
        ]);
    }

    public function updateOpeningBalances(Request $request)
    {
        $user = auth()->user();
        $depotId = $request->filled('depot_id') ? (int) $request->depot_id : ($user->depot_id ? (int) $user->depot_id : null);

        $request->merge(['depot_id' => $depotId]);

        $validated = $request->validate([
            'depot_id'                    => 'required|integer|exists:depots,id',
            'opening_bank_balance'        => 'required|numeric|min:0',
            'opening_mobile_bank_balance' => 'required|numeric|min:0',
        ]);

        $this->validateDepotAccess($validated['depot_id']);

        DB::table('depots')
            ->where('id', $validated['depot_id'])
            ->update([
                'opening_bank_balance'        => round((float) $validated['opening_bank_balance'], 2),
                'opening_mobile_bank_balance' => round((float) $validated['opening_mobile_bank_balance'], 2),
                'updated_at'                  => now(),
            ]);

        $roleName = strtolower(trim(optional($user->role)->name ?? ''));
        $isAdminRole = ((int) $user->role_id === 2) || ($roleName === 'admin');
        $permissionRevoked = false;

        if ($isAdminRole) {
            $permId = DB::table('permissions')
                ->where('name', 'daily_transaction.opening_bank_balance')
                ->value('id');

            if ($permId) {
                DB::table('role_permissions')
                    ->where('role_id', $user->role_id)
                    ->where('permission_id', $permId)
                    ->delete();
                $permissionRevoked = true;
            }
        }

        return response()->json([
            'status'                      => 'success',
            'message'                     => 'Opening bank balances updated successfully.',
            'depot_id'                    => (int) $validated['depot_id'],
            'opening_bank_balance'        => round((float) $validated['opening_bank_balance'], 2),
            'opening_mobile_bank_balance' => round((float) $validated['opening_mobile_bank_balance'], 2),
            'permission_revoked'          => $permissionRevoked,
        ]);
    }

    public function index(Request $request)
    {
        $user = auth()->user();
        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $query = DailyTransactionFlow::with('depot');

        $this->filterByDepot($query);

        $summaryDepotId = $isSuperAdmin ? null : (int) $user->depot_id;
        if ($request->filled('depot_id')) {
            $this->validateDepotAccess($request->depot_id);
            $summaryDepotId = (int) $request->depot_id;
            $query->where('depot_id', $summaryDepotId);
        }

        $openingBeforeDate = null;
        if ($request->filled('date')) {
            $openingBeforeDate = Carbon::parse($request->date)->toDateString();
            $query->whereDate('date', $openingBeforeDate);
        } else {
            if ($request->filled('date_from')) {
                $openingBeforeDate = Carbon::parse($request->date_from)->toDateString();
                $query->whereDate('date', '>=', $openingBeforeDate);
            }
            if ($request->filled('date_to')) {
                $query->whereDate('date', '<=', Carbon::parse($request->date_to)->toDateString());
            }
        }

        $openings = $this->computeOpeningBalances($summaryDepotId, $openingBeforeDate);

        // Compute reconciliation summary before applying type / payment_method / search filters
        // so day-level Cash-in-Hand and cumulative Bank/Mobile Bank balances remain accurate.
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
        $mobileBankInflow = 0.0;
        $mobileBankOutflow = 0.0;

        foreach ($summaryRows as $row) {
            $amount = (float) $row->total;
            $method = $row->payment_method ?? 'cash';

            if ($method === 'cash') {
                if ($row->type === 'income') {
                    $cashInflow += $amount;
                } else {
                    $cashOutflow += $amount;
                }
            } elseif ($method === 'bank') {
                if ($row->type === 'income') {
                    $bankInflow += $amount;
                } else {
                    $bankOutflow += $amount;
                }
            } elseif ($method === 'mobile_bank') {
                if ($row->type === 'income') {
                    $mobileBankInflow += $amount;
                } else {
                    $mobileBankOutflow += $amount;
                }
            }
        }

        $bankClosing = round($openings['bank_opening_balance'] + $bankInflow - $bankOutflow, 2);
        $mobileBankClosing = round($openings['mobile_bank_opening_balance'] + $mobileBankInflow - $mobileBankOutflow, 2);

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
                // Non-cumulative (Day-by-Day) Hand Cash
                'cash_inflow'                 => round($cashInflow, 2),
                'cash_outflow'                => round($cashOutflow, 2),
                'cash_in_hand'                => round($cashInflow - $cashOutflow, 2),

                // Cumulative Corporate Bank ('bank')
                'bank_base_opening'           => $openings['bank_base_opening'],
                'bank_opening_balance'        => $openings['bank_opening_balance'],
                'bank_inflow'                 => round($bankInflow, 2),
                'bank_outflow'                => round($bankOutflow, 2),
                'bank_closing_balance'        => $bankClosing,
                'bank_balance'                => $bankClosing,

                // Cumulative Mobile Banking ('mobile_bank')
                'mobile_bank_base_opening'    => $openings['mobile_bank_base_opening'],
                'mobile_bank_opening_balance' => $openings['mobile_bank_opening_balance'],
                'mobile_bank_inflow'          => round($mobileBankInflow, 2),
                'mobile_bank_outflow'         => round($mobileBankOutflow, 2),
                'mobile_bank_closing_balance' => $mobileBankClosing,

                // Combined liquid bank balance (Corporate Bank + Mobile Banking)
                'total_bank_closing'          => round($bankClosing + $mobileBankClosing, 2),
            ],
            'meta' => [
                'categories' => [
                    'income'  => DailyTransactionFlow::INCOME_CATEGORIES,
                    'expense' => DailyTransactionFlow::EXPENSE_CATEGORIES,
                ],
                'payment_methods' => DailyTransactionFlow::PAYMENT_METHODS,
                'depot_id'        => $summaryDepotId,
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

        $openings = $this->computeOpeningBalances((int) $depotId, $reportDate);

        $transactions = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->whereDate('date', $reportDate)
            ->orderBy('id', 'asc')
            ->get();

        $bankRows = [];
        $mobileBankRows = [];
        $cashRows = [];
        $bankSl = 1;
        $mobileBankSl = 1;
        $cashSl = 1;
        $bankInflow = 0.0;
        $bankOutflow = 0.0;
        $mobileBankInflow = 0.0;
        $mobileBankOutflow = 0.0;
        $cashInflow = 0.0;
        $cashOutflow = 0.0;
        $allRows = [];
        $allSl = 1;

        foreach ($transactions as $tx) {
            $method = $tx->payment_method ?? 'cash';
            $methodLabel = match ($method) {
                'bank' => 'Corporate Bank',
                'mobile_bank' => 'Mobile Banking',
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
                'method_key'     => $method,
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
            } elseif ($method === 'bank') {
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
            } elseif ($method === 'mobile_bank') {
                $mobileBankInflow += $income;
                $mobileBankOutflow += $expense;
                $mobileBankRows[] = [
                    'sl'             => $mobileBankSl++,
                    'reference'      => $tx->reference_no ?? '—',
                    'category'       => $tx->category,
                    'payment_method' => $methodLabel,
                    'income'         => $income,
                    'expense'        => $expense,
                    'note'           => $tx->note ?? '',
                ];
            }
        }

        $bankClosing = round($openings['bank_opening_balance'] + $bankInflow - $bankOutflow, 2);
        $mobileBankClosing = round($openings['mobile_bank_opening_balance'] + $mobileBankInflow - $mobileBankOutflow, 2);
        $totalIncome = $cashInflow + $bankInflow + $mobileBankInflow;
        $totalExpense = $cashOutflow + $bankOutflow + $mobileBankOutflow;

        $reportScope = in_array($request->query('scope'), ['all', 'cash', 'bank', 'mobile_bank'], true)
            ? $request->query('scope')
            : 'all';

        $depot = DB::table('depots')->find($depotId);
        $data = [
            'depot'                    => $depot,
            'reportDate'               => $formattedDate,
            'startDate'                => $formattedDate,
            'endDate'                  => $formattedDate,
            'reportScope'              => $reportScope,
            'bankRows'                 => $bankRows,
            'mobileBankRows'           => $mobileBankRows,
            'cashRows'                 => $cashRows,
            'bankOpeningBalance'       => $openings['bank_opening_balance'],
            'bankInflow'               => round($bankInflow, 2),
            'bankOutflow'              => round($bankOutflow, 2),
            'bankBalance'              => $bankClosing,
            'bankClosingBalance'       => $bankClosing,
            'mobileBankOpeningBalance' => $openings['mobile_bank_opening_balance'],
            'mobileBankInflow'         => round($mobileBankInflow, 2),
            'mobileBankOutflow'        => round($mobileBankOutflow, 2),
            'mobileBankClosingBalance' => $mobileBankClosing,
            'cashInflow'               => round($cashInflow, 2),
            'cashOutflow'              => round($cashOutflow, 2),
            'cashInHand'               => round($cashInflow - $cashOutflow, 2),
            'totalBankClosing'         => round($bankClosing + $mobileBankClosing, 2),
            'rows'                     => $allRows,
            'totalIncome'              => round($totalIncome, 2),
            'totalExpense'             => round($totalExpense, 2),
            'netBalance'               => round($totalIncome - $totalExpense, 2),
            'generatedBy'              => $user->name ?? 'System',
        ];

        return PdfGenerator::stream(
            'pdf.daily_transaction_flow',
            $data,
            'daily_transaction_summary_' . $reportDate . '.pdf',
            'A4',
            'P',
            ['top' => 28, 'right' => 9, 'bottom' => 22, 'left' => 9, 'header' => 6, 'footer' => 6],
            $depot->name ?? 'ERP SYSTEM',
            0.07
        );
    }
}
