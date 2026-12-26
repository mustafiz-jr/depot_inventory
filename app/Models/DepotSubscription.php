<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DepotSubscription extends Model
{
    use HasFactory;

    protected $fillable = [
        'depot_id',
        'package_key',
        'yearly_price',
        'start_date',
        'expiry_date',
        'paid_amount',
        'advance_months',
        'is_active_subscription',
    ];

    protected $casts = [
        'yearly_price' => 'decimal:2',
        'paid_amount' => 'decimal:2',
        'advance_months' => 'decimal:2',
        'start_date' => 'date:Y-m-d',
        'expiry_date' => 'date:Y-m-d',
        'is_active_subscription' => 'boolean',
    ];

    protected $appends = [
        'monthly_price',
    ];

    public function getMonthlyPriceAttribute(): float
    {
        return round(((float) $this->yearly_price) / 12, 2);
    }

    public function depot()
    {
        return $this->belongsTo(Depot::class);
    }

    public function payments()
    {
        return $this->hasMany(DepotSubscriptionPayment::class, 'depot_id', 'depot_id');
    }
}
