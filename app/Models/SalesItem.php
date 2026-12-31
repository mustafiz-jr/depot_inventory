<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SalesItem extends Model
{
    protected $fillable = [
        'sale_id', 'product_id', 'quantity', 'free_quantity', 'unit_price',
        'discount_percent', 'discount_amount', 'net_unit_price',
        'cost_price_small_unit', 'total_price',
    ];

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function returnItems(): HasMany
    {
        return $this->hasMany(SalesReturnItem::class);
    }
}
