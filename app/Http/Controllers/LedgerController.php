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
use App\Support\BalanceSignFormatter;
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
                $type === 'loan' ? 'L' : 'P',
                $type === 'loan'
                    ? ['top' => 28, 'right' => 8, 'bottom' => 22, 'left' => 8, 'header' => 6, 'footer' => 6]
                    : ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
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
            return response()->json(['error' => 'Failed to generate ledger report. Please try again.'], 500);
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

                $openingBalance = (float) (CustomerLedger::where('customer_id', $entityId)
                    ->where('depot_id', $depotId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('COALESCE(SUM(debit - credit), 0) as balance')
                    ->value('balance') ?? 0);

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
                $balanceFormula = 'debit - credit';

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

                $scheduleService = app(\App\Services\LoanScheduleService::class);
                $allLoanLedgers = LoanLedger::where('loan_id', $entityId)->where('depot_id', $depotId)->get();
                $allLoanPayments = \App\Models\LoanPayment::where('loan_id', $entityId)->where('depot_id', $depotId)->get();
                $allLoanSchedules = $entity->schedules()->where('depot_id', $depotId)->get();
                $loanBreakdown = $scheduleService->getLoanBreakdown($entity, $allLoanLedgers, $allLoanPayments, $allLoanSchedules);

                // Batch-prefetch linked DTF rows for cheque/channel/ref metadata (no N+1)
                $dtfIds = $entries->map(fn($e) => $e->payment?->daily_transaction_id)->filter()->unique()->values()->all();
                $dtfMap = !empty($dtfIds)
                    ? DB::table('daily_transaction_flows')
                        ->where('depot_id', $depotId)
                        ->whereIn('id', $dtfIds)
                        ->get(['id', 'payment_method', 'payment_channel', 'bank_name', 'cheque_no', 'transaction_ref'])
                        ->keyBy('id')
                    : collect();

                $entityInfo = $entity->only([
                    'id', 'loan_code', 'lender_name', 'lender_type', 'lender_phone',
                    'principal_amount', 'annual_interest_rate', 'rate_period',
                    'interest_type', 'accrual_mode', 'accrual_trigger', 'due_day',
                    'loan_duration_value', 'loan_duration_unit', 'start_date', 'end_date',
                    'status', 'closure_type', 'closed_at', 'note',
                ]);
                $entityInfo['loan_code_display'] = $loanBreakdown['loan_code_display'] ?? $scheduleService->loanCodeDisplay($entity);

                $debitLabel = 'Debit (+Owed)';
                $creditLabel = 'Credit (-Owed)';
                $balanceFormula = 'credit - debit';

                $particularsBuilder = function ($entry) use ($dtfMap) {
                    $parts = [];
                    if ($entry->payment) {
                        $pm = $entry->payment;
                        $dtf = $pm->daily_transaction_id ? $dtfMap->get($pm->daily_transaction_id) : null;
                        $method = $dtf->payment_method ?? $pm->payment_method;
                        if ($method) $parts[] = ucfirst(str_replace('_', ' ', (string) $method));
                        $channel = $dtf->payment_channel ?? $pm->payment_channel;
                        if ($channel) $parts[] = ucfirst(str_replace('_', ' ', (string) $channel));
                        if (!empty($dtf?->cheque_no)) $parts[] = 'Chq #' . $dtf->cheque_no;
                        $trxRef = $dtf->transaction_ref ?? $pm->transaction_ref;
                        if ($trxRef) $parts[] = 'Ref: ' . $trxRef;
                        if ($pm->note) $parts[] = $pm->note;
                        $details = [];
                        if ((float) ($pm->principal_paid ?? 0) > 0) $details[] = 'P ' . number_format((float) $pm->principal_paid, 2);
                        if ((float) ($pm->interest_paid ?? 0) > 0) $details[] = 'I ' . number_format((float) $pm->interest_paid, 2);
                        if ((float) ($pm->charge_paid ?? 0) > 0) $details[] = 'Chg ' . number_format((float) $pm->charge_paid, 2);
                        if ($details) $parts[] = implode(', ', $details);
                    }
                    if (!empty($entry->reference_note)) {
                        $parts[] = $entry->reference_note;
                    }
                    return implode(' | ', array_filter($parts)) ?: '—';
                };
                break;

            default:
                abort(400, 'Invalid ledger type');
        }

        $runningBalance = BalanceSignFormatter::normalizeFromRaw($type, (float) $openingBalance, $balanceFormula);
        $openingBalance = $runningBalance;
        $rows = [];
        foreach ($entries as $entry) {
            $debit = (float) ($entry->debit ?? 0);
            $credit = (float) ($entry->credit ?? 0);

            $runningBalance = BalanceSignFormatter::runningBalanceAfterRow($type, $runningBalance, $debit, $credit);
            $rowMeta = BalanceSignFormatter::describe($type, $runningBalance);

            $rowArr = [
                'date'          => $entry->date ?? optional($entry->created_at)->toDateString() ?? $startDate,
                'reference_no'  => $entry->reference_no ?? '—',
                'particulars'   => $particularsBuilder($entry),
                'debit'         => $debit,
                'credit'        => $credit,
                'balance'       => $runningBalance,
                'balance_meta'  => $rowMeta,
            ];

            if ($type === 'loan') {
                $inferred = $scheduleService->inferLegacyLedgerMeta($entry, $entry->payment);
                $rowArr['entry_type_display'] = $inferred['entry_type_display'];
                $rowArr['entry_label_en'] = $inferred['entry_label_en'];
                $rowArr['entry_label_bn'] = $inferred['entry_label_bn'];
                $rowArr['principal_delta'] = $entry->principal_delta !== null ? (float) $entry->principal_delta : null;
                $rowArr['interest_delta'] = $entry->interest_delta !== null ? (float) $entry->interest_delta : null;
                $rowArr['charge_delta'] = $entry->charge_delta !== null ? (float) $entry->charge_delta : null;
            }

            $rows[] = $rowArr;
        }

        $closingMeta = BalanceSignFormatter::describe($type, $runningBalance);
        $depot = $entity->depot ?? null;

        return [
            'opening_balance' => $openingBalance,
            'closing_balance' => $runningBalance,
            'balance_meta'    => $closingMeta,
            'rows'            => $rows,
            'entityInfo'      => $entityInfo,
            'depot'           => $depot,
            'debitLabel'      => $debitLabel,
            'creditLabel'     => $creditLabel,
            'loanBreakdown'   => $type === 'loan' ? ($loanBreakdown ?? null) : null,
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

            $data = $this->prepareDueData($type, $depotId, $request);

            return PdfGenerator::stream(
                'pdf.due_report',
                $data,
                $type . '_due_list_' . date('Ymd_His') . '.pdf',
                'A4',
                $type === 'loan' ? 'L' : 'P',
                $type === 'loan'
                    ? ['top' => 28, 'right' => 8, 'bottom' => 22, 'left' => 8, 'header' => 6, 'footer' => 6]
                    : ['top' => 30, 'right' => 10, 'bottom' => 26, 'left' => 10, 'header' => 7, 'footer' => 7],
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


    private function prepareDueData($type, $depotId, ?Request $request = null)
    {
        $depot = Depot::findOrFail($depotId);
        $rows = [];
        $totalDue = 0;
        $totalPayable = 0;
        $loanSplitSummary = null;
        $appliedFilters = [];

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
                    $balance = BalanceSignFormatter::computeDisplayBalance(
                        'customer',
                        (float) ($rowSum->total_debit ?? 0),
                        (float) ($rowSum->total_credit ?? 0)
                    );
                    $meta = BalanceSignFormatter::describe('customer', $balance);
                    $rows[] = [
                        'organization' => e($entity->organization_name),
                        'owner'        => e($entity->owner_name),
                        'phone'        => e($entity->phone),
                        'email'        => e($entity->email),
                        'balance'      => $balance,
                        'balance_meta' => $meta,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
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
                    $balance = BalanceSignFormatter::computeDisplayBalance(
                        'supplier',
                        (float) ($rowSum->total_debit ?? 0),
                        (float) ($rowSum->total_credit ?? 0)
                    );
                    $meta = BalanceSignFormatter::describe('supplier', $balance);
                    $rows[] = [
                        'company'      => e($entity->company_name),
                        'agent'        => e($entity->agent_name),
                        'phone'        => e($entity->phone),
                        'email'        => e($entity->email),
                        'balance'      => $balance,
                        'balance_meta' => $meta,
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
                    $balance = BalanceSignFormatter::computeDisplayBalance(
                        'employee',
                        (float) ($rowSum->total_debit ?? 0),
                        (float) ($rowSum->total_credit ?? 0)
                    );
                    $meta = BalanceSignFormatter::describe('employee', $balance);
                    $rows[] = [
                        'name'         => e($entity->name),
                        'designation'  => e($entity->designation),
                        'salary'       => $entity->salary,
                        'phone'        => e($entity->phone),
                        'email'        => e($entity->email),
                        'balance'      => $balance,
                        'balance_meta' => $meta,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            case 'loan':
                $lenderTypeFilter = strtolower(trim((string) ($request?->query('lender_type', 'all'))));
                $statusFilter = strtolower(trim((string) ($request?->query('status', 'all'))));
                $accrualModeFilter = strtolower(trim((string) ($request?->query('accrual_mode', 'all'))));

                if (!in_array($lenderTypeFilter, ['all', 'bank', 'private_investor'], true)) {
                    $lenderTypeFilter = 'all';
                }
                if (!in_array($statusFilter, ['all', 'active', 'completed', 'inactive'], true)) {
                    $statusFilter = 'all';
                }
                if (!in_array($accrualModeFilter, ['all', 'principal_only', 'legacy_total'], true)) {
                    $accrualModeFilter = 'all';
                }

                $appliedFilters = [
                    'lender_type' => $lenderTypeFilter,
                    'status' => $statusFilter,
                    'accrual_mode' => $accrualModeFilter,
                ];

                $loanQuery = Loan::where('depot_id', $depotId);
                if ($lenderTypeFilter !== 'all') {
                    $loanQuery->where('lender_type', $lenderTypeFilter);
                }
                if ($statusFilter !== 'all') {
                    $loanQuery->where('status', $statusFilter);
                }
                if ($accrualModeFilter !== 'all') {
                    if ($accrualModeFilter === 'legacy_total') {
                        $loanQuery->where(function ($q) {
                            $q->where('accrual_mode', 'legacy_total')->orWhereNull('accrual_mode');
                        });
                    } else {
                        $loanQuery->where('accrual_mode', $accrualModeFilter);
                    }
                }

                $entities = $loanQuery->orderBy('id', 'asc')->get();
                $loanIds = $entities->pluck('id')->all();

                $allLedgers = !empty($loanIds)
                    ? LoanLedger::where('depot_id', $depotId)->whereIn('loan_id', $loanIds)->get()->groupBy('loan_id')
                    : collect();
                $allPayments = !empty($loanIds)
                    ? \App\Models\LoanPayment::where('depot_id', $depotId)->whereIn('loan_id', $loanIds)->get()->groupBy('loan_id')
                    : collect();
                $allSchedules = !empty($loanIds)
                    ? \App\Models\LoanSchedule::where('depot_id', $depotId)->whereIn('loan_id', $loanIds)->get()->groupBy('loan_id')
                    : collect();

                $scheduleService = app(\App\Services\LoanScheduleService::class);
                $today = \Carbon\Carbon::now('Asia/Dhaka')->startOfDay();

                $splitTemplate = fn() => [
                    'count' => 0,
                    'opening_topup' => 0.0,
                    'rem_principal' => 0.0,
                    'unpaid_interest' => 0.0,
                    'unpaid_charges' => 0.0,
                    'payable' => 0.0,
                    'overpaid' => 0.0,
                    'net' => 0.0,
                ];
                $loanSplitSummary = [
                    'bank' => $splitTemplate(),
                    'private_investor' => $splitTemplate(),
                    'grand_total' => $splitTemplate(),
                    'has_legacy' => false,
                ];

                foreach ($entities as $entity) {
                    $lLedgers = $allLedgers->get($entity->id, collect())->values();
                    $lPayments = $allPayments->get($entity->id, collect())->values();
                    $lSchedules = $allSchedules->get($entity->id, collect())->values();

                    $bd = $scheduleService->getLoanBreakdown($entity, $lLedgers, $lPayments, $lSchedules);
                    $balance = (float) ($bd['display_balance'] ?? 0);
                    $meta = BalanceSignFormatter::describe('loan', $balance);

                    $isLegacy = ($entity->accrual_mode === 'legacy_total' || empty($entity->accrual_mode));
                    if ($isLegacy) {
                        $loanSplitSummary['has_legacy'] = true;
                        $openingTopUp = (float) $entity->principal_amount;
                    } else {
                        $openingTopUp = (float) $lLedgers
                            ->filter(fn($lg) => in_array($lg->entry_type, ['loan_opening', 'top_up'], true))
                            ->sum('principal_delta');
                        if ($openingTopUp <= 0) {
                            $openingTopUp = (float) $entity->principal_amount;
                        }
                    }

                    $activeSchedules = $lSchedules
                        ->filter(fn($s) => in_array($s->status, ['pending', 'partial', 'overdue'], true))
                        ->sortBy('due_date')
                        ->values();
                    $nextDueSched = $activeSchedules->first();
                    $nextDueDate = $nextDueSched?->due_date ? \Carbon\Carbon::parse($nextDueSched->due_date)->toDateString() : null;

                    $overdueDays = 0;
                    $overdueAmount = 0.0;
                    foreach ($activeSchedules as $s) {
                        $sd = \Carbon\Carbon::parse($s->due_date, 'Asia/Dhaka')->startOfDay();
                        if ($sd->lt($today)) {
                            $diff = $sd->diffInDays($today);
                            if ($diff > $overdueDays) $overdueDays = $diff;
                            $overdueAmount += max(0.0, (float) $s->expected_total - (float) $s->paid_total);
                        }
                    }

                    $statusKey = $entity->status;
                    if ($entity->status === 'completed') {
                        $statusKey = $entity->closure_type ?: 'paid_off';
                    } elseif ($overdueDays > 0) {
                        $statusKey = 'overdue';
                    }

                    $remP = (float) ($bd['remaining_principal'] ?? 0);
                    $uInt = (float) ($bd['unpaid_interest'] ?? 0);
                    $uChg = (float) ($bd['unpaid_charges'] ?? 0);

                    $rows[] = [
                        'loan_code_display' => $bd['loan_code_display'] ?? $scheduleService->loanCodeDisplay($entity),
                        'lender'            => $entity->lender_name,
                        'type'              => $entity->lender_type,
                        'is_legacy'         => $isLegacy,
                        'lender_phone'      => $entity->lender_phone ?? '',
                        'rate'              => (float) $entity->annual_interest_rate,
                        'rate_period'       => $entity->rate_period ?: 'annual',
                        'interest_type'     => $entity->interest_type ?: 'reducing',
                        'accrual_trigger'   => $entity->accrual_trigger ?: 'manual_review',
                        'opening_topup'     => round($openingTopUp, 2),
                        'principal'         => (float) $entity->principal_amount,
                        'rem_principal'     => round($remP, 2),
                        'unpaid_interest'   => round($uInt, 2),
                        'unpaid_charges'    => round($uChg, 2),
                        'balance'           => $balance,
                        'balance_meta'      => $meta,
                        'next_due_date'     => $nextDueDate,
                        'overdue_days'      => $overdueDays,
                        'overdue_amount'    => round($overdueAmount, 2),
                        'status_key'        => $statusKey,
                    ];

                    $bucket = ($entity->lender_type === 'bank') ? 'bank' : 'private_investor';
                    foreach ([$bucket, 'grand_total'] as $bk) {
                        $loanSplitSummary[$bk]['count']++;
                        $loanSplitSummary[$bk]['opening_topup'] += $openingTopUp;
                        $loanSplitSummary[$bk]['rem_principal'] += $remP;
                        $loanSplitSummary[$bk]['unpaid_interest'] += $uInt;
                        $loanSplitSummary[$bk]['unpaid_charges'] += $uChg;
                        if ($balance < 0) $loanSplitSummary[$bk]['payable'] += abs($balance);
                        if ($balance > 0) $loanSplitSummary[$bk]['overpaid'] += $balance;
                        $loanSplitSummary[$bk]['net'] += $balance;
                    }

                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            default:
                abort(400, 'Invalid type');
        }

        usort($rows, fn($a, $b) => $b['balance'] <=> $a['balance']);

        return [
            'type'             => $type,
            'depot'            => $depot,
            'rows'             => $rows,
            'totalDue'         => $totalDue,
            'totalPayable'     => $totalPayable,
            'loanSplitSummary' => $loanSplitSummary,
            'appliedFilters'   => $appliedFilters,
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
            return response()->json(['error' => 'Failed to generate profit report. Please try again.'], 500);
        }
    }
}
