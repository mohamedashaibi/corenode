<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\DatabaseConnection>
 */
class DatabaseConnectionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => fake()->slug(2),
            'driver' => fake()->randomElement(['mysql', 'pgsql', 'sqlite']),
            'host' => '127.0.0.1',
            'port' => 3306,
            'database' => fake()->slug(),
            'username' => 'root',
            'password' => 'secret',
        ];
    }

    public function mysql(): static
    {
        return $this->state(fn (array $attrs) => [
            'driver' => 'mysql',
            'port' => 3306,
        ]);
    }

    public function pgsql(): static
    {
        return $this->state(fn (array $attrs) => [
            'driver' => 'pgsql',
            'port' => 5432,
        ]);
    }

    public function sqlite(?string $path = null): static
    {
        return $this->state(fn (array $attrs) => [
            'driver' => 'sqlite',
            'host' => null,
            'port' => null,
            'database' => $path ?? database_path('database.sqlite'),
            'username' => null,
            'password' => null,
        ]);
    }
}
