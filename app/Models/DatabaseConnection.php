<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use MongoDB\Client as MongoClient;

class DatabaseConnection extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'name',
        'driver',
        'host',
        'port',
        'database',
        'username',
        'password',
        'options',
    ];

    protected $hidden = [
        'password',
    ];

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'port' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function savedQueries(): HasMany
    {
        return $this->hasMany(SavedQuery::class, 'database_connection_id');
    }

    public function getPasswordAttribute($value): ?string
    {
        return $value ? Crypt::decryptString($value) : null;
    }

    public function setPasswordAttribute($value): void
    {
        $this->attributes['password'] = $value ? Crypt::encryptString($value) : null;
    }

    /**
     * Get Laravel DB config array for this connection.
     */
    public function toConfig(): array
    {
        $driver = $this->driver ?? '';
        if ($driver === '' || ! in_array($driver, ['mysql', 'mariadb', 'pgsql', 'sqlite', 'sqlsrv', 'mongodb'], true)) {
            throw new \InvalidArgumentException('A valid database driver is required (mysql, mariadb, pgsql, sqlite, sqlsrv, mongodb).');
        }
        $defaultCharset = match ($driver) {
            'mysql', 'mariadb' => 'utf8mb4',
            'pgsql', 'sqlite' => 'utf8',
            'sqlsrv' => 'utf8',
            default => 'utf8mb4',
        };
        $config = [
            'driver' => $driver,
            'database' => $this->database,
            'username' => $this->username,
            'password' => $this->password,
            'charset' => $this->options['charset'] ?? $defaultCharset,
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => true,
        ];

        if ($driver === 'sqlite') {
            $config['database'] = $this->database ?: database_path('database.sqlite');
        } elseif ($driver === 'sqlsrv') {
            $config['host'] = $this->host ?? 'localhost';
            $config['port'] = $this->port ?? 1433;
        } elseif ($driver === 'mongodb') {
            $config['host'] = $this->host ?? '127.0.0.1';
            $config['port'] = $this->port ?? 27017;
        } else {
            $config['host'] = $this->host ?? '127.0.0.1';
            $config['port'] = $this->port ?? ($driver === 'pgsql' ? 5432 : 3306);
        }

        if (in_array($driver, ['mysql', 'mariadb'], true) && ! empty($this->options['collation'])) {
            $config['collation'] = $this->options['collation'];
        }

        return $config;
    }

    /**
     * Run a query on this connection using a temporary config.
     * For MongoDB, $sql can be JSON: {"collection":"name","filter":{},"limit":100}
     */
    public function runQuery(string $sql): array
    {
        if ($this->driver === 'mongodb') {
            return $this->runMongoFind($sql);
        }
        $name = 'dynamic_'.md5($this->id.$this->updated_at->timestamp);
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            $result = DB::connection($name)->select($sql);
            $rows = json_decode(json_encode($result), true);
            return ['data' => $rows, 'affected' => count($rows), 'columns' => $rows ? array_keys($rows[0]) : []];
        } catch (\Throwable $e) {
            throw $e;
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Execute a statement (INSERT/UPDATE/DELETE) and return affected rows.
     */
    public function runStatement(string $sql): int
    {
        if ($this->driver === 'mongodb') {
            throw new \InvalidArgumentException('MongoDB does not support SQL statements. Use the Data tab or run a find query.');
        }
        $name = 'dynamic_'.md5($this->id.$this->updated_at->timestamp);
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            return DB::connection($name)->affectingStatement($sql);
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Test the connection.
     */
    public function test(): bool
    {
        if ($this->driver === 'mongodb') {
            return $this->testMongoConnection();
        }
        $name = 'test_'.uniqid();
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            DB::connection($name)->getPdo();
            return true;
        } catch (\Throwable $e) {
            return false;
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Get list of tables (and optionally columns) for schema browser.
     * @param string|null $connectionName If set, use this connection and do not purge (for use by getSchemaWithRelationships).
     */
    public function getSchema(?string $connectionName = null): array
    {
        $driver = $this->driver;
        if ($driver === 'mongodb') {
            return $this->getMongoSchema();
        }

        $name = $connectionName ?? $this->dynamicConnectionName();
        if (! $connectionName) {
            config(["database.connections.{$name}" => $this->toConfig()]);
        }

        try {
            if ($driver === 'mysql' || $driver === 'mariadb') {
                $tables = DB::connection($name)->select('SHOW TABLES');
                $first = $tables[0] ?? null;
                $key = $first ? array_keys((array) $first)[0] : 'Tables_in_'.$this->database;
                $list = array_map(fn ($t) => ((array) $t)[$key], $tables);
            } elseif ($driver === 'pgsql') {
                $list = DB::connection($name)->select("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
                $list = array_map(fn ($t) => $t->tablename, $list);
            } elseif ($driver === 'sqlsrv') {
                $list = DB::connection($name)->select("SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME");
                $list = array_map(fn ($t) => $t->name, $list);
            } else {
                $list = DB::connection($name)->select("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
                $list = array_map(fn ($t) => $t->name, $list);
            }

            $schema = [];
            foreach ($list as $table) {
                $schema[$table] = $this->getTableColumns($name, $table);
            }
            return $schema;
        } finally {
            if (! $connectionName) {
                DB::purge($name);
            }
        }
    }

    protected function getTableColumns(string $connectionName, string $table): array
    {
        $driver = $this->driver;
        if ($driver === 'mysql' || $driver === 'mariadb') {
            $cols = DB::connection($connectionName)->select("SHOW COLUMNS FROM `{$table}`");
            return array_map(fn ($c) => ['name' => $c->Field, 'type' => $c->Type, 'null' => $c->Null === 'YES', 'key' => $c->Key, 'default' => $c->Default], $cols);
        }
        if ($driver === 'pgsql') {
            $cols = DB::connection($connectionName)->select("SELECT column_name as name, data_type as type, is_nullable as nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ? ORDER BY ordinal_position", [$table]);
            return array_map(fn ($c) => ['name' => $c->name, 'type' => $c->type, 'null' => $c->nullable === 'YES', 'key' => '', 'default' => null], $cols);
        }
        if ($driver === 'sqlsrv') {
            $cols = DB::connection($connectionName)->select("SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ? ORDER BY ORDINAL_POSITION", [$table]);
            return array_map(fn ($c) => ['name' => $c->name, 'type' => $c->type, 'null' => $c->nullable === 'YES', 'key' => '', 'default' => null], $cols);
        }
        if ($driver === 'mongodb') {
            return [['name' => '_id', 'type' => 'objectId', 'null' => false, 'key' => 'PRI', 'default' => null]];
        }
        $cols = DB::connection($connectionName)->select("PRAGMA table_info(`{$table}`)");
        return array_map(fn ($c) => ['name' => $c->name, 'type' => $c->type ?? '', 'null' => (bool) $c->notnull === false, 'key' => (bool) $c->pk ? 'PRI' : '', 'default' => $c->dflt_value], $cols);
    }

    /**
     * Get table data with optional limit/offset and optional WHERE clause.
     * @param  array<string, mixed>  $where  Optional: column => value for filtering (parameterized).
     */
    public function getTableData(string $table, int $limit = 100, int $offset = 0, array $where = []): array
    {
        if ($this->driver === 'mongodb') {
            return $this->getMongoTableData($table, $limit, $offset, $where);
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        $quoted = $this->quoteIdentifier($table);
        $sql = "SELECT * FROM {$quoted}";
        $bindings = [];

        if (! empty($where)) {
            $reqCols = array_keys($where);
            $resolved = $this->resolveColumnNames($name, $table, $reqCols);
            $parts = [];
            foreach ($reqCols as $col) {
                $actual = $resolved[$col] ?? $col;
                $parts[] = $this->quoteIdentifier($actual).' = ?';
                $bindings[] = $where[$col];
            }
            $sql .= ' WHERE '.implode(' AND ', $parts);
        }
        $sql .= " LIMIT {$limit} OFFSET {$offset}";

        try {
            $result = $bindings ? DB::connection($name)->select($sql, $bindings) : DB::connection($name)->select($sql);
            $data = json_decode(json_encode($result), true);
            $columns = $result && isset($result[0]) ? array_keys((array) $result[0]) : [];
            return ['data' => $data, 'columns' => $columns];
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Get full schema with columns, primary keys, foreign keys, and relationship list for ER diagram.
     */
    public function getSchemaWithRelationships(): array
    {
        if ($this->driver === 'mongodb') {
            return $this->getMongoSchemaWithRelationships();
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            $schema = $this->getSchema($name);
            $tables = [];
            $relationships = [];

            foreach ($schema as $tableName => $columns) {
                $pk = [];
                $fks = [];
                if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                    foreach ($columns as $c) {
                        if (($c['key'] ?? '') === 'PRI') {
                            $pk[] = $c['name'];
                        }
                    }
                    $fkRows = DB::connection($name)->select(
                        "SELECT COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND REFERENCED_TABLE_NAME IS NOT NULL",
                        [$this->database, $tableName]
                    );
                    foreach ($fkRows as $fk) {
                        $fks[] = ['column' => $fk->COLUMN_NAME, 'referenced_table' => $fk->REFERENCED_TABLE_NAME, 'referenced_column' => $fk->REFERENCED_COLUMN_NAME];
                        $relationships[] = ['from_table' => $tableName, 'from_column' => $fk->COLUMN_NAME, 'to_table' => $fk->REFERENCED_TABLE_NAME, 'to_column' => $fk->REFERENCED_COLUMN_NAME];
                    }
                } elseif ($this->driver === 'pgsql') {
                    foreach ($columns as $c) {
                        $key = $this->getPgColumnKey($name, $tableName, $c['name']);
                        if (stripos($key, 'PRIMARY') !== false) {
                            $pk[] = $c['name'];
                        }
                    }
                    $fkRows = DB::connection($name)->select(
                        "SELECT kcu.column_name, ccu.table_name AS ref_table, ccu.column_name AS ref_column FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = ?",
                        [$tableName]
                    );
                    foreach ($fkRows as $fk) {
                        $fks[] = ['column' => $fk->column_name, 'referenced_table' => $fk->ref_table, 'referenced_column' => $fk->ref_column];
                        $relationships[] = ['from_table' => $tableName, 'from_column' => $fk->column_name, 'to_table' => $fk->ref_table, 'to_column' => $fk->ref_column];
                    }
                } elseif ($this->driver === 'sqlsrv') {
                    $pkRows = DB::connection($name)->select(
                        "SELECT kcu.COLUMN_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu JOIN INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc ON kcu.CONSTRAINT_NAME = tc.CONSTRAINT_NAME WHERE tc.TABLE_NAME = ? AND tc.CONSTRAINT_TYPE = 'PRIMARY KEY'",
                        [$tableName]
                    );
                    foreach ($pkRows as $r) {
                        $pk[] = $r->COLUMN_NAME;
                    }
                    $fkRows = DB::connection($name)->select(
                        "SELECT COL_NAME(fc.parent_object_id, fcp.parent_column_id) AS column_name, OBJECT_NAME(f.referenced_object_id) AS ref_table, COL_NAME(fc.referenced_object_id, fcp.referenced_column_id) AS ref_column FROM sys.foreign_keys f INNER JOIN sys.foreign_key_columns fc ON f.object_id = fc.constraint_object_id INNER JOIN sys.tables t ON t.object_id = fc.parent_object_id INNER JOIN sys.columns fcp ON fcp.object_id = fc.parent_object_id AND fcp.column_id = fc.parent_column_id WHERE t.name = ?",
                        [$tableName]
                    );
                    foreach ($fkRows as $fk) {
                        $fks[] = ['column' => $fk->column_name, 'referenced_table' => $fk->ref_table, 'referenced_column' => $fk->ref_column];
                        $relationships[] = ['from_table' => $tableName, 'from_column' => $fk->column_name, 'to_table' => $fk->ref_table, 'to_column' => $fk->ref_column];
                    }
                } elseif ($this->driver === 'mongodb') {
                    $pk = ['_id'];
                } else {
                    foreach ($columns as $c) {
                        if (($c['key'] ?? '') === 'PRI') {
                            $pk[] = $c['name'];
                        }
                    }
                    $fkRows = DB::connection($name)->select("PRAGMA foreign_key_list(`{$tableName}`)");
                    foreach ($fkRows as $fk) {
                        $from = $fk->from ?? $fk->from;
                        $toTable = $fk->table ?? $fk->table;
                        $toCol = $fk->to ?? $fk->to;
                        $fks[] = ['column' => $from, 'referenced_table' => $toTable, 'referenced_column' => $toCol];
                        $relationships[] = ['from_table' => $tableName, 'from_column' => $from, 'to_table' => $toTable, 'to_column' => $toCol];
                    }
                }

                $tables[$tableName] = [
                    'columns' => $columns,
                    'primary_key' => $pk,
                    'foreign_keys' => $fks,
                ];
            }

            return ['tables' => $tables, 'relationships' => $relationships];
        } finally {
            DB::purge($name);
        }
    }

    /** MongoDB: schema with collections as "tables", no relationships. */
    protected function getMongoSchemaWithRelationships(): array
    {
        $schema = $this->getMongoSchema();
        $tables = [];
        foreach ($schema as $tableName => $columns) {
            $tables[$tableName] = [
                'columns' => $columns,
                'primary_key' => ['_id'],
                'foreign_keys' => [],
            ];
        }
        return ['tables' => $tables, 'relationships' => []];
    }

    protected function getPgColumnKey(string $conn, string $table, string $column): string
    {
        $r = DB::connection($conn)->select(
            "SELECT tc.constraint_type FROM information_schema.key_column_usage kcu JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name WHERE kcu.table_name = ? AND kcu.column_name = ? LIMIT 1",
            [$table, $column]
        );
        return $r[0]->constraint_type ?? '';
    }

    protected function dynamicConnectionName(): string
    {
        return 'dynamic_'.md5($this->id.$this->updated_at->timestamp);
    }

    protected function quoteIdentifier(string $name): string
    {
        if ($this->driver === 'pgsql') {
            return '"'.str_replace('"', '""', $name).'"';
        }
        if ($this->driver === 'sqlsrv') {
            return "[{$name}]";
        }
        return "`{$name}`";
    }

    /**
     * Resolve column names to actual DB names (for PostgreSQL PascalCase/ABP tables).
     * Frontend may send lowercase "id" but DB has "Id". Returns map: requested => actual.
     */
    protected function resolveColumnNames(string $connectionName, string $table, array $requestedColumns): array
    {
        if ($this->driver !== 'pgsql') {
            return array_combine($requestedColumns, $requestedColumns) ?: [];
        }
        $rows = DB::connection($connectionName)->select(
            "SELECT a.attname FROM pg_attribute a JOIN pg_class c ON a.attrelid = c.oid JOIN pg_namespace n ON c.relnamespace = n.oid WHERE n.nspname = 'public' AND c.relname = ? AND a.attnum > 0 AND NOT a.attisdropped",
            [$table]
        );
        $actual = array_map(fn ($r) => $r->attname, $rows);
        $map = [];
        foreach ($requestedColumns as $req) {
            foreach ($actual as $a) {
                if (strcasecmp($req, $a) === 0) {
                    $map[$req] = $a;
                    break;
                }
            }
            $map[$req] ??= $req;
        }
        return $map;
    }

    /**
     * Insert a row into a table.
     */
    public function insertRow(string $table, array $data): int
    {
        if ($this->driver === 'mongodb') {
            return $this->insertMongoDocument($table, $data);
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        $tableQ = $this->quoteIdentifier($table);
        $columns = array_keys($data);
        $resolved = $this->resolveColumnNames($name, $table, $columns);
        $actualCols = array_map(fn ($c) => $resolved[$c] ?? $c, $columns);
        $placeholders = array_fill(0, count($data), '?');
        $cols = implode(', ', array_map(fn ($c) => $this->quoteIdentifier($c), $actualCols));
        $place = implode(', ', $placeholders);
        $sql = "INSERT INTO {$tableQ} ({$cols}) VALUES ({$place})";

        try {
            DB::connection($name)->insert($sql, array_values($data));
            return 1;
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Update a row. $where is key column name => value (e.g. ['id' => 1]).
     */
    public function updateRow(string $table, array $where, array $data): int
    {
        if ($this->driver === 'mongodb') {
            return $this->updateMongoDocument($table, $where, $data);
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        $tableQ = $this->quoteIdentifier($table);
        $dataCols = array_keys($data);
        $whereCols = array_keys($where);
        $resolvedData = $this->resolveColumnNames($name, $table, $dataCols);
        $resolvedWhere = $this->resolveColumnNames($name, $table, $whereCols);
        $setParts = [];
        foreach ($dataCols as $col) {
            $actual = $resolvedData[$col] ?? $col;
            $setParts[] = $this->quoteIdentifier($actual).' = ?';
        }
        $whereParts = [];
        foreach ($whereCols as $col) {
            $actual = $resolvedWhere[$col] ?? $col;
            $whereParts[] = $this->quoteIdentifier($actual).' = ?';
        }
        $sql = "UPDATE {$tableQ} SET ".implode(', ', $setParts).' WHERE '.implode(' AND ', $whereParts);
        $bindings = array_merge(array_values($data), array_values($where));

        try {
            return DB::connection($name)->update($sql, $bindings);
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Delete a row. $where is key column name => value.
     */
    public function deleteRow(string $table, array $where): int
    {
        if ($this->driver === 'mongodb') {
            return $this->deleteMongoDocument($table, $where);
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        $tableQ = $this->quoteIdentifier($table);
        $whereCols = array_keys($where);
        $resolved = $this->resolveColumnNames($name, $table, $whereCols);
        $whereParts = [];
        foreach ($whereCols as $col) {
            $actual = $resolved[$col] ?? $col;
            $whereParts[] = $this->quoteIdentifier($actual).' = ?';
        }
        $sql = "DELETE FROM {$tableQ} WHERE ".implode(' AND ', $whereParts);

        try {
            return DB::connection($name)->delete($sql, array_values($where));
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Truncate a table (delete all rows). Optionally ignore foreign key constraints.
     * For MySQL: temporarily disables foreign key checks when $ignoreForeignKeys is true.
     * For PostgreSQL: uses CASCADE when true, RESTRICT when false.
     * For SQLite: disables foreign_keys pragma when true.
     * For MongoDB: deletes all documents in the collection.
     */
    public function truncateTable(string $table, bool $ignoreForeignKeys = false): int
    {
        if ($this->driver === 'mongodb') {
            return $this->truncateMongoCollection($table);
        }

        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $tableQ = $this->quoteIdentifier($table);

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                if ($ignoreForeignKeys) {
                    DB::connection($name)->statement('SET FOREIGN_KEY_CHECKS = 0');
                }
                DB::connection($name)->statement("TRUNCATE TABLE {$tableQ}");
                if ($ignoreForeignKeys) {
                    DB::connection($name)->statement('SET FOREIGN_KEY_CHECKS = 1');
                }
                return 0; // TRUNCATE does not return row count in MySQL
            }

            if ($this->driver === 'pgsql') {
                $cascade = $ignoreForeignKeys ? ' CASCADE' : ' RESTRICT';
                DB::connection($name)->statement("TRUNCATE TABLE {$tableQ}{$cascade}");
                return 0;
            }

            if ($this->driver === 'sqlsrv') {
                if ($ignoreForeignKeys) {
                    DB::connection($name)->statement('ALTER TABLE '.$tableQ.' NOCHECK CONSTRAINT ALL');
                }
                DB::connection($name)->statement("TRUNCATE TABLE {$tableQ}");
                if ($ignoreForeignKeys) {
                    DB::connection($name)->statement('ALTER TABLE '.$tableQ.' WITH CHECK CHECK CONSTRAINT ALL');
                }
                return 0;
            }

            // SQLite
            if ($ignoreForeignKeys) {
                DB::connection($name)->statement('PRAGMA foreign_keys = OFF');
            }
            $affected = DB::connection($name)->affectingStatement("DELETE FROM {$tableQ}");
            if ($ignoreForeignKeys) {
                DB::connection($name)->statement('PRAGMA foreign_keys = ON');
            }
            return $affected;
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Truncate a MongoDB collection (delete all documents).
     */
    protected function truncateMongoCollection(string $collection): int
    {
        $client = $this->getMongoClient();
        $dbName = $this->database ?: 'test';
        $db = $client->selectDatabase($dbName);
        $coll = $db->selectCollection($collection);
        $result = $coll->deleteMany([]);

        return $result->getDeletedCount();
    }

    /**
     * Get table options (engine, collation, comment) for the table editor.
     * MySQL/MariaDB: ENGINE, TABLE_COLLATION, TABLE_COMMENT. Others return minimal info.
     */
    public function getTableOptions(string $table): array
    {
        if ($this->driver === 'mongodb') {
            return ['name' => $table, 'collation' => null, 'engine' => null, 'comment' => null];
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                $row = DB::connection($name)->selectOne(
                    "SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_COLLATION AS collation, TABLE_COMMENT AS comment FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?",
                    [$this->database, $table]
                );
                return [
                    'name' => $row->name ?? $table,
                    'engine' => $row->engine ?? null,
                    'collation' => $row->collation ?? null,
                    'comment' => $row->comment ?? null,
                ];
            }
            if ($this->driver === 'pgsql') {
                $row = DB::connection($name)->selectOne(
                    "SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid WHERE n.nspname = 'public' AND c.relname = ? AND c.relkind = 'r'",
                    [$table]
                );
                return ['name' => $row->name ?? $table, 'engine' => null, 'collation' => null, 'comment' => null];
            }
            if ($this->driver === 'sqlsrv') {
                return ['name' => $table, 'engine' => null, 'collation' => null, 'comment' => null];
            }
            // SQLite
            return ['name' => $table, 'engine' => null, 'collation' => null, 'comment' => null];
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Get available character sets for MySQL/MariaDB (for dropdown in database/table settings).
     */
    public function getCharsets(): array
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            return [];
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            $rows = DB::connection($name)->select('SHOW CHARACTER SET');
            $charsets = array_map(fn ($r) => $r->Charset ?? $r->charset ?? $r->Character_set_name ?? '', $rows);
            $charsets = array_values(array_filter($charsets));
            sort($charsets);

            return $charsets;
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Get available collations for MySQL/MariaDB (for dropdown in table editor).
     */
    public function getCollations(): array
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            return [];
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            $rows = DB::connection($name)->select('SHOW COLLATION');
            $collations = array_map(fn ($r) => $r->Collation ?? $r->collation, $rows);
            sort($collations);

            return $collations;
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Get data types allowed for columns for the current driver (for add/edit column UI).
     * Returns array of type strings suitable for ADD/ALTER COLUMN.
     */
    public function getColumnDataTypes(): array
    {
        if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
            return [
                'TINYINT', 'SMALLINT', 'MEDIUMINT', 'INT', 'BIGINT',
                'DECIMAL(10,2)', 'NUMERIC(10,2)', 'FLOAT', 'DOUBLE',
                'DATE', 'TIME', 'DATETIME', 'TIMESTAMP', 'YEAR',
                'CHAR(255)', 'VARCHAR(255)', 'VARCHAR(500)', 'TEXT', 'MEDIUMTEXT', 'LONGTEXT',
                'BINARY(255)', 'VARBINARY(255)', 'BLOB', 'MEDIUMBLOB', 'LONGBLOB',
                'ENUM', 'SET',
                'JSON', 'BOOLEAN',
            ];
        }
        if ($this->driver === 'pgsql') {
            return [
                'SMALLINT', 'INTEGER', 'BIGINT', 'SERIAL', 'BIGSERIAL',
                'REAL', 'DOUBLE PRECISION', 'NUMERIC(10,2)', 'DECIMAL(10,2)',
                'DATE', 'TIME', 'TIMESTAMP', 'TIMESTAMPTZ', 'INTERVAL',
                'CHAR(255)', 'VARCHAR(255)', 'TEXT',
                'BOOLEAN', 'JSON', 'JSONB', 'UUID',
                'BYTEA', 'CIDR', 'INET', 'MACADDR',
            ];
        }
        if ($this->driver === 'sqlsrv') {
            return [
                'TINYINT', 'SMALLINT', 'INT', 'BIGINT',
                'DECIMAL(10,2)', 'NUMERIC(10,2)', 'REAL', 'FLOAT',
                'DATE', 'TIME', 'DATETIME', 'DATETIME2', 'SMALLDATETIME', 'DATETIMEOFFSET',
                'CHAR(255)', 'VARCHAR(255)', 'TEXT', 'NCHAR(255)', 'NVARCHAR(255)', 'NTEXT',
                'BINARY(255)', 'VARBINARY(255)', 'IMAGE',
                'BIT', 'UNIQUEIDENTIFIER', 'XML', 'JSON',
            ];
        }
        if ($this->driver === 'sqlite') {
            return [
                'INTEGER', 'INTEGER PRIMARY KEY AUTOINCREMENT',
                'REAL', 'TEXT', 'BLOB',
                'NUMERIC', 'BOOLEAN', 'DATE', 'DATETIME',
            ];
        }
        if ($this->driver === 'mongodb') {
            return [];
        }
        return [];
    }

    /**
     * Drop a table. Cannot be undone.
     */
    public function dropTable(string $table): void
    {
        if ($this->driver === 'mongodb') {
            $client = $this->getMongoClient();
            $db = $client->selectDatabase($this->database ?: 'test');
            $db->dropCollection($table);
            return;
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $tableQ = $this->quoteIdentifier($table);

        try {
            if ($this->driver === 'pgsql') {
                DB::connection($name)->statement("DROP TABLE IF EXISTS {$tableQ} CASCADE");
            } else {
                DB::connection($name)->statement("DROP TABLE IF EXISTS {$tableQ}");
            }
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Alter table options: rename, collation (MySQL), engine (MySQL), comment (MySQL).
     * $options: ['name' => newName, 'collation' => 'utf8mb4_unicode_ci', 'engine' => 'InnoDB', 'comment' => '...']
     */
    public function alterTableOptions(string $table, array $options): void
    {
        if ($this->driver === 'mongodb') {
            throw new \InvalidArgumentException('MongoDB collections do not support alter options in this way.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $tableQ = $this->quoteIdentifier($table);

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                $parts = [];
                if (! empty($options['name']) && $options['name'] !== $table) {
                    $newName = $this->quoteIdentifier($options['name']);
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} RENAME TO {$newName}");
                    $table = $options['name'];
                    $tableQ = $newName;
                }
                $alterParts = [];
                if (! empty($options['collation'])) {
                    $alterParts[] = 'CONVERT TO CHARACTER SET '.explode('_', $options['collation'])[0].' COLLATE '.$options['collation'];
                }
                if (! empty($options['engine'])) {
                    $alterParts[] = 'ENGINE = '.$options['engine'];
                }
                if (array_key_exists('comment', $options)) {
                    $comment = str_replace("'", "''", (string) $options['comment']);
                    $alterParts[] = "COMMENT = '{$comment}'";
                }
                if (! empty($alterParts)) {
                    DB::connection($name)->statement('ALTER TABLE '.$tableQ.' '.implode(', ', $alterParts));
                }
                return;
            }
            if ($this->driver === 'pgsql' && ! empty($options['name']) && $options['name'] !== $table) {
                $newName = $this->quoteIdentifier($options['name']);
                DB::connection($name)->statement("ALTER TABLE {$tableQ} RENAME TO {$newName}");
            }
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Get columns with full details (including collation for MySQL) for the column editor.
     */
    public function getColumnsDetailed(string $table): array
    {
        if ($this->driver === 'mongodb') {
            return [];
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                $rows = DB::connection($name)->select(
                    "SELECT COLUMN_NAME AS name, COLUMN_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS default_value, COLUMN_KEY AS key_info, COLLATION_NAME AS collation, COLUMN_COMMENT AS comment FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
                    [$this->database, $table]
                );
                return array_map(fn ($r) => [
                    'name' => $r->name,
                    'type' => $r->type,
                    'null' => $r->nullable === 'YES',
                    'default' => $r->default_value,
                    'key' => $r->key_info ?? '',
                    'collation' => $r->collation,
                    'comment' => $r->comment ?? '',
                ], $rows);
            }
            if ($this->driver === 'pgsql') {
                $rows = DB::connection($name)->select(
                    "SELECT column_name AS name, data_type AS type, is_nullable AS nullable, column_default AS default_value FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ? ORDER BY ordinal_position",
                    [$table]
                );
                return array_map(fn ($r) => [
                    'name' => $r->name,
                    'type' => $r->type,
                    'null' => $r->nullable === 'YES',
                    'default' => $r->default_value,
                    'key' => '',
                    'collation' => null,
                    'comment' => '',
                ], $rows);
            }
            if ($this->driver === 'sqlsrv') {
                $rows = DB::connection($name)->select(
                    "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS default_value FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
                    [$table]
                );
                return array_map(fn ($r) => [
                    'name' => $r->name,
                    'type' => $r->type,
                    'null' => $r->nullable === 'YES',
                    'default' => $r->default_value,
                    'key' => '',
                    'collation' => null,
                    'comment' => '',
                ], $rows);
            }
            // SQLite
            $cols = DB::connection($name)->select("PRAGMA table_info({$this->quoteIdentifier($table)})");
            return array_map(fn ($c) => [
                'name' => $c->name,
                'type' => $c->type ?? '',
                'null' => (int) $c->notnull === 0,
                'default' => $c->dflt_value,
                'key' => (int) $c->pk ? 'PRI' : '',
                'collation' => null,
                'comment' => '',
            ], $cols);
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Add a column to a table.
     * $columnDef: name, type, null (bool), default (string|null), collation (MySQL), comment (MySQL).
     */
    public function addColumn(string $table, array $columnDef): void
    {
        if ($this->driver === 'mongodb') {
            throw new \InvalidArgumentException('MongoDB collections do not have fixed columns.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $tableQ = $this->quoteIdentifier($table);
        $colName = $columnDef['name'] ?? '';
        if ($colName === '') {
            throw new \InvalidArgumentException('Column name is required.');
        }
        $colQ = $this->quoteIdentifier($colName);
        $type = $columnDef['type'] ?? 'VARCHAR(255)';
        $nullable = (! isset($columnDef['null']) || $columnDef['null']) ? 'NULL' : 'NOT NULL';
        $default = isset($columnDef['default']) && $columnDef['default'] !== '' && $columnDef['default'] !== null
            ? ' DEFAULT '.(is_numeric($columnDef['default']) ? $columnDef['default'] : "'".str_replace("'", "''", (string) $columnDef['default'])."'")
            : '';
        $collation = ! empty($columnDef['collation']) ? ' COLLATE '.$columnDef['collation'] : '';
        $comment = array_key_exists('comment', $columnDef) && (string) $columnDef['comment'] !== ''
            ? ' COMMENT \''.str_replace(["\\", "'"], ["\\\\", "''"], (string) $columnDef['comment']).'\''
            : '';

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                DB::connection($name)->statement("ALTER TABLE {$tableQ} ADD COLUMN {$colQ} {$type} {$nullable}{$default}{$collation}{$comment}");
                return;
            }
            if ($this->driver === 'pgsql') {
                $def = "{$colQ} {$type} {$nullable}{$default}";
                DB::connection($name)->statement("ALTER TABLE {$tableQ} ADD COLUMN {$def}");
                return;
            }
            if ($this->driver === 'sqlsrv') {
                DB::connection($name)->statement("ALTER TABLE {$tableQ} ADD {$colQ} {$type} {$nullable}{$default}");
                return;
            }
            // SQLite
            DB::connection($name)->statement("ALTER TABLE {$tableQ} ADD COLUMN {$colQ} {$type} {$nullable}{$default}");
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Alter a column. Options: name (rename), type, null, default, collation (MySQL), comment (MySQL).
     */
    public function alterColumn(string $table, string $columnName, array $options): void
    {
        if ($this->driver === 'mongodb') {
            throw new \InvalidArgumentException('MongoDB collections do not have fixed columns.');
        }
        if ($this->driver === 'sqlite') {
            throw new \InvalidArgumentException('SQLite does not support altering columns. Recreate the table or use a migration.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $tableQ = $this->quoteIdentifier($table);
        $colQ = $this->quoteIdentifier($columnName);
        $type = $options['type'] ?? null;
        $nullable = array_key_exists('null', $options) ? ($options['null'] ? 'NULL' : 'NOT NULL') : null;
        $default = array_key_exists('default', $options) ? $options['default'] : null;
        $collation = $options['collation'] ?? null;
        $comment = $options['comment'] ?? null;
        $newName = ! empty($options['name']) && $options['name'] !== $columnName ? $options['name'] : null;

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                $defParts = [];
                if ($type !== null) {
                    $defParts[] = $type;
                }
                if ($nullable !== null) {
                    $defParts[] = $nullable;
                }
                if ($default !== null) {
                    $defParts[] = ($default === '' || $default === null) ? 'DEFAULT NULL' : (is_numeric($default) ? "DEFAULT {$default}" : "DEFAULT '".str_replace("'", "''", (string) $default)."'");
                }
                if ($collation !== null && $collation !== '') {
                    $defParts[] = 'COLLATE '.$collation;
                }
                if ($comment !== null) {
                    $defParts[] = "COMMENT '".str_replace(["\\", "'"], ["\\\\", "''"], (string) $comment)."'";
                }
                $def = implode(' ', $defParts);
                if ($newName !== null) {
                    $newQ = $this->quoteIdentifier($newName);
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} CHANGE COLUMN {$colQ} {$newQ} {$def}");
                } else {
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} MODIFY COLUMN {$colQ} {$def}");
                }
                return;
            }
            if ($this->driver === 'pgsql') {
                if ($newName) {
                    $newQ = $this->quoteIdentifier($newName);
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} RENAME COLUMN {$colQ} TO {$newQ}");
                }
                if ($type !== null) {
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} ALTER COLUMN {$colQ} TYPE {$type}");
                }
                if ($nullable !== null) {
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} ALTER COLUMN {$colQ} ".($nullable === 'NULL' ? 'DROP NOT NULL' : 'SET NOT NULL'));
                }
                if ($default !== null) {
                    $defSql = $default === '' ? 'DROP DEFAULT' : "SET DEFAULT '".str_replace("'", "''", (string) $default)."'";
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} ALTER COLUMN {$colQ} {$defSql}");
                }
                return;
            }
            if ($this->driver === 'sqlsrv') {
                $alterParts = [];
                if ($type !== null) {
                    $alterParts[] = "ALTER COLUMN {$colQ} {$type}";
                }
                if ($nullable !== null) {
                    $alterParts[] = "ALTER COLUMN {$colQ} ".($nullable === 'NULL' ? 'NULL' : 'NOT NULL');
                }
                foreach ($alterParts as $part) {
                    DB::connection($name)->statement("ALTER TABLE {$tableQ} {$part}");
                }
            }
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Drop a column from a table.
     */
    public function dropColumn(string $table, string $columnName): void
    {
        if ($this->driver === 'mongodb') {
            throw new \InvalidArgumentException('MongoDB collections do not have fixed columns.');
        }
        if ($this->driver === 'sqlite') {
            throw new \InvalidArgumentException('SQLite does not support dropping columns. Use SQLite 3.35+ or recreate the table.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $tableQ = $this->quoteIdentifier($table);
        $colQ = $this->quoteIdentifier($columnName);

        try {
            DB::connection($name)->statement("ALTER TABLE {$tableQ} DROP COLUMN {$colQ}");
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Generate SQL dump for backup. Pass a table name for single-table backup, or null for full database.
     * For MongoDB use backupToJson() instead.
     */
    public function backupToSql(?string $table = null): string
    {
        if ($this->driver === 'mongodb') {
            throw new \InvalidArgumentException('Use backupToJson() for MongoDB connections.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        $schema = $this->getSchema($name);
        $tables = $table ? [$table] : array_keys($schema);
        $out = "-- Backup generated at ".now()->toIso8601String()."\n";
        $out .= "-- Driver: {$this->driver}\n\n";

        try {
            foreach ($tables as $t) {
                if (! isset($schema[$t])) {
                    continue;
                }
                $cols = $schema[$t];
                $tableQ = $this->quoteIdentifier($t);

                if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                    $create = DB::connection($name)->selectOne("SHOW CREATE TABLE `{$t}`");
                    $createSql = null;
                    if ($create) {
                        $arr = (array) $create;
                        $createSql = $arr['Create Table'] ?? $arr['create table'] ?? null;
                        if ($createSql === null && count($arr) >= 2) {
                            $createSql = array_values($arr)[1] ?? null;
                        }
                    }
                    if ($createSql) {
                        $out .= "DROP TABLE IF EXISTS {$tableQ};\n";
                        $out .= $createSql.";\n\n";
                    }
                } elseif ($this->driver === 'pgsql') {
                    $out .= "DROP TABLE IF EXISTS {$tableQ} CASCADE;\n";
                    $defs = [];
                    foreach ($cols as $c) {
                        $defs[] = $this->quoteIdentifier($c['name']).' '.$c['type'];
                    }
                    $out .= 'CREATE TABLE '.$tableQ." (\n  ".implode(",\n  ", $defs)."\n);\n\n";
                } elseif ($this->driver === 'sqlsrv') {
                    $out .= "IF OBJECT_ID('{$tableQ}', 'U') IS NOT NULL DROP TABLE {$tableQ};\n";
                    $defs = [];
                    foreach ($cols as $c) {
                        $defs[] = $this->quoteIdentifier($c['name']).' '.$c['type'];
                    }
                    $out .= 'CREATE TABLE '.$tableQ." (\n  ".implode(",\n  ", $defs)."\n);\n\n";
                } else {
                    $create = DB::connection($name)->selectOne("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", [$t]);
                    if ($create && ! empty($create->sql)) {
                        $out .= "DROP TABLE IF EXISTS {$tableQ};\n";
                        $out .= $create->sql.";\n\n";
                    }
                }

                $result = DB::connection($name)->select("SELECT * FROM {$tableQ}");
                $data = json_decode(json_encode($result), true);
                $columns = $result && isset($result[0]) ? array_keys((array) $result[0]) : [];
                if (empty($columns) || empty($data)) {
                    continue;
                }

                $colList = implode(', ', array_map(fn ($c) => $this->quoteIdentifier($c), $columns));
                $chunkSize = 50;
                foreach (array_chunk($data, $chunkSize) as $chunk) {
                    $values = [];
                    foreach ($chunk as $row) {
                        $vals = [];
                        foreach ($columns as $col) {
                            $v = $row[$col] ?? null;
                            $vals[] = $v === null ? 'NULL' : "'".$this->escapeSqlValue($v)."'";
                        }
                        $values[] = '('.implode(', ', $vals).')';
                    }
                    $out .= "INSERT INTO {$tableQ} ({$colList}) VALUES\n".implode(",\n", $values).";\n\n";
                }
            }
            return $out;
        } finally {
            DB::purge($name);
        }
    }

    protected function escapeSqlValue($value): string
    {
        return str_replace(["\\", "'"], ["\\\\", "''"], (string) $value);
    }

    /**
     * Restore from SQL dump. Runs each statement in the dump.
     * For MongoDB pass JSON and use restoreFromJson() instead.
     */
    public function restoreFromSql(string $sql): array
    {
        if ($this->driver === 'mongodb') {
            return $this->restoreFromJson($sql);
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);

        $statements = $this->splitSqlStatements($sql);
        $executed = 0;
        $errors = [];

        try {
            foreach ($statements as $stmt) {
                $stmt = trim($stmt);
                if ($stmt === '' || str_starts_with($stmt, '--')) {
                    continue;
                }
                try {
                    DB::connection($name)->unprepared($stmt);
                    $executed++;
                } catch (\Throwable $e) {
                    $errors[] = $e->getMessage().' (stmt: '.substr($stmt, 0, 80).'...)';
                }
            }
            return ['executed' => $executed, 'errors' => $errors];
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Split SQL into single statements (semicolon followed by newline). Avoids splitting inside string literals roughly.
     */
    protected function splitSqlStatements(string $sql): array
    {
        $statements = [];
        $current = '';
        $inString = false;
        $escape = false;
        $len = strlen($sql);
        $i = 0;

        while ($i < $len) {
            $c = $sql[$i];
            if ($escape) {
                $current .= $c;
                $escape = false;
                $i++;
                continue;
            }
            if ($c === '\\' && $inString === "'") {
                $escape = true;
                $current .= $c;
                $i++;
                continue;
            }
            if (($c === "'" || $c === '"') && ! $inString) {
                $inString = $c;
                $current .= $c;
                $i++;
                continue;
            }
            if ($c === $inString) {
                $inString = false;
                $current .= $c;
                $i++;
                continue;
            }
            if ($c === ';' && ! $inString) {
                $next = substr($sql, $i + 1, 1);
                if ($next === "\n" || $next === "\r" || $next === ' ') {
                    $statements[] = trim($current);
                    $current = '';
                    $i++;
                    while ($i < $len && ($sql[$i] === ';' || $sql[$i] === "\n" || $sql[$i] === "\r" || $sql[$i] === ' ')) {
                        $i++;
                    }
                    continue;
                }
            }
            $current .= $c;
            $i++;
        }
        if (trim($current) !== '') {
            $statements[] = trim($current);
        }
        return $statements;
    }

    // ---------- MongoDB helpers (require ext-mongodb) ----------

    protected function getMongoClient(): MongoClient
    {
        if (! class_exists(MongoClient::class)) {
            throw new \RuntimeException('MongoDB support requires the mongodb/mongodb package and ext-mongodb PHP extension.');
        }
        $host = $this->host ?? '127.0.0.1';
        $port = $this->port ?? 27017;
        $user = $this->username;
        $pass = $this->password;
        $db = $this->database ?: 'test';
        $authSource = $this->options['authSource'] ?? null;
        $uri = 'mongodb://';
        if ($user !== null && $user !== '') {
            $uri .= rawurlencode($user).':'.rawurlencode((string) $pass).'@';
        }
        $uri .= $host.':'.$port.'/'.$db;
        if ($authSource) {
            $uri .= '?authSource='.rawurlencode($authSource);
        }

        return new MongoClient($uri);
    }

    protected function getMongoSchema(): array
    {
        $client = $this->getMongoClient();
        $dbName = $this->database ?: 'test';
        $db = $client->selectDatabase($dbName);
        $collections = $db->listCollections();
        $schema = [];
        foreach ($collections as $info) {
            $name = $info->getName();
            $cols = [['name' => '_id', 'type' => 'objectId', 'null' => false, 'key' => 'PRI', 'default' => null]];
            $one = $db->selectCollection($name)->findOne([]);
            if ($one !== null) {
                $doc = $this->mongoDocToArray($one);
                foreach (array_keys($doc) as $k) {
                    if ($k === '_id') {
                        continue;
                    }
                    $cols[] = ['name' => $k, 'type' => 'mixed', 'null' => true, 'key' => '', 'default' => null];
                }
            }
            $schema[$name] = $cols;
        }
        return $schema;
    }

    protected function mongoDocToArray($doc): array
    {
        return json_decode(json_encode($doc), true) ?? [];
    }

    /** Convert _id string to ObjectId in where clause for MongoDB. */
    protected function mongoWhereId(array $where): array
    {
        if (isset($where['_id']) && is_string($where['_id'])) {
            try {
                $where['_id'] = new ObjectId($where['_id']);
            } catch (\Throwable $e) {
                // leave as string if not valid ObjectId
            }
        }

        return $where;
    }

    protected function testMongoConnection(): bool
    {
        try {
            $client = $this->getMongoClient();
            $client->selectDatabase($this->database ?: 'admin')->command(['ping' => 1]);
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }

    protected function getMongoTableData(string $collection, int $limit, int $offset, array $where = []): array
    {
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $coll = $db->selectCollection($collection);
        $filter = $where ?: [];
        $cursor = $coll->find($filter, ['limit' => $limit, 'skip' => $offset]);
        $data = [];
        $columns = [];
        foreach ($cursor as $doc) {
            $row = $this->mongoDocToArray($doc);
            $data[] = $row;
            $columns = array_unique(array_merge($columns, array_keys($row)));
        }
        sort($columns);

        return ['data' => $data, 'columns' => $columns];
    }

    protected function runMongoFind(string $json): array
    {
        $payload = json_decode($json, true);
        if (! is_array($payload)) {
            $payload = ['collection' => trim($json), 'filter' => [], 'limit' => 100];
        }
        $collection = $payload['collection'] ?? '';
        $filter = $payload['filter'] ?? [];
        $limit = (int) ($payload['limit'] ?? 100);
        $limit = min(max(1, $limit), 1000);
        if ($collection === '') {
            throw new \InvalidArgumentException('MongoDB query must be JSON with "collection" key, e.g. {"collection":"users","filter":{},"limit":100}');
        }
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $cursor = $db->selectCollection($collection)->find($filter, ['limit' => $limit]);
        $data = [];
        $columns = [];
        foreach ($cursor as $doc) {
            $row = $this->mongoDocToArray($doc);
            $data[] = $row;
            $columns = array_unique(array_merge($columns, array_keys($row)));
        }
        sort($columns);

        return ['data' => $data, 'affected' => count($data), 'columns' => $columns];
    }

    protected function insertMongoDocument(string $collection, array $data): int
    {
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $db->selectCollection($collection)->insertOne($data);

        return 1;
    }

    protected function updateMongoDocument(string $collection, array $where, array $data): int
    {
        $where = $this->mongoWhereId($where);
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $res = $db->selectCollection($collection)->updateOne($where, ['$set' => $data]);

        return $res->getModifiedCount() + $res->getMatchedCount() ?: 1;
    }

    protected function deleteMongoDocument(string $collection, array $where): int
    {
        $where = $this->mongoWhereId($where);
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $res = $db->selectCollection($collection)->deleteOne($where);

        return $res->getDeletedCount();
    }

    /** Backup MongoDB database or single collection to JSON. */
    public function backupToJson(?string $collection = null): string
    {
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $schema = $this->getMongoSchema();
        $collections = $collection ? [$collection] : array_keys($schema);
        $out = ['_meta' => ['generated' => now()->toIso8601String(), 'driver' => 'mongodb'], 'collections' => []];
        foreach ($collections as $name) {
            $cursor = $db->selectCollection($name)->find([]);
            $docs = [];
            foreach ($cursor as $doc) {
                $docs[] = $this->mongoDocToArray($doc);
            }
            $out['collections'][$name] = $docs;
        }

        return json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    }

    /** Restore MongoDB from JSON backup (same format as backupToJson). */
    public function restoreFromJson(string $json): array
    {
        $data = json_decode($json, true);
        if (! is_array($data) || ! isset($data['collections'])) {
            return ['executed' => 0, 'errors' => ['Invalid JSON backup format: expected { "collections": { ... } }']];
        }
        $client = $this->getMongoClient();
        $db = $client->selectDatabase($this->database ?: 'test');
        $executed = 0;
        $errors = [];
        foreach ($data['collections'] as $name => $docs) {
            if (! is_array($docs)) {
                continue;
            }
            try {
                if (count($docs) > 0) {
                    $db->selectCollection($name)->insertMany($docs);
                    $executed += count($docs);
                }
            } catch (\Throwable $e) {
                $errors[] = $e->getMessage().' (collection: '.$name.')';
            }
        }

        return ['executed' => $executed, 'errors' => $errors];
    }

    /**
     * Get current database-level options (charset, collation) where supported.
     * Returns ['charset' => ..., 'collation' => ...] for MySQL; ['encoding', 'collation'] for PostgreSQL; [] otherwise.
     */
    public function getDatabaseOptions(): array
    {
        if ($this->driver === 'mongodb' || $this->driver === 'sqlite') {
            return [];
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $db = $this->database;

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                $row = DB::connection($name)->selectOne('SELECT @@character_set_database AS charset, @@collation_database AS collation');
                return [
                    'charset' => $row->charset ?? null,
                    'collation' => $row->collation ?? null,
                ];
            }
            if ($this->driver === 'pgsql') {
                $row = DB::connection($name)->selectOne(
                    "SELECT pg_encoding_to_char(d.encoding) AS encoding, d.datcollate AS collation FROM pg_database d WHERE d.datname = ?",
                    [$db]
                );
                return [
                    'encoding' => $row->encoding ?? null,
                    'collation' => $row->collation ?? null,
                ];
            }
            if ($this->driver === 'sqlsrv') {
                $row = DB::connection($name)->selectOne(
                    "SELECT collation_name FROM sys.databases WHERE name = ?",
                    [$db]
                );
                return [
                    'collation' => $row->collation_name ?? null,
                ];
            }
        } finally {
            DB::purge($name);
        }

        return [];
    }

    /**
     * Alter database-level options (charset, collation). MySQL/MariaDB and PostgreSQL supported.
     * $options: ['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci'] or ['collation' => ...] for Pg.
     */
    public function alterDatabaseOptions(array $options): void
    {
        if ($this->driver === 'mongodb' || $this->driver === 'sqlite') {
            throw new \InvalidArgumentException('Database-level charset/collation is not supported for this driver.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $dbQ = $this->quoteIdentifier($this->database);

        try {
            if ($this->driver === 'mysql' || $this->driver === 'mariadb') {
                $collation = $options['collation'] ?? null;
                $charset = $options['charset'] ?? ($collation ? explode('_', $collation)[0] : null);
                if (! $charset && ! $collation) {
                    return;
                }
                $sql = "ALTER DATABASE {$dbQ}";
                if ($charset) {
                    $sql .= ' CHARACTER SET '.$charset;
                }
                if ($collation) {
                    $sql .= ' COLLATE '.$collation;
                }
                DB::connection($name)->statement($sql);
                return;
            }
            if ($this->driver === 'pgsql') {
                $collation = $options['collation'] ?? null;
                if ($collation) {
                    DB::connection($name)->statement("ALTER DATABASE {$dbQ} SET default_transaction_read_only = false");
                    DB::connection($name)->statement("ALTER DATABASE {$dbQ} COLLATE \"".str_replace('"', '""', $collation).'"');
                }
            }
            if ($this->driver === 'sqlsrv') {
                $collation = $options['collation'] ?? null;
                if ($collation) {
                    DB::connection($name)->statement("ALTER DATABASE {$dbQ} COLLATE ".$collation);
                }
            }
        } finally {
            DB::purge($name);
        }
    }

    /**
     * List users that have grants on the current database (MySQL/MariaDB).
     * Returns array of ['user' => ..., 'host' => ...]. Requires SELECT on mysql.db or mysql.user.
     */
    public function getDatabaseUsers(): array
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            return [];
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $db = $this->database ?: '';

        try {
            $rows = DB::connection($name)->select(
                'SELECT DISTINCT User AS user, Host AS host FROM mysql.db WHERE Db = ? ORDER BY User, Host',
                [$db]
            );
            return array_map(fn ($r) => ['user' => $r->user, 'host' => $r->host], $rows);
        } catch (\Throwable $e) {
            return [];
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Grantable privileges for database-level GRANT (MySQL/MariaDB).
     */
    public function getGrantablePrivileges(): array
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            return [];
        }
        return [
            'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'INDEX', 'ALTER',
            'CREATE TEMPORARY TABLES', 'LOCK TABLES', 'EXECUTE', 'CREATE ROUTINE', 'ALTER ROUTINE',
            'REFERENCES', 'CREATE VIEW', 'SHOW VIEW', 'TRIGGER', 'EVENT',
        ];
    }

    /**
     * Create a new user and grant privileges on the current database (MySQL/MariaDB).
     * $username, $host (e.g. '%' or 'localhost'), $password (plain), $privileges (array of privilege names).
     */
    public function createDatabaseUser(string $username, string $host, string $password, array $privileges = []): void
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            throw new \InvalidArgumentException('User management is only supported for MySQL/MariaDB.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $dbQ = $this->quoteIdentifier($this->database);
        $userQ = "'".str_replace("'", "''", $username)."'";
        $hostQ = "'".str_replace("'", "''", $host)."'";
        $passQ = "'".str_replace("'", "''", $password)."'";

        try {
            DB::connection($name)->statement("CREATE USER IF NOT EXISTS {$userQ}@{$hostQ} IDENTIFIED BY {$passQ}");
            $privList = count($privileges) > 0 ? implode(', ', array_map(fn ($p) => trim($p), $privileges)) : 'USAGE';
            DB::connection($name)->statement("GRANT {$privList} ON {$dbQ}.* TO {$userQ}@{$hostQ}");
            DB::connection($name)->statement('FLUSH PRIVILEGES');
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Grant additional privileges to an existing user on the current database (MySQL/MariaDB).
     */
    public function grantDatabaseUser(string $username, string $host, array $privileges): void
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            throw new \InvalidArgumentException('User management is only supported for MySQL/MariaDB.');
        }
        if (empty($privileges)) {
            return;
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $dbQ = $this->quoteIdentifier($this->database);
        $userQ = "'".str_replace("'", "''", $username)."'";
        $hostQ = "'".str_replace("'", "''", $host)."'";
        $privList = implode(', ', array_map(fn ($p) => trim($p), $privileges));

        try {
            DB::connection($name)->statement("GRANT {$privList} ON {$dbQ}.* TO {$userQ}@{$hostQ}");
            DB::connection($name)->statement('FLUSH PRIVILEGES');
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Revoke privileges from a user on the current database (MySQL/MariaDB).
     */
    public function revokeDatabaseUser(string $username, string $host, array $privileges): void
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            throw new \InvalidArgumentException('User management is only supported for MySQL/MariaDB.');
        }
        if (empty($privileges)) {
            return;
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $dbQ = $this->quoteIdentifier($this->database);
        $userQ = "'".str_replace("'", "''", $username)."'";
        $hostQ = "'".str_replace("'", "''", $host)."'";
        $privList = implode(', ', array_map(fn ($p) => trim($p), $privileges));

        try {
            DB::connection($name)->statement("REVOKE {$privList} ON {$dbQ}.* FROM {$userQ}@{$hostQ}");
            DB::connection($name)->statement('FLUSH PRIVILEGES');
        } finally {
            DB::purge($name);
        }
    }

    /**
     * Drop a database user (MySQL/MariaDB). Removes user from server entirely.
     */
    public function dropDatabaseUser(string $username, string $host): void
    {
        if ($this->driver !== 'mysql' && $this->driver !== 'mariadb') {
            throw new \InvalidArgumentException('User management is only supported for MySQL/MariaDB.');
        }
        $name = $this->dynamicConnectionName();
        config(["database.connections.{$name}" => $this->toConfig()]);
        $userQ = "'".str_replace("'", "''", $username)."'";
        $hostQ = "'".str_replace("'", "''", $host)."'";

        try {
            DB::connection($name)->statement("DROP USER IF EXISTS {$userQ}@{$hostQ}");
            DB::connection($name)->statement('FLUSH PRIVILEGES');
        } finally {
            DB::purge($name);
        }
    }
}
