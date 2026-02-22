<?php

namespace App\Services;

use App\Models\DatabaseConnection;

/**
 * Local rule-based query generator. Works without any API keys.
 * Uses schema + keyword matching to build SQL/MongoDB from natural language.
 */
class LocalQueryGenerator
{
    public function generateQuery(DatabaseConnection $connection, string $prompt): string
    {
        $prompt = trim($prompt);
        if (empty($prompt)) {
            throw new \InvalidArgumentException(__('Please describe what query you want to generate.'));
        }

        $driver = $connection->driver;
        $schema = $connection->getSchemaWithRelationships();
        $tables = array_keys($schema['tables'] ?? []);
        $tableInfo = $schema['tables'] ?? [];
        $relationships = $schema['relationships'] ?? [];

        if (empty($tables)) {
            throw new \RuntimeException(__('No tables found in database.'));
        }

        $lower = strtolower($prompt);

        if ($driver === 'mongodb') {
            $table = $this->findBestTable($prompt, $tables);
            return $this->buildMongoQuery($table ?: $tables[0], $this->extractLimit($prompt));
        }

        $baseAndRelated = $this->extractBaseAndRelatedTables($prompt, $tables);
        if ($baseAndRelated !== null) {
            [$baseTable, $relatedTables] = $baseAndRelated;
            $joinPath = $this->findJoinPath($baseTable, $relatedTables, $relationships, $tableInfo);
            if (! empty($joinPath)) {
                $limit = $this->extractLimit($prompt);
                $orderBy = $this->extractOrderBy($prompt, $tableInfo[$baseTable] ?? []);
                $requestedCols = $this->extractRequestedColumns($prompt, $baseTable, $tableInfo);
                return $this->buildJoinedQuery($connection, $baseTable, $relatedTables, $joinPath, $tableInfo, $lower, $limit, $orderBy, $requestedCols);
            }
        }

        $table = $this->findBestTable($prompt, $tables);
        $limit = $this->extractLimit($prompt);
        $orderBy = $this->extractOrderBy($prompt, $tableInfo[$table] ?? []);

        return $this->buildSqlQuery($connection, $table ?: $tables[0], $tableInfo[$table] ?? [], $lower, $limit, $orderBy);
    }

    /** Detect "X with Y and Z" / "X with Y, Z" - return [baseTable, [relatedTables]]. */
    protected function extractBaseAndRelatedTables(string $prompt, array $tables): ?array
    {
        $lower = strtolower($prompt);
        if (! preg_match('/\bwith\b/i', $lower)) {
            return null;
        }

        $parts = preg_split('/\s+with\s+/i', $prompt, 2);
        if (count($parts) < 2) {
            return null;
        }
        $left = trim($parts[0]);
        $right = trim($parts[1]);

        $baseTable = $this->findBestTable($left, $tables);
        if (! $baseTable) {
            return null;
        }

        $related = [];
        foreach (preg_split('/\s+and\s+|\s*,\s*/i', $right) as $term) {
            $term = trim($term);
            if (empty($term)) {
                continue;
            }
            $t = $this->findBestTable($term, $tables);
            if ($t && $t !== $baseTable && ! in_array($t, $related)) {
                $related[] = $t;
            }
        }

        if (empty($related)) {
            return null;
        }

        return [$baseTable, $related];
    }

    /** Find join path from base to each related table. Returns ['table' => [['from','to','from_col','to_col'], ...]] */
    protected function findJoinPath(string $baseTable, array $relatedTables, array $relationships, array $tableInfo): array
    {
        $allTables = array_keys($tableInfo);
        $graph = $this->buildRelationshipGraph($relationships, $tableInfo);
        $path = [];
        $seen = [$baseTable => true];

        foreach ($relatedTables as $target) {
            if (isset($seen[$target])) {
                continue;
            }
            $steps = $this->bfsPath($baseTable, $target, $graph);
            if ($steps === null) {
                continue;
            }
            foreach ($steps as $edge) {
                $mid = $edge['from'];
                if (! isset($seen[$mid])) {
                    $seen[$mid] = true;
                }
            }
            $seen[$target] = true;
            $path[$target] = $steps;
        }

        return $path;
    }

