<?php

namespace Database\Seeders;

use App\Models\Coupon;
use App\Models\Plan;
use Illuminate\Database\Seeder;

class PlanSeeder extends Seeder
{
    public function run(): void
    {
        $plans = [
            [
                'name' => 'Free',
                'slug' => 'free',
                'description' => 'Get started with basic querying.',
                'price_monthly_cents' => 0,
                'price_yearly_cents' => 0,
                'max_connections' => 1,
                'max_saved_queries' => 5,
                'features' => ['1 database connection', '5 saved queries', 'Community support'],
                'sort_order' => 0,
            ],
            [
                'name' => 'Starter',
                'slug' => 'starter',
                'description' => 'For individuals and small projects.',
                'price_monthly_cents' => 999, // $9.99
                'price_yearly_cents' => 9990, // $99.90
                'max_connections' => 5,
                'max_saved_queries' => 25,
                'features' => ['5 connections', '25 saved queries', 'Email support', 'Export results'],
                'sort_order' => 1,
            ],
            [
                'name' => 'Pro',
                'slug' => 'pro',
                'description' => 'For teams and power users.',
                'price_monthly_cents' => 2999, // $29.99
                'price_yearly_cents' => 29990, // $299.90
                'max_connections' => 20,
                'max_saved_queries' => 100,
                'features' => ['20 connections', '100 saved queries', 'Priority support', 'Scheduled queries', 'API access'],
                'sort_order' => 2,
            ],
            [
                'name' => 'Enterprise',
                'slug' => 'enterprise',
                'description' => 'Unlimited scale and dedicated support.',
                'price_monthly_cents' => 9999, // $99.99
                'price_yearly_cents' => 99990, // $999.90
                'max_connections' => 999,
                'max_saved_queries' => 9999,
                'features' => ['Unlimited connections', 'Unlimited saved queries', 'Dedicated support', 'SSO', 'Audit logs'],
                'sort_order' => 3,
            ],
        ];

        foreach ($plans as $plan) {
            Plan::updateOrCreate(
                ['slug' => $plan['slug']],
                $plan
            );
        }

        Coupon::firstOrCreate(
            ['code' => 'WELCOME10'],
            [
                'type' => 'percent',
                'value' => 10,
                'currency' => 'USD',
                'min_purchase_cents' => 500,
                'max_redemptions' => 1000,
                'valid_until' => now()->addYear(),
                'description' => '10% off first subscription',
                'is_active' => true,
            ]
        );
    }
}
