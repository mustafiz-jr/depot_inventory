<?php

namespace App\Http\Controllers;

use App\Models\DailyTransactionFlow;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Barryvdh\DomPDF\Facade\Pdf;

class DailyTransactionController extends Controller
{
    use DepotAccessTrait;

    public function index(Request $request)
    {
        $query = DailyTransactionFlow::with('depot');

        $this->filterByDepot($query);

        if ($request->has('type') && $request->type) {
            $query->where('type', $request->type);
        }
        if ($request->has('date_from') && $request->date_from) {
            $query->whereDate('date', '>=', $request->date_from);
        }
        if ($request->has('date_to') && $request->date_to) {
            $query->whereDate('date', '<=', $request->date_to);
        }
        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('category', 'LIKE', "%{$search}%")
                    ->orWhere('reference_no', 'LIKE', "%{$search}%")
                    ->orWhere('note', 'LIKE', "%{$search}%");
            });
        }

        if ($request->has('depot_id') && $request->depot_id) {
            $this->validateDepotAccess($request->depot_id);
            $query->where('depot_id', $request->depot_id);
        }

        $data = $query->orderBy('date', 'desc')->orderBy('id', 'desc')->get();
        return response()->json($data);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'depot_id'     => 'required|exists:depots,id',
            'date'         => 'required|date',
            'type'         => 'required|in:income,expense',
            'amount'       => 'required|numeric|min:0.01',
            'category'     => 'required|string|max:255',
            'reference_no' => 'nullable|string|max:255',
            'note'         => 'nullable|string',
        ]);

        $this->validateDepotAccess($validated['depot_id']);

        $duplicate = DailyTransactionFlow::where('depot_id', $validated['depot_id'])
            ->where('category', $validated['category'])
            ->where('reference_no', $validated['reference_no'] ?? null)
            ->exists();

        if ($duplicate) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Duplicate entry found! Same category and reference already exists for this depot.',
            ], 422);
        }

        $transaction = DailyTransactionFlow::create($validated);

        return response()->json([
            'status'  => 'success',
            'message' => 'Transaction added successfully.',
            'data'    => $transaction,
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
        $transaction = DailyTransactionFlow::findOrFail($id);

        $this->validateDepotAccess($transaction->depot_id);

        $validated = $request->validate([
            'depot_id'     => 'sometimes|exists:depots,id',
            'date'         => 'sometimes|date',
            'type'         => 'sometimes|in:income,expense',
            'amount'       => 'sometimes|numeric|min:0.01',
            'category'     => 'sometimes|string|max:255',
            'reference_no' => 'nullable|string|max:255',
            'note'         => 'nullable|string',
        ]);

        if (isset($validated['depot_id'])) {
            $this->validateDepotAccess($validated['depot_id']);
        }

        $newCategory = $validated['category'] ?? $transaction->category;
        $newReference = $validated['reference_no'] ?? $transaction->reference_no;

        $duplicate = DailyTransactionFlow::where('depot_id', $transaction->depot_id)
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
        $request->validate([
            'start_date' => 'required|date',
            'end_date'   => 'required|date|after_or_equal:start_date',
        ]);

        $user = auth()->user();
        $depotId = $request->depot_id ?? $user->depot_id;

        if ($user->role_id == 1 && !$request->has('depot_id')) {
            return response()->json([
                'error' => 'Please select a depot to generate report.'
            ], 400);
        }

        $this->validateDepotAccess($depotId);

        $startDate = Carbon::parse($request->start_date);
        $endDate   = Carbon::parse($request->end_date);

        $transactions = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startDate, $endDate])
            ->orderBy('date', 'asc')
            ->get();

        $totalIncome  = $transactions->where('type', 'income')->sum('amount');
        $totalExpense = $transactions->where('type', 'expense')->sum('amount');
        $netBalance   = $totalIncome - $totalExpense;

        $rows = [];
        $sl = 1;
        foreach ($transactions as $tx) {
            $rows[] = [
                'sl'        => $sl++,
                'date'      => Carbon::parse($tx->date)->format('d-m-Y'),
                'category'  => $tx->category,
                'reference' => $tx->reference_no ?? '—',
                'type'      => ucfirst($tx->type),
                'income'    => ($tx->type === 'income') ? $tx->amount : 0,
                'expense'   => ($tx->type === 'expense') ? $tx->amount : 0,
            ];
        }

        $depot = DB::table('depots')->find($depotId);
        $data = [
            'depot'         => $depot,
            'startDate'     => $startDate->format('d-m-Y'),
            'endDate'       => $endDate->format('d-m-Y'),
            'rows'          => $rows,
            'totalIncome'   => $totalIncome,
            'totalExpense'  => $totalExpense,
            'netBalance'    => $netBalance,
            'generatedBy'   => $user->name ?? 'System',
        ];

        return Pdf::loadView('pdf.daily_transaction_flow', $data)
            ->setPaper('A4')
            ->stream('daily_transaction_summary.pdf');
    }
}
