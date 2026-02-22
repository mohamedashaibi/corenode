<?php

namespace Database\Factories;

use App\Models\DatabaseConnection;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\SavedQuery>
 */
class SavedQueryFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'database_connection_id' => DatabaseConnection::factory(),
            'name' => fake()->sentence(3),
            'query' => 'SELECT 1',
        ];
    }
}
