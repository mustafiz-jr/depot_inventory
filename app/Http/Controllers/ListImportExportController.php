<?php

namespace App\Http\Controllers;

use App\Exports\GenericListExport;
use App\Imports\GenericListImport;
use App\Traits\DepotAccessTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Maatwebsite\Excel\Facades\Excel;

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
            $modelClass = $this->getModelClass($listType);

            if (!$this->isSuperAdminUser($user) && in_array($listType, ['depots', 'roles', 'users'], true)) {
                return response()->json(['message' => 'Unauthorized.'], 403);
            }

            $query = $modelClass::query();
            $this->filterByDepot($query);
            $data = $query->get();

            $extraExclude = [];
            if ($listType === 'products' && !\App\Support\ImpersonationContext::hasFullDepotAccess($user)) {
                $rolePerms = DB::table('role_permissions')
                    ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
                    ->where('role_permissions.role_id', $user->role_id)
                    ->whereIn('permissions.name', ['products.view_buy_price', 'products.view_sale_price'])
                    ->pluck('permissions.name')
                    ->all();

                if (!in_array('products.view_buy_price', $rolePerms, true)) {
                    $extraExclude[] = 'buy_price_big_unit';
                    $extraExclude[] = 'buy_price_small_unit';
                }
                if (!in_array('products.view_sale_price', $rolePerms, true)) {
                    $extraExclude[] = 'sale_price_big_unit';
                    $extraExclude[] = 'sale_price_small_unit';
                }
            }

            return Excel::download(
                new GenericListExport($data, $extraExclude),
                "{$listType}_backup_" . now()->format('Y-m-d') . ".xlsx"
            );
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('Export Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Export failed. Please try again later.',
            ], 500);
        }
    }

    public function import(Request $request, string $listType)
    {
        $user = Auth::user();

        // Restrict generic Excel import for privileged entities
        if (in_array($listType, ['depots', 'roles', 'users'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Generic Excel import is disabled for system accounts and roles.',
            ], 403);
        }

        $modelClass = $this->getModelClass($listType);

        $validator = Validator::make($request->all(), [
            'file' => 'required|file|mimes:xlsx,xls|max:5120',
            'depot_id' => [
                Rule::requiredIf($this->isSuperAdminUser($user)),
                'nullable',
                'integer',
                'exists:depots,id',
            ],
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $depotId = $this->isSuperAdminUser($user)
            ? (int) $request->input('depot_id')
            : (int) ($user?->depot_id ?? 0);

        if ($depotId <= 0) {
            return response()->json(['message' => 'A valid depot ID is required.'], 403);
        }

        if ($request->filled('depot_id')) {
            $this->validateDepotAccess((int) $request->input('depot_id'));
        } else {
            $this->validateDepotAccess($depotId);
        }

        try {
            $import = new GenericListImport($modelClass, $user, $listType, $depotId);
            Excel::import($import, $request->file('file'));

            return response()->json([
                'status' => 'success',
                'message' => 'Excel file imported successfully!',
            ]);
        } catch (\RuntimeException $e) {
            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 422);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('Import Error: ' . $e->getMessage());
            return response()->json([
                'status' => 'error',
                'message' => 'Import failed. Please check the Excel format and try again.',
            ], 500);
        }
    }
}
