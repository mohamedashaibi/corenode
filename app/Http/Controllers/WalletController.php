<?php

namespace App\Http\Controllers;

use App\Models\Voucher;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WalletController extends Controller
{
    public function index(): Response
    {
        $user = auth()->user();
        $wallet = $user->getOrCreateWallet();
        $transactions = $wallet->transactions()->take(50)->get()->map(fn ($t) => [
            'id' => $t->id,
            'type' => $t->type,
            'amount_cents' => $t->amount_cents,
            'amount' => $t->amount_cents / 100,
            'balance_after_cents' => $t->balance_after_cents,
            'description' => $t->description,
            'created_at' => $t->created_at->toISOString(),
        ]);

        return Inertia::render('Wallet/Index', [
            'balance_cents' => $wallet->balance_cents,
            'balance' => $wallet->balance_cents / 100,
            'currency' => $wallet->currency ?: 'LYD',
            'transactions' => $transactions,
        ]);
    }

    public function redeemVoucher(Request $request)
    {
        $valid = $request->validate([
            'code' => 'required|string|max:64',
        ]);

        $voucher = Voucher::where('code', strtoupper(trim($valid['code'])))->first();

        if (! $voucher) {
            return redirect()->route('wallet.index')->withErrors(['code' => 'Voucher not found.']);
        }
        if ($voucher->redeemed_at) {
            return redirect()->route('wallet.index')->withErrors(['code' => 'Voucher already redeemed.']);
        }

        $user = auth()->user();
        $wallet = $user->getOrCreateWallet();

        $wallet->credit(
            $voucher->amount_cents,
            'Voucher: ' . $voucher->code,
            null,
            null
        );

        $voucher->update([
            'redeemed_at' => now(),
            'redeemed_by_user_id' => $user->id,
        ]);

        return redirect()->route('wallet.index')->with('success', __('Voucher redeemed. :amount LYD added to your wallet.', ['amount' => number_format($voucher->amount_cents / 100, 2)]));
    }
}
