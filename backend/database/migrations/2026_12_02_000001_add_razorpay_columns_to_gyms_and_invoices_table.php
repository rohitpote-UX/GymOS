<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gyms', function (Blueprint $table) {
            $table->string('razorpay_key_id')->nullable()->after('settings');
            $table->text('razorpay_key_secret')->nullable()->after('razorpay_key_id');
            $table->text('razorpay_webhook_secret')->nullable()->after('razorpay_key_secret');
            $table->boolean('online_payments_enabled')->default(false)->after('razorpay_webhook_secret');
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->decimal('online_order_amount', 10, 2)->nullable()->after('razorpay_order_id');
            $table->timestamp('online_order_created_at')->nullable()->after('online_order_amount');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['online_order_amount', 'online_order_created_at']);
        });

        Schema::table('gyms', function (Blueprint $table) {
            $table->dropColumn([
                'razorpay_key_id',
                'razorpay_key_secret',
                'razorpay_webhook_secret',
                'online_payments_enabled',
            ]);
        });
    }
};
