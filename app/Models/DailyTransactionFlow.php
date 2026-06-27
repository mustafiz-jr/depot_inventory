<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DailyTransactionFlow extends Model
{
    use HasFactory;

    protected $table = 'daily_transaction_flows';

    protected $fillable = [
        'depot_id',
        'date',
        'type',
        'amount',
        'category',
        'reference_no',
        'note',
    ];

    protected $casts = [
        'date' => 'date:Y-m-d',
        'amount' => 'decimal:2',
    ];

    public function depot()
    {
        return $this->belongsTo(Depot::class);
    }
}
