<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Carbon\Carbon;

class Loan extends Model
{
    protected $guarded = [];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(LoanPayment::class);
    }

    public function ledgers(): HasMany
    {
        return $this->hasMany(LoanLedger::class);
    }


    public function calculateInterest($principal, $rate, $years, $type)
    {
        if ($principal <= 0 || $rate < 0 || $years <= 0) {
            return 0;
        }

        $annualRate = $rate / 100;

        if ($type === 'flat') {
            return $principal * $annualRate * $years;
        }

        $monthlyRate = $annualRate / 12;
        $months = $years * 12;

        if ($monthlyRate == 0) {
            return 0;
        }

        $emi = $principal * $monthlyRate * pow(1 + $monthlyRate, $months) / (pow(1 + $monthlyRate, $months) - 1);
        $totalPayable = $emi * $months;
        return $totalPayable - $principal;
    }

    public function updateStatusAutomatically(): void
    {
        $now = Carbon::now();
        // Query fresh SQL totals instead of stale cached $this->ledgers collection.
        $totals = $this->ledgers()
            ->selectRaw('COALESCE(SUM(debit), 0) as total_debit, COALESCE(SUM(credit), 0) as total_credit')
            ->first();
        $totalPayable = (float) ($totals->total_debit ?? 0);
        $totalPaid = (float) ($totals->total_credit ?? 0);

        if ($totalPayable > 0 && $totalPaid >= $totalPayable - 0.01) {
            $this->status = 'completed';
        } elseif ($this->end_date && Carbon::parse($this->end_date)->lt($now) && $totalPaid < $totalPayable - 0.01) {
            $this->status = 'inactive';
        } elseif ($this->end_date && Carbon::parse($this->end_date)->gte($now) && $this->status === 'inactive') {
            $this->status = 'active';
        } elseif ($this->status === 'completed' && $totalPaid < $totalPayable - 0.01) {
            $this->status = 'active';
        }
        $this->saveQuietly();
    }
}
