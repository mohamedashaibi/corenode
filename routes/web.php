<?php

use App\Http\Controllers\DatabaseConnectionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\LocalConnectionController;
use App\Http\Controllers\DatabaseQueryController;
use App\Http\Controllers\PlanController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SubscriptionController;
use App\Http\Controllers\WalletController;
use App\Http\Controllers\Admin\CouponController as AdminCouponController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\VoucherController as AdminVoucherController;
use App\Http\Controllers\Admin\SubscriptionController as AdminSubscriptionController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\WalletController as AdminWalletController;
use App\Models\SavedQuery;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
    ]);
});

Route::get('/pricing', [PlanController::class, 'index'])->name('pricing.index');

Route::get('/locale/{locale}', function (string $locale) {
    if (in_array($locale, ['en', 'ar'], true)) {
        session()->put('locale', $locale);
    }

    return redirect()->back();
})->name('locale.switch');

Route::get('/dashboard', [DashboardController::class, 'index'])->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    // Billing
    Route::get('/subscription', [SubscriptionController::class, 'index'])->name('subscription.index');
    Route::post('/subscription', [SubscriptionController::class, 'subscribe'])->name('subscription.subscribe');
    Route::post('/subscription/cancel', [SubscriptionController::class, 'cancel'])->name('subscription.cancel');
    Route::post('/coupon/validate', [SubscriptionController::class, 'validateCoupon'])->name('coupon.validate');
    Route::get('/wallet', [WalletController::class, 'index'])->name('wallet.index');
    Route::post('/wallet/redeem-voucher', [WalletController::class, 'redeemVoucher'])->name('wallet.redeem-voucher');

    // Admin
    Route::middleware('admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');
        Route::get('/users', [AdminUserController::class, 'index'])->name('users.index');
        Route::get('/subscriptions', [AdminSubscriptionController::class, 'index'])->name('subscriptions.index');
        Route::get('/coupons', [AdminCouponController::class, 'index'])->name('coupons.index');
        Route::post('/coupons', [AdminCouponController::class, 'store'])->name('coupons.store');
        Route::post('/coupons/batch', [AdminCouponController::class, 'storeBatch'])->name('coupons.batch');
        Route::get('/wallets', [AdminWalletController::class, 'index'])->name('wallets.index');
        Route::get('/vouchers', [AdminVoucherController::class, 'index'])->name('vouchers.index');
        Route::post('/vouchers', [AdminVoucherController::class, 'store'])->name('vouchers.store');
        Route::post('/vouchers/batch', [AdminVoucherController::class, 'storeBatch'])->name('vouchers.batch');
    });

    // Local connections (localStorage) - MUST be before resource so /connections/local is not matched by /connections/{connection}
    Route::get('connections/local', fn () => Inertia::render('Connections/LocalShow', ['connection' => null, 'savedQueries' => []]))->name('connections.local');
    Route::get('connections/local/edit', fn () => Inertia::render('Connections/LocalEdit'))->name('connections.local.edit');
    Route::post('connections/local/test', [LocalConnectionController::class, 'test'])->name('connections.local.test');
    Route::post('connections/local/query', [LocalConnectionController::class, 'runQuery'])->name('connections.local.query');
    Route::post('connections/local/generate-query', [LocalConnectionController::class, 'generateQuery'])->name('connections.local.generate-query');
    Route::post('connections/local/schema', [LocalConnectionController::class, 'schema'])->name('connections.local.schema');
    Route::post('connections/local/schema-relationships', [LocalConnectionController::class, 'schemaWithRelationships'])->name('connections.local.schema-relationships');
    Route::post('connections/local/tables/{table}/data', [LocalConnectionController::class, 'tableData'])->name('connections.local.table.data');
    Route::post('connections/local/tables/{table}/export', [LocalConnectionController::class, 'exportTable'])->name('connections.local.table.export');
    Route::post('connections/local/tables/{table}/rows', [LocalConnectionController::class, 'insertRow'])->name('connections.local.table.rows.store');
    Route::put('connections/local/tables/{table}/rows', [LocalConnectionController::class, 'updateRow'])->name('connections.local.table.rows.update');
    Route::delete('connections/local/tables/{table}/rows', [LocalConnectionController::class, 'deleteRow'])->name('connections.local.table.rows.destroy');
    Route::post('connections/local/tables/{table}/truncate', [LocalConnectionController::class, 'truncateTable'])->name('connections.local.table.truncate');
    Route::post('connections/local/tables/{table}/options', [LocalConnectionController::class, 'getTableOptions'])->name('connections.local.table.options');
    Route::post('connections/local/tables/{table}/columns', [LocalConnectionController::class, 'getColumns'])->name('connections.local.table.columns.index');
    Route::post('connections/local/tables/{table}/columns/add', [LocalConnectionController::class, 'addColumn'])->name('connections.local.table.columns.store');
    Route::patch('connections/local/tables/{table}/columns/{column}', [LocalConnectionController::class, 'alterColumn'])->name('connections.local.table.columns.update');
    Route::delete('connections/local/tables/{table}/columns/{column}', [LocalConnectionController::class, 'dropColumn'])->name('connections.local.table.columns.destroy');
    Route::post('connections/local/collations', [LocalConnectionController::class, 'getCollations'])->name('connections.local.collations');
    Route::post('connections/local/charsets', [LocalConnectionController::class, 'getCharsets'])->name('connections.local.charsets');
    Route::post('connections/local/column-data-types', [LocalConnectionController::class, 'getColumnDataTypes'])->name('connections.local.column-data-types');
    Route::delete('connections/local/tables/{table}', [LocalConnectionController::class, 'dropTable'])->name('connections.local.table.destroy');
    Route::patch('connections/local/tables/{table}', [LocalConnectionController::class, 'alterTableOptions'])->name('connections.local.table.update');
    Route::post('connections/local/database-options', [LocalConnectionController::class, 'getDatabaseOptions'])->name('connections.local.database-options');
    Route::patch('connections/local/database-options', [LocalConnectionController::class, 'updateDatabaseOptions'])->name('connections.local.database-options.update');
    Route::post('connections/local/database-users', [LocalConnectionController::class, 'getDatabaseUsers'])->name('connections.local.database-users');
    Route::post('connections/local/grantable-privileges', [LocalConnectionController::class, 'getGrantablePrivileges'])->name('connections.local.grantable-privileges');
    Route::post('connections/local/database-users/create', [LocalConnectionController::class, 'createDatabaseUser'])->name('connections.local.database-users.store');
    Route::post('connections/local/database-users/grant', [LocalConnectionController::class, 'grantDatabaseUser'])->name('connections.local.database-users.grant');
    Route::post('connections/local/database-users/revoke', [LocalConnectionController::class, 'revokeDatabaseUser'])->name('connections.local.database-users.revoke');
    Route::post('connections/local/database-users/drop', [LocalConnectionController::class, 'dropDatabaseUser'])->name('connections.local.database-users.destroy');
    Route::post('connections/local/backup', [LocalConnectionController::class, 'backup'])->name('connections.local.backup');
    Route::post('connections/local/restore', [LocalConnectionController::class, 'restore'])->name('connections.local.restore');

    // Database connections (SaaS DB Manager)
    Route::resource('connections', DatabaseConnectionController::class);
    Route::post('connections/{connection}/test', [DatabaseConnectionController::class, 'test'])->name('connections.test');

    // Query & schema API
    Route::post('connections/{connection}/query', [DatabaseQueryController::class, 'runQuery'])->name('connections.query');
    Route::post('connections/{connection}/generate-query', [DatabaseQueryController::class, 'generateQuery'])->name('connections.generate-query');
    Route::get('connections/{connection}/schema', [DatabaseQueryController::class, 'schema'])->name('connections.schema');
    Route::get('connections/{connection}/schema-relationships', [DatabaseQueryController::class, 'schemaWithRelationships'])->name('connections.schema.relationships');
    Route::get('connections/{connection}/tables/{table}/data', [DatabaseQueryController::class, 'tableData'])->name('connections.table.data');
    Route::get('connections/{connection}/tables/{table}/export', [DatabaseQueryController::class, 'exportTable'])->name('connections.table.export');
    Route::post('connections/{connection}/tables/{table}/rows', [DatabaseQueryController::class, 'insertRow'])->name('connections.table.rows.store');
    Route::put('connections/{connection}/tables/{table}/rows', [DatabaseQueryController::class, 'updateRow'])->name('connections.table.rows.update');
    Route::delete('connections/{connection}/tables/{table}/rows', [DatabaseQueryController::class, 'deleteRow'])->name('connections.table.rows.destroy');
    Route::post('connections/{connection}/tables/{table}/truncate', [DatabaseQueryController::class, 'truncateTable'])->name('connections.table.truncate');
    Route::get('connections/{connection}/tables/{table}/options', [DatabaseQueryController::class, 'getTableOptions'])->name('connections.table.options');
    Route::get('connections/{connection}/tables/{table}/columns', [DatabaseQueryController::class, 'getColumns'])->name('connections.table.columns.index');
    Route::post('connections/{connection}/tables/{table}/columns', [DatabaseQueryController::class, 'addColumn'])->name('connections.table.columns.store');
    Route::patch('connections/{connection}/tables/{table}/columns/{column}', [DatabaseQueryController::class, 'alterColumn'])->name('connections.table.columns.update');
    Route::delete('connections/{connection}/tables/{table}/columns/{column}', [DatabaseQueryController::class, 'dropColumn'])->name('connections.table.columns.destroy');
    Route::get('connections/{connection}/collations', [DatabaseQueryController::class, 'getCollations'])->name('connections.collations');
    Route::get('connections/{connection}/charsets', [DatabaseQueryController::class, 'getCharsets'])->name('connections.charsets');
    Route::get('connections/{connection}/column-data-types', [DatabaseQueryController::class, 'getColumnDataTypes'])->name('connections.column-data-types');
    Route::delete('connections/{connection}/tables/{table}', [DatabaseQueryController::class, 'dropTable'])->name('connections.table.destroy');
    Route::patch('connections/{connection}/tables/{table}', [DatabaseQueryController::class, 'alterTableOptions'])->name('connections.table.update');
    Route::get('connections/{connection}/database-options', [DatabaseQueryController::class, 'getDatabaseOptions'])->name('connections.database-options');
    Route::patch('connections/{connection}/database-options', [DatabaseQueryController::class, 'updateDatabaseOptions'])->name('connections.database-options.update');
    Route::get('connections/{connection}/database-users', [DatabaseQueryController::class, 'getDatabaseUsers'])->name('connections.database-users');
    Route::get('connections/{connection}/grantable-privileges', [DatabaseQueryController::class, 'getGrantablePrivileges'])->name('connections.grantable-privileges');
    Route::post('connections/{connection}/database-users', [DatabaseQueryController::class, 'createDatabaseUser'])->name('connections.database-users.store');
    Route::post('connections/{connection}/database-users/grant', [DatabaseQueryController::class, 'grantDatabaseUser'])->name('connections.database-users.grant');
    Route::post('connections/{connection}/database-users/revoke', [DatabaseQueryController::class, 'revokeDatabaseUser'])->name('connections.database-users.revoke');
    Route::delete('connections/{connection}/database-users', [DatabaseQueryController::class, 'dropDatabaseUser'])->name('connections.database-users.destroy');
    Route::get('connections/{connection}/backup', [DatabaseQueryController::class, 'backup'])->name('connections.backup');
    Route::post('connections/{connection}/restore', [DatabaseQueryController::class, 'restore'])->name('connections.restore');
    Route::post('saved-queries', [DatabaseQueryController::class, 'saveQuery'])->name('saved-queries.store');
    Route::delete('saved-queries/{savedQuery}', [DatabaseQueryController::class, 'deleteSavedQuery'])->name('saved-queries.destroy');
});

require __DIR__.'/auth.php';
