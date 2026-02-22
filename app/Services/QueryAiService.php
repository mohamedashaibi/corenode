<?php

namespace App\Services;

use App\Models\DatabaseConnection;
use OpenAI\Client;
use OpenAI\Factory;

class QueryAiService
{
    protected ?Client $client = null;

    public function __construct()
    {
        $apiKey = config('services.openai.api_key');
        if ($apiKey) {
            $this->client = (new Factory)->withApiKey($apiKey)->make();
        }
    }

    public function isAvailable(): bool
    {
        return $this->client !== null;
    }

    /**
     * Generate SQL/MongoDB query from natural language using database schema context.
     */
    public function generateQuery(DatabaseConnection $connection, string $prompt): string
    {
        if (! $this->client) {
            throw new \RuntimeException(__('AI query generation is not configured. Set OPENAI_API_KEY in .env'));
        }

        $schema = $this->formatSchemaForPrompt($connection);
        $driver = $connection->driver;
        $dialect = $this->getDialectName($driver);

        $systemPrompt = $this->buildSystemPrompt($dialect, $schema);
        $userPrompt = trim($prompt);

        if (empty($userPrompt)) {
            throw new \InvalidArgumentException(__('Please describe what query you want to generate.'));
        }

        $response = $this->client->chat()->create([
            'model' => 'gpt-4o-mini',
            'messages' => [
                ['role' => 'system', 'content' => $systemPrompt],
                ['role' => 'user', 'content' => $userPrompt],
            ],
            'temperature' => 0.2,
        ]);

        $content = $response->choices[0]->message->content ?? '';

        return $this->extractQuery($content, $driver);
    }

    protected function formatSchemaForPrompt(DatabaseConnection $connection): string
    {
        $schema = $connection->getSchemaWithRelationships();
        $tables = $schema['tables'] ?? [];
        $relationships = $schema['relationships'] ?? [];

        $lines = [];

        foreach ($tables as $tableName => $info) {
            $cols = $info['columns'] ?? [];
            $pk = $info['primary_key'] ?? [];
            $fks = $info['foreign_keys'] ?? [];

            $colParts = [];
            foreach ($cols as $c) {
                $name = $c['name'] ?? '?';
                $type = $c['type'] ?? '';
                $key = ($c['key'] ?? '') === 'PRI' ? ' (PK)' : '';
                $colParts[] = "  - {$name}: {$type}{$key}";
            }
            $lines[] = "Table: {$tableName}";
            $lines[] = implode("\n", $colParts);
            if (! empty($fks)) {
                foreach ($fks as $fk) {
                    $lines[] = "  FK: {$fk['column']} -> {$fk['referenced_table']}.{$fk['referenced_column']}";
                }
            }
            $lines[] = '';
        }

        return implode("\n", $lines);
    }

    protected function getDialectName(string $driver): string
    {
        return match ($driver) {
            'mysql', 'mariadb' => 'MySQL',
            'pgsql' => 'PostgreSQL',
            'sqlsrv' => 'SQL Server (T-SQL)',
            'sqlite' => 'SQLite',
            'mongodb' => 'MongoDB (find query as JSON)',
            default => 'SQL (generic)',
        };
    }

    protected function buildSystemPrompt(string $dialect, string $schema): string
    {
        return <<<PROMPT
You are a database query expert. Given a database schema and a user's natural language request, generate the exact query they need.

Dialect: {$dialect}

Database schema:
{$schema}

Rules:
- Output ONLY the query. No explanations, no markdown code blocks, no extra text.
- Use the exact table and column names from the schema.
- For MySQL: use backticks for identifiers.
- For PostgreSQL: use double quotes for identifiers.
- For MongoDB: output a JSON object like {"collection":"name","filter":{},"limit":100}.
- Prefer SELECT queries. For INSERT/UPDATE/DELETE, output only if the user explicitly asks.
- Add LIMIT when appropriate for large tables (e.g. LIMIT 100).
- Use proper date functions for the dialect (e.g. MySQL: DATE(), PostgreSQL: date_trunc).
PROMPT;
    }

    protected function extractQuery(string $content, string $driver): string
    {
        $content = trim($content);

        // Remove markdown code blocks if present
        if (preg_match('/```(?:sql|json)?\s*\n?(.*?)```/s', $content, $m)) {
            $content = trim($m[1]);
        }

        return $content;
    }
}
