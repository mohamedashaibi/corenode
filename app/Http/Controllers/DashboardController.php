<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $user->getOrCreateWallet();

        $connections = $user->databaseConnections()->latest()->get();
        $plan = $user->getEffectivePlan();
        $wallet = $user->wallet;
        $savedQueriesCount = \App\Models\SavedQuery::where('user_id', $user->id)->count();

        $connectionsFormatted = $connections->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'driver' => $c->driver,
            'host' => $c->host,
            'database' => $c->database,
            'updated_at' => $c->updated_at->toISOString(),
        ]);

        $driverCount = $connections->pluck('driver')->unique()->count();
        $maxConnections = $plan->max_connections;
        $connectionsUsagePercent = $maxConnections > 0
            ? min(1, $connections->count() / $maxConnections)
            : 0;

        return Inertia::render('Dashboard', [
            'stats' => [
                'connections_count' => $connections->count(),
                'connections_usage_percent' => $connectionsUsagePercent,
                'max_connections' => $maxConnections,
                'driver_count' => $driverCount,
                'saved_queries_count' => $savedQueriesCount,
                'max_saved_queries' => $plan->max_saved_queries,
                'saved_queries_usage_percent' => $plan->max_saved_queries > 0
                    ? min(1, $savedQueriesCount / $plan->max_saved_queries)
                    : 0,
                'wallet_balance' => $wallet ? $wallet->balance : 0,
                'wallet_currency' => $wallet?->currency ?? 'LYD',
                'plan_name' => $plan->name,
                'plan_slug' => $plan->slug,
            ],
            'recent_connections' => $connectionsFormatted->take(5)->values()->all(),
        ]);
    }
}
