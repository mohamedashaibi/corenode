<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DatabaseConnection;
use Illuminate\Http\Request;

class ConnectionController extends Controller
{
    public function index()
    {
        $connections = auth()->user()->databaseConnections()->latest()->get()->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'driver' => $c->driver,
            'host' => $c->host,
            'database' => $c->database,
            'updated_at' => $c->updated_at->toISOString(),
        ]);

        return response()->json($connections);
    }

    public function show(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        $savedQueries = $connection->savedQueries()->where('user_id', auth()->id())->latest()->get(['id', 'name', 'query', 'updated_at']);

        return response()->json([
            'connection' => [
                'id' => $connection->id,
                'name' => $connection->name,
                'driver' => $connection->driver,
            ],
            'saved_queries' => $savedQueries,
        ]);
    }

    public function store(Request $request)
    {
        $valid = $request->validate([
            'name' => 'required|string|max:255',
            'driver' => 'required|in:mysql,mariadb,pgsql,sqlite,sqlsrv,mongodb',
            'host' => 'nullable|string|max:255',
            'port' => 'nullable|integer|min:1|max:65535',
            'database' => 'nullable|string|max:255',
            'username' => 'nullable|string|max:255',
            'password' => 'nullable|string',
            'options' => 'nullable|array',
        ]);

        $user = auth()->user();
        $plan = $user->getEffectivePlan();
        $current = $user->databaseConnections()->count();
        if ($current >= $plan->max_connections) {
            return response()->json([
                'error' => __('Your plan allows :max connections. Upgrade to add more.', ['max' => $plan->max_connections]),
            ], 422);
        }

        $valid['user_id'] = $user->id;
        $conn = DatabaseConnection::create($valid);

        return response()->json([
            'id' => $conn->id,
            'name' => $conn->name,
            'driver' => $conn->driver,
        ], 201);
    }

    public function update(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $valid = $request->validate([
            'name' => 'sometimes|string|max:255',
            'driver' => 'sometimes|in:mysql,mariadb,pgsql,sqlite,sqlsrv,mongodb',
            'host' => 'nullable|string|max:255',
            'port' => 'nullable|integer|min:1|max:65535',
            'database' => 'nullable|string|max:255',
            'username' => 'nullable|string|max:255',
            'password' => 'nullable|string',
            'options' => 'nullable|array',
        ]);

        if (array_key_exists('password', $valid) && $valid['password'] === '') {
            unset($valid['password']);
        }
        $connection->update($valid);

        return response()->json(['id' => $connection->id, 'name' => $connection->name]);
    }

    public function destroy(DatabaseConnection $connection)
    {
        $this->authorize('delete', $connection);
        $connection->delete();

        return response()->json(['message' => 'Deleted']);
    }
}
