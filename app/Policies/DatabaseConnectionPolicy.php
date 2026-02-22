<?php

namespace App\Policies;

use App\Models\DatabaseConnection;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class DatabaseConnectionPolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, DatabaseConnection $databaseConnection): bool
    {
        return $databaseConnection->user_id === $user->id;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, DatabaseConnection $databaseConnection): bool
    {
        return $databaseConnection->user_id === $user->id;
    }

    public function delete(User $user, DatabaseConnection $databaseConnection): bool
    {
        return $databaseConnection->user_id === $user->id;
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, DatabaseConnection $databaseConnection): bool
    {
        return $databaseConnection->user_id === $user->id;
    }

    public function forceDelete(User $user, DatabaseConnection $databaseConnection): bool
    {
        return $databaseConnection->user_id === $user->id;
    }
}
