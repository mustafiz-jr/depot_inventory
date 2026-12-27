<?php

namespace App\Http\Controllers;

use App\Exports\GenericListExport;
use App\Imports\GenericListImport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Maatwebsite\Excel\Facades\Excel;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use App\Traits\DepotAccessTrait;

class ListImportExportController extends Controller
{
    use DepotAccessTrait;

    
    protected function getModelClass(string $listType): string
    {
        return match ($listType) {
            'customers'  => \App\Models\Customer::class,
            'depots'     => \App\Models\Depot::class,
            'employees'  => \App\Models\Employee::class,
            'loans'      => \App\Models\Loan::class,
            'products'   => \App\Models\Product::class,
            'roles'      => \App\Models\Role::class,
            'suppliers'  => \App\Models\Supplier::class,
            'users'      => \App\Models\User::class,
            default      => abort(404, 'Invalid list type.'),
        };
    }

    
    public function export(string $listType)
    {
        try {
            $user = Auth::user();

            if (!in_array($user->role_id, [1, 2])) {
                return response()->json(['message' => 'Unauthorized.'], 403);
            }

            $modelClass = $this->getModelClass($listType);
            if ($user->role_id != 1 && in_array($listType, ['depots', 'roles', 'users'], true)) {
                return response()->json(['message' => 'Unauthorized.'], 403);
            }
            $query = $modelClass::query();

            if ($user->role_id != 1) {
                $query->where('depot_id', $user->depot_id);
            }

            $data = $query->get();

            return Excel::download(
                new GenericListExport($data),
                "{$listType}_backup_" . now()->format('Y-m-d') . ".xlsx"
            );
        } catch (\Exception $e) {
            Log::error('Export Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Export failed: ' . $e->getMessage()
            ], 500);
        }
    }

   
    public function import(Request $request, string $listType)
    {
        $user = Auth::user();

        if (!in_array($user->role_id, [1, 2])) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validator = Validator::make($request->all(), [
            'file' => 'required|file|mimes:xlsx,xls|max:5120',
            'depot_id' => 'required_if:listType,!=,roles|integer|exists:depots,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $depotId = $request->depot_id ?? null;

        if ($user->role_id != 1 && in_array($listType, ['depots', 'roles', 'users'], true)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        if ($depotId) {
            $this->validateDepotAccess($depotId);
        }

        try {
            $modelClass = $this->getModelClass($listType);
            $import = new GenericListImport($modelClass, $user, $listType, $depotId);
            Excel::import($import, $request->file('file'));

            return response()->json([
                'status' => 'success',
                'message' => 'Excel file imported successfully!',
            ]);
        } catch (\Exception $e) {
            Log::error('Import Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Import failed: ' . $e->getMessage(),
            ], 500);
        }
    }
}
