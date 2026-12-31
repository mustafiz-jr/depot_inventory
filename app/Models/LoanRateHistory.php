<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoanRateHistory extends Model
{
    protected $fillable = [
        'depot_id',
        'loan_id',
        'old_rate',
        'new_rate',
        'old_rate_period',
        'new_rate_period',
        'effective_from_month',
        'reason',
        'changed_by',
    ];

    protected $casts = [
        'old_rate' => 'decimal:3',
        'new_rate' => 'decimal:3',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
