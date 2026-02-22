<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedQuery extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'database_connection_id', 'name', 'query'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function databaseConnection(): BelongsTo
    {
        return $this->belongsTo(DatabaseConnection::class, 'database_connection_id');
    }
}
