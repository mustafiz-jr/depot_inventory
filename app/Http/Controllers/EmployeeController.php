<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EmployeeCommissionAdjustment;
use App\Models\EmployeeLedger;
use App\Models\EmployeePayment;
use App\Models\EmployeeSalaryHistory;
use App\Models\EmployeeSalarySnapshot;
use App\Support\EmployeePayrollCalculator;
use App\Traits\ReferenceNumberGenerator;
use App\Traits\DepotAccessTrait;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class EmployeeController extends Controller
{
    use ReferenceNumberGenerator, DepotAccessTrait;

    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    public static function getSalaryTypeChangeWindow(?Carbon $now = null): array
    {
        $tz = config('app.timezone', 'Asia/Dhaka');
        $current = $now ? $now->copy()->timezone($tz) : Carbon::now($tz);
        $day = (int) $current->day;
        $daysInMonth = (int) $current->daysInMonth;
        $isFirstTwo = $day <= 2;
        $isLastTwo = $day >= ($daysInMonth - 1);
        $isAllowed = $isFirstTwo || $isLastTwo;

        $effectiveFromMonth = $isLastTwo
            ? $current->copy()->startOfMonth()->addMonth()->format('Y-m')
            : $current->format('Y-m');

        $lastTwoStart = $current->copy()->startOfMonth()->day($daysInMonth - 1)->format('d M Y');
        $lastTwoEnd = $current->copy()->endOfMonth()->format('d M Y');
        $nextMonthStart = $current->copy()->startOfMonth()->addMonth()->format('d M Y');
        $nextMonthSecond = $current->copy()->startOfMonth()->addMonth()->day(2)->format('d M Y');

        if ($isAllowed) {
            $nextAllowedLabel = $isFirstTwo
                ? "{$current->copy()->startOfMonth()->format('d M Y')} - {$current->copy()->startOfMonth()->day(2)->format('d M Y')}"
                : "{$lastTwoStart} - {$lastTwoEnd}";
        } else {
            $nextAllowedLabel = "{$lastTwoStart} - {$lastTwoEnd} (or {$nextMonthStart} - {$nextMonthSecond})";
        }

        return [
            'is_allowed' => $isAllowed,
            'current_date' => $current->format('Y-m-d'),
            'current_day' => $day,
            'days_in_month' => $daysInMonth,
            'window_type' => $isFirstTwo ? 'first_two_days' : ($isLastTwo ? 'last_two_days' : 'locked'),
            'effective_from_month_if_changed' => $effectiveFromMonth,
            'next_allowed_dates_label' => $nextAllowedLabel,
        ];
    }

    public function index()
    {
        $query = Employee::with('depot');
        $this->filterByDepot($query);
        $employees = $query->latest()->get();

        if ($employees->isEmpty()) {
            return response()->json([], 200);
        }

        $tz = config('app.timezone', 'Asia/Dhaka');
        $now = Carbon::now($tz);
        $monthStart = $now->copy()->startOfMonth()->toDateString();
        $today = $now->toDateString();
        $empIds = $employees->pluck('id')->all();
        $window = self::getSalaryTypeChangeWindow($now);

        // Zero N+1: 4 tiny sargable batch GROUP BY queries for MTD
        $attRows = EmployeeAttendance::whereIn('employee_id', $empIds)
            ->whereBetween('attendance_date', [$monthStart, $today])
            ->selectRaw("
                employee_id,
                SUM(CASE WHEN status = 'full_day' THEN 1 ELSE 0 END) as p_count,
                SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as a_count,
                SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) as h_count,
                SUM(CASE WHEN status = 'leave' THEN 1 ELSE 0 END) as l_count,
                SUM(earned_amount) as earned_total
            ")
            ->groupBy('employee_id')
            ->get()
            ->keyBy('employee_id');

        $grossByEmp = \App\Models\Sale::whereIn('sales_by_employee_id', $empIds)
            ->whereBetween('date', [$monthStart, $today])
            ->selectRaw('sales_by_employee_id as emp_id, SUM(total_amount) as gross')
            ->groupBy('sales_by_employee_id')
            ->pluck('gross', 'emp_id');

        $returnByEmp = \App\Models\SalesReturnItem::join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')
            ->join('sales_items', 'sales_items.id', '=', 'sales_return_items.sale_item_id')
            ->join('sales', 'sales.id', '=', 'sales_items.sale_id')
            ->whereBetween('sales_returns.date', [$monthStart, $today])
            ->whereIn('sales.sales_by_employee_id', $empIds)
            ->selectRaw('sales.sales_by_employee_id as emp_id, SUM(sales_return_items.total_price) as ret')
            ->groupBy('sales.sales_by_employee_id')
            ->pluck('ret', 'emp_id');

        $collectionByEmp = \App\Models\CustomerLedger::whereIn('collected_by_employee_id', $empIds)
            ->where('type', 'Payment')
            ->whereBetween('date', [$monthStart, $today])
            ->selectRaw('collected_by_employee_id as emp_id, SUM(credit) as total')
            ->groupBy('collected_by_employee_id')
            ->pluck('total', 'emp_id');

        $payload = $employees->map(function ($emp) use ($attRows, $grossByEmp, $returnByEmp, $collectionByEmp, $window) {
            $eid = (int) $emp->id;
            $att = $attRows->get($eid);
            $type = $emp->salary_type ?? 'fixed';
            $rate = round((float) ($emp->commission_rate ?? 0), 2);
            $gross = round((float) ($grossByEmp[$eid] ?? 0), 2);
            $ret = round((float) ($returnByEmp[$eid] ?? 0), 2);
            $netSale = round($gross - $ret, 2);
            $totalCol = round((float) ($collectionByEmp[$eid] ?? 0), 2);
            $eff = EmployeePayrollCalculator::calculateEfficiency($totalCol, $netSale);

            $mtdAchieved = $type === 'commission'
                ? max(0.0, round($netSale * ($rate / 100), 2))
                : round((float) ($att?->earned_total ?? 0), 2);

            $row = $emp->toArray();
            $row['salary_type'] = $type;
            $row['commission_rate'] = $rate;
            $row['mtd_achieved_salary'] = $mtdAchieved;
            $row['mtd_attendance'] = [
                'P' => (int) ($att?->p_count ?? 0),
                'A' => (int) ($att?->a_count ?? 0),
                'H' => (int) ($att?->h_count ?? 0),
                'L' => (int) ($att?->l_count ?? 0),
            ];
            $row['mtd_net_sale'] = $netSale;
            $row['mtd_total_collection'] = $totalCol;
            $row['mtd_efficiency_pct'] = $eff['pct'];
            $row['mtd_efficiency_status'] = $eff['status'];
            $row['mtd_is_excess_recovery'] = $eff['is_excess_recovery'];
            $row['salary_type_change_window'] = $window;
            return $row;
        });

        return response()->json($payload, 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'depot_id'                    => 'required|integer|exists:depots,id',
            'name'                        => 'required|string|max:255',
            'designation'                 => 'required|string|max:100',
            'joining_date'                => 'required|date',
            'salary'                      => 'nullable|numeric|min:0|max:99999999.99',
            'salary_type'                 => 'nullable|in:fixed,commission',
            'commission_rate'             => 'nullable|numeric|min:0|max:100',
            'mandatory_fridays_per_month' => 'nullable|integer|min:0|max:5',
            'status'                      => 'required|in:active,inactive',
            'phone'                       => 'nullable|string|max:20',
            'email'                       => 'nullable|email|max:255',
            'address'                     => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $this->validateDepotAccess((int) $data['depot_id']);

        $salaryType = $data['salary_type'] ?? 'fixed';
        $data['salary_type'] = $salaryType;

        if ($salaryType === 'commission') {
            $rate = isset($data['commission_rate']) ? round((float) $data['commission_rate'], 2) : 0.0;
            if ($rate <= 0 || $rate > 100) {
                return response()->json([
                    'message' => 'Commission rate must be greater than 0 and at most 100 for commission employees.',
                    'errors' => ['commission_rate' => ['Commission rate must be between 0.01 and 100.']],
                ], 422);
            }
            $data['salary'] = isset($data['salary']) && $data['salary'] !== '' ? round((float) $data['salary'], 2) : 0.00;
            $data['commission_rate'] = $rate;
            $data['mandatory_fridays_per_month'] = 0;
        } else {
            if (!isset($data['salary']) || $data['salary'] === '') {
                return response()->json([
                    'message' => 'Basic salary is required for fixed salary employees.',
                    'errors' => ['salary' => ['The salary field is required for fixed salary employees.']],
                ], 422);
            }
            // Fixed employee: strictly force commission_rate to 0.00
            $data['commission_rate'] = 0.00;
            $data['mandatory_fridays_per_month'] = isset($data['mandatory_fridays_per_month']) && $data['mandatory_fridays_per_month'] !== ''
                ? (int) $data['mandatory_fridays_per_month']
                : 0;
        }

        if (array_key_exists('email', $data) && is_string($data['email']) && trim($data['email']) === '') {
            $data['email'] = null;
        }

        $employee = DB::transaction(function () use ($data) {
            $emp = Employee::create($data);

            $effectiveMonth = Carbon::parse($emp->joining_date)->format('Y-m');
            EmployeeSalaryHistory::create([
                'depot_id' => $emp->depot_id,
                'employee_id' => $emp->id,
                'salary_type' => $emp->salary_type,
                'base_salary' => $emp->salary,
                'commission_rate' => $emp->commission_rate,
                'mandatory_fridays_per_month' => $emp->mandatory_fridays_per_month,
                'effective_from_month' => $effectiveMonth,
                'changed_by' => auth()->id(),
                'reason' => 'Initial salary configuration on onboarding',
            ]);

            return $emp;
        });

        return response()->json([
            'message' => 'Personnel Onboarded Successfully',
            'data'    => $employee,
            'salary_type_change_window' => self::getSalaryTypeChangeWindow(),
        ], 201);
    }

    public function show($id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $payload = $employee->toArray();
        $payload['salary_type_change_window'] = self::getSalaryTypeChangeWindow();

        return response()->json($payload, 200);
    }

    public function update(Request $request, $id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $validator = Validator::make($request->all(), [
            'depot_id'                    => 'sometimes|required|integer|exists:depots,id',
            'name'                        => 'sometimes|required|string|max:255',
            'designation'                 => 'sometimes|required|string|max:100',
            'joining_date'                => 'sometimes|required|date',
            'salary'                      => 'nullable|numeric|min:0|max:99999999.99',
            'salary_type'                 => 'sometimes|required|in:fixed,commission',
            'commission_rate'             => 'nullable|numeric|min:0|max:100',
            'mandatory_fridays_per_month' => 'nullable|integer|min:0|max:5',
            'status'                      => 'sometimes|required|in:active,inactive',
            'phone'                       => 'nullable|string|max:20',
            'email'                       => 'nullable|email|max:255',
            'address'                     => 'nullable|string|max:1000',
            'reason'                      => 'nullable|string|max:500',
            'salary_change_reason'        => 'nullable|string|max:500',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $reason = trim((string) ($data['salary_change_reason'] ?? $data['reason'] ?? ''));
        unset($data['reason'], $data['salary_change_reason']);

        if (array_key_exists('depot_id', $data)) {
            $this->validateDepotAccess((int) $data['depot_id']);
        }

        if (array_key_exists('email', $data)) {
            $trimmedEmail = is_string($data['email']) ? trim($data['email']) : $data['email'];
            $data['email'] = $trimmedEmail === '' ? null : $trimmedEmail;
        }

        $window = self::getSalaryTypeChangeWindow();
        $oldType = $employee->salary_type ?? 'fixed';
        $newType = $data['salary_type'] ?? $oldType;
        $salaryTypeChanged = $newType !== $oldType;

        if ($salaryTypeChanged) {
            if (!$window['is_allowed']) {
                return response()->json([
                    'message' => "Salary type can only be changed during the first 2 days or last 2 days of the month. Next allowed window: {$window['next_allowed_dates_label']}.",
                    'message_bn' => "স্যালারি টাইপ শুধুমাত্র মাসের প্রথম ২ দিন অথবা শেষ ২ দিন পরিবর্তন করা যাবে। পরবর্তী অনুমোদিত তারিখ: {$window['next_allowed_dates_label']}।",
                    'salary_type_change_window' => $window,
                ], 422);
            }

            $snapshotExists = EmployeeSalarySnapshot::where('depot_id', $employee->depot_id)
                ->where('employee_id', $employee->id)
                ->where('year_month', $window['effective_from_month_if_changed'])
                ->exists();

            if ($snapshotExists) {
                return response()->json([
                    'message' => "Cannot change salary type because salary snapshot for {$window['effective_from_month_if_changed']} is already generated.",
                    'message_bn' => "{$window['effective_from_month_if_changed']} মাসের স্যালারি ইতিমধ্যে জেনারেট হয়ে যাওয়ায় স্যালারি টাইপ পরিবর্তন করা যাবে না।",
                    'salary_type_change_window' => $window,
                ], 422);
            }
        }

        if ($newType === 'commission') {
            $rate = array_key_exists('commission_rate', $data)
                ? round((float) $data['commission_rate'], 2)
                : round((float) $employee->commission_rate, 2);

            if ($rate <= 0 || $rate > 100) {
                return response()->json([
                    'message' => 'Commission rate must be greater than 0 and at most 100 for commission employees.',
                    'errors' => ['commission_rate' => ['Commission rate must be between 0.01 and 100.']],
                ], 422);
            }
            if (array_key_exists('salary', $data)) {
                $data['salary'] = ($data['salary'] !== null && $data['salary'] !== '') ? round((float) $data['salary'], 2) : 0.00;
            }
            $data['salary_type'] = 'commission';
            $data['commission_rate'] = $rate;
            $data['mandatory_fridays_per_month'] = 0;
        } else {
            if (array_key_exists('salary', $data) && ($data['salary'] === null || $data['salary'] === '')) {
                return response()->json([
                    'message' => 'Basic salary is required for fixed salary employees.',
                    'errors' => ['salary' => ['The salary field is required for fixed salary employees.']],
                ], 422);
            }
            $data['salary_type'] = 'fixed';
            $data['commission_rate'] = 0.00;
            if (array_key_exists('mandatory_fridays_per_month', $data)) {
                $data['mandatory_fridays_per_month'] = ($data['mandatory_fridays_per_month'] !== null && $data['mandatory_fridays_per_month'] !== '')
                    ? (int) $data['mandatory_fridays_per_month']
                    : 0;
            }
        }

        $updatedEmployee = DB::transaction(function () use ($employee, $data, $window, $salaryTypeChanged, $reason) {
            $locked = Employee::lockForUpdate()->findOrFail($employee->id);

            $oldSalary = round((float) $locked->salary, 2);
            $oldType = $locked->salary_type ?? 'fixed';
            $oldRate = round((float) $locked->commission_rate, 2);
            $oldFridays = (int) ($locked->mandatory_fridays_per_month ?? 0);

            $locked->update($data);

            $newSalary = round((float) $locked->salary, 2);
            $newType = $locked->salary_type ?? 'fixed';
            $newRate = round((float) $locked->commission_rate, 2);
            $newFridays = (int) ($locked->mandatory_fridays_per_month ?? 0);

            $configChanged = $salaryTypeChanged
                || $oldSalary !== $newSalary
                || $oldRate !== $newRate
                || $oldFridays !== $newFridays;

            if ($configChanged) {
                EmployeeSalaryHistory::create([
                    'depot_id' => $locked->depot_id,
                    'employee_id' => $locked->id,
                    'salary_type' => $newType,
                    'base_salary' => $newSalary,
                    'commission_rate' => $newRate,
                    'mandatory_fridays_per_month' => $newFridays,
                    'effective_from_month' => $window['effective_from_month_if_changed'],
                    'changed_by' => auth()->id(),
                    'reason' => $reason !== ''
                        ? $reason
                        : ($salaryTypeChanged ? "Salary type changed from {$oldType} to {$newType}" : 'Salary configuration updated'),
                ]);
            }

            return $locked;
        });

        return response()->json([
            'message' => 'Core Record Updated Successfully',
            'data'    => $updatedEmployee,
            'salary_type_change_window' => $window,
        ], 200);
    }


    public function destroy($id)
    {
        $user = auth()->user();
        $employee = Employee::findOrFail($id);

        $this->validateDepotAccess($employee->depot_id);

        if (!$this->isSuperAdmin($user) && $employee->depot_id != $user->depot_id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete employee from another depot.'
            ], 403);
        }

        try {
            $employee->delete();

            return response()->json([
                'success' => true,
                'message' => 'Personnel Record Terminated Successfully!'
            ], 200);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->getCode() == 23000 && str_contains($e->getMessage(), 'foreign key')) {
                $message = 'Unable to delete this employee. ' .
                    'The employee has existing records linked to sales, purchases, ' .
                    'payments, or other transactions in the system. ' .
                    'Please remove or reassign the related records before deleting this employee.';

                return response()->json([
                    'success' => false,
                    'message' => $message
                ], 409);
            }

            Log::error('Employee deletion error: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Something went wrong. Please try again later.'
            ], 500);
        }
    }

    // ==================== LEDGER ====================
    public function employeeListLedger(Request $request)
    {
        $query = Employee::query();

        if ($this->isSuperAdminUser()) {
            $depotId = $request->query('depot_id');
            if (!$depotId) {
                return response()->json([]);
            }
            $this->validateDepotAccess($depotId);
            $query->where('depot_id', (int) $depotId);
        } else {
            $this->filterByDepot($query);
        }

        return response()->json($query->latest()->get());
    }

    public function getCurrentBalance($id)
    {
        $employee = Employee::findOrFail($id);
        $this->validateDepotAccess($employee->depot_id);

        $totals = EmployeeLedger::where('employee_id', $id)
            ->where('depot_id', $employee->depot_id)
            ->selectRaw('SUM(credit) - SUM(debit) as balance')
            ->first();

        $rawBalance = (float) ($totals->balance ?? 0);
        $displayBalance = \App\Support\BalanceSignFormatter::normalizeFromRaw('employee', $rawBalance, 'credit-debit');

        return response()->json([
            'balance'         => $rawBalance,
            'display_balance' => $displayBalance,
            'balance_meta'    => \App\Support\BalanceSignFormatter::describe('employee', $displayBalance),
        ]);
    }

    // ==================== SALARY PAYMENT ====================
    public function paySalary(Request $request)
    {
        $validated = $request->validate([
            'employee_id'  => 'required|integer|exists:employees,id',
            'depot_id'     => 'required|integer|exists:depots,id',
            'net_salary'   => 'required|numeric|min:0.01|max:99999999.99',
            'month'        => 'required|date_format:Y-m',
            'payment_type' => 'required|in:salary pay,advance,bonus,ta da',
            'base_salary'  => 'required|numeric|min:0|max:99999999.99',
            'bonus'        => 'nullable|numeric|min:0|max:99999999.99',
            'deduction'    => 'nullable|numeric|min:0|max:99999999.99',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string|max:1000',
        ]);

        $this->validateDepotAccess((int) $validated['depot_id']);

        return DB::transaction(function () use ($validated) {
            $employee = Employee::lockForUpdate()->findOrFail($validated['employee_id']);
            if ((int) $employee->depot_id !== (int) $validated['depot_id']) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Employee does not belong to this depot.'
                ], 403);
            }
            if ($employee->status !== 'active') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Cannot post payment for an inactive employee.'
                ], 422);
            }

            $bonus = round((float) ($validated['bonus'] ?? 0), 2);
            $deduction = round((float) ($validated['deduction'] ?? 0), 2);
            $netSalary = round((float) $validated['net_salary'], 2);

            $payment = EmployeePayment::create([
                'employee_id'  => $employee->id,
                'depot_id'     => (int) $validated['depot_id'],
                'month'        => $validated['month'],
                'base_salary'  => round((float) $validated['base_salary'], 2),
                'bonus'        => $bonus,
                'deduction'    => $deduction,
                'net_salary'   => $netSalary,
                'payment_type' => $validated['payment_type'],
                'status'       => 'paid',
                'payment_date' => $validated['payment_date'],
                'note'         => $validated['note'] ?? null,
            ]);

            $salaryRef = $this->generateUniqueReference(
                (int) $validated['depot_id'],
                new EmployeeLedger(),
                'reference_no',
                'ES'
            );

            $ledger = EmployeeLedger::create([
                'employee_id'  => $employee->id,
                'depot_id'     => (int) $validated['depot_id'],
                'salary_id'    => $payment->id,
                'reference_no' => $salaryRef,
                'description'  => "Salary payment ({$validated['payment_type']}) for {$validated['month']}",
                'debit'        => $netSalary,
                'credit'       => 0,
                'date'         => $validated['payment_date'],
            ]);

            app(\App\Services\AccountingVoucherService::class)->syncEmployeePaymentFromPayment(
                $payment,
                $ledger,
                request()->only([
                    'payment_method',
                    'payment_channel',
                    'bank_name',
                    'cheque_no',
                    'cheque_date',
                    'cheque_status',
                    'transaction_ref',
                    'handled_by_user_id',
                ])
            );

            if ($bonus > 0) {
                $bonusRef = $this->generateUniqueReference(
                    (int) $validated['depot_id'],
                    new EmployeeLedger(),
                    'reference_no',
                    'EB'
                );

                EmployeeLedger::create([
                    'employee_id'  => $employee->id,
                    'depot_id'     => (int) $validated['depot_id'],
                    'salary_id'    => $payment->id,
                    'reference_no' => $bonusRef,
                    'description'  => "Bonus credited for {$validated['month']}",
                    'debit'        => 0,
                    'credit'       => $bonus,
                    'date'         => $validated['payment_date'],
                ]);
            }

            // Lock snapshot when salary pay settles/closes the employee balance for that month
            if ($validated['payment_type'] === 'salary pay') {
                $remainingBalance = (float) EmployeeLedger::where('employee_id', $employee->id)
                    ->where('depot_id', (int) $validated['depot_id'])
                    ->selectRaw('COALESCE(SUM(credit) - SUM(debit), 0) as balance')
                    ->value('balance');

                if ($remainingBalance <= 0.01) {
                    EmployeeSalarySnapshot::where('depot_id', (int) $validated['depot_id'])
                        ->where('employee_id', $employee->id)
                        ->where('year_month', $validated['month'])
                        ->update(['is_paid_locked' => true]);
                }
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Salary payment processed successfully',
                'reference_no' => $salaryRef,
            ]);
        });
    }

    // ==================== UPDATE SALARY ====================
    public function updateSalary(Request $request, $id)
    {
        $validated = $request->validate([
            'month'        => 'required|date_format:Y-m',
            'base_salary'  => 'required|numeric|min:0|max:99999999.99',
            'bonus'        => 'nullable|numeric|min:0|max:99999999.99',
            'deduction'    => 'nullable|numeric|min:0|max:99999999.99',
            'net_salary'   => 'required|numeric|min:0.01|max:99999999.99',
            'status'       => 'required|in:pending,paid',
            'payment_type' => 'required|in:salary pay,advance,bonus,ta da,salary generated,ta da generated,commission generated,commission adjustment',
            'payment_date' => 'required|date',
            'note'         => 'nullable|string|max:1000',
        ]);

        return DB::transaction(function () use ($validated, $id) {
            $salary = EmployeePayment::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($salary->depot_id);

            $generatedTypes = ['salary generated', 'ta da generated', 'commission generated'];
            $isGeneratedType = in_array($validated['payment_type'], $generatedTypes, true);
            $wasGeneratedType = in_array($salary->payment_type, $generatedTypes, true);
            if ($isGeneratedType !== $wasGeneratedType) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Cannot switch between generated accrual entries and cash payment entries.',
                ], 422);
            }
            if ($validated['payment_type'] === 'commission adjustment' || $salary->payment_type === 'commission adjustment') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Commission adjustment audit entries cannot be altered manually.',
                ], 422);
            }

            $bonus = round((float) ($validated['bonus'] ?? 0), 2);
            $deduction = round((float) ($validated['deduction'] ?? 0), 2);
            $netSalary = round((float) $validated['net_salary'], 2);

            $salary->update([
                'month'        => $validated['month'],
                'base_salary'  => round((float) $validated['base_salary'], 2),
                'bonus'        => $bonus,
                'deduction'    => $deduction,
                'net_salary'   => $netSalary,
                'status'       => $validated['status'],
                'payment_type' => $validated['payment_type'],
                'payment_date' => $validated['payment_date'],
                'note'         => $validated['note'] ?? null,
            ]);

            EmployeeLedger::where('salary_id', $salary->id)
                ->where('depot_id', $salary->depot_id)
                ->delete();

            $newRef = $this->generateUniqueReference(
                $salary->depot_id,
                new EmployeeLedger(),
                'reference_no',
                'ES'
            );

            // Preserve correct ledger sign: generated salary/TA-DA = credit (payable), payments/advances = debit
            $updatedLedger = EmployeeLedger::create([
                'employee_id'  => $salary->employee_id,
                'depot_id'     => $salary->depot_id,
                'salary_id'    => $salary->id,
                'reference_no' => $newRef,
                'description'  => "Salary updated ({$validated['payment_type']}) for {$validated['month']}",
                'debit'        => $isGeneratedType ? 0 : $netSalary,
                'credit'       => $isGeneratedType ? $netSalary : 0,
                'date'         => $validated['payment_date'],
            ]);

            if (!$isGeneratedType && ($salary->daily_transaction_id || request()->hasAny(['payment_method', 'payment_channel', 'bank_name', 'cheque_no', 'cheque_date', 'cheque_status', 'transaction_ref']))) {
                app(\App\Services\AccountingVoucherService::class)->syncEmployeePaymentFromPayment(
                    $salary->fresh(),
                    $updatedLedger,
                    request()->only([
                        'payment_method',
                        'payment_channel',
                        'bank_name',
                        'cheque_no',
                        'cheque_date',
                        'cheque_status',
                        'transaction_ref',
                        'handled_by_user_id',
                    ])
                );
            }

            if (!$isGeneratedType && $bonus > 0) {
                $bonusRef = $this->generateUniqueReference(
                    $salary->depot_id,
                    new EmployeeLedger(),
                    'reference_no',
                    'EB'
                );

                EmployeeLedger::create([
                    'employee_id'  => $salary->employee_id,
                    'depot_id'     => $salary->depot_id,
                    'salary_id'    => $salary->id,
                    'reference_no' => $bonusRef,
                    'description'  => "Bonus updated for {$validated['month']}",
                    'debit'        => 0,
                    'credit'       => $bonus,
                    'date'         => $validated['payment_date'],
                ]);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Salary and Ledger records synchronized successfully.',
                'reference_no' => $newRef,
            ]);
        });
    }

    // ==================== LEDGER SHOW ====================
    public function ledgerShow(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'start_date'  => 'required|date',
            'end_date'    => 'required|date|after_or_equal:start_date',
        ]);

        $employee = Employee::findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        $openingBalance = EmployeeLedger::where('employee_id', $request->employee_id)
            ->where('depot_id', $employee->depot_id)
            ->where('date', '<', $request->start_date)
            ->selectRaw('SUM(debit) - SUM(credit) as balance')
            ->value('balance') ?? 0;

        $ledgers = EmployeeLedger::with('salary')
            ->where('employee_id', $request->employee_id)
            ->where('depot_id', $employee->depot_id)
            ->whereBetween('date', [$request->start_date, $request->end_date])
            ->orderBy('date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $ledgerData = $ledgers->map(function ($ledger) {
            if ($ledger->salary) {
                $ledger->payment_type = $ledger->salary->payment_type;
                $ledger->note         = $ledger->salary->note;
                $ledger->base_salary  = $ledger->salary->base_salary;
                $ledger->bonus        = $ledger->salary->bonus;
                $ledger->deduction    = $ledger->salary->deduction;
            }
            return $ledger;
        });

        $displayOpening = \App\Support\BalanceSignFormatter::normalizeFromRaw('employee', (float) $openingBalance, 'debit-credit');

        return response()->json([
            'status'                  => 'success',
            'opening_balance'         => (float) $openingBalance,
            'display_opening_balance' => $displayOpening,
            'balance_meta'            => \App\Support\BalanceSignFormatter::describe('employee', $displayOpening),
            'ledger_data'             => $ledgerData,
            'meta'                    => [
                'employee' => $employee->only(['id', 'name', 'salary', 'designation', 'phone', 'email', 'address', 'joining_date']),
                'period'   => $request->start_date . ' to ' . $request->end_date
            ]
        ]);
    }

    // ==================== DESTROY LEDGER ====================
    public function destroyLedger($id)
    {
        return DB::transaction(function () use ($id) {
            $ledgerEntry = EmployeeLedger::lockForUpdate()->findOrFail($id);
            $this->validateDepotAccess($ledgerEntry->depot_id);

            $payment = null;
            if ($ledgerEntry->salary_id) {
                $payment = EmployeePayment::where('id', $ledgerEntry->salary_id)
                    ->where('depot_id', $ledgerEntry->depot_id)
                    ->lockForUpdate()
                    ->first();
            }

            app(\App\Services\AccountingVoucherService::class)->deleteLinkedEmployeePayment(null, $payment, $ledgerEntry);

            return response()->json([
                'status' => 'success',
                'message' => 'Transaction deleted successfully.'
            ]);
        });
    }

    // ==================== SALARY GENERATION (Attendance-based, NO Cash Flow) ====================
    public function calculateMonthlyAttendanceAdjustment(Employee $employee, string $month): array
    {
        $dailyRate = round((float) $employee->salary / 30, 2);
        $mandatoryFridays = max(0, (int) ($employee->mandatory_fridays_per_month ?? 0));
        $yearMonth = explode('-', $month);

        $attendances = EmployeeAttendance::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->whereYear('attendance_date', (int) $yearMonth[0])
            ->whereMonth('attendance_date', (int) $yearMonth[1])
            ->get();

        $workedFridays = 0.0;
        $regularPresentDays = 0;
        $regularHalfDays = 0;
        $regularAbsentCount = 0;
        $regularAbsentDays = 0.0;
        $regularDeduction = 0.0;
        $fridayPresentDays = 0;
        $fridayHalfDays = 0;
        $fridayAbsentDays = 0;

        foreach ($attendances as $att) {
            $isFriday = \Carbon\Carbon::parse($att->attendance_date)->isFriday();
            if ($isFriday) {
                if ($att->status === 'full_day') {
                    $workedFridays += 1.0;
                    $fridayPresentDays++;
                } elseif ($att->status === 'half_day') {
                    $workedFridays += 0.5;
                    $fridayHalfDays++;
                } elseif ($att->status === 'absent') {
                    $fridayAbsentDays++;
                }
            } else {
                if ($att->status === 'full_day') {
                    $regularPresentDays++;
                } elseif ($att->status === 'absent') {
                    $regularDeduction += $dailyRate;
                    $regularAbsentDays += 1.0;
                    $regularAbsentCount++;
                } elseif ($att->status === 'half_day') {
                    $regularDeduction += round($dailyRate / 2, 2);
                    $regularAbsentDays += 0.5;
                    $regularHalfDays++;
                }
            }
        }

        $workedFridays = round($workedFridays, 2);
        $fridayDiff = round($workedFridays - $mandatoryFridays, 2);
        $fridayBonus = 0.0;
        $fridayDeduction = 0.0;

        if ($fridayDiff > 0) {
            $fridayBonus = round($fridayDiff * $dailyRate, 2);
        } elseif ($fridayDiff < 0) {
            $fridayDeduction = round(abs($fridayDiff) * $dailyRate, 2);
        }

        $regularDeduction = round($regularDeduction, 2);
        $bonus = $fridayBonus;
        $deduction = round($regularDeduction + $fridayDeduction, 2);
        $netSalary = max(0, round((float) $employee->salary + $bonus - $deduction, 2));

        return [
            'base_salary'          => round((float) $employee->salary, 2),
            'daily_rate'           => $dailyRate,
            'mandatory_fridays'    => $mandatoryFridays,
            'worked_fridays'       => $workedFridays,
            'friday_present_days'  => $fridayPresentDays,
            'friday_half_days'     => $fridayHalfDays,
            'friday_absent_days'   => $fridayAbsentDays,
            'friday_diff'          => $fridayDiff,
            'friday_bonus'         => $fridayBonus,
            'friday_deduction'     => $fridayDeduction,
            'regular_present_days' => $regularPresentDays,
            'regular_half_days'    => $regularHalfDays,
            'regular_absent_count' => $regularAbsentCount,
            'regular_absent_days'  => round($regularAbsentDays, 2),
            'regular_deduction'    => $regularDeduction,
            'bonus'                => $bonus,
            'deduction'            => $deduction,
            'net_salary'           => $netSalary,
        ];
    }

    /**
     * Build complete monthly summary (earned salary + TA/DA generated + payments/advances + balance).
     */
    public function buildMonthlySummary(Employee $employee, string $month): array
    {
        $calc = $this->calculateMonthlyAttendanceAdjustment($employee, $month);
        $yearMonth = explode('-', $month);
        $monthStart = \Carbon\Carbon::create((int) $yearMonth[0], (int) $yearMonth[1], 1)->startOfMonth()->toDateString();
        $monthEnd = \Carbon\Carbon::create((int) $yearMonth[0], (int) $yearMonth[1], 1)->endOfMonth()->toDateString();

        $generatedSalaryRecord = EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $month)
            ->where('payment_type', 'salary generated')
            ->first();

        $taDaGenerated = (float) EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $month)
            ->where('payment_type', 'ta da generated')
            ->sum('net_salary');

        $paymentRecords = EmployeePayment::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('month', $month)
            ->whereIn('payment_type', ['salary pay', 'advance', 'bonus', 'ta da'])
            ->orderBy('payment_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $totalSalaryPaid = (float) $paymentRecords->where('payment_type', 'salary pay')->sum('net_salary');
        $totalAdvancePaid = (float) $paymentRecords->where('payment_type', 'advance')->sum('net_salary');
        $totalBonusPaid = (float) $paymentRecords->where('payment_type', 'bonus')->sum('net_salary');
        $totalTaDaPaid = (float) $paymentRecords->where('payment_type', 'ta da')->sum('net_salary');
        $totalPaidThisMonth = round($totalSalaryPaid + $totalAdvancePaid + $totalBonusPaid + $totalTaDaPaid, 2);

        $openingBalance = (float) (EmployeeLedger::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('date', '<', $monthStart)
            ->selectRaw('COALESCE(SUM(credit), 0) - COALESCE(SUM(debit), 0) as balance')
            ->value('balance') ?? 0);

        $closingBalance = (float) (EmployeeLedger::where('employee_id', $employee->id)
            ->where('depot_id', $employee->depot_id)
            ->where('date', '<=', $monthEnd)
            ->selectRaw('COALESCE(SUM(credit), 0) - COALESCE(SUM(debit), 0) as balance')
            ->value('balance') ?? 0);

        $effectiveEarnedSalary = $generatedSalaryRecord
            ? (float) $generatedSalaryRecord->net_salary
            : $calc['net_salary'];

        $totalPayableForMonth = round($effectiveEarnedSalary + $taDaGenerated, 2);
        $monthNetDifference = round($totalPayableForMonth - $totalPaidThisMonth, 2);

        return [
            'month'                   => $month,
            'employee'                => $employee->only(['id', 'depot_id', 'name', 'designation', 'salary', 'mandatory_fridays_per_month', 'phone', 'joining_date']),
            'is_salary_generated'     => (bool) $generatedSalaryRecord,
            'generated_salary_id'     => $generatedSalaryRecord?->id,
            'calculation'             => $calc,
            'effective_earned_salary' => round($effectiveEarnedSalary, 2),
            'ta_da_generated'         => round($taDaGenerated, 2),
            'total_payable_month'     => $totalPayableForMonth,
            'total_salary_paid'       => round($totalSalaryPaid, 2),
            'total_advance_paid'      => round($totalAdvancePaid, 2),
            'total_bonus_paid'        => round($totalBonusPaid, 2),
            'total_ta_da_paid'        => round($totalTaDaPaid, 2),
            'total_paid_month'        => $totalPaidThisMonth,
            'month_net_difference'    => $monthNetDifference,
            'opening_balance'         => round($openingBalance, 2),
            'closing_balance'         => round($closingBalance, 2),
            'closing_status'          => $closingBalance > 0 ? 'payable' : ($closingBalance < 0 ? 'advance' : 'settled'),
            'payments'                => $paymentRecords,
        ];
    }

    /**
     * GET /api/employee-monthly-summary?employee_id=...&month=YYYY-MM
     */
    public function monthlySummary(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'month'       => 'required|date_format:Y-m',
        ]);

        $employee = Employee::with('depot:id,name')->findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        return response()->json([
            'status' => 'success',
            'data'   => $this->buildMonthlySummary($employee, $request->month),
        ]);
    }

    /**
     * GET /api/employee-salary-memo?employee_id=...&month=YYYY-MM&lang=en|bn
     */
    public function salaryMemoPdf(Request $request)
    {
        $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'month'       => 'required|date_format:Y-m',
        ]);

        $employee = Employee::with('depot')->findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        $summary = $this->buildMonthlySummary($employee, $request->month);
        $depot = $employee->depot;
        $safeMonth = preg_replace('/[^0-9\-]/', '', $request->month);
        $depotId = (int) $employee->depot_id;
        $empId = (int) $employee->id;

        $snapshot = EmployeeSalarySnapshot::where('depot_id', $depotId)
            ->where('employee_id', $empId)
            ->where('year_month', $safeMonth)
            ->first();

        $effectiveConfig = EmployeePayrollCalculator::resolveConfigForMonth($employee, $safeMonth);
        $salaryType = $snapshot?->salary_type ?? $effectiveConfig['salary_type'];
        $isPreview = $snapshot === null;

        $monthStart = Carbon::createFromFormat('Y-m', $safeMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m', $safeMonth)->endOfMonth()->toDateString();

        $commissionData = null;
        $saleReturnHistory = collect();
        $collectionHistory = collect();
        $commissionAdjustments = collect();

        if ($salaryType === 'commission') {
            if ($snapshot) {
                $colBreakdown = is_array($snapshot->collection_breakdown_json)
                    ? $snapshot->collection_breakdown_json
                    : EmployeePayrollCalculator::calculateCollectionSummary($depotId, $empId, $monthStart, $monthEnd);

                $commissionData = [
                    'commission_rate' => round((float) $snapshot->commission_rate, 2),
                    'gross_sale' => round((float) $snapshot->gross_sale, 2),
                    'sales_return' => round((float) $snapshot->sales_return, 2),
                    'net_sale' => round((float) $snapshot->net_sale, 2),
                    'negative_net_sale_warning' => (float) $snapshot->net_sale < 0,
                    'calculated_salary' => round((float) $snapshot->calculated_salary, 2),
                    'commission_adjustment' => round((float) $snapshot->commission_adjustment, 2),
                    'ta_da_amount' => round((float) $snapshot->ta_da_amount, 2),
                    'total_collection' => round((float) $snapshot->total_collection, 2),
                    'collection' => $colBreakdown,
                    'collection_efficiency_pct' => $snapshot->collection_efficiency_pct !== null ? round((float) $snapshot->collection_efficiency_pct, 2) : null,
                    'efficiency_status' => $snapshot->efficiency_status ?? 'na',
                    'is_excess_recovery' => $snapshot->collection_efficiency_pct !== null && (float) $snapshot->collection_efficiency_pct > 100,
                ];
            } else {
                $live = EmployeePayrollCalculator::calculateCommissionForRange($employee, $safeMonth, $effectiveConfig['commission_rate']);
                $commissionData = [
                    'commission_rate' => $live['commission_rate'],
                    'gross_sale' => $live['gross_sale'],
                    'sales_return' => $live['sales_return'],
                    'net_sale' => $live['net_sale'],
                    'negative_net_sale_warning' => $live['negative_net_sale_warning'],
                    'calculated_salary' => $live['calculated_salary'],
                    'commission_adjustment' => $live['commission_adjustment'],
                    'ta_da_amount' => (float) ($summary['ta_da_generated'] ?? 0),
                    'total_collection' => $live['collection']['total'],
                    'collection' => $live['collection'],
                    'collection_efficiency_pct' => $live['collection_efficiency_pct'],
                    'efficiency_status' => $live['efficiency_status'],
                    'is_excess_recovery' => $live['is_excess_recovery'],
                ];
            }

            $salesRows = \App\Models\Sale::with('customer:id,organization_name')
                ->where('depot_id', $depotId)
                ->where('sales_by_employee_id', $empId)
                ->whereBetween('date', [$monthStart, $monthEnd])
                ->orderBy('date')
                ->get();

            $returnRows = \App\Models\SalesReturnItem::join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')
                ->join('sales_items', 'sales_items.id', '=', 'sales_return_items.sale_item_id')
                ->join('sales', 'sales.id', '=', 'sales_items.sale_id')
                ->leftJoin('customers', 'customers.id', '=', 'sales_returns.customer_id')
                ->where('sales_returns.depot_id', $depotId)
                ->whereBetween('sales_returns.date', [$monthStart, $monthEnd])
                ->where('sales.sales_by_employee_id', $empId)
                ->selectRaw('sales_returns.id, sales_returns.date, sales_returns.return_invoice_no, customers.organization_name as customer_name, SUM(sales_return_items.total_price) as total_amount')
                ->groupBy('sales_returns.id', 'sales_returns.date', 'sales_returns.return_invoice_no', 'customers.organization_name')
                ->orderBy('sales_returns.date')
                ->get();

            $saleReturnHistory = collect()
                ->concat($salesRows->map(fn ($s) => [
                    'date' => Carbon::parse($s->date)->toDateString(),
                    'reference_no' => $s->invoice_no,
                    'customer_name' => $s->customer?->organization_name ?? 'N/A',
                    'entry_type' => 'sale',
                    'amount' => round((float) $s->total_amount, 2),
                ]))
                ->concat($returnRows->map(fn ($r) => [
                    'date' => Carbon::parse($r->date)->toDateString(),
                    'reference_no' => $r->return_invoice_no ?? ('SR-' . $r->id),
                    'customer_name' => $r->customer_name ?? 'N/A',
                    'entry_type' => 'return',
                    'amount' => -round((float) $r->total_amount, 2),
                ]))
                ->sortBy('date')
                ->values();

            $collectionHistory = \App\Models\CustomerLedger::with('customer:id,organization_name')
                ->where('depot_id', $depotId)
                ->where('collected_by_employee_id', $empId)
                ->where('type', 'Payment')
                ->whereBetween('date', [$monthStart, $monthEnd])
                ->orderBy('date')
                ->get()
                ->map(fn ($cl) => [
                    'date' => Carbon::parse($cl->date)->toDateString(),
                    'reference_no' => $cl->reference_no ?? ('CL-' . $cl->id),
                    'customer_name' => $cl->customer?->organization_name ?? 'N/A',
                    'method' => $cl->collection_method ?: 'unspecified',
                    'amount' => round((float) $cl->credit, 2),
                ]);

            $commissionAdjustments = EmployeeCommissionAdjustment::where('depot_id', $depotId)
                ->where('employee_id', $empId)
                ->where('target_month', $safeMonth)
                ->orderBy('id')
                ->get();
        }

        return \App\Support\PdfGenerator::stream(
            'pdf.employee_salary_memo',
            [
                'depot'                 => $depot,
                'summary'               => $summary,
                'snapshot'              => $snapshot,
                'isPreview'             => $isPreview,
                'salaryType'            => $salaryType,
                'commissionData'        => $commissionData,
                'saleReturnHistory'     => $saleReturnHistory,
                'collectionHistory'     => $collectionHistory,
                'commissionAdjustments' => $commissionAdjustments,
            ],
            "salary_memo_emp_{$employee->id}_{$safeMonth}.pdf",
            'A4',
            'P',
            ['top' => 28, 'right' => 11, 'bottom' => 24, 'left' => 11, 'header' => 6, 'footer' => 6],
            $depot->name ?? 'Company',
            0.07
        );
    }

    public function generateSingleSalary(Request $request)
    {
        $request->validate([
            'employee_id'  => 'required|exists:employees,id',
            'month'        => 'nullable|date_format:Y-m',
            'ta_da_amount' => 'nullable|numeric|min:0',
            'ta_da_note'   => 'nullable|string|max:255',
        ]);

        $employee = Employee::findOrFail($request->employee_id);
        $this->validateDepotAccess($employee->depot_id);

        if ($employee->status !== 'active') {
            return response()->json(['status' => 'error', 'message' => 'Employee is not active!'], 403);
        }

        $currentMonth = $request->input('month') ?: now()->format('Y-m');
        $taDaAmount = max(0.0, round((float) $request->input('ta_da_amount', 0), 2));
        $taDaNote = $request->input('ta_da_note');

        return DB::transaction(function () use ($employee, $currentMonth, $taDaAmount, $taDaNote) {
            $lockedEmployee = Employee::lockForUpdate()->findOrFail($employee->id);
            $alreadyGenerated = EmployeePayment::where('employee_id', $lockedEmployee->id)
                ->where('depot_id', $lockedEmployee->depot_id)
                ->where('month', $currentMonth)
                ->whereIn('payment_type', ['salary generated', 'commission generated'])
                ->exists();

            if ($alreadyGenerated) {
                return response()->json(['status' => 'error', 'message' => "Salary already generated for $currentMonth"], 422);
            }

            $result = $this->generatePayrollForEmployee($lockedEmployee, $currentMonth, $taDaAmount, $taDaNote, false);
            $calc = $result['calc'];
            $adjTotal = $result['adjustment_total'];
            $totalGenerated = round($result['primary_amount'] + $adjTotal + $taDaAmount, 2);

            return response()->json([
                'status'                => 'success',
                'salary_type'           => $result['salary_type'],
                'message'               => ($result['salary_type'] === 'commission' ? "Commission generated {$result['primary_amount']}" : "Salary generated {$result['primary_amount']}")
                    . ($adjTotal != 0.0 ? " (Adj: {$adjTotal})" : '')
                    . ($taDaAmount > 0 ? " + TA/DA {$taDaAmount}" : '')
                    . " for $currentMonth",
                'reference_no'          => $result['reference_no'],
                'adjustment_reference'  => $result['adjustment_reference'],
                'commission_adjustment' => $adjTotal,
                'ta_da_reference'       => $result['ta_da_reference'],
                'ta_da_generated'       => $taDaAmount,
                'total_generated'       => $totalGenerated,
                'summary'               => $calc,
                'snapshot_id'           => $result['snapshot_id'],
            ]);
        });
    }

    private function generatePayrollForEmployee(
        Employee $lockedEmployee,
        string $currentMonth,
        float $taDaAmount,
        ?string $taDaNote,
        bool $isBulk
    ): array {
        $config = EmployeePayrollCalculator::resolveConfigForMonth($lockedEmployee, $currentMonth);
        $salaryType = $config['salary_type'];
        $prefix = $isBulk ? 'Bulk ' : '';
        $monthStart = Carbon::createFromFormat('Y-m', $currentMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m', $currentMonth)->endOfMonth()->toDateString();

        $collection = EmployeePayrollCalculator::calculateCollectionSummary(
            (int) $lockedEmployee->depot_id,
            (int) $lockedEmployee->id,
            $monthStart,
            $monthEnd
        );

        $adjRef = null;
        $adjTotal = 0.0;

        if ($salaryType === 'commission') {
            $calc = EmployeePayrollCalculator::calculateCommissionForRange(
                $lockedEmployee,
                $currentMonth,
                $config['commission_rate']
            );
            $primaryAmount = $calc['calculated_salary'];
            $payment = EmployeePayment::create([
                'employee_id'  => $lockedEmployee->id,
                'depot_id'     => $lockedEmployee->depot_id,
                'month'        => $currentMonth,
                'base_salary'  => $primaryAmount,
                'bonus'        => 0,
                'deduction'    => 0,
                'net_salary'   => $primaryAmount,
                'payment_type' => 'commission generated',
                'status'       => 'pending',
                'payment_date' => now(),
                'note'         => "{$prefix}Commission Generated for $currentMonth (Net Sale: {$calc['net_sale']}, Rate: {$calc['commission_rate']}%, Gross: {$calc['gross_sale']}, Return: {$calc['sales_return']})",
            ]);

            $ref = $this->generateUniqueReference($lockedEmployee->depot_id, new EmployeeLedger(), 'reference_no', 'EC');
            EmployeeLedger::create([
                'employee_id'  => $lockedEmployee->id,
                'depot_id'     => $lockedEmployee->depot_id,
                'salary_id'    => $payment->id,
                'reference_no' => $ref,
                'description'  => "{$prefix}Commission generated for $currentMonth (Net Sale: {$calc['net_sale']} @ {$calc['commission_rate']}%)",
                'debit'        => 0,
                'credit'       => $primaryAmount,
                'date'         => now(),
            ]);

            $pendingAdjustments = $calc['pending_adjustments'];
            $adjTotal = $calc['commission_adjustment'];
            if ($pendingAdjustments->isNotEmpty() && abs($adjTotal) > 0.001) {
                $adjPayment = EmployeePayment::create([
                    'employee_id'  => $lockedEmployee->id,
                    'depot_id'     => $lockedEmployee->depot_id,
                    'month'        => $currentMonth,
                    'base_salary'  => 0,
                    'bonus'        => $adjTotal > 0 ? $adjTotal : 0,
                    'deduction'    => $adjTotal < 0 ? abs($adjTotal) : 0,
                    'net_salary'   => abs($adjTotal),
                    'payment_type' => 'commission adjustment',
                    'status'       => 'pending',
                    'payment_date' => now(),
                    'note'         => "Commission adjustment applied for $currentMonth ({$pendingAdjustments->count()} override entries)",
                ]);

                $adjRef = $this->generateUniqueReference($lockedEmployee->depot_id, new EmployeeLedger(), 'reference_no', 'EA');
                EmployeeLedger::create([
                    'employee_id'  => $lockedEmployee->id,
                    'depot_id'     => $lockedEmployee->depot_id,
                    'salary_id'    => $adjPayment->id,
                    'reference_no' => $adjRef,
                    'description'  => "Commission adjustment for $currentMonth (" . ($adjTotal > 0 ? '+' : '-') . number_format(abs($adjTotal), 2) . ')',
                    'debit'        => $adjTotal < 0 ? abs($adjTotal) : 0,
                    'credit'       => $adjTotal > 0 ? $adjTotal : 0,
                    'date'         => now(),
                ]);

                EmployeeCommissionAdjustment::whereIn('id', $pendingAdjustments->pluck('id'))
                    ->update([
                        'is_applied' => true,
                        'target_month' => $currentMonth,
                        'applied_payment_id' => $adjPayment->id,
                    ]);
            }

            $snapshot = EmployeePayrollCalculator::saveSnapshot([
                'depot_id' => $lockedEmployee->depot_id,
                'employee_id' => $lockedEmployee->id,
                'payment_id' => $payment->id,
                'year_month' => $currentMonth,
                'salary_type' => 'commission',
                'base_salary' => 0.00,
                'daily_rate' => 0.00,
                'commission_rate' => $calc['commission_rate'],
                'mandatory_fridays' => 0,
                'attendance_summary_json' => null,
                'gross_sale' => $calc['gross_sale'],
                'sales_return' => $calc['sales_return'],
                'net_sale' => $calc['net_sale'],
                'calculated_salary' => $primaryAmount,
                'commission_adjustment' => $adjTotal,
                'ta_da_amount' => $taDaAmount,
                'total_collection' => $collection['total'],
                'collection_breakdown_json' => $collection,
                'collection_efficiency_pct' => $calc['collection_efficiency_pct'],
                'efficiency_status' => $calc['efficiency_status'],
                'is_paid_locked' => false,
                'generated_by' => auth()->id(),
                'generated_at' => now(),
            ]);
        } else {
            // Fixed employee: preserve exact existing attendance & Friday formula
            $calc = $this->calculateMonthlyAttendanceAdjustment($lockedEmployee, $currentMonth);
            $primaryAmount = $calc['net_salary'];
            $dailyRate = round((float) ($calc['base_salary'] ?? 0) / 30, 2);

            $payment = EmployeePayment::create([
                'employee_id'  => $lockedEmployee->id,
                'depot_id'     => $lockedEmployee->depot_id,
                'month'        => $currentMonth,
                'base_salary'  => $calc['base_salary'],
                'bonus'        => $calc['bonus'],
                'deduction'    => $calc['deduction'],
                'net_salary'   => $primaryAmount,
                'payment_type' => 'salary generated',
                'status'       => 'pending',
                'payment_date' => now(),
                'note'         => "{$prefix}Salary Generated for $currentMonth (Base: {$calc['base_salary']}, Mandatory Fri: {$calc['mandatory_fridays']}, Worked Fri: {$calc['worked_fridays']}, Fri Bonus: {$calc['friday_bonus']}, Fri Ded: {$calc['friday_deduction']}, Regular Ded: {$calc['regular_deduction']})",
            ]);

            $ref = $this->generateUniqueReference($lockedEmployee->depot_id, new EmployeeLedger(), 'reference_no', 'ES');
            EmployeeLedger::create([
                'employee_id'  => $lockedEmployee->id,
                'depot_id'     => $lockedEmployee->depot_id,
                'salary_id'    => $payment->id,
                'reference_no' => $ref,
                'description'  => "{$prefix}salary generated for $currentMonth (Base: {$calc['base_salary']}, Friday Bonus: {$calc['friday_bonus']}, Deduction: {$calc['deduction']})",
                'debit'        => 0,
                'credit'       => $primaryAmount,
                'date'         => now(),
            ]);

            $snapshot = EmployeePayrollCalculator::saveSnapshot([
                'depot_id' => $lockedEmployee->depot_id,
                'employee_id' => $lockedEmployee->id,
                'payment_id' => $payment->id,
                'year_month' => $currentMonth,
                'salary_type' => 'fixed',
                'base_salary' => $calc['base_salary'],
                'daily_rate' => $dailyRate,
                'commission_rate' => 0.00,
                'mandatory_fridays' => (int) ($calc['mandatory_fridays'] ?? 0),
                'attendance_summary_json' => [
                    'mandatory_fridays' => $calc['mandatory_fridays'] ?? 0,
                    'worked_fridays' => $calc['worked_fridays'] ?? 0,
                    'friday_bonus' => $calc['friday_bonus'] ?? 0,
                    'friday_deduction' => $calc['friday_deduction'] ?? 0,
                    'regular_deduction' => $calc['regular_deduction'] ?? 0,
                    'bonus' => $calc['bonus'] ?? 0,
                    'deduction' => $calc['deduction'] ?? 0,
                    'absent_days' => $calc['absent_days'] ?? null,
                    'half_days' => $calc['half_days'] ?? null,
                ],
                'gross_sale' => 0.00,
                'sales_return' => 0.00,
                'net_sale' => 0.00,
                'calculated_salary' => $primaryAmount,
                'commission_adjustment' => 0.00,
                'ta_da_amount' => $taDaAmount,
                'total_collection' => $collection['total'],
                'collection_breakdown_json' => $collection,
                'collection_efficiency_pct' => null,
                'efficiency_status' => 'na',
                'is_paid_locked' => false,
                'generated_by' => auth()->id(),
                'generated_at' => now(),
            ]);
        }

        $taDaRef = null;
        if ($taDaAmount > 0) {
            $taDaPayment = EmployeePayment::create([
                'employee_id'  => $lockedEmployee->id,
                'depot_id'     => $lockedEmployee->depot_id,
                'month'        => $currentMonth,
                'base_salary'  => 0,
                'bonus'        => 0,
                'deduction'    => 0,
                'net_salary'   => $taDaAmount,
                'payment_type' => 'ta da generated',
                'status'       => 'pending',
                'payment_date' => now(),
                'note'         => $taDaNote ?: "TA/DA generated" . ($isBulk ? ' (bulk)' : '') . " for $currentMonth",
            ]);

            $taDaRef = $this->generateUniqueReference($lockedEmployee->depot_id, new EmployeeLedger(), 'reference_no', 'ET');
            EmployeeLedger::create([
                'employee_id'  => $lockedEmployee->id,
                'depot_id'     => $lockedEmployee->depot_id,
                'salary_id'    => $taDaPayment->id,
                'reference_no' => $taDaRef,
                'description'  => "TA/DA generated for $currentMonth" . ($taDaNote ? " ({$taDaNote})" : ''),
                'debit'        => 0,
                'credit'       => $taDaAmount,
                'date'         => now(),
            ]);
        }

        return [
            'salary_type' => $salaryType,
            'primary_amount' => $primaryAmount,
            'adjustment_total' => $adjTotal,
            'reference_no' => $ref,
            'adjustment_reference' => $adjRef,
            'ta_da_reference' => $taDaRef,
            'calc' => $calc,
            'snapshot_id' => $snapshot->id,
        ];
    }

    public function showSalaryDetails($id)
    {
        $salary = EmployeePayment::with('employee')->findOrFail($id);
        $this->validateDepotAccess($salary->depot_id);

        return response()->json($salary);
    }

    public function generateAllSalary(Request $request)
    {
        $request->validate([
            'month'       => 'nullable|date_format:Y-m',
            'ta_da_map'   => 'nullable|array',
            'ta_da_map.*' => 'nullable|numeric|min:0',
        ]);

        $user = auth()->user();
        $depotId = $request->input('depot_id');
        $taDaMap = $request->input('ta_da_map', []);

        $query = Employee::where('status', 'active');

        if ($this->isSuperAdminUser($user)) {
            if ($depotId && $depotId !== 'all') {
                $this->validateDepotAccess($depotId);
                $query->where('depot_id', (int) $depotId);
            }
        } else {
            $this->filterByDepot($query);
        }

        $employees = $query->get();

        if ($employees->isEmpty()) {
            return response()->json(['status' => 'error', 'message' => 'No active employees found!'], 404);
        }

        $currentMonth = $request->input('month') ?: now()->format('Y-m');
        $generatedCount = 0;
        $taDaCount = 0;
        $referenceNos = [];

        return DB::transaction(function () use ($employees, $currentMonth, $taDaMap, &$generatedCount, &$taDaCount, &$referenceNos) {
            foreach ($employees as $employee) {
                $lockedEmployee = Employee::lockForUpdate()->findOrFail($employee->id);
                $alreadyGenerated = EmployeePayment::where('employee_id', $lockedEmployee->id)
                    ->where('depot_id', $lockedEmployee->depot_id)
                    ->where('month', $currentMonth)
                    ->whereIn('payment_type', ['salary generated', 'commission generated'])
                    ->exists();

                if ($alreadyGenerated) continue;

                $taDaAmount = round((float) ($taDaMap[$lockedEmployee->id] ?? 0), 2);
                $result = $this->generatePayrollForEmployee($lockedEmployee, $currentMonth, $taDaAmount, null, true);

                if ($taDaAmount > 0) {
                    $taDaCount++;
                }

                $referenceNos[] = $result['reference_no'];
                $generatedCount++;
            }

            return response()->json([
                'status'        => 'success',
                'message'       => "$generatedCount employees' salary generated" . ($taDaCount > 0 ? " (with TA/DA for $taDaCount)" : '') . " for $currentMonth.",
                'reference_nos' => $referenceNos,
            ]);
        });
    }
}
