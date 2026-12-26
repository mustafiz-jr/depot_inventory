<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DepotSubscriptionPayment extends Model
{
    use HasFactory;

    protected $fillable = [
        'depot_id',
        'invoice_no',
        'type',
        'package_key',
        'monthly_price',
        'payment_method',
        'amount',
        'months_covered',
        'days_covered',
        'payment_date',
        'previous_expiry_date',
        'new_expiry_date',
        'note',
        'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'monthly_price' => 'decimal:2',
        'months_covered' => 'decimal:2',
        'payment_date' => 'date:Y-m-d',
        'previous_expiry_date' => 'date:Y-m-d',
        'new_expiry_date' => 'date:Y-m-d',
    ];

    public function depot()
    {
        return $this->belongsTo(Depot::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
