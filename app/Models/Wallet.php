<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Wallet extends Model
{
    protected $fillable = [
        'user_id',
        'balance_cents',
        'currency',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(WalletTransaction::class)->latest();
    }

    public function credit(int $amountCents, string $description = null, ?string $referenceType = null, ?int $referenceId = null): WalletTransaction
    {
        $this->balance_cents += $amountCents;
        $this->save();
        return $this->transactions()->create([
            'type' => 'credit',
            'amount_cents' => $amountCents,
            'balance_after_cents' => $this->balance_cents,
            'description' => $description,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
        ]);
    }

    public function debit(int $amountCents, string $description = null, ?string $referenceType = null, ?int $referenceId = null): ?WalletTransaction
    {
        if ($this->balance_cents < $amountCents) {
            return null;
        }
        $this->balance_cents -= $amountCents;
        $this->save();
        return $this->transactions()->create([
            'type' => 'debit',
            'amount_cents' => -$amountCents,
            'balance_after_cents' => $this->balance_cents,
            'description' => $description,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
        ]);
    }

    public function getBalanceAttribute(): float
    {
        return $this->balance_cents / 100;
    }
}
