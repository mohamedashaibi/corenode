<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\Subscription;
use App\Models\User;
use App\Models\Voucher;
use App\Models\Wallet;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        $usersCount = User::count();
        $activeSubscriptions = Subscription::whereIn('status', ['active', 'trialing'])
            ->where(function ($q) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
            })
            ->count();
        $revenueCents = Subscription::where('status', 'active')->sum('amount_paid_cents');
        $couponsCount = Coupon::where('is_active', true)->count();
        $vouchersUnredeemedCount = Voucher::whereNull('redeemed_at')->count();
        $totalWalletBalanceCents = Wallet::sum('balance_cents');

        $recentUsers = User::latest()->take(10)->get(['id', 'name', 'email', 'is_admin', 'created_at'])
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'is_admin' => $u->is_admin,
                'created_at' => $u->created_at->toISOString(),
            ]);

        $recentSubscriptions = Subscription::with('user:id,name,email', 'plan:id,name,slug')
            ->latest()
            ->take(10)
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'user' => $s->user ? ['id' => $s->user->id, 'name' => $s->user->name, 'email' => $s->user->email] : null,
                'plan' => $s->plan ? ['name' => $s->plan->name, 'slug' => $s->plan->slug] : null,
                'status' => $s->status,
                'amount_paid_cents' => $s->amount_paid_cents,
                'ends_at' => $s->ends_at?->toISOString(),
                'created_at' => $s->created_at->toISOString(),
            ]);

        return Inertia::render('Admin/Dashboard', [
            'stats' => [
                'users_count' => $usersCount,
                'active_subscriptions' => $activeSubscriptions,
                'revenue_cents' => $revenueCents,
                'revenue' => $revenueCents / 100,
                'coupons_count' => $couponsCount,
                'vouchers_count' => $vouchersUnredeemedCount,
                'total_wallet_balance_cents' => $totalWalletBalanceCents,
                'total_wallet_balance' => $totalWalletBalanceCents / 100,
            ],
            'recent_users' => $recentUsers,
            'recent_subscriptions' => $recentSubscriptions,
        ]);
    }
}
