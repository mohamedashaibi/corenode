<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ConnectionController;
use App\Http\Controllers\DatabaseQueryController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    Route::apiResource('connections', ConnectionController::class)->only(['index', 'show', 'store', 'update', 'destroy']);

    Route::post('connections/{connection}/query', [DatabaseQueryController::class, 'runQuery']);
    Route::get('connections/{connection}/schema', [DatabaseQueryController::class, 'schema']);
    Route::get('connections/{connection}/schema-relationships', [DatabaseQueryController::class, 'schemaWithRelationships']);
    Route::get('connections/{connection}/tables/{table}/data', [DatabaseQueryController::class, 'tableData']);
    Route::post('connections/{connection}/tables/{table}/rows', [DatabaseQueryController::class, 'insertRow']);
    Route::put('connections/{connection}/tables/{table}/rows', [DatabaseQueryController::class, 'updateRow']);
    Route::delete('connections/{connection}/tables/{table}/rows', [DatabaseQueryController::class, 'deleteRow']);
    Route::get('connections/{connection}/tables/{table}/options', [DatabaseQueryController::class, 'getTableOptions']);
    Route::patch('connections/{connection}/tables/{table}', [DatabaseQueryController::class, 'alterTableOptions']);
    Route::get('connections/{connection}/tables/{table}/columns', [DatabaseQueryController::class, 'getColumns']);
    Route::post('connections/{connection}/tables/{table}/columns', [DatabaseQueryController::class, 'addColumn']);
    Route::patch('connections/{connection}/tables/{table}/columns/{column}', [DatabaseQueryController::class, 'alterColumn']);
    Route::delete('connections/{connection}/tables/{table}/columns/{column}', [DatabaseQueryController::class, 'dropColumn']);
    Route::delete('connections/{connection}/tables/{table}', [DatabaseQueryController::class, 'dropTable']);
    Route::get('connections/{connection}/collations', [DatabaseQueryController::class, 'getCollations']);
    Route::get('connections/{connection}/charsets', [DatabaseQueryController::class, 'getCharsets']);
    Route::get('connections/{connection}/column-data-types', [DatabaseQueryController::class, 'getColumnDataTypes']);
    Route::get('connections/{connection}/database-options', [DatabaseQueryController::class, 'getDatabaseOptions']);
    Route::patch('connections/{connection}/database-options', [DatabaseQueryController::class, 'updateDatabaseOptions']);
    Route::get('connections/{connection}/database-users', [DatabaseQueryController::class, 'getDatabaseUsers']);
    Route::get('connections/{connection}/grantable-privileges', [DatabaseQueryController::class, 'getGrantablePrivileges']);
    Route::post('connections/{connection}/database-users', [DatabaseQueryController::class, 'createDatabaseUser']);
    Route::post('connections/{connection}/database-users/grant', [DatabaseQueryController::class, 'grantDatabaseUser']);
    Route::post('connections/{connection}/database-users/revoke', [DatabaseQueryController::class, 'revokeDatabaseUser']);
    Route::delete('connections/{connection}/database-users', [DatabaseQueryController::class, 'dropDatabaseUser']);
    Route::get('connections/{connection}/backup', [DatabaseQueryController::class, 'backup']);
});
