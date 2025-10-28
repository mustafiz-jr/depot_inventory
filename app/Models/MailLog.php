<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MailLog extends Model
{
    protected $guarded = [];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }
}
