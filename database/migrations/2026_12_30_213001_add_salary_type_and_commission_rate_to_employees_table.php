<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            if (!Schema::hasColumn('employees', 'salary_type')) {
                $table->enum('salary_type', ['fixed', 'commission'])
                    ->default('fixed')
                    ->after('salary');
            }
            if (!Schema::hasColumn('employees', 'commission_rate')) {
                $table->decimal('commission_rate', 5, 2)
                    ->nullable()
                    ->default(0.00)
                    ->after('salary_type');
            }
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            if (Schema::hasColumn('employees', 'commission_rate')) {
                $table->dropColumn('commission_rate');
            }
            if (Schema::hasColumn('employees', 'salary_type')) {
                $table->dropColumn('salary_type');
            }
        });
    }
};
