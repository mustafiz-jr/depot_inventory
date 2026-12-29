<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\Employee;
use App\Models\EmployeeLedger;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\Sale;
use App\Models\SalesItem;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use App\Support\DepotPackageCatalog;
use App\Traits\DepotAccessTrait;
use App\Support\PdfGenerator;
use Illuminate\Http\Request;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class LedgerController extends Controller
{
    use DepotAccessTrait;

    private function checkEffectivePermission(string $permissionName): bool
    {
        $user = auth()->user();
        if (!$user) {
            return false;
        }
        if ($this->isSuperAdminUser($user)) {
            return true;
        }
        if (!$user->depot_id) {
            return false;
        }

        $permId = DB::table('permissions')->where('name', $permissionName)->value('id');
        if (!$permId) {
            return false;
        }

        $hasDepotRows = DB::table('depot_permissions')
            ->where('depot_id', $user->depot_id)
            ->exists();

        if ($hasDepotRows) {
            $flag = DB::table('depot_permissions')
                ->where('depot_id', $user->depot_id)
                ->where('permission_id', $permId)
                ->value('is_enabled');
            if ($flag !== null && !(bool) $flag) {
                return false;
            }
        } else {
            $sub = DepotSubscription::where('depot_id', $user->depot_id)->first();
            $pkgKey = DepotPackageCatalog::normalizePackageKey($sub?->package_key);
            if ($pkgKey === 'half_inventory') {
                $allPermNames = DB::table('permissions')->pluck('name')->all();
                $allowed = DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allPermNames);
                if (!in_array($permissionName, $allowed, true)) {
                    return false;
                }
            }
        }

        return DB::table('role_permissions')
            ->where('role_id', $user->role_id)
            ->where('permission_id', $permId)
            ->exists();
    }

    private function ensureTypePermission(string $type): void
    {
        $perm = match ($type) {
            'customer' => 'customer_ledger.view',
            'supplier' => 'supplier_ledger.view',
            'employee' => 'employee_ledger.view',
            'loan'     => 'loans.view',
            default    => abort(400, 'Invalid ledger type'),
        };

        if (!$this->checkEffectivePermission($perm)) {
            abort(403, 'This feature is disabled for your depot package or role.');
        }
    }


    public function print(Request $request)
    {
        try {
            $request->validate([
                'type'       => 'required|in:customer,supplier,employee,loan',
                'id'         => 'required|integer',
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
                'depot_id'   => 'nullable|integer|exists:depots,id',
            ]);

            $type = $request->type;
            $this->ensureTypePermission($type);
            $user = auth()->user();
            $isSuperAdmin = ((int) $user->role_id === 1)
                || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

            if (!$isSuperAdmin) {
                $canPrintLedger = DB::table('role_permissions')
                    ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
                    ->where('role_permissions.role_id', $user->role_id)
                    ->where('permissions.name', 'reports.ledger_print')
                    ->exists();
                if (!$canPrintLedger) {
                    return response()->json([
                        'message' => 'You do not have permission to print ledger reports.',
                        'code' => 'PERMISSION_DENIED',
                    ], 403);
                }
            }

            $entityId = $request->id;
            $startDate = $request->start_date;
            $endDate = $request->end_date;

            $entityDepotId = $this->getDepotIdFromEntity($type, $entityId);
            $depotId = $request->depot_id ? (int) $request->depot_id : $entityDepotId;

            if ($entityDepotId !== $depotId) {
                return response()->json(['error' => 'Entity does not belong to the selected depot.'], 403);
            }

            $this->validateDepotAccess($entityDepotId);

            $data = $this->fetchLedgerData($type, $entityId, $startDate, $endDate, $depotId);

            $depot = $data['depot'] ?? Depot::find($depotId);

            $viewData = array_merge($data, [
                'depot'         => $depot,
                'type'          => $type,
                'startDate'     => $startDate,
                'endDate'       => $endDate,
            ]);

            return PdfGenerator::stream(
                'pdf.ledger_report',
                $viewData,
                'Ledger_Report_' . date('Ymd_His') . '.pdf',
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
                $depot->name ?? 'Company',
                0.08
            );
        } catch (\Illuminate\Validation\ValidationException $e) {
            throw $e;
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            throw $e;
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json(['error' => 'Entity not found.'], 404);
        } catch (\Exception $e) {
            Log::error('Ledger print error: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to generate ledger report: ' . $e->getMessage()], 500);
        }
    }

    /**
     * Helper: Get depot_id from entity
     */
    private function getDepotIdFromEntity($type, $entityId)
    {
        switch ($type) {
            case 'customer':
                return Customer::findOrFail($entityId)->depot_id;
            case 'supplier':
                return Supplier::findOrFail($entityId)->depot_id;
            case 'employee':
                return Employee::findOrFail($entityId)->depot_id;
            case 'loan':
                return Loan::findOrFail($entityId)->depot_id;
            default:
                abort(400, 'Invalid ledger type');
        }
    }

    /**
     * Fetch ledger data for a specific entity
     */
    private function fetchLedgerData($type, $entityId, $startDate, $endDate, $depotId)
    {
        switch ($type) {
            case 'customer':
                $entity = Customer::where('id', $entityId)
                    ->where('depot_id', $depotId)
                    ->firstOrFail();

                $openingBalance = CustomerLedger::where('customer_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(credit - debit) as balance')
                    ->value('balance') ?? 0;

                $entries = CustomerLedger::with(['payment', 'sale', 'salesReturn'])
                    ->where('customer_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $entity->only(['id', 'organization_name', 'owner_name', 'phone', 'email', 'address']);
                $debitLabel = 'Debit (Sale / Due)';
                $creditLabel = 'Credit (Collection)';
                $balanceFormula = 'credit - debit';

                $particularsBuilder = function ($entry) {
                    $parts = [];
                    $type = strtolower($entry->type);


                    if ($type == 'sale' && $entry->sale) {
                        $parts[] = 'Sale';
                        if ($entry->sale->note) $parts[] = $entry->sale->note;
                    } elseif ($type == 'sales return' && $entry->salesReturn) {
                        $parts[] = 'Sales Return';
                        if ($entry->salesReturn->note) $parts[] = $entry->salesReturn->note;
                    } elseif (in_array($type, ['payment', 'adjustment']) && $entry->payment) {
                        $parts[] = ucfirst($entry->payment->transaction_type ?? '');
                        if ($entry->payment->note) $parts[] = $entry->payment->note;
                        if ($entry->payment->payment_method) $parts[] = $entry->payment->payment_method;
                    } else {
                        $parts[] = ucfirst($type);
                    }

                    return implode(' | ', array_filter($parts)) ?: '—';
                };
                break;

            case 'supplier':
                $entity = Supplier::where('id', $entityId)
                    ->where('depot_id', $depotId)
                    ->firstOrFail();

                $openingBalance = SupplierLedger::where('supplier_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(debit - credit) as balance')
                    ->value('balance') ?? 0;

                $entries = SupplierLedger::with(['payment', 'purchase', 'purchaseReturn'])
                    ->where('supplier_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $entity->only(['id', 'company_name', 'agent_name', 'phone', 'email', 'address']);
                $debitLabel = 'Debit (Payment)';
                $creditLabel = 'Credit (Purchase)';
                $balanceFormula = 'debit - credit';

                $particularsBuilder = function ($entry) {
                    $parts = [];
                    $type = strtolower($entry->type);

                    if ($type == 'purchase' && $entry->purchase) {
                        $parts[] = 'Purchase';
                        if ($entry->purchase->note) $parts[] = $entry->purchase->note;
                    } elseif ($type == 'purchase return' && $entry->purchaseReturn) {
                        $parts[] = 'Purchase Return';
                        if ($entry->purchaseReturn->note) $parts[] = $entry->purchaseReturn->note;
                    } elseif (in_array($type, ['payment', 'adjustment']) && $entry->payment) {
                        $parts[] = ucfirst($entry->payment->transaction_type ?? '');
                        if ($entry->payment->note) $parts[] = $entry->payment->note;
                        if ($entry->payment->payment_method) $parts[] = $entry->payment->payment_method;
                    } else {
                        $parts[] = ucfirst($type);
                    }

                    return implode(' | ', array_filter($parts)) ?: '—';
                };
                break;

            case 'employee':
                $entity = Employee::where('id', $entityId)
                    ->where('depot_id', $depotId)
                    ->firstOrFail();

                $openingBalance = EmployeeLedger::where('employee_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(debit - credit) as balance')
                    ->value('balance') ?? 0;

                $entries = EmployeeLedger::with('salary')
                    ->where('employee_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $entity->only(['id', 'name', 'designation', 'phone', 'email', 'address', 'joining_date', 'salary']);
                $debitLabel = 'Debit (Salary Paid)';
                $creditLabel = 'Credit (Salary Generated)';
                $balanceFormula = 'debit - credit';

                $particularsBuilder = function ($entry) {
                    $parts = [];
                    if ($entry->salary) {
                        $parts[] = 'Salary';
                        if ($entry->salary->payment_type) $parts[] = ucfirst($entry->salary->payment_type);
                        if ($entry->salary->note) $parts[] = $entry->salary->note;

                        $details = [];
                        if ($entry->salary->base_salary) $details[] = 'Base ' . number_format($entry->salary->base_salary, 2);
                        if ($entry->salary->bonus) $details[] = 'Bonus ' . number_format($entry->salary->bonus, 2);
                        if ($entry->salary->deduction) $details[] = 'Deduct ' . number_format($entry->salary->deduction, 2);
                        if ($details) $parts[] = implode(' | ', $details);
                    } else {
                        $parts[] = ucfirst($entry->type ?? '');
                    }
                    return implode(' | ', array_filter($parts)) ?: '—';
                };
                break;

            case 'loan':
                $entity = Loan::where('id', $entityId)
                    ->where('depot_id', $depotId)
                    ->firstOrFail();

                $openingBalance = LoanLedger::where('loan_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(credit - debit) as balance')
                    ->value('balance') ?? 0;

                $entries = LoanLedger::with('payment')
                    ->where('loan_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $entity->only(['id', 'lender_name', 'lender_type', 'lender_phone', 'principal_amount', 'annual_interest_rate', 'loan_duration_value', 'loan_duration_unit', 'start_date', 'end_date', 'note']);
                $debitLabel = 'Debit (Interest)';
                $creditLabel = 'Credit (Payment)';
                $balanceFormula = 'credit - debit';

                $particularsBuilder = function ($entry) {
                    $parts = [];
                    $type = strtolower($entry->type ?? '');

                    if ($entry->payment) {
                        $parts[] = 'Loan Payment';
                        if ($entry->payment->note) $parts[] = $entry->payment->note;
                        if ($entry->payment->payment_method) $parts[] = $entry->payment->payment_method;
                        $details = [];
                        if ($entry->payment->principal_paid) $details[] = 'P ' . number_format($entry->payment->principal_paid, 2);
                        if ($entry->payment->interest_paid) $details[] = 'I ' . number_format($entry->payment->interest_paid, 2);
                        if ($details) $parts[] = implode(' | ', $details);
                    } else {
                        $parts[] = ucfirst($type);
                    }

                    return implode(' | ', array_filter($parts)) ?: '—';
                };
                break;

            default:
                abort(400, 'Invalid ledger type');
        }

        $runningBalance = $openingBalance;
        $rows = [];
        foreach ($entries as $entry) {
            $debit = (float) ($entry->debit ?? 0);
            $credit = (float) ($entry->credit ?? 0);

            if ($balanceFormula === 'credit - debit') {
                $runningBalance = $runningBalance + $credit - $debit;
            } else {
                $runningBalance = $runningBalance + $debit - $credit;
            }

            $rows[] = [
                'date'          => $entry->date ?? optional($entry->created_at)->toDateString() ?? $startDate,
                'reference_no'  => $entry->reference_no ?? '—',
                'particulars'   => $particularsBuilder($entry),
                'debit'         => $debit,
                'credit'        => $credit,
                'balance'       => $runningBalance,
            ];
        }

        $depot = $entity->depot ?? null;

        return [
            'opening_balance' => $openingBalance,
            'rows'            => $rows,
            'entityInfo'      => $entityInfo,
            'depot'           => $depot,
            'debitLabel'      => $debitLabel,
            'creditLabel'     => $creditLabel,
        ];
    }


    public function dueReport(Request $request, $type)
    {
        try {
            $request->validate([
                'depot_id' => 'nullable|integer|exists:depots,id',
            ]);

            $user = auth()->user();


            $depotId = $request->depot_id ?? $user->depot_id;

            if ($user->role_id == 1 && !$request->has('depot_id')) {
                return response()->json(['error' => 'Please select a depot.'], 400);
            }

            $this->ensureTypePermission($type);
            $this->validateDepotAccess($depotId);

            $isSuperAdmin = ((int) $user->role_id === 1)
                || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

            if (!$isSuperAdmin) {
                $neededDuePerm = in_array($type, ['customer', 'supplier'], true)
                    ? 'reports.due_customer_supplier'
                    : (in_array($type, ['loan', 'employee'], true) ? 'reports.due_loan_employee' : null);

                if ($neededDuePerm !== null) {
                    $hasDuePerm = DB::table('role_permissions')
                        ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
                        ->where('role_permissions.role_id', $user->role_id)
                        ->where('permissions.name', $neededDuePerm)
                        ->exists();

                    if (!$hasDuePerm) {
                        return response()->json([
                            'message' => 'You do not have permission to view this due summary report.',
                            'code' => 'PERMISSION_DENIED',
                        ], 403);
                    }
                }
            }

            $data = $this->prepareDueData($type, $depotId);

            return PdfGenerator::stream(
                'pdf.due_report',
                $data,
                $type . '_due_list_' . date('Ymd_His') . '.pdf',
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
                $data['depot']->name ?? 'Company',
                0.08
            );
        } catch (\Illuminate\Validation\ValidationException $e) {
            throw $e;
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            throw $e;
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json(['error' => 'Depot not found.'], 404);
        } catch (\Exception $e) {
            Log::error('Due report error: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to generate due report: ' . $e->getMessage()], 500);
        }
    }


    private function prepareDueData($type, $depotId)
    {
        $depot = Depot::findOrFail($depotId);
        $rows = [];
        $totalDue = 0;
        $totalPayable = 0;

        switch ($type) {
            case 'customer':
                $entities = Customer::where('depot_id', $depotId)->get(['id', 'organization_name', 'owner_name', 'phone', 'email']);
                $sums = CustomerLedger::where('depot_id', $depotId)
                    ->selectRaw('customer_id, SUM(debit) as total_debit, SUM(credit) as total_credit')
                    ->groupBy('customer_id')
                    ->get()
                    ->keyBy('customer_id');

                foreach ($entities as $entity) {
                    $rowSum = $sums->get($entity->id);
                    $balance = (float) ($rowSum->total_credit ?? 0) - (float) ($rowSum->total_debit ?? 0);
                    $rows[] = [
                        'organization' => e($entity->organization_name),
                        'owner'        => e($entity->owner_name),
                        'phone'        => e($entity->phone),
                        'email'        => e($entity->email),
                        'balance'      => $balance,
                    ];
                    if ($balance < 0) $totalDue += $balance;
                    if ($balance > 0) $totalPayable += abs($balance);
                }
                break;

            case 'supplier':
                $entities = Supplier::where('depot_id', $depotId)->get(['id', 'company_name', 'agent_name', 'phone', 'email']);
                $sums = SupplierLedger::where('depot_id', $depotId)
                    ->selectRaw('supplier_id, SUM(debit) as total_debit, SUM(credit) as total_credit')
                    ->groupBy('supplier_id')
                    ->get()
                    ->keyBy('supplier_id');

                foreach ($entities as $entity) {
                    $rowSum = $sums->get($entity->id);
                    $balance = (float) ($rowSum->total_debit ?? 0) - (float) ($rowSum->total_credit ?? 0);
                    $rows[] = [
                        'company' => e($entity->company_name),
                        'agent'   => e($entity->agent_name),
                        'phone'   => e($entity->phone),
                        'email'   => e($entity->email),
                        'balance' => $balance,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            case 'employee':
                $entities = Employee::where('depot_id', $depotId)->get(['id', 'name', 'designation', 'salary', 'phone', 'email']);
                $sums = EmployeeLedger::where('depot_id', $depotId)
                    ->selectRaw('employee_id, SUM(debit) as total_debit, SUM(credit) as total_credit')
                    ->groupBy('employee_id')
                    ->get()
                    ->keyBy('employee_id');

                foreach ($entities as $entity) {
                    $rowSum = $sums->get($entity->id);
                    $balance = (float) ($rowSum->total_debit ?? 0) - (float) ($rowSum->total_credit ?? 0);
                    $rows[] = [
                        'name'        => e($entity->name),
                        'designation' => e($entity->designation),
                        'salary'      => $entity->salary,
                        'phone'       => e($entity->phone),
                        'email'       => e($entity->email),
                        'balance'     => $balance,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            case 'loan':
                $entities = Loan::where('depot_id', $depotId)->get(['id', 'lender_name', 'lender_type', 'principal_amount', 'lender_phone']);
                $sums = LoanLedger::where('depot_id', $depotId)
                    ->selectRaw('loan_id, SUM(debit) as total_debit, SUM(credit) as total_credit')
                    ->groupBy('loan_id')
                    ->get()
                    ->keyBy('loan_id');

                foreach ($entities as $entity) {
                    $rowSum = $sums->get($entity->id);
                    $balance = (float) ($rowSum->total_credit ?? 0) - (float) ($rowSum->total_debit ?? 0);
                    $rows[] = [
                        'lender'       => e($entity->lender_name),
                        'type'         => e($entity->lender_type),
                        'principal'    => $entity->principal_amount,
                        'lender_phone' => e($entity->lender_phone),
                        'balance'      => $balance,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            default:
                abort(400, 'Invalid type');
        }

        usort($rows, fn($a, $b) => $b['balance'] <=> $a['balance']);

        return [
            'type'          => $type,
            'depot'         => $depot,
            'rows'          => $rows,
            'totalDue'      => $totalDue,
            'totalPayable'  => $totalPayable,
        ];
    }


    public function monthlyYearlyProfitReport(Request $request)
    {
        try {
            $validated = $request->validate([
                'start_date' => 'required|date',
                'end_date'   => 'required|date|after_or_equal:start_date',
                'depot_id'   => 'nullable|integer|exists:depots,id',
                'view_mode'  => 'nullable|in:invoice,product',
            ]);

            $user = auth()->user();
            $depotId = $user->depot_id;

            if ($this->isSuperAdminUser($user) && empty($validated['depot_id'])) {
                return response()->json(['error' => 'Please select a depot.'], 400);
            }

            if (!empty($validated['depot_id'])) {
                $depotId = (int) $validated['depot_id'];
            }

            $this->validateDepotAccess($depotId);

            $depot = Depot::findOrFail($depotId);

            $startDate = $validated['start_date'];
            $endDate   = $validated['end_date'];
            $viewMode  = $validated['view_mode'] ?? 'invoice';
            $periodLabel = date('d-m-Y', strtotime($startDate)) . ' to ' . date('d-m-Y', strtotime($endDate));

            $reportData = [];
            $rowSaleSum = 0.0;
            $rowCostSum = 0.0;
            $rowProfitSum = 0.0;

            if ($viewMode === 'product') {
                // Aggregated per product (SQL GROUP BY) — renders a full year in ~1s instead of thousands of line rows.
                $rows = DB::table('sales_items as si')
                    ->join('sales as s', 's.id', '=', 'si.sale_id')
                    ->join('products as p', function ($join) use ($depotId) {
                        $join->on('p.id', '=', 'si.product_id')
                            ->where('p.depot_id', '=', $depotId);
                    })
                    ->where('s.depot_id', $depotId)
                    ->whereBetween('s.date', [$startDate, $endDate])
                    ->select(
                        'p.id',
                        'p.name as product_name',
                        'p.code as product_code',
                        'p.small_unit_name as unit_name',
                        DB::raw('SUM(si.quantity) as total_qty'),
                        DB::raw('SUM(COALESCE(si.free_quantity, 0)) as total_free_qty'),
                        DB::raw('SUM(si.total_price) as total_sale'),
                        DB::raw('SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(p.buy_price_small_unit, 0)) as total_cost')
                    )
                    ->groupBy('p.id', 'p.name', 'p.code', 'p.small_unit_name')
                    ->orderByDesc(DB::raw('SUM(si.total_price) - SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(p.buy_price_small_unit, 0))'))
                    ->get();

                foreach ($rows as $row) {
                    $sale = round((float) $row->total_sale, 2);
                    $cost = round((float) $row->total_cost, 2);
                    $profit = round($sale - $cost, 2);
                    $margin = $sale > 0 ? round(($profit / $sale) * 100, 1) : 0.0;

                    $rowSaleSum += $sale;
                    $rowCostSum += $cost;
                    $rowProfitSum += $profit;

                    $reportData[] = (object) [
                        'product_name' => $row->product_name,
                        'product_code' => $row->product_code,
                        'unit_name'    => $row->unit_name ?: 'Pcs',
                        'total_qty'    => (float) $row->total_qty,
                        'free_qty'     => (float) $row->total_free_qty,
                        'sale_amount'  => $sale,
                        'cost_amount'  => $cost,
                        'profit'       => $profit,
                        'margin'       => $margin,
                    ];
                }
            } else {
                // Aggregated per invoice via cost subquery (prevents duplicating sales.total_amount).
                $costSub = DB::table('sales_items as si')
                    ->join('sales as sx', 'sx.id', '=', 'si.sale_id')
                    ->join('products as p', function ($join) use ($depotId) {
                        $join->on('p.id', '=', 'si.product_id')
                            ->where('p.depot_id', '=', $depotId);
                    })
                    ->where('sx.depot_id', $depotId)
                    ->select(
                        'si.sale_id',
                        DB::raw('SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(p.buy_price_small_unit, 0)) as total_cost'),
                        DB::raw('SUM(COALESCE(si.free_quantity, 0)) as total_free_qty')
                    )
                    ->groupBy('si.sale_id');

                $rows = DB::table('sales as s')
                    ->leftJoinSub($costSub, 'sc', fn($join) => $join->on('sc.sale_id', '=', 's.id'))
                    ->leftJoin('customers as c', function ($join) use ($depotId) {
                        $join->on('c.id', '=', 's.customer_id')
                            ->where('c.depot_id', '=', $depotId);
                    })
                    ->leftJoin('employees as e', function ($join) use ($depotId) {
                        $join->on('e.id', '=', 's.employee_id')
                            ->where('e.depot_id', '=', $depotId);
                    })
                    ->where('s.depot_id', $depotId)
                    ->whereBetween('s.date', [$startDate, $endDate])
                    ->select(
                        's.invoice_no',
                        's.date as invoice_date',
                        's.total_amount',
                        's.discount_amount',
                        'c.organization_name as customer_name',
                        'e.name as employee_name',
                        DB::raw('COALESCE(sc.total_cost, 0) as total_cost'),
                        DB::raw('COALESCE(sc.total_free_qty, 0) as total_free_qty')
                    )
                    ->orderBy('s.date', 'desc')
                    ->orderBy('s.id', 'desc')
                    ->get();

                foreach ($rows as $row) {
                    $sale = round((float) $row->total_amount, 2);
                    $cost = round((float) $row->total_cost, 2);
                    $profit = round($sale - $cost, 2);
                    $buyer = $row->customer_name
                        ?: ($row->employee_name ? $row->employee_name . ' (Emp)' : 'Walk-in');

                    $rowSaleSum += $sale;
                    $rowCostSum += $cost;
                    $rowProfitSum += $profit;

                    $reportData[] = (object) [
                        'invoice_no'   => $row->invoice_no,
                        'invoice_date' => $row->invoice_date,
                        'customer'     => $buyer,
                        'discount'     => round((float) ($row->discount_amount ?? 0), 2),
                        'free_qty'     => (float) $row->total_free_qty,
                        'sale_amount'  => $sale,
                        'cost_amount'  => $cost,
                        'profit'       => $profit,
                    ];
                }
            }

            // Use the shared ProfitSummary calculation so PDF matches Settings summary 100%.
            $summary = \App\Support\ProfitSummary::calculate((int) $depotId, $startDate, $endDate);

            return PdfGenerator::stream(
                'pdf.monthly_yearly_profit_report',
                [
                    'depot'        => $depot,
                    'start_date'   => $startDate,
                    'end_date'     => $endDate,
                    'period_label' => $periodLabel,
                    'viewMode'     => $viewMode,
                    'reportData'   => $reportData,
                    'rowSaleSum'   => round($rowSaleSum, 2),
                    'rowCostSum'   => round($rowCostSum, 2),
                    'itemProfitSum' => round($rowProfitSum, 2),
                    'totalProfit'  => $summary['net_profit'],
                    'summary'      => $summary,
                ],
                'profit_report_' . $viewMode . '_' . date('Ymd_His') . '.pdf',
                'A4',
                'P',
                ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
                $depot->name ?? 'Company',
                0.08
            );
        } catch (\Illuminate\Validation\ValidationException $e) {
            throw $e;
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Profit report error: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to generate profit report: ' . $e->getMessage()], 500);
        }
    }
}
