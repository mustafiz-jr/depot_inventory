<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('depot_subscriptions')) {
            Schema::table('depot_subscriptions', function (Blueprint $table) {
                if (!Schema::hasColumn('depot_subscriptions', 'start_date')) {
                    $table->date('start_date')->nullable()->after('yearly_price');
                }
                if (!Schema::hasColumn('depot_subscriptions', 'expiry_date')) {
                    $table->date('expiry_date')->nullable()->after('start_date');
                }
                if (!Schema::hasColumn('depot_subscriptions', 'paid_amount')) {
                    $table->decimal('paid_amount', 12, 2)->default(0)->after('expiry_date');
                }
                if (!Schema::hasColumn('depot_subscriptions', 'advance_months')) {
                    $table->decimal('advance_months', 6, 2)->default(0)->after('paid_amount');
                }
                if (!Schema::hasColumn('depot_subscriptions', 'is_active_subscription')) {
                    $table->boolean('is_active_subscription')->default(true)->after('advance_months');
                }
            });
        }

        if (!Schema::hasTable('depot_subscription_payments')) {
            Schema::create('depot_subscription_payments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->onDelete('cascade');
                $table->decimal('amount', 12, 2);
                $table->decimal('months_covered', 6, 2)->default(0);
                $table->integer('days_covered')->default(0);
                $table->date('payment_date');
                $table->date('previous_expiry_date')->nullable();
                $table->date('new_expiry_date');
                $table->text('note')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('depot_subscription_payments');

        if (Schema::hasTable('depot_subscriptions')) {
            Schema::table('depot_subscriptions', function (Blueprint $table) {
                $cols = [];
                foreach (['start_date', 'expiry_date', 'paid_amount', 'advance_months', 'is_active_subscription'] as $col) {
                    if (Schema::hasColumn('depot_subscriptions', $col)) {
                        $cols[] = $col;
                    }
                }
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
