<?php

namespace App\Support;

use App\Models\DailyTransactionFlow;
use Illuminate\Support\Facades\DB;

/**
 * Single source of truth for depot Profit & Loss calculations.
 * Used by both ExecutiveAnalyticsController and LedgerController::monthlyYearlyProfitReport
 * so the Settings summary and PDF profit reports always match exactly.
 */
class ProfitSummary
{
    public static function calculate(int $depotId, string $startStr, string $endStr): array
    {
        $grossSales = (float) DB::table('sales')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $invoiceDiscounts = (float) DB::table('sales')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('discount_amount');

        $salesReturns = (float) DB::table('sales_returns')
            ->where('depot_id', $depotId)
            ->whereBetween('date', [$startStr, $endStr])
            ->sum('total_amount');

        $netSales = round($grossSales - $salesReturns, 2);

        $salesCogs = (float) DB::table('sales_items as si')
            ->join('sales as s', 's.id', '=', 'si.sale_id')
            ->join('products as p', function ($join) use ($depotId) {
                $join->on('p.id', '=', 'si.product_id')
                    ->where('p.depot_id', '=', $depotId);
            })
            ->where('s.depot_id', $depotId)
            ->whereBetween('s.date', [$startStr, $endStr])
            ->selectRaw('COALESCE(SUM((si.quantity + COALESCE(si.free_quantity, 0)) * COALESCE(p.buy_price_small_unit, 0)), 0) as total')
            ->value('total');

        $returnCogs = (float) DB::table('sales_return_items as sri')
            ->join('sales_returns as sr', 'sr.id', '=', 'sri.sales_return_id')
            ->join('products as p', function ($join) use ($depotId) {
                $join->on('p.id', '=', 'sri.product_id')
                    ->where('p.depot_id', '=', $depotId);
            })
            ->where('sr.depot_id', $depotId)
            ->whereBetween('sr.date', [$startStr, $endStr])
            ->selectRaw('COALESCE(SUM(sri.quantity * COALESCE(p.buy_price_small_unit, 0)), 0) as total')
            ->value('total');

        $netCogs = round(max(0, $salesCogs - $returnCogs), 2);
        $grossProfit = round($netSales - $netCogs, 2);
        $grossMarginPct = $netSales > 0 ? round(($grossProfit / $netSales) * 100, 2) : 0.0;

        $opexRows = DB::table('daily_transaction_flows')
            ->where('depot_id', $depotId)
            ->where('type', 'expense')
            ->whereNull('transfer_group_id')
            ->whereNotIn('category', DailyTransactionFlow::NON_OPEX_EXPENSE_CATEGORIES)
            ->where('category', 'not like', 'Contra Transfer%')
            ->whereBetween('date', [$startStr, $endStr])
            ->select('category', DB::raw('SUM(amount) as total'))
            ->groupBy('category')
            ->get();

        $fixedCosts = 0.0;
        $variableCosts = 0.0;
        foreach ($opexRows as $row) {
            $amt = (float) $row->total;
            if (in_array($row->category, DailyTransactionFlow::FIXED_COST_CATEGORIES, true)) {
                $fixedCosts += $amt;
            } else {
                $variableCosts += $amt;
            }
        }

        $fixedCosts = round($fixedCosts, 2);
        $variableCosts = round($variableCosts, 2);
        $operatingExpenses = round($fixedCosts + $variableCosts, 2);

        // Actual loan interest paid is a true financing expense; principal repayment is never an expense.
        $loanInterestCost = round((float) DB::table('loan_payments')
            ->where('depot_id', $depotId)
            ->where('payment_method', '!=', 'interest_increase')
            ->whereBetween('paid_at', [$startStr, $endStr])
            ->sum('interest_paid'), 2);

        $totalExpenses = round($operatingExpenses + $loanInterestCost, 2);
        $netProfit = round($grossProfit - $totalExpenses, 2);
        $netMarginPct = $netSales > 0 ? round(($netProfit / $netSales) * 100, 2) : 0.0;

        return [
            'gross_sales'        => round($grossSales, 2),
            'invoice_discounts'  => round($invoiceDiscounts, 2),
            'sales_returns'      => round($salesReturns, 2),
            'net_sales'          => $netSales,
            'sales_cogs'         => round($salesCogs, 2),
            'return_cogs'        => round($returnCogs, 2),
            'net_cogs'           => $netCogs,
            'gross_profit'       => $grossProfit,
            'gross_margin_pct'   => $grossMarginPct,
            'fixed_costs'        => $fixedCosts,
            'variable_costs'     => $variableCosts,
            'operating_expenses' => $operatingExpenses,
            'loan_interest_cost' => $loanInterestCost,
            'total_expenses'     => $totalExpenses,
            'net_profit'         => $netProfit,
            'net_margin_pct'     => $netMarginPct,
        ];
    }
}
