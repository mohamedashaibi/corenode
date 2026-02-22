<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SubscriptionController extends Controller
{
    public function index(Request $request): Response
    {
        $subscriptions = Subscription::with('user:id,name,email', 'plan:id,name,slug')
            ->when($request->input('status'), fn ($q, $v) => $q->where('status', $v))
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $subscriptions->getCollection()->transform(function (Subscription $s) {
            return [
                'id' => $s->id,
                'user' => $s->user ? ['id' => $s->user->id, 'name' => $s->user->name, 'email' => $s->user->email] : null,
                'plan' => $s->plan ? ['id' => $s->plan->id, 'name' => $s->plan->name, 'slug' => $s->plan->slug] : null,
                'status' => $s->status,
                'amount_paid_cents' => $s->amount_paid_cents,
                'billing_cycle' => $s->billing_cycle,
                'starts_at' => $s->starts_at?->toISOString(),
                'ends_at' => $s->ends_at?->toISOString(),
                'created_at' => $s->created_at->toISOString(),
            ];
        });

        return Inertia::render('Admin/Subscriptions/Index', [
            'subscriptions' => $subscriptions,
            'filters' => $request->only('status'),
        ]);
    }
}
