<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('depot_subscription_payments')) {
            return;
        }

        Schema::table('depot_subscription_payments', function (Blueprint $table) {
            if (!Schema::hasColumn('depot_subscription_payments', 'invoice_no')) {
                $table->string('invoice_no', 60)->nullable()->unique()->after('depot_id');
            }
            if (!Schema::hasColumn('depot_subscription_payments', 'type')) {
                $table->string('type', 20)->default('renew')->after('invoice_no');
            }
            if (!Schema::hasColumn('depot_subscription_payments', 'package_key')) {
                $table->string('package_key', 40)->nullable()->after('type');
            }
            if (!Schema::hasColumn('depot_subscription_payments', 'monthly_price')) {
                $table->decimal('monthly_price', 10, 2)->nullable()->after('package_key');
            }
            if (!Schema::hasColumn('depot_subscription_payments', 'payment_method')) {
                $table->string('payment_method', 30)->nullable()->after('monthly_price');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('depot_subscription_payments')) {
            return;
        }

        Schema::table('depot_subscription_payments', function (Blueprint $table) {
            foreach (['payment_method', 'monthly_price', 'package_key', 'type', 'invoice_no'] as $col) {
                if (Schema::hasColumn('depot_subscription_payments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
