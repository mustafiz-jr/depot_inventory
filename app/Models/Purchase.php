<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Purchase extends Model
{
    protected $fillable = [
        'depot_id', 'supplier_id', 'invoice_no', 'date',
        'subtotal_amount', 'discount_percent', 'discount_amount', 'total_amount',
        'paid_amount', 'due_amount', 'note', 'approved_by',
    ];

    protected $casts = [
        'date' => 'date',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseItem::class);
    }
    public function supplier_ledgers(): HasMany
    {
        return $this->hasMany(SupplierLedger::class, 'supplier_id', 'supplier_id');
    }
    public function returns(): HasMany
    {
        return $this->hasMany(PurchaseReturn::class);
    }
}
