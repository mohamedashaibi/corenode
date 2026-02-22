<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CouponController extends Controller
{
    public function index(Request $request): Response
    {
        $coupons = Coupon::when($request->input('q'), fn ($q, $v) => $q->where('code', 'like', "%{$v}%"))
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $coupons->getCollection()->transform(fn (Coupon $c) => [
            'id' => $c->id,
            'code' => $c->code,
            'type' => $c->type,
            'value' => $c->value,
            'min_purchase_cents' => $c->min_purchase_cents,
            'max_redemptions' => $c->max_redemptions,
            'redemptions_count' => $c->redemptions_count,
            'valid_from' => $c->valid_from?->toISOString(),
            'valid_until' => $c->valid_until?->toISOString(),
            'is_active' => $c->is_active,
            'created_at' => $c->created_at->toISOString(),
        ]);

        return Inertia::render('Admin/Coupons/Index', [
            'coupons' => $coupons,
            'filters' => $request->only('q'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $valid = $request->validate([
            'code' => 'required|string|max:64|regex:/^[A-Z0-9_-]+$/i|unique:coupons,code',
            'type' => 'required|in:percent,fixed',
            'value' => 'required|numeric|min:0.01',
            'min_purchase_cents' => 'nullable|integer|min:0',
            'max_redemptions' => 'nullable|integer|min:1',
            'valid_until' => 'nullable|date',
        ]);

        $code = strtoupper(preg_replace('/\s+/', '', $valid['code']));
        $value = $valid['type'] === 'fixed'
            ? (int) round((float) $valid['value'] * 100)
            : max(1, min(100, (int) $valid['value']));

        Coupon::create([
            'code' => $code,
            'type' => $valid['type'],
            'value' => $value,
            'currency' => 'LYD',
            'min_purchase_cents' => $valid['min_purchase_cents'] ?? null,
            'max_redemptions' => $valid['max_redemptions'] ?? null,
            'valid_until' => $valid['valid_until'] ?? null,
            'is_active' => true,
        ]);

        return redirect()->route('admin.coupons.index')
            ->with('success', __('Coupon created.'));
    }

    public function storeBatch(Request $request): RedirectResponse
    {
        $valid = $request->validate([
            'prefix' => 'required|string|max:32|regex:/^[A-Z0-9_-]+$/i',
            'count' => 'required|integer|min:1|max:500',
            'type' => 'required|in:percent,fixed',
            'value' => 'required|numeric|min:0.01',
            'min_purchase_cents' => 'nullable|integer|min:0',
            'max_redemptions' => 'nullable|integer|min:1',
            'valid_until' => 'nullable|date',
        ]);

        $prefix = strtoupper(preg_replace('/\s+/', '', $valid['prefix']));
        $count = (int) $valid['count'];
        $value = $valid['type'] === 'fixed'
            ? (int) round((float) $valid['value'] * 100)
            : max(1, min(100, (int) $valid['value']));

        $created = 0;
        DB::transaction(function () use ($prefix, $count, $valid, $value, &$created) {
            for ($i = 1; $i <= $count; $i++) {
                $code = $prefix . '-' . str_pad((string) $i, 4, '0', STR_PAD_LEFT);
                if (Coupon::where('code', $code)->exists()) {
                    continue;
                }
                Coupon::create([
                    'code' => $code,
                    'type' => $valid['type'],
                    'value' => $value,
                    'currency' => 'LYD',
                    'min_purchase_cents' => $valid['min_purchase_cents'] ?? null,
                    'max_redemptions' => $valid['max_redemptions'] ?? null,
                    'valid_until' => isset($valid['valid_until']) ? $valid['valid_until'] : null,
                    'is_active' => true,
                ]);
                $created++;
            }
        });

        return redirect()->route('admin.coupons.index')
            ->with('success', __('Created :count coupon(s).', ['count' => $created]));
    }
}