    protected function polymorphicFilter(string $table, string $baseTable, array $tableInfo, callable $quote): string
    {
        $cols = array_column($tableInfo[$table]['columns'] ?? [], 'name');
        if (! in_array('model_type', array_map('strtolower', $cols))) {
            return '';
        }
        $modelType = $baseTable === 'users' ? 'App\\Models\\User' : '';
        return $modelType ? ' AND '.$quote($table).'.model_type = \''.addslashes($modelType).'\'' : '';
    }

    protected function toposortJoinSteps(string $base, array $steps): array
    {
        $seen = [$base => true];
        $result = [];
        $added = [];
        while (count($result) < count($steps)) {
            $progress = false;
            foreach ($steps as $i => $s) {
                if (isset($added[$i])) {
                    continue;
                }
                if (isset($seen[$s['from']])) {
                    $result[] = $s;
                    $seen[$s['to']] = true;
                    $added[$i] = true;
                    $progress = true;
                }
            }
            if (! $progress) {
                break;
            }
        }
        return $result;
    }

    protected function getPrimaryKeyColumn(array $info): string
    {
        $pk = $info['primary_key'] ?? [];
        return is_array($pk) && ! empty($pk) ? $pk[0] : 'id';
    }

    protected function buildRelationshipGraph(array $relationships, array $tableInfo): array
    {
        $graph = [];
        foreach ($relationships as $r) {
            $from = $r['from_table'] ?? $r['fromTable'] ?? null;
            $to = $r['to_table'] ?? $r['toTable'] ?? null;
            $fromCol = $r['from_column'] ?? $r['fromColumn'] ?? null;
            $toCol = $r['to_column'] ?? $r['toColumn'] ?? null;
            if ($from && $to && $fromCol && $toCol) {
                $graph[$from][$to] = [$fromCol, $toCol];
                if (! isset($graph[$to][$from])) {
                    $graph[$to][$from] = [$toCol, $fromCol];
                }
            }
        }

        $tables = array_keys($tableInfo);
        foreach ($tableInfo as $tableName => $info) {
            $cols = array_column($info['columns'] ?? [], 'name');
            foreach ($cols as $col) {
                if (! str_ends_with(strtolower($col), '_id')) {
                    continue;
                }
                $refTable = substr($col, 0, -3);
                $refTablePlural = $refTable.'s';
                $target = null;
                if (in_array($refTable, $tables)) {
                    $target = $refTable;
                } elseif (in_array($refTablePlural, $tables)) {
                    $target = $refTablePlural;
                }
                if ($target && $target !== $tableName && ! isset($graph[$tableName][$target])) {
                    $targetPk = $this->getPrimaryKeyColumn($tableInfo[$target] ?? []);
                    $graph[$tableName][$target] = [$col, $targetPk];
                    if (! isset($graph[$target][$tableName])) {
                        $graph[$target][$tableName] = [$targetPk, $col];
                    }
                }
            }
            if (str_contains(strtolower($tableName), 'model_has_') && in_array('model_id', array_map('strtolower', $cols))) {
                foreach (['users', 'user'] as $u) {
                    if (in_array($u, $tables)) {
                        $graph[$u][$tableName] = ['id', 'model_id'];
                        if (! isset($graph[$tableName][$u])) {
                            $graph[$tableName][$u] = ['model_id', 'id'];
                        }
                        break;
                    }
                }
            }
        }
        return $graph;
    }

    protected function bfsPath(string $from, string $to, array $graph): ?array
    {
        if ($from === $to) {
            return [];
        }
        $queue = [[$from, []]];
        $visited = [$from => true];

        while (! empty($queue)) {
            [$curr, $path] = array_shift($queue);
            $neighbors = $graph[$curr] ?? [];
            foreach ($neighbors as $next => [$fc, $tc]) {
                if (isset($visited[$next])) {
                    continue;
                }
                $visited[$next] = true;
                $newPath = array_merge($path, [['from' => $curr, 'to' => $next, 'from_col' => $fc, 'to_col' => $tc]]);
                if ($next === $to) {
                    return $newPath;
                }
                $queue[] = [$next, $newPath];
            }
        }
        return null;
    }

