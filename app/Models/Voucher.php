<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Voucher extends Model
{
    protected $fillable = [
        'code',
        'amount_cents',
        'currency',
        'redeemed_at',
        'redeemed_by_user_id',
    ];

    protected function casts(): array
    {
        return [
            'redeemed_at' => 'datetime',
            'amount_cents' => 'integer',
        ];
    }

    public function redeemedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'redeemed_by_user_id');
    }

    public function isRedeemed(): bool
    {
        return $this->redeemed_at !== null;
    }
}
