<?php

namespace Database\Seeders;

use App\Models\DatabaseConnection;
use App\Models\SavedQuery;
use App\Models\User;
use App\Models\Wallet;
use Database\Seeders\PlanSeeder;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(PlanSeeder::class);

        $testUser = User::factory()->create([
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => Hash::make('password'),
            'is_admin' => false,
        ]);

        User::updateOrCreate(
            ['email' => 'admin@example.com'],
            [
                'name' => 'Admin',
                'password' => Hash::make('password'),
                'is_admin' => true,
            ]
        );

        Wallet::firstOrCreate(
            ['user_id' => $testUser->id],
            ['balance_cents' => 0, 'currency' => 'LYD']
        );

        // Local SQLite – points to this app's DB so queries work out of the box
        $sqlite = DatabaseConnection::create([
            'user_id' => $testUser->id,
            'name' => 'Local SQLite (this app)',
            'driver' => 'sqlite',
            'host' => null,
            'port' => null,
            'database' => database_path('database.sqlite'),
            'username' => null,
            'password' => null,
        ]);

        // Demo MySQL – for UI testing (edit .env if you have MySQL)
        $mysql = DatabaseConnection::create([
            'user_id' => $testUser->id,
            'name' => 'Demo MySQL',
            'driver' => 'mysql',
            'host' => env('DB_HOST', '127.0.0.1'),
            'port' => (int) env('DB_PORT', 3306),
            'database' => env('DB_DATABASE', 'laravel'),
            'username' => env('DB_USERNAME', 'root'),
            'password' => env('DB_PASSWORD', ''),
        ]);

        // Demo PostgreSQL
        DatabaseConnection::create([
            'user_id' => $testUser->id,
            'name' => 'Demo PostgreSQL',
            'driver' => 'pgsql',
            'host' => '127.0.0.1',
            'port' => 5432,
            'database' => 'postgres',
            'username' => 'postgres',
            'password' => 'postgres',
        ]);

        // Saved queries for the SQLite connection (work against app DB)
        $savedQueries = [
            ['name' => 'List users', 'query' => 'SELECT id, name, email, created_at FROM users'],
            ['name' => 'Show tables (SQLite)', 'query' => "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"],
            ['name' => 'Count connections', 'query' => 'SELECT COUNT(*) as total FROM database_connections'],
        ];

        foreach ($savedQueries as $q) {
            SavedQuery::create([
                'user_id' => $testUser->id,
                'database_connection_id' => $sqlite->id,
                'name' => $q['name'],
                'query' => $q['query'],
            ]);
        }
    }
}
