<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('employees', 'mandatory_fridays_per_month')) {
            Schema::table('employees', function (Blueprint $table) {
                $table->unsignedTinyInteger('mandatory_fridays_per_month')
                    ->default(0)
                    ->after('salary');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('employees', 'mandatory_fridays_per_month')) {
            Schema::table('employees', function (Blueprint $table) {
                $table->dropColumn('mandatory_fridays_per_month');
            });
        }
    }
};
