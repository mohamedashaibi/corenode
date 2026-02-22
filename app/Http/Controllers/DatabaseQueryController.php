<?php

namespace App\Http\Controllers;

use App\Models\DatabaseConnection;
use App\Models\SavedQuery;
use App\Services\LocalQueryGenerator;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DatabaseQueryController extends Controller
{
    public function runQuery(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        $request->validate(['query' => 'required|string']);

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

    public function schema(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            $schema = $connection->getSchema();
            return response()->json($schema);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    /** Generate SQL/MongoDB query from natural language (local, no API). */
    public function generateQuery(Request $request, DatabaseConnection $connection, LocalQueryGenerator $generator)
    {
        $this->authorize('view', $connection);
        $request->validate(['prompt' => 'required|string|max:2000']);

        try {
            $sql = $generator->generateQuery($connection, $request->input('prompt'));
            return response()->json(['query' => $sql]);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    /** Full schema with PKs, FKs, and relationships for ER diagram and structure view. */
    public function schemaWithRelationships(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getSchemaWithRelationships());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function tableData(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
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

    public function insertRow(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        $request->validate(['row' => 'required|array']);
        try {
            $connection->insertRow($table, $request->input('row'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function updateRow(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        $request->validate([
            'where' => 'required|array',
            'row' => 'required|array',
        ]);
        try {
            $connection->updateRow($table, $request->input('where'), $request->input('row'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function deleteRow(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        $request->validate(['where' => 'required|array']);
        try {
            $connection->deleteRow($table, $request->input('where'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function truncateTable(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        $ignoreForeignKeys = $request->boolean('ignore_foreign_keys');
        try {
            $affected = $connection->truncateTable($table, $ignoreForeignKeys);
            return response()->json(['ok' => true, 'affected' => $affected]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getTableOptions(DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getTableOptions($table));
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getCollations(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getCollations());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getCharsets(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getCharsets());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getColumnDataTypes(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getColumnDataTypes());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function dropTable(DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        try {
            $connection->dropTable($table);
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function alterTableOptions(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        $request->validate([
            'name' => 'sometimes|nullable|string|max:255',
            'collation' => 'sometimes|nullable|string|max:255',
            'engine' => 'sometimes|nullable|string|max:64',
            'comment' => 'sometimes|nullable|string|max:1024',
        ]);
        try {
            $connection->alterTableOptions($table, $request->only(['name', 'collation', 'engine', 'comment']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function getColumns(DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getColumnsDetailed($table));
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function addColumn(Request $request, DatabaseConnection $connection, string $table)
    {
        $this->authorize('view', $connection);
        $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|max:255',
            'null' => 'sometimes|boolean',
            'default' => 'sometimes|nullable|string|max:1024',
            'collation' => 'sometimes|nullable|string|max:255',
            'comment' => 'sometimes|nullable|string|max:1024',
        ]);
        try {
            $connection->addColumn($table, $request->only(['name', 'type', 'null', 'default', 'collation', 'comment']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function alterColumn(Request $request, DatabaseConnection $connection, string $table, string $column)
    {
        $this->authorize('view', $connection);
        $request->validate([
            'name' => 'sometimes|nullable|string|max:255',
            'type' => 'sometimes|nullable|string|max:255',
            'null' => 'sometimes|boolean',
            'default' => 'sometimes|nullable|string|max:1024',
            'collation' => 'sometimes|nullable|string|max:255',
            'comment' => 'sometimes|nullable|string|max:1024',
        ]);
        try {
            $connection->alterColumn($table, $column, $request->only(['name', 'type', 'null', 'default', 'collation', 'comment']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function dropColumn(DatabaseConnection $connection, string $table, string $column)
    {
        $this->authorize('view', $connection);
        try {
            $connection->dropColumn($table, $column);
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    public function exportTable(DatabaseConnection $connection, string $table, string $format = 'csv')
    {
        $this->authorize('view', $connection);
        $result = $connection->getTableData($table, 50000, 0);

        if ($format === 'csv') {
            return $this->streamCsv($result['data'], $result['columns'] ?? []);
        }

        return response()->json($result);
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
        }, 'export.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    public function saveQuery(Request $request)
    {
        $valid = $request->validate([
            'database_connection_id' => 'required|exists:database_connections,id',
            'name' => 'required|string|max:255',
            'query' => 'required|string',
        ]);
        $conn = DatabaseConnection::findOrFail($valid['database_connection_id']);
        $this->authorize('view', $conn);
        $user = auth()->user();
        $plan = $user->getEffectivePlan();
        $current = SavedQuery::where('user_id', $user->id)->count();
        if ($current >= $plan->max_saved_queries) {
            return response()->json(['error' => __('Your plan allows :max saved queries. Upgrade to save more.', ['max' => $plan->max_saved_queries])], 422);
        }
        $valid['user_id'] = $user->id;
        SavedQuery::create($valid);
        return response()->json(['saved' => true]);
    }

    public function deleteSavedQuery(SavedQuery $savedQuery)
    {
        if ($savedQuery->user_id !== auth()->id()) {
            abort(403);
        }
        $savedQuery->delete();
        return response()->json(['deleted' => true]);
    }

    /** Backup database or single table. GET ?table=name for table-only. MongoDB returns JSON. */
    public function backup(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        $table = $request->query('table');
        $date = now()->format('Y-m-d_His');
        $suffix = $table ? "_{$table}" : '';
        $isMongo = $connection->driver === 'mongodb';
        $ext = $isMongo ? 'json' : 'sql';
        $filename = "backup_{$connection->name}{$suffix}_{$date}.{$ext}";
        $filename = preg_replace('/[^a-zA-Z0-9_\-\.]/', '_', $filename);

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

    /** Restore from uploaded .sql/.json file or raw SQL/JSON in body. */
    public function restore(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        $content = '';
        $isMongo = $connection->driver === 'mongodb';

        if ($request->hasFile('file')) {
            $request->validate(['file' => 'required|file|mimes:'.($isMongo ? 'json' : 'sql,txt').'|max:51200']);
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

    /** Get database-level options (charset, collation) where supported. */
    public function getDatabaseOptions(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getDatabaseOptions());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    /** Update database-level options (charset, collation). */
    public function updateDatabaseOptions(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $request->validate([
            'charset' => 'nullable|string|max:64',
            'collation' => 'nullable|string|max:128',
        ]);
        try {
            $connection->alterDatabaseOptions($request->only(['charset', 'collation']));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    /** List users with grants on this database (MySQL/MariaDB). */
    public function getDatabaseUsers(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        try {
            return response()->json($connection->getDatabaseUsers());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    /** List grantable privilege names (MySQL/MariaDB). */
    public function getGrantablePrivileges(DatabaseConnection $connection)
    {
        $this->authorize('view', $connection);
        return response()->json($connection->getGrantablePrivileges());
    }

    /** Create a new user and grant privileges on this database (MySQL/MariaDB). */
    public function createDatabaseUser(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
            'password' => 'required|string|max:255',
            'privileges' => 'nullable|array',
            'privileges.*' => 'string|max:64',
        ]);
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

    /** Grant privileges to an existing user (MySQL/MariaDB). */
    public function grantDatabaseUser(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
            'privileges' => 'required|array|min:1',
            'privileges.*' => 'string|max:64',
        ]);
        try {
            $connection->grantDatabaseUser(
                $request->input('username'),
                $request->input('host'),
                $request->input('privileges')
            );
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    /** Revoke privileges from a user (MySQL/MariaDB). */
    public function revokeDatabaseUser(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
            'privileges' => 'required|array|min:1',
            'privileges.*' => 'string|max:64',
        ]);
        try {
            $connection->revokeDatabaseUser(
                $request->input('username'),
                $request->input('host'),
                $request->input('privileges')
            );
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    /** Drop a database user (MySQL/MariaDB). */
    public function dropDatabaseUser(Request $request, DatabaseConnection $connection)
    {
        $this->authorize('update', $connection);
        $request->validate([
            'username' => 'required|string|max:80',
            'host' => 'required|string|max:255',
        ]);
        try {
            $connection->dropDatabaseUser($request->input('username'), $request->input('host'));
            return response()->json(['ok' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }
}
