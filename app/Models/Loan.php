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


    public function calculateInterest(float $principal, float $rate, float $years, string $type = 'flat'): float
    {
        if ($type === 'flat') {
            return ($principal * $rate * $years) / 100;
        }
        $months = $years * 12;
        if ($months <= 0) return 0;
        $monthlyRate = ($rate / 100) / 12;
        return $principal * $monthlyRate * ($months + 1) / 2;
    }

    public function updateStatusAutomatically(): void
    {
        $now = Carbon::now();
        $totalPayable = $this->ledgers->sum('debit');
        $totalPaid = $this->ledgers->sum('credit');

        if ($totalPayable > 0 && $totalPaid >= $totalPayable) {
            $this->status = 'completed';
        } elseif ($this->end_date && Carbon::parse($this->end_date)->lt($now) && $totalPaid < $totalPayable) {
            $this->status = 'inactive';
        } elseif ($this->end_date && Carbon::parse($this->end_date)->gte($now) && $this->status === 'inactive') {
            $this->status = 'active';
        }
        $this->saveQuietly();
    }
}
