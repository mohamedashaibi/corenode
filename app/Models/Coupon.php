<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    protected $fillable = [
        'code',
        'type',
        'value',
        'currency',
        'min_purchase_cents',
        'max_redemptions',
        'valid_from',
        'valid_until',
        'description',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'valid_from' => 'datetime',
            'valid_until' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }

    public function isValid(int $amountCents = 0): bool
    {
        if (! $this->is_active) {
            return false;
        }
        if ($this->valid_from && $this->valid_from->isFuture()) {
            return false;
        }
        if ($this->valid_until && $this->valid_until->isPast()) {
            return false;
        }
        if ($this->max_redemptions !== null && $this->redemptions_count >= $this->max_redemptions) {
            return false;
        }
        if ($this->min_purchase_cents !== null && $amountCents < $this->min_purchase_cents) {
            return false;
        }
        return true;
    }

    public function discountFor(int $amountCents): int
    {
        if ($this->type === 'percent') {
            return (int) round($amountCents * $this->value / 100);
        }
        return min($this->value, $amountCents);
    }
}