    /** Extract explicitly requested columns from prompt (e.g. "select id from", "id, name from users"). */
    protected function extractRequestedColumns(string $prompt, string $baseTable, array $tableInfo): ?array
    {
        $availableCols = array_column($tableInfo[$baseTable]['columns'] ?? [], 'name');
        $lower = strtolower($prompt);

        if (preg_match('/\bselect\s+([\w\s,]+?)\s+from\b/i', $prompt, $m)) {
            $list = array_map('trim', explode(',', $m[1]));
            $list = array_filter($list);
            if (in_array(strtolower($list[0] ?? ''), ['*', 'all'])) {
                return null;
            }
            $valid = [];
            foreach ($list as $col) {
                $cLower = strtolower($col);
                foreach ($availableCols as $ac) {
                    if (strtolower($ac) === $cLower) {
                        $valid[] = $ac;
                        break;
                    }
                }
            }
            return empty($valid) ? null : $valid;
        }

        $leftPart = preg_split('/\s+from\s+|\s+with\s+/i', $prompt, 2)[0] ?? '';
        if (preg_match('/\b(id|[\w_]+\s*,\s*[\w_]+)\s+(?:from|with)/i', $leftPart, $m)) {
            $list = array_map('trim', preg_split('/\s*,\s*/', trim($m[1])));
            $valid = [];
            foreach ($list as $col) {
                foreach ($availableCols as $ac) {
                    if (strcasecmp($ac, $col) === 0) {
                        $valid[] = $ac;
                        break;
                    }
                }
            }
            return empty($valid) ? null : $valid;
        }

        return null;
    }

    protected function buildJoinedQuery(
        DatabaseConnection $connection,
        string $baseTable,
        array $relatedTables,
        array $joinPath,
        array $tableInfo,
        string $promptLower,
        int $limit,
        ?array $orderBy,
        ?array $requestedCols = null
    ): string {
        $driver = $connection->driver;
        $quote = fn ($s) => $this->quoteIdent($s, $driver);
        $baseQ = $quote($baseTable);

        $baseCols = $tableInfo[$baseTable]['columns'] ?? [];
        $allBaseNames = array_column($baseCols, 'name');
        $baseNames = ($requestedCols !== null && ! empty($requestedCols))
            ? $requestedCols
            : $allBaseNames;
        $colList = [];
        foreach ($baseNames as $c) {
            $colList[] = $baseQ.'.'.$quote($c).' AS '.$quote($c);
        }

        $joins = [];
        $used = [$baseTable => $baseQ];

        $allSteps = [];
        foreach ($joinPath as $steps) {
            foreach ($steps as $step) {
                $key = $step['from'].'.'.$step['to'];
                if (! isset($allSteps[$key])) {
                    $allSteps[$key] = $step;
                }
            }
        }
        $sortedSteps = $this->toposortJoinSteps($baseTable, array_values($allSteps));
        foreach ($sortedSteps as $step) {
            $fromT = $step['from'];
            $toT = $step['to'];
            $alias = $used[$fromT] ?? $quote($fromT);
            $toAlias = $quote($toT);
            if (! isset($used[$toT])) {
                $on = $alias.'.'.$quote($step['from_col']).' = '.$toAlias.'.'.$quote($step['to_col']);
                $extra = $this->polymorphicFilter($toT, $baseTable, $tableInfo, $quote);
                $joins[] = 'LEFT JOIN '.$toAlias.' ON '.$on.$extra;
                $used[$toT] = $toAlias;
            }
        }

        foreach ($relatedTables as $rt) {
            if (! isset($tableInfo[$rt]['columns'])) {
                continue;
            }
            $nameCol = null;
            foreach ($tableInfo[$rt]['columns'] as $col) {
                if (in_array(strtolower($col['name'] ?? ''), ['name', 'title', 'label'])) {
                    $nameCol = $col['name'];
                    break;
                }
            }
            $nameCol = $nameCol ?? ($tableInfo[$rt]['columns'][0]['name'] ?? null);
            if ($nameCol) {
                $expr = $quote($rt).'.'.$quote($nameCol);
                $agg = $driver === 'pgsql'
                    ? "STRING_AGG(DISTINCT {$expr}, ', ')"
                    : 'GROUP_CONCAT(DISTINCT '.$expr.')';
                $colList[] = $agg.' AS '.$quote($rt.'_'.$nameCol);
            }
        }

        $sql = 'SELECT '.implode(', ', $colList);
        $sql .= ' FROM '.$baseQ;
        foreach (array_unique($joins) as $j) {
            $sql .= ' '.$j;
        }
        $sql .= ' GROUP BY '.implode(', ', array_map(fn ($c) => $baseQ.'.'.$quote($c), $baseNames));

        if ($orderBy) {
            $ob = [];
            foreach ($orderBy as $c => $dir) {
                $ob[] = $baseQ.'.'.$quote($c).' '.$dir;
            }
            $sql .= ' ORDER BY '.implode(', ', $ob);
        }

        if ($driver !== 'sqlsrv') {
            $sql .= ' LIMIT '.$limit;
        } else {
            $sql = preg_replace('/^SELECT /', 'SELECT TOP '.$limit.' ', $sql);
        }

        return $sql;
    }

