<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Wallet;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WalletController extends Controller
{
    public function index(Request $request): Response
    {
        $wallets = Wallet::with('user:id,name,email')
            ->when($request->input('q'), function ($q, $v) {
                $q->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$v}%")->orWhere('email', 'like', "%{$v}%"));
            })
            ->orderByDesc('balance_cents')
            ->paginate(15)
            ->withQueryString();

        $wallets->getCollection()->transform(fn (Wallet $w) => [
            'id' => $w->id,
            'user' => $w->user ? ['id' => $w->user->id, 'name' => $w->user->name, 'email' => $w->user->email] : null,
            'balance_cents' => $w->balance_cents,
            'balance' => $w->balance_cents / 100,
            'currency' => $w->currency,
            'updated_at' => $w->updated_at->toISOString(),
        ]);

        return Inertia::render('Admin/Wallets/Index', [
            'wallets' => $wallets,
            'filters' => $request->only('q'),
        ]);
    }
}
