<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('depot_subscriptions')) {
            return;
        }

        $driver = DB::getDriverName();
        if ($driver === 'mysql') {
            DB::statement("ALTER TABLE `depot_subscriptions` MODIFY `package_key` VARCHAR(40) NOT NULL DEFAULT 'full'");
            DB::statement("ALTER TABLE `depot_subscriptions` MODIFY `yearly_price` DECIMAL(10, 2) NOT NULL DEFAULT 15000.00");
        }

        // Convert legacy package keys to the new 2-package structure
        DB::table('depot_subscriptions')
            ->whereIn('package_key', ['basic', 'medium', 'intermediate'])
            ->update([
                'package_key' => 'half_inventory',
                'yearly_price' => 12000.00,
                'updated_at' => now(),
            ]);

        // Update legacy default full ERP price (16,000/yr) to 15,000/yr (1,250/mo)
        DB::table('depot_subscriptions')
            ->where('package_key', 'full')
            ->where('yearly_price', 16000.00)
            ->update([
                'yearly_price' => 15000.00,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        if (!Schema::hasTable('depot_subscriptions')) {
            return;
        }

        DB::table('depot_subscriptions')
            ->where('package_key', 'half_inventory')
            ->update([
                'package_key' => 'medium',
                'updated_at' => now(),
            ]);

        $driver = DB::getDriverName();
        if ($driver === 'mysql') {
            DB::statement("ALTER TABLE `depot_subscriptions` MODIFY `package_key` ENUM('basic','medium','full','custom') NOT NULL DEFAULT 'full'");
        }
    }
};
