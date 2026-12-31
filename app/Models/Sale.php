<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Sale extends Model
{

    protected $casts = [
        'date' => 'date',
    ];

    protected $fillable = [
        'depot_id', 'customer_id', 'employee_id', 'sales_by_employee_id', 'invoice_no', 'date',
        'subtotal_amount', 'discount_percent', 'discount_amount', 'total_amount',
        'paid_amount', 'due_amount', 'note',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function salesByEmployee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'sales_by_employee_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(SalesItem::class);
    }

    public function returns(): HasMany
    {
        return $this->hasMany(SalesReturn::class);
    }
}
