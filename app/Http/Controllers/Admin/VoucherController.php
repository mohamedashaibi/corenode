<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Voucher;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class VoucherController extends Controller
{
    public function index(Request $request): Response
    {
        $vouchers = Voucher::query()
            ->when($request->input('q'), fn ($q, $v) => $q->where('code', 'like', "%{$v}%"))
            ->when($request->input('status') === 'redeemed', fn ($q) => $q->whereNotNull('redeemed_at'))
            ->when($request->input('status') === 'unredeemed', fn ($q) => $q->whereNull('redeemed_at'))
            ->with('redeemedBy:id,name,email')
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $vouchers->getCollection()->transform(fn (Voucher $v) => [
            'id' => $v->id,
            'code' => $v->code,
            'amount_cents' => $v->amount_cents,
            'amount' => $v->amount_cents / 100,
            'currency' => $v->currency,
            'redeemed_at' => $v->redeemed_at?->toISOString(),
            'redeemed_by' => $v->redeemedBy ? ['id' => $v->redeemedBy->id, 'name' => $v->redeemedBy->name, 'email' => $v->redeemedBy->email] : null,
            'created_at' => $v->created_at->toISOString(),
        ]);

        return Inertia::render('Admin/Vouchers/Index', [
            'vouchers' => $vouchers,
            'filters' => $request->only('q', 'status'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $valid = $request->validate([
            'code' => 'required|string|max:64|regex:/^[A-Z0-9_-]+$/i|unique:vouchers,code',
            'amount' => 'required|numeric|min:0.01',
        ]);

        $code = strtoupper(preg_replace('/\s+/', '', $valid['code']));
        $amountCents = (int) round((float) $valid['amount'] * 100);

        Voucher::create([
            'code' => $code,
            'amount_cents' => $amountCents,
            'currency' => 'LYD',
        ]);

        return redirect()->route('admin.vouchers.index')
            ->with('success', __('Voucher created.'));
    }

    public function storeBatch(Request $request): RedirectResponse
    {
        $valid = $request->validate([
            'prefix' => 'required|string|max:32|regex:/^[A-Z0-9_-]+$/i',
            'count' => 'required|integer|min:1|max:500',
            'amount' => 'required|numeric|min:0.01',
        ]);

        $prefix = strtoupper(preg_replace('/\s+/', '', $valid['prefix']));
        $count = (int) $valid['count'];
        $amountCents = (int) round((float) $valid['amount'] * 100);

        $created = 0;
        DB::transaction(function () use ($prefix, $count, $amountCents, &$created) {
            for ($i = 1; $i <= $count; $i++) {
                $code = $prefix . '-' . str_pad((string) $i, 4, '0', STR_PAD_LEFT);
                if (Voucher::where('code', $code)->exists()) {
                    continue;
                }
                Voucher::create([
                    'code' => $code,
                    'amount_cents' => $amountCents,
                    'currency' => 'LYD',
                ]);
                $created++;
            }
        });

        return redirect()->route('admin.vouchers.index')
            ->with('success', __('Created :count voucher(s).', ['count' => $created]));
    }
}
