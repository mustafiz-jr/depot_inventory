<?php

namespace App\Http\Controllers;

use App\Models\DailyTransactionFlow;
use Illuminate\Http\Request;

class DailyTransactionController extends Controller
{
    public function index(Request $request)
    {
        $query = DailyTransactionFlow::with('depot');

        if ($request->has('depot_id') && $request->depot_id) {
            $query->where('depot_id', $request->depot_id);
        }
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
        $transaction = DailyTransactionFlow::with('depot')->find($id);

        if (!$transaction) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Transaction not found.',
            ], 404);
        }

        return response()->json($transaction);
    }

    public function update(Request $request, $id)
    {
        $transaction = DailyTransactionFlow::find($id);

        if (!$transaction) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Transaction not found.',
            ], 404);
        }

        $validated = $request->validate([
            'depot_id'     => 'sometimes|exists:depots,id',
            'date'         => 'sometimes|date',
            'type'         => 'sometimes|in:income,expense',
            'amount'       => 'sometimes|numeric|min:0.01',
            'category'     => 'sometimes|string|max:255',
            'reference_no' => 'nullable|string|max:255',
            'note'         => 'nullable|string',
        ]);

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
        $transaction = DailyTransactionFlow::find($id);

        if (!$transaction) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Transaction not found.',
            ], 404);
        }

        $transaction->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'Transaction deleted successfully.',
        ]);
    }
}
