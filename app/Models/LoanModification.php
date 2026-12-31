<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoanModification extends Model
{
    protected $fillable = [
        'depot_id',
        'loan_id',
        'modification_type',
        'related_loan_id',
        'amount_delta',
        'charge_amount',
        'rebate_amount',
        'old_snapshot_json',
        'new_snapshot_json',
        'effective_date',
        'reason',
        'created_by',
    ];

    protected $casts = [
        'amount_delta' => 'decimal:2',
        'charge_amount' => 'decimal:2',
        'rebate_amount' => 'decimal:2',
        'old_snapshot_json' => 'array',
        'new_snapshot_json' => 'array',
        'effective_date' => 'date:Y-m-d',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function relatedLoan(): BelongsTo
    {
        return $this->belongsTo(Loan::class, 'related_loan_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
