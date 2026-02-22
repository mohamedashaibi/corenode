<?php

namespace App\Http\Controllers;

use App\Models\DatabaseConnection;
use App\Services\LocalQueryGenerator;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Handles DB operations when connection config is passed in the request body (localStorage mode).
 */
class LocalConnectionController extends Controller
{
    protected function connectionFromRequest(Request $request): DatabaseConnection
    {
        $raw = $request->input('connection');
        if (is_string($raw)) {
            $raw = json_decode($raw, true) ?? [];
        }
        if (empty($raw) || ! is_array($raw)) {
            throw ValidationException::withMessages(['connection' => ['Connection config is required.']]);
        }
        $allowed = ['mysql', 'mariadb', 'pgsql', 'sqlite', 'sqlsrv', 'mongodb'];
        $driver = $raw['driver'] ?? '';
        if (empty($driver) || ! in_array($driver, $allowed, true)) {
            throw ValidationException::withMessages(['connection.driver' => ['A valid driver (mysql, mariadb, pgsql, sqlite, sqlsrv, mongodb) is required.']]);
        }
        // Normalize so validation always passes (port can be string from JSON; name may be missing in old stored data)
        $raw['name'] = $raw['name'] ?? 'Local';
        if (isset($raw['port']) && $raw['port'] !== null && $raw['port'] !== '') {
            $raw['port'] = is_numeric($raw['port']) ? (int) $raw['port'] : null;
        }
        $conn = validator(['connection' => $raw], [
            'connection' => 'required|array',
            'connection.name' => 'required|string|max:255',
            'connection.driver' => 'required|in:mysql,mariadb,pgsql,sqlite,sqlsrv,mongodb',
            'connection.host' => 'nullable|string|max:255',
            'connection.port' => 'nullable|integer|min:1|max:65535',
            'connection.database' => 'nullable|string|max:255',
            'connection.username' => 'nullable|string|max:255',
            'connection.password' => 'nullable|string',
            'connection.options' => 'nullable|array',
        ])->validate()['connection'];

        $model = new DatabaseConnection;
        $model->id = 0;
        $model->exists = false;
        $model->name = $conn['name'];
        $model->driver = $conn['driver'];
        $model->host = $conn['host'] ?? '127.0.0.1';
        $model->port = $conn['port'] ?? null;
        $model->database = $conn['database'] ?? '';
        $model->username = $conn['username'] ?? '';
        $model->password = $conn['password'] ?? '';
        $model->options = $conn['options'] ?? [];
        $model->updated_at = now();

        return $model;
    }

    public function test(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        return response()->json(['ok' => $connection->test()]);
    }

