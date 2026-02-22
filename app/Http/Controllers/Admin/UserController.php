<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function index(Request $request): Response
    {
        $users = User::query()
            ->withCount('databaseConnections')
            ->when($request->input('q'), fn ($q, $v) => $q->where('name', 'like', "%{$v}%")->orWhere('email', 'like', "%{$v}%"))
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $users->getCollection()->transform(function (User $u) {
            $sub = $u->currentSubscription();
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'is_admin' => $u->is_admin,
                'connections_count' => $u->database_connections_count,
                'current_plan' => $sub?->plan?->name ?? 'Free',
                'created_at' => $u->created_at->toISOString(),
            ];
        });

        return Inertia::render('Admin/Users/Index', [
            'users' => $users,
            'filters' => $request->only('q'),
        ]);
    }
}