    protected function findBestTable(string $prompt, array $tables): ?string
    {
        $lower = strtolower($prompt);
        $best = null;
        $bestScore = 0;

        foreach ($tables as $t) {
            $tLower = strtolower($t);
            if (str_contains($lower, $tLower)) {
                $score = strlen($t);
                if ($score > $bestScore) {
                    $bestScore = $score;
                    $best = $t;
                }
            }
        }

        if ($best) {
            return $best;
        }

        foreach ($tables as $t) {
            $singular = rtrim($t, 's');
            if (str_contains($lower, $singular) || str_contains($lower, $t)) {
                return $t;
            }
        }

        return null;
    }

    protected function extractLimit(string $prompt): int
    {
        if (preg_match('/(?:first|top|limit)\s*(\d+)/i', $prompt, $m)) {
            return (int) min(max(1, (int) $m[1]), 1000);
        }
        if (preg_match('/(\d+)\s*(?:rows?|records?|results?)/i', $prompt, $m)) {
            return (int) min(max(1, (int) $m[1]), 1000);
        }
        return 100;
    }

    protected function extractOrderBy(string $prompt, array $tableInfo): ?array
    {
        $cols = array_column($tableInfo['columns'] ?? [], 'name');
        $lower = strtolower($prompt);

        if (preg_match('/order\s+by\s+(\w+)(?:\s+(asc|desc))?/i', $prompt, $m)) {
            $col = $m[1];
            $dir = isset($m[2]) ? strtoupper($m[2]) : 'ASC';
            if (in_array(strtolower($col), array_map('strtolower', $cols))) {
                return [$col => $dir];
            }
        }

        foreach ($cols as $c) {
            if (preg_match('/\bby\s+'.preg_quote($c, '/').'\b/i', $prompt)) {
                return [$c => 'ASC'];
            }
            if (preg_match('/\b'.preg_quote($c, '/').'\s+(?:desc|descending)\b/i', $prompt)) {
                return [$c => 'DESC'];
            }
        }

        if (preg_match('/\b(?:newest|latest|recent)\b/i', $prompt)) {
            $dateCols = ['created_at', 'created', 'date', 'updated_at', 'timestamp'];
            foreach ($dateCols as $dc) {
                if (in_array(strtolower($dc), array_map('strtolower', $cols))) {
                    return [$dc => 'DESC'];
                }
            }
        }

        return null;
    }

    protected function buildMongoQuery(string $collection, int $limit): string
    {
        $json = [
            'collection' => $collection,
            'filter' => new \stdClass,
            'limit' => $limit,
        ];
        return json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    }

    protected function quoteIdent(string $name, string $driver): string
    {
        return match ($driver) {
            'pgsql' => "\"{$name}\"",
            'sqlsrv' => "[{$name}]",
            default => "`{$name}`",
        };
    }

    protected function buildSqlQuery(DatabaseConnection $connection, string $table, array $info, string $promptLower, int $limit, ?array $orderBy): string
    {
        $driver = $connection->driver;
        $quote = fn ($s) => $this->quoteIdent($s, $driver);
        $tableQ = $quote($table);

        $isCount = preg_match('/\b(?:count|how\s+many|number\s+of|total)\b/i', $promptLower);

        if ($isCount) {
            return "SELECT COUNT(*) AS total FROM {$tableQ}";
        }

        $cols = $info['columns'] ?? [];
        $columnNames = array_column($cols, 'name');
        $colList = empty($columnNames) ? '*' : implode(', ', array_map($quote, $columnNames));

        $top = $driver === 'sqlsrv' ? " TOP {$limit}" : '';
        $sql = "SELECT{$top} {$colList} FROM {$tableQ}";

        if ($orderBy) {
            $ob = [];
            foreach ($orderBy as $c => $dir) {
                $ob[] = $quote($c).' '.$dir;
            }
            $sql .= ' ORDER BY '.implode(', ', $ob);
        }

        if ($driver !== 'sqlsrv') {
            $sql .= ' LIMIT '.$limit;
        }

        return $sql;
    }
}
