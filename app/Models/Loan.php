<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Carbon\Carbon;

class Loan extends Model
{
    protected $fillable = [
        'depot_id', 'loan_code', 'parent_loan_id',
        'lender_name', 'lender_phone', 'principal_amount', 'annual_interest_rate', 'rate_period',
        'lender_type', 'interest_type', 'loan_duration_value', 'loan_duration_unit',
        'due_day', 'accrual_mode', 'accrual_trigger', 'interest_calc_mode',
        'start_date', 'end_date', 'status',
        'settlement_rebate', 'settlement_fee', 'closed_at', 'closure_type', 'renewal_note',
        'note',
    ];

    protected $casts = [
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
        'closed_at' => 'date:Y-m-d',
        'settlement_rebate' => 'decimal:2',
        'settlement_fee' => 'decimal:2',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function parentLoan(): BelongsTo
    {
        return $this->belongsTo(Loan::class, 'parent_loan_id');
    }

    public function childLoans(): HasMany
    {
        return $this->hasMany(Loan::class, 'parent_loan_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(LoanPayment::class);
    }

    public function ledgers(): HasMany
    {
        return $this->hasMany(LoanLedger::class);
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(LoanSchedule::class);
    }

    public function rateHistories(): HasMany
    {
        return $this->hasMany(LoanRateHistory::class);
    }

    public function modifications(): HasMany
    {
        return $this->hasMany(LoanModification::class);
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
