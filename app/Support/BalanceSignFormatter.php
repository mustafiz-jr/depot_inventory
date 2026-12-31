<?php

namespace App\Support;

/**
 * Single source of truth for Depot-perspective display sign conventions:
 *   (+) = Money coming TO depot (Receivable / Advance given / Overpaid)
 *   (-) = Money going OUT from depot (Payable owed by depot)
 *   (0) = Clear / Settled
 *
 * Canonical formulas:
 *   - customer : debit - credit
 *   - supplier : debit - credit
 *   - employee : debit - credit
 *   - loan     : credit - debit
 */
class BalanceSignFormatter
{
    public static function computeDisplayBalance(string $entity, float $totalDebit, float $totalCredit): float
    {
        $entity = strtolower(trim($entity));
        $val = $entity === 'loan'
            ? ($totalCredit - $totalDebit)
            : ($totalDebit - $totalCredit);

        $rounded = round($val, 2);
        return abs($rounded) < 0.005 ? 0.0 : $rounded;
    }

    public static function normalizeFromRaw(string $entity, float $rawBalance, string $rawConvention): float
    {
        $entity = strtolower(trim($entity));
        $conv = strtolower(str_replace(' ', '', $rawConvention));

        $expected = $entity === 'loan' ? 'credit-debit' : 'debit-credit';
        $val = $conv === $expected ? $rawBalance : -$rawBalance;

        $rounded = round($val, 2);
        return abs($rounded) < 0.005 ? 0.0 : $rounded;
    }

    public static function runningBalanceAfterRow(string $entity, float $runningDisplay, float $debit, float $credit): float
    {
        $entity = strtolower(trim($entity));
        $delta = $entity === 'loan' ? ($credit - $debit) : ($debit - $credit);
        $rounded = round($runningDisplay + $delta, 2);
        return abs($rounded) < 0.005 ? 0.0 : $rounded;
    }

    public static function describe(string $entity, float $displayBalance): array
    {
        $entity = strtolower(trim($entity));
        $val = round($displayBalance, 2);
        if (abs($val) < 0.005) {
            $val = 0.0;
        }
        $abs = abs($val);
        $formattedAbs = number_format($abs, 2);

        if ($val == 0.0) {
            return [
                'display_balance'  => 0.0,
                'abs_amount'       => 0.0,
                'formatted_signed' => '0.00',
                'direction'        => 'settled',
                'badge_key'        => 'settled',
                'label_en'         => 'Clear',
                'label_bn'         => 'পরিশোধিত',
                'short_legend_en'  => 'Settled',
                'short_legend_bn'  => 'সমান',
                'tone'             => 'neutral',
            ];
        }

        $isPositive = $val > 0;
        $signed = ($isPositive ? '+' : '-') . $formattedAbs;

        $labels = match ($entity) {
            'customer' => $isPositive
                ? ['en' => 'Receivable (Due)', 'bn' => 'পাবো (বাকি)', 'key' => 'receivable']
                : ['en' => 'Advance (Owed)', 'bn' => 'অগ্রিম (দিতে হবে)', 'key' => 'advance_owed'],
            'supplier' => $isPositive
                ? ['en' => 'Advance (Given)', 'bn' => 'অগ্রিম (পাবো)', 'key' => 'advance_given']
                : ['en' => 'Payable (Due)', 'bn' => 'দিতে হবে (বাকি)', 'key' => 'payable'],
            'employee' => $isPositive
                ? ['en' => 'Advance (Given)', 'bn' => 'অগ্রিম (পাবো)', 'key' => 'advance_given']
                : ['en' => 'Payable (Salary)', 'bn' => 'দিতে হবে (বেতন)', 'key' => 'payable'],
            'loan' => $isPositive
                ? ['en' => 'Overpaid (Return)', 'bn' => 'অতিরিক্ত (পাবো)', 'key' => 'overpaid']
                : ['en' => 'Payable (Loan)', 'bn' => 'ঋণ দিতে হবে', 'key' => 'payable'],
            default => $isPositive
                ? ['en' => 'Receivable', 'bn' => 'পাবো', 'key' => 'receivable']
                : ['en' => 'Payable', 'bn' => 'দিতে হবে', 'key' => 'payable'],
        };

        return [
            'display_balance'  => $val,
            'abs_amount'       => $abs,
            'formatted_signed' => $signed,
            'direction'        => $isPositive ? 'inflow_due' : 'outflow_due',
            'badge_key'        => $labels['key'],
            'label_en'         => $labels['en'],
            'label_bn'         => $labels['bn'],
            'short_legend_en'  => $isPositive ? '+ Coming to Depot' : '- To Be Paid',
            'short_legend_bn'  => $isPositive ? '+ পাবো (ডিপোর পাওনা)' : '- দিতে হবে (ডিপোর দায়)',
            'tone'             => $isPositive ? 'positive' : 'negative',
        ];
    }
}
