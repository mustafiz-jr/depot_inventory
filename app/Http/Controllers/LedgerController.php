<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerLedger;
use App\Models\Depot;
use App\Models\Employee;
use App\Models\EmployeeLedger;
use App\Models\Loan;
use App\Models\LoanLedger;
use App\Models\SalesItem;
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
            $pdf = Pdf::view('pdf.ledger_report', $viewData)
                ->withBrowsershot(function ($browsershot) {
                    $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                        ->setOption('env', [
                            'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                            'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                        ]);
                })
                ->format('A4')
                ->name('Ledger Report');

            return $pdf->inline();
        } catch (\Exception $e) {
            return response()->json(['error' => 'Failed to generate ledger report: ' . $e->getMessage()], 500);
        }
    }

    private function fetchLedgerData($type, $entityId, $startDate, $endDate)
    {
        switch ($type) {
            case 'customer':
                $customer = Customer::findOrFail($entityId);
                $depot = $customer->depot;
                $openingBalance = CustomerLedger::where('customer_id', $entityId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(credit - debit) as balance')
                    ->value('balance') ?? 0;

                // Eager load payment, sale, salesReturn
                $entries = CustomerLedger::with(['payment', 'sale', 'salesReturn'])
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
                    $type = strtolower($entry->type);

                    if (in_array($type, ['payment', 'adjustment']) && $entry->payment) {
                        if ($entry->payment->transaction_type) {
                            $parts[] = "<strong>Type:</strong> " . ucfirst($entry->payment->transaction_type);
                        }
                        if ($entry->payment->payment_method) {
                            $parts[] = "<strong>Method:</strong> " . $entry->payment->payment_method;
                        }
                        if ($entry->payment->note) {
                            $parts[] = "<strong>Note:</strong> " . e($entry->payment->note);
                        }
                    } elseif ($type == 'sale' && $entry->sale) {
                        $parts[] = "<strong>Type:</strong> Sale";
                        if ($entry->sale->note) {
                            $parts[] = "<strong>Note:</strong> " . e($entry->sale->note);
                        }
                    } elseif ($type == 'return' && $entry->salesReturn) {
                        $parts[] = "<strong>Type:</strong> Sales Return";
                        if ($entry->salesReturn->note) {
                            $parts[] = "<strong>Note:</strong> " . e($entry->salesReturn->note);
                        }
                    } else {
                        $parts[] = "<strong>Type:</strong> " . ucfirst($type);
                    }

                    return implode('<br>', $parts) ?: '—';
                };
                break;

            case 'supplier':
                $supplier = Supplier::findOrFail($entityId);
                $depot = $supplier->depot;

                $openingBalance = SupplierLedger::where('supplier_id', $entityId)
                    ->where('date', '<', $startDate)
                    ->selectRaw('SUM(debit) - SUM(credit) as balance')
                    ->value('balance') ?? 0;

                $entries = SupplierLedger::with(['payment', 'purchase', 'purchaseReturn'])
                    ->where('supplier_id', $entityId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->orderBy('date', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $entityInfo = $supplier->only(['id', 'company_name', 'agent_name', 'phone', 'email', 'address']);
                $debitLabel = 'Debit (Payment)';
                $creditLabel = 'Credit (Purchase)';

                $particularsBuilder = function ($entry) {
                    $parts = [];
                    $type = strtolower($entry->type);

                    if (in_array($type, ['payment', 'adjustment']) && $entry->payment) {
                        if ($entry->payment->transaction_type) {
                            $parts[] = "<strong>Type:</strong> " . ucfirst($entry->payment->transaction_type);
                        }
                        if ($entry->payment->payment_method) {
                            $parts[] = "<strong>Method:</strong> " . $entry->payment->payment_method;
                        }
                        if ($entry->payment->note) {
                            $parts[] = "<strong>Note:</strong> " . e($entry->payment->note);
                        }
                    } elseif ($type == 'purchase' && $entry->purchase) {
                        $parts[] = "<strong>Type:</strong> Purchase";
                        if ($entry->purchase->note) {
                            $parts[] = "<strong>Note:</strong> " . e($entry->purchase->note);
                        }
                    } elseif ($type == 'return' && $entry->purchaseReturn) {
                        $parts[] = "<strong>Type:</strong> Purchase Return";
                        if ($entry->purchaseReturn->note) {
                            $parts[] = "<strong>Note:</strong> " . e($entry->purchaseReturn->note);
                        }
                    } else {
                        $parts[] = "<strong>Type:</strong> " . ucfirst($type);
                    }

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




    public function dueReport(Request $request, $type)
    {
        $depotId = $request->get('depot_id') ?? session('depot_id') ?? auth()->user()->depot_id;
        $data = $this->prepareDueData($type, $depotId);

        return Pdf::view('pdf.due_report', $data)
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
            ->format('A4')
            ->name($type . '_due_list_' . date('Ymd_His') . '.pdf');
    }


    private function prepareDueData($type, $depotId)
    {
        $depot = \App\Models\Depot::find($depotId);
        $rows = [];
        $totalDue = 0;
        $totalPayable = 0;

        switch ($type) {
            case 'customer':
                $entities = Customer::where('depot_id', $depotId)->get();
                foreach ($entities as $entity) {
                    $totalDebit = CustomerLedger::where('depot_id', $depotId)
                        ->where('customer_id', $entity->id)->sum('debit');
                    $totalCredit = CustomerLedger::where('depot_id', $depotId)
                        ->where('customer_id', $entity->id)->sum('credit');
                    $balance = $totalCredit - $totalDebit;
                    $rows[] = [
                        'organization' => $entity->organization_name,
                        'owner' => $entity->owner_name,
                        'phone' => $entity->phone,
                        'email' => $entity->email,
                        'balance' => $balance,
                    ];
                    if ($balance < 0) $totalDue += $balance;
                    if ($balance > 0) $totalPayable += abs($balance);
                }
                break;

            case 'supplier':
                $entities = Supplier::where('depot_id', $depotId)->get();
                foreach ($entities as $entity) {
                    $totalCredit = SupplierLedger::where('depot_id', $depotId)
                        ->where('supplier_id', $entity->id)->sum('credit');
                    $totalDebit = SupplierLedger::where('depot_id', $depotId)
                        ->where('supplier_id', $entity->id)->sum('debit');
                    $balance = $totalDebit - $totalCredit;
                    $rows[] = [
                        'company' => $entity->company_name,
                        'agent' => $entity->agent_name,
                        'phone' => $entity->phone,
                        'email' => $entity->email,
                        'balance' => $balance,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            case 'employee':
                $entities = Employee::where('depot_id', $depotId)->get();
                foreach ($entities as $entity) {
                    $totalCredit = EmployeeLedger::where('depot_id', $depotId)
                        ->where('employee_id', $entity->id)->sum('credit');
                    $totalDebit = EmployeeLedger::where('depot_id', $depotId)
                        ->where('employee_id', $entity->id)->sum('debit');
                    $balance = $totalDebit - $totalCredit;
                    $rows[] = [
                        'name' => $entity->name,
                        'designation' => $entity->designation,
                        'salary' => $entity->salary,
                        'phone' => $entity->phone,
                        'email' => $entity->email,
                        'balance' => $balance,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;

            case 'loan':
                $entities = Loan::where('depot_id', $depotId)->get();
                foreach ($entities as $entity) {
                    $totalCredit = LoanLedger::where('depot_id', $depotId)
                        ->where('loan_id', $entity->id)->sum('credit');
                    $totalDebit = LoanLedger::where('depot_id', $depotId)
                        ->where('loan_id', $entity->id)->sum('debit');
                    $balance = $totalCredit - $totalDebit;
                    $rows[] = [
                        'lender' => $entity->lender_name,
                        'type' => $entity->lender_type,
                        'principal' => $entity->principal_amount,
                        'email' => $entity->lender_email,
                        'balance' => $balance,
                    ];
                    if ($balance > 0) $totalDue += $balance;
                    if ($balance < 0) $totalPayable += abs($balance);
                }
                break;
        }

        usort($rows, fn($a, $b) => $b['balance'] <=> $a['balance']);

        return [
            'type' => $type,
            'depot' => $depot,
            'rows' => $rows,
            'totalDue' => $totalDue,
            'totalPayable' => $totalPayable,
        ];
    }


    public function monthlyYearlyProfitReport(Request $request)
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date'   => 'required|date|after_or_equal:start_date',
        ]);

        $startDate = $request->start_date;
        $endDate   = $request->end_date;
        $periodLabel = date('d-m-Y', strtotime($startDate)) . ' to ' . date('d-m-Y', strtotime($endDate));


        $depot = auth()->user()->depot;
        if (!$depot) {
            abort(403, 'No depot assigned to your user.');
        }

        // Fetch sales items within date range + depot
        $items = SalesItem::with(['sale', 'product'])
            ->whereHas('sale', function ($q) use ($depot, $startDate, $endDate) {
                $q->where('depot_id', $depot->id)
                    ->whereBetween('date', [$startDate, $endDate]);
            })
            ->get();

        $reportData = [];
        $totalProfit = 0;

        foreach ($items as $item) {
            $buyPrice  = $item->product->buy_price_small_unit ?? 0;
            $pcsPerCarton = $item->product->pcs_per_carton ?? 1;
            if ($pcsPerCarton == 0) $pcsPerCarton = 1;
            $netSalePrice = $item->net_unit_price / $pcsPerCarton;
            $quantity = $item->quantity;
            $profitPerUnit = $netSalePrice - $buyPrice;
            $lineProfit = $profitPerUnit * $quantity;

            $reportData[] = (object) [
                'date'            => $item->sale->date,
                'invoice_no'      => $item->sale->invoice_no,
                'customer'        => $item->sale->customer->organization_name ?? 'Walk-in',
                'product_name'    => $item->product->name,
                'product_code'    => $item->product->code,
                'quantity'        => $quantity,
                'net_unit_price'  => $netSalePrice,
                'buy_price'       => $buyPrice,
                'profit_per_unit' => $profitPerUnit,
                'line_profit'     => $lineProfit,
            ];

            $totalProfit += $lineProfit;
        }


        $pdf = Pdf::view('pdf.monthly_yearly_profit_report', [
            'depot'        => $depot,
            'start_date'   => $startDate,
            'end_date'     => $endDate,
            'period_label' => $periodLabel,
            'reportData'   => $reportData,
            'totalProfit'  => $totalProfit,
        ])
         ->withBrowsershot(function ($browsershot) {
            $browsershot->setNodePath('/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node')
                ->setOption('env', [
                    'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
                    'NODE_PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/lib/node_modules'
                ]);
        })
        ->format('A4')
            ->name('profit_report_' . date('Ymd_His') . '.pdf')
            ->inline();

        return $pdf->inline();
    }
}
