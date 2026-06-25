<?php

namespace App\Http\Controllers;

use App\Exports\GenericListExport;
use App\Imports\GenericListImport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Maatwebsite\Excel\Facades\Excel;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

class ListImportExportController extends Controller
{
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
            $modelClass = $this->getModelClass($listType);
            $query = $modelClass::query();
            if ($listType !== 'roles') {
                $isSuperAdmin = ($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin');
                if (!$isSuperAdmin) {
                    $query->where('depot_id', $user->depot_id);
                }
            }
            $data = $query->get();
            if ($data->isEmpty()) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'No data found to export for this list.'
                ], 404);
            }
            return Excel::download(
                new GenericListExport($data),
                "{$listType}_backup_" . now()->format('Y-m-d') . ".xlsx"
            );
        } catch (\Exception $e) {
            Log::error('Export Error: ' . $e->getMessage());
            Log::error('Trace: ' . $e->getTraceAsString());
            return response()->json([
                'status' => 'error',
                'message' => 'Export failed: ' . $e->getMessage()
            ], 500);
        }
    }

    public function import(Request $request, string $listType)
    {
        $user = Auth::user();
        $validator = Validator::make($request->all(), [
            'file' => 'required|file|mimes:xlsx,xls|max:5120',
        ]);
        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }
        try {
            $modelClass = $this->getModelClass($listType);
            $import = new GenericListImport($modelClass, $user, $listType);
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
