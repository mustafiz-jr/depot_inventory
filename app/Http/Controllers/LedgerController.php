<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\Depot;
use App\Models\Employee;
use App\Models\EmployeeLedger;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use Illuminate\Http\Request;
use Spatie\LaravelPdf\Facades\Pdf;

class LedgerController extends Controller
{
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
            $entityId = $request->id;
            $startDate = $request->start_date;
            $endDate = $request->end_date;
            $depotId = $request->depot_id;

            $data = $this->fetchLedgerData($type, $entityId, $startDate, $endDate, $depotId);
            $depot = $data['depot'] ?? Depot::find($depotId);



            $viewData = array_merge($data, [
                'depot'         => $depot,
                'type'          => $type,
                'startDate'     => $startDate,
                'endDate'       => $endDate,
            ]);
            $pdf = Pdf::view('pdf.ledger_report', $viewData);
            return $pdf->inline();
        } catch (\Exception $e) {
            return response()->json(['error' => 'Failed to generate ledger report: ' . $e->getMessage()], 500);
        }
    }

    private function fetchLedgerData($type, $entityId, $startDate, $endDate, $depotId)
    {
        switch ($type) {
            case 'customer':
                $customer = Customer::findOrFail($entityId);
                $depot = $customer->depot;
                $openingBalance = CustomerLedger::where('customer_id', $entityId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(debit - credit) as balance')
                    ->value('balance') ?? 0;

                $entries = CustomerLedger::with('payment')
                    ->where('customer_id', $entityId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $customer->only(['id', 'organization_name', 'owner_name', 'phone', 'email', 'address']);
                $debitLabel = 'Debit (Sale / Due)';
                $creditLabel = 'Credit (Collection)';
                $particularsBuilder = function ($entry) {
                    $parts = [];
                    if ($entry->type) $parts[] = "<strong>Type:</strong> " . ucfirst($entry->type);
                    if ($entry->payment && $entry->payment->payment_method) $parts[] = "<strong>Method:</strong> " . $entry->payment->payment_method;
                    if ($entry->payment && $entry->payment->note) $parts[] = "<strong>Note:</strong> " . e($entry->payment->note);
                    return implode('<br>', $parts) ?: '—';
                };
                break;

            case 'supplier':
                $supplier = Supplier::findOrFail($entityId);
                $depot = $supplier->depot;
                $openingBalance = SupplierLedger::where('supplier_id', $entityId)
                    ->where('created_at', '<', $startDate . ' 00:00:00')
                    ->selectRaw('SUM(credit - debit) as balance')
                    ->value('balance') ?? 0;

                $entries = SupplierLedger::with('payment')
                    ->where('supplier_id', $entityId)
                    ->whereBetween('created_at', [$startDate . ' 00:00:00', $endDate . ' 23:59:59'])
                    ->orderBy('created_at', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $supplier->only(['id', 'company_name', 'agent_name', 'phone', 'email', 'address']);
                $debitLabel = 'Debit (Payment)';
                $creditLabel = 'Credit (Purchase)';
                $particularsBuilder = function ($entry) {
                    $parts = [];
                    if ($entry->type) $parts[] = "<strong>Type:</strong> " . ucfirst($entry->type);
                    if ($entry->payment && $entry->payment->payment_method) $parts[] = "<strong>Method:</strong> " . $entry->payment->payment_method;
                    if ($entry->payment && $entry->payment->note) $parts[] = "<strong>Note:</strong> " . e($entry->payment->note);
                    return implode('<br>', $parts) ?: '—';
                };
                break;

            case 'employee':
                $employee = Employee::findOrFail($entityId);
                $depot = $employee->depot;
                $openingBalance = EmployeeLedger::where('employee_id', $entityId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(credit - debit) as balance')
                    ->value('balance') ?? 0;

                $entries = EmployeeLedger::with('salary')
                    ->where('employee_id', $entityId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $employee->only(['id', 'name', 'designation', 'phone', 'email', 'address', 'joining_date', 'salary']);
                $debitLabel = 'Debit (Salary Paid)';
                $creditLabel = 'Credit (Salary Generated)';
                $particularsBuilder = function ($entry) {
                    $parts = [];
                    if ($entry->salary) {
                        if ($entry->salary->payment_type) $parts[] = "<strong>Type:</strong> " . ucfirst($entry->salary->payment_type);
                        if ($entry->salary->note) $parts[] = "<strong>Note:</strong> " . e($entry->salary->note);
                        if ($entry->salary->base_salary) $parts[] = "<strong>Base:</strong> " . number_format($entry->salary->base_salary, 2);
                        if ($entry->salary->bonus) $parts[] = "<strong>Bonus:</strong> " . number_format($entry->salary->bonus, 2);
                        if ($entry->salary->deduction) $parts[] = "<strong>Deduction:</strong> " . number_format($entry->salary->deduction, 2);
                    }
                    return implode('<br>', $parts) ?: '—';
                };
                break;

            case 'loan':
                $loan = Loan::findOrFail($entityId);
                $depot = $loan->depot;
                $openingBalance = LoanLedger::where('loan_id', $entityId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(debit - credit) as balance')
                    ->value('balance') ?? 0;

                $entries = LoanLedger::with('payment')
                    ->where('loan_id', $entityId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $loan->only(['id', 'lender_name', 'lender_type', 'lender_email', 'principal_amount', 'annual_interest_rate', 'loan_duration_value', 'loan_duration_unit', 'start_date', 'end_date', 'note']);
                $debitLabel = 'Debit (Interest)';
                $creditLabel = 'Credit (Payment)';
                $particularsBuilder = function ($entry) {
                    $parts = [];
                    if ($entry->payment) {
                        if ($entry->payment->payment_method) $parts[] = "<strong>Method:</strong> " . $entry->payment->payment_method;
                        if ($entry->payment->note) $parts[] = "<strong>Note:</strong> " . e($entry->payment->note);
                        if ($entry->payment->principal_paid) $parts[] = "<strong>Principal:</strong> " . number_format($entry->payment->principal_paid, 2);
                        if ($entry->payment->interest_paid) $parts[] = "<strong>Interest:</strong> " . number_format($entry->payment->interest_paid, 2);
                    }
                    return implode('<br>', $parts) ?: '—';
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
            if ($type === 'supplier' || $type === 'employee') {
                $runningBalance = $runningBalance + $debit - $credit;
            } else {
                $runningBalance = $runningBalance + $credit - $debit;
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

        return [
            'opening_balance' => $openingBalance,
            'rows'            => $rows,
            'entityInfo'      => $entityInfo,
            'depot'           => $depot,
            'debitLabel'      => $debitLabel,
            'creditLabel'     => $creditLabel,
        ];
    }
}
