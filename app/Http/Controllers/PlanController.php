<?php

namespace App\Http\Controllers;

use App\Models\Plan;
use Inertia\Inertia;
use Inertia\Response;

class PlanController extends Controller
{
    public function index(): Response
    {
        $plans = Plan::where('is_active', true)
            ->orderBy('sort_order')
            ->get()
            ->map(fn (Plan $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'description' => $p->description,
                'price_monthly_cents' => $p->price_monthly_cents,
                'price_yearly_cents' => $p->price_yearly_cents,
                'price_monthly' => $p->price_monthly_cents / 100,
                'price_yearly' => $p->price_yearly_cents / 100,
                'max_connections' => $p->max_connections,
                'max_saved_queries' => $p->max_saved_queries,
                'features' => $p->features ?? [],
            ]);

        return Inertia::render('Pricing/Index', [
            'plans' => $plans,
        ]);
    }
}
