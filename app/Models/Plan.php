<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'description',
        'price_monthly_cents',
        'price_yearly_cents',
        'max_connections',
        'max_saved_queries',
        'features',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'features' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function getPriceMonthlyAttribute(): float
    {
        return $this->price_monthly_cents / 100;
    }

    public function getPriceYearlyAttribute(): float
    {
        return $this->price_yearly_cents / 100;
    }
}
