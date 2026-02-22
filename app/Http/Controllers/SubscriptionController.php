<?php

namespace App\Http\Controllers;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Wallet;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SubscriptionController extends Controller
{
    public function index(): Response
    {
        $user = auth()->user();
        $user->getOrCreateWallet();
        $subscription = $user->currentSubscription();
        $plan = $user->getEffectivePlan();
        $allPlans = Plan::where('is_active', true)->orderBy('sort_order')->get()->map(fn (Plan $p) => [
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

        $subData = null;
        if ($subscription) {
            $subData = [
                'id' => $subscription->id,
                'plan' => $subscription->plan->only(['id', 'name', 'slug']),
                'status' => $subscription->status,
                'starts_at' => $subscription->starts_at?->toISOString(),
                'ends_at' => $subscription->ends_at?->toISOString(),
                'trial_ends_at' => $subscription->trial_ends_at?->toISOString(),
                'billing_cycle' => $subscription->billing_cycle,
            ];
        }

        return Inertia::render('Subscription/Index', [
            'currentSubscription' => $subData,
            'currentPlan' => [
                'id' => $plan->id,
                'name' => $plan->name,
                'slug' => $plan->slug,
                'max_connections' => $plan->max_connections,
                'max_saved_queries' => $plan->max_saved_queries,
            ],
            'plans' => $allPlans,
        ]);
    }

    public function subscribe(Request $request): RedirectResponse
    {
        $valid = $request->validate([
            'plan_id' => 'required|exists:plans,id',
            'billing_cycle' => 'required|in:monthly,yearly',
            'coupon_code' => 'nullable|string|max:64',
        ]);

        $user = auth()->user();
        $plan = Plan::findOrFail($valid['plan_id']);
        if ($plan->slug === 'free') {
            return redirect()->route('subscription.index')->with('error', __('Choose a paid plan to subscribe.'));
        }

        $priceCents = $valid['billing_cycle'] === 'yearly' ? $plan->price_yearly_cents : $plan->price_monthly_cents;
        $coupon = null;
        $discountCents = 0;
        if (! empty($valid['coupon_code'])) {
            $coupon = Coupon::where('code', strtoupper($valid['coupon_code']))->first();
            if ($coupon && $coupon->isValid($priceCents)) {
                $discountCents = $coupon->discountFor($priceCents);
            }
        }
        $amountDue = $priceCents - $discountCents;

        $wallet = $user->getOrCreateWallet();
        if ($amountDue > 0 && $wallet->balance_cents < $amountDue) {
            return redirect()->route('subscription.index')->with('error', __('Insufficient wallet balance. Add :amount or more.', ['amount' => number_format($amountDue / 100, 2)]));
        }

        \DB::beginTransaction();
        try {
            $user->subscriptions()->whereIn('status', ['active', 'trialing'])->update(['status' => 'cancelled']);
            $endsAt = $valid['billing_cycle'] === 'yearly' ? now()->addYear() : now()->addMonth();
            $sub = Subscription::create([
                'user_id' => $user->id,
                'plan_id' => $plan->id,
                'status' => 'active',
                'starts_at' => now(),
                'ends_at' => $endsAt,
                'billing_cycle' => $valid['billing_cycle'],
                'coupon_id' => $coupon?->id,
                'amount_paid_cents' => $amountDue,
            ]);
            if ($discountCents > 0 && $coupon) {
                CouponRedemption::create([
                    'coupon_id' => $coupon->id,
                    'user_id' => $user->id,
                    'subscription_id' => $sub->id,
                    'amount_discount_cents' => $discountCents,
                ]);
                $coupon->increment('redemptions_count');
            }
            if ($amountDue > 0) {
                $wallet->debit($amountDue, 'Subscription: ' . $plan->name . ' (' . $valid['billing_cycle'] . ')', Subscription::class, $sub->id);
            }
            \DB::commit();
        } catch (\Throwable $e) {
            \DB::rollBack();
            return redirect()->route('subscription.index')->with('error', $e->getMessage());
        }

        return redirect()->route('subscription.index')->with('success', __('Subscribed to :plan.', ['plan' => $plan->name]));
    }

    public function cancel(Request $request): RedirectResponse
    {
        $user = auth()->user();
        $sub = $user->currentSubscription();
        if (! $sub) {
            return redirect()->route('subscription.index')->with('error', __('No active subscription.'));
        }
        $sub->update(['status' => 'cancelled']);
        return redirect()->route('subscription.index')->with('success', __('Subscription cancelled.'));
    }

    public function validateCoupon(Request $request)
    {
        $request->validate(['code' => 'required|string|max:64']);
        $code = strtoupper($request->input('code'));
        $amountCents = (int) $request->input('amount_cents', 0);
        $coupon = Coupon::where('code', $code)->first();
        if (! $coupon || ! $coupon->isValid($amountCents)) {
            return response()->json(['valid' => false, 'message' => __('Invalid or expired coupon.')]);
        }
        $discount = $coupon->discountFor($amountCents);
        return response()->json([
            'valid' => true,
            'discount_cents' => $discount,
            'discount_formatted' => number_format($discount / 100, 2),
        ]);
    }
}
