<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('loan_payments')) {
            return;
        }

        Schema::table('loan_payments', function (Blueprint $table) {
            if (!Schema::hasColumn('loan_payments', 'charge_paid')) {
                $table->decimal('charge_paid', 15, 2)->default(0.00)->after('interest_paid');
            }
            if (!Schema::hasColumn('loan_payments', 'schedule_id')) {
                $table->foreignId('schedule_id')
                    ->nullable()
                    ->after('loan_id')
                    ->constrained('loan_schedules')
                    ->nullOnDelete();
            }
        });

        Schema::table('loan_payments', function (Blueprint $table) {
            $table->index(['depot_id', 'schedule_id'], 'lp_depot_schedule_idx');
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('loan_payments')) {
            return;
        }

        Schema::table('loan_payments', function (Blueprint $table) {
            $table->dropIndex('lp_depot_schedule_idx');

            if (Schema::hasColumn('loan_payments', 'schedule_id')) {
                $table->dropConstrainedForeignId('schedule_id');
            }
            if (Schema::hasColumn('loan_payments', 'charge_paid')) {
                $table->dropColumn('charge_paid');
            }
        });
    }
};
