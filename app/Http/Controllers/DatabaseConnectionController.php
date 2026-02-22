<?php

namespace App\Http\Controllers;

use App\Models\DatabaseConnection;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DatabaseConnectionController extends Controller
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

        return Inertia::render('Connections/Index', [
            'connections' => $connections,
        ]);
    }

    public function create()
    {
        return Inertia::render('Connections/Create', [
            'drivers' => [
                'mysql' => 'MySQL',
                'pgsql' => 'PostgreSQL',
                'sqlite' => 'SQLite',
                'sqlsrv' => 'SQL Server',
                'mongodb' => 'MongoDB',
            ],
        ]);
    }

    public function store(Request $request)
    {
        $valid = $request->validate([
            'name' => 'required|string|max:255',
            'driver' => 'required|in:mysql,pgsql,sqlite,sqlsrv,mongodb',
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
            return redirect()->back()->withInput()->with('error', __('Your plan allows :max connections. Upgrade to add more.', ['max' => $plan->max_connections]));
        }

        $valid['user_id'] = $user->id;
        DatabaseConnection::create($valid);

        return redirect()->route('connections.index')->with('success', 'Connection created.');
    }

    public function show(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        $savedQueries = $connection->savedQueries()->where('user_id', auth()->id())->latest()->get(['id', 'name', 'query', 'updated_at']);

        return Inertia::render('Connections/Show', [
            'connection' => [
                'id' => $connection->id,
                'name' => $connection->name,
                'driver' => $connection->driver,
            ],
            'savedQueries' => $savedQueries,
        ]);
    }

    public function edit(DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $conn = $connection->only(['id', 'name', 'driver', 'host', 'port', 'database', 'username', 'options']);
        $conn['password'] = ''; // never send stored password to client for edit

        return Inertia::render('Connections/Edit', [
            'connection' => $conn,
            'drivers' => [
                'mysql' => 'MySQL',
                'pgsql' => 'PostgreSQL',
                'sqlite' => 'SQLite',
                'sqlsrv' => 'SQL Server',
                'mongodb' => 'MongoDB',
            ],
        ]);
    }

    public function update(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $valid = $request->validate([
            'name' => 'required|string|max:255',
            'driver' => 'required|in:mysql,pgsql,sqlite,sqlsrv,mongodb',
            'host' => 'nullable|string|max:255',
            'port' => 'nullable|integer|min:1|max:65535',
            'database' => 'nullable|string|max:255',
            'username' => 'nullable|string|max:255',
            'password' => 'nullable|string',
            'options' => 'nullable|array',
        ]);

        if (empty($valid['password'])) {
            unset($valid['password']);
        }
        $connection->update($valid);

        return redirect()->route('connections.index')->with('success', 'Connection updated.');
    }

    public function destroy(DatabaseConnection $connection)
    {
        $this->authorize('delete', $connection);
        $connection->delete();
        return redirect()->route('connections.index')->with('success', 'Connection deleted.');
    }

    public function test(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        return response()->json(['ok' => $connection->test()]);
    }
}
