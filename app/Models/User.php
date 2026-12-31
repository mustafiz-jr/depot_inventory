<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'depot_id', 'role_id', 'name', 'email', 'password', 'password_encrypted', 'status', 'deactivation_scheduled_at',
    ];

    protected $hidden = [
        'password',
        'password_encrypted',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
    ];

    public function isSuperAdmin(): bool
    {
        return ((int) $this->role_id === 1)
            || (optional($this->role)->name && strtolower(trim($this->role->name)) === 'super-admin');
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'deactivation_scheduled_at' => 'datetime',
        ];
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }
}