    public function runQuery(Request $request)
    {
        $request->validate(['query' => 'required|string']);
        $connection = $this->connectionFromRequest($request);
        $sql = trim($request->input('query'));
        $upper = strtoupper(substr($sql, 0, 50));

        try {
            if (str_starts_with($upper, 'SELECT') || str_starts_with($upper, 'SHOW') || str_starts_with($upper, 'DESCRIBE') || str_starts_with($upper, 'PRAGMA')) {
                $result = $connection->runQuery($sql);
                return response()->json($result);
            }
            $affected = $connection->runStatement($sql);
            return response()->json(['affected' => $affected, 'data' => [], 'columns' => []]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function generateQuery(Request $request, LocalQueryGenerator $generator)
    {
        $request->validate(['prompt' => 'required|string|max:2000']);
        $connection = $this->connectionFromRequest($request);
        try {
            $sql = $generator->generateQuery($connection, $request->input('prompt'));
            return response()->json(['query' => $sql]);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    public function schema(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getSchema());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function schemaWithRelationships(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getSchemaWithRelationships());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function tableData(Request $request, string $table)
    {
        $connection = $this->connectionFromRequest($request);
        $limit = (int) $request->get('limit', 100);
        $offset = (int) $request->get('offset', 0);
        $limit = min(max(1, $limit), 1000);
        $where = [];
        if ($request->filled('where')) {
            $decoded = json_decode($request->get('where'), true);
            if (is_array($decoded)) {
                $where = $decoded;
            }
        }
        try {
            $result = $connection->getTableData($table, $limit, $offset, $where);
            return response()->json($result);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function exportTable(Request $request, string $table)
    {
        $connection = $this->connectionFromRequest($request);
        $result = $connection->getTableData($table, 50000, 0);
        return $this->streamCsv($result['data'], $result['columns'] ?? []);
    }

    public function insertRow(Request $request, string $table)
    {
        $request->validate(['row' => 'required|array']);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->insertRow($table, $request->input('row'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function updateRow(Request $request, string $table)
    {
        $request->validate(['where' => 'required|array', 'row' => 'required|array']);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->updateRow($table, $request->input('where'), $request->input('row'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function deleteRow(Request $request, string $table)
    {
        $request->validate(['where' => 'required|array']);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->deleteRow($table, $request->input('where'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function truncateTable(Request $request, string $table)
    {
        $request->validate(['ignore_foreign_keys' => 'sometimes|boolean']);
        $connection = $this->connectionFromRequest($request);
        $ignoreForeignKeys = $request->boolean('ignore_foreign_keys');
        try {
            $affected = $connection->truncateTable($table, $ignoreForeignKeys);
            return response()->json(['ok' => true, 'affected' => $affected]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getTableOptions(Request $request, string $table)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getTableOptions($table));
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getCollations(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getCollations());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getCharsets(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getCharsets());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getColumnDataTypes(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getColumnDataTypes());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function dropTable(Request $request, string $table)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->dropTable($table);
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function alterTableOptions(Request $request, string $table)
    {
        $request->validate([
            'name' => 'sometimes|nullable|string|max:255',
            'collation' => 'sometimes|nullable|string|max:255',
            'engine' => 'sometimes|nullable|string|max:64',
            'comment' => 'sometimes|nullable|string|max:1024',
        ]);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->alterTableOptions($table, $request->only(['name', 'collation', 'engine', 'comment']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getColumns(Request $request, string $table)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getColumnsDetailed($table));
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function addColumn(Request $request, string $table)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|max:255',
            'null' => 'sometimes|boolean',
            'default' => 'sometimes|nullable|string|max:1024',
            'collation' => 'sometimes|nullable|string|max:255',
            'comment' => 'sometimes|nullable|string|max:1024',
        ]);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->addColumn($table, $request->only(['name', 'type', 'null', 'default', 'collation', 'comment']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function alterColumn(Request $request, string $table, string $column)
    {
        $request->validate([
            'name' => 'sometimes|nullable|string|max:255',
            'type' => 'sometimes|nullable|string|max:255',
            'null' => 'sometimes|boolean',
            'default' => 'sometimes|nullable|string|max:1024',
            'collation' => 'sometimes|nullable|string|max:255',
            'comment' => 'sometimes|nullable|string|max:1024',
        ]);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->alterColumn($table, $column, $request->only(['name', 'type', 'null', 'default', 'collation', 'comment']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function dropColumn(Request $request, string $table, string $column)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->dropColumn($table, $column);
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function backup(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        $table = $request->query('table');
        $date = now()->format('Y-m-d_His');
        $suffix = $table ? "_{$table}" : '';
        $isMongo = $connection->driver === 'mongodb';
        $ext = $isMongo ? 'json' : 'sql';
        $filename = 'backup_'.preg_replace('/[^a-zA-Z0-9_\-\.]/', '_', $connection->name).$suffix."_{$date}.{$ext}";

        try {
            if ($isMongo) {
                $content = $connection->backupToJson($table ?: null);
                return response($content, 200, [
                    'Content-Type' => 'application/json; charset=utf-8',
                    'Content-Disposition' => 'attachment; filename="'.$filename.'"',
                ]);
            }
            $sql = $connection->backupToSql($table ?: null);
            return response($sql, 200, [
                'Content-Type' => 'application/sql; charset=utf-8',
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function restore(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        $content = '';
        if ($request->hasFile('file')) {
            $request->validate(['file' => 'required|file|mimes:sql,txt,json|max:51200']);
            $content = file_get_contents($request->file('file')->getRealPath());
        } elseif ($request->filled('sql') || $request->filled('json')) {
            $content = $request->input('sql') ?? $request->input('json');
        } else {
            return response()->json(['error' => 'Provide a file (file) or raw content (sql or json)'], 422);
        }

        try {
            $result = $connection->restoreFromSql($content);
            return response()->json([
                'ok' => true,
                'executed' => $result['executed'],
                'errors' => $result['errors'],
                'error_count' => count($result['errors']),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    protected function streamCsv(array $data, array $columns): StreamedResponse
    {
        return response()->streamDownload(function () use ($data, $columns) {
            $out = fopen('php://output', 'w');
            fputcsv($out, $columns);
            foreach ($data as $row) {
                fputcsv($out, array_map(fn ($v) => $row[$v] ?? '', $columns));
            }
            fclose($out);
        }, 'export.csv', ['Content-Type' => 'text/csv']);
    }

    public function getDatabaseOptions(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getDatabaseOptions());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function updateDatabaseOptions(Request $request)
    {
        $request->validate(['charset' => 'nullable|string|max:64', 'collation' => 'nullable|string|max:128']);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->alterDatabaseOptions($request->only(['charset', 'collation']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getDatabaseUsers(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        try {
            return response()->json($connection->getDatabaseUsers());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getGrantablePrivileges(Request $request)
    {
        $connection = $this->connectionFromRequest($request);
        return response()->json($connection->getGrantablePrivileges());
    }

    public function createDatabaseUser(Request $request)
    {
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
            'password' => 'required|string|max:255',
            'privileges' => 'nullable|array',
            'privileges.*' => 'string|max:64',
        ]);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->createDatabaseUser(
                $request->input('username'),
                $request->input('host'),
                $request->input('password'),
                $request->input('privileges', [])
            );
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function grantDatabaseUser(Request $request)
    {
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
            'privileges' => 'required|array|min:1',
            'privileges.*' => 'string|max:64',
        ]);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->grantDatabaseUser($request->input('username'), $request->input('host'), $request->input('privileges'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function revokeDatabaseUser(Request $request)
    {
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
            'privileges' => 'required|array|min:1',
            'privileges.*' => 'string|max:64',
        ]);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->revokeDatabaseUser($request->input('username'), $request->input('host'), $request->input('privileges'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function dropDatabaseUser(Request $request)
    {
        $request->validate(['username' => 'required|string|max:80', 'host' => 'required|string|max:255']);
        $connection = $this->connectionFromRequest($request);
        try {
            $connection->dropDatabaseUser($request->input('username'), $request->input('host'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }
}
