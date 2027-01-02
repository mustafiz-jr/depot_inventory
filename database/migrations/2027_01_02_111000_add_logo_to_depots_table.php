<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('depots') && !Schema::hasColumn('depots', 'logo')) {
            Schema::table('depots', function (Blueprint $table) {
                $table->string('logo', 255)->nullable()->after('address');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('depots') && Schema::hasColumn('depots', 'logo')) {
            Schema::table('depots', function (Blueprint $table) {
                $table->dropColumn('logo');
            });
        }
    }
};
