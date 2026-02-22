<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('wallets')->update(['currency' => 'LYD']);
    }

    public function down(): void
    {
        DB::table('wallets')->update(['currency' => 'USD']);
    }
};
