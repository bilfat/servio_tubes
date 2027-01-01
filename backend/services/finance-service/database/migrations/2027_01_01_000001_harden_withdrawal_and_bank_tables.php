<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('withdrawal_requests', function (Blueprint $table) {
            if (!Schema::hasColumn('withdrawal_requests', 'is_mock')) {
                $table->boolean('is_mock')->default(false)->after('provider');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'fee_policy_snapshot')) {
                $table->json('fee_policy_snapshot')->nullable()->after('net_to_bank_idr');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'approved_by_user_id')) {
                $table->string('approved_by_user_id', 64)->nullable()->after('initiated_at');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'approved_at')) {
                $table->dateTime('approved_at', 6)->nullable()->after('approved_by_user_id');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'processing_by_user_id')) {
                $table->string('processing_by_user_id', 64)->nullable()->after('approved_at');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'processing_at')) {
                $table->dateTime('processing_at', 6)->nullable()->after('processing_by_user_id');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'rejected_by_user_id')) {
                $table->string('rejected_by_user_id', 64)->nullable()->after('processing_at');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'rejected_at')) {
                $table->dateTime('rejected_at', 6)->nullable()->after('rejected_by_user_id');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('rejected_at');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'completed_by_user_id')) {
                $table->string('completed_by_user_id', 64)->nullable()->after('completed_at');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'failed_by_user_id')) {
                $table->string('failed_by_user_id', 64)->nullable()->after('failure_code');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'failed_at')) {
                $table->dateTime('failed_at', 6)->nullable()->after('failed_by_user_id');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'failure_reason')) {
                $table->text('failure_reason')->nullable()->after('failed_at');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'bank_transfer_reference')) {
                $table->string('bank_transfer_reference', 120)->nullable()->unique('wd_bank_transfer_ref_uq')->after('provider_reference');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'transfer_proof_path')) {
                $table->string('transfer_proof_path', 255)->nullable()->after('bank_transfer_reference');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'transfer_proof_mime')) {
                $table->string('transfer_proof_mime', 80)->nullable()->after('transfer_proof_path');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'transfer_proof_original_name')) {
                $table->string('transfer_proof_original_name', 255)->nullable()->after('transfer_proof_mime');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'actual_bank_fee_idr')) {
                $table->bigInteger('actual_bank_fee_idr')->nullable()->after('transfer_proof_original_name');
            }
            if (!Schema::hasColumn('withdrawal_requests', 'admin_notes')) {
                $table->text('admin_notes')->nullable()->after('actual_bank_fee_idr');
            }
        });

        Schema::table('bank_destinations', function (Blueprint $table) {
            if (!Schema::hasColumn('bank_destinations', 'verified_by_user_id')) {
                $table->string('verified_by_user_id', 64)->nullable()->after('verified_at');
            }
            if (!Schema::hasColumn('bank_destinations', 'rejected_by_user_id')) {
                $table->string('rejected_by_user_id', 64)->nullable()->after('verified_by_user_id');
            }
            if (!Schema::hasColumn('bank_destinations', 'rejected_at')) {
                $table->dateTime('rejected_at', 6)->nullable()->after('rejected_by_user_id');
            }
            if (!Schema::hasColumn('bank_destinations', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('rejected_at');
            }
        });

        Schema::table('refund_transactions', function (Blueprint $table) {
            if (!Schema::hasColumn('refund_transactions', 'exception_status')) {
                $table->string('exception_status', 48)->nullable()->after('failure_code');
            }
            if (!Schema::hasColumn('refund_transactions', 'exception_notes')) {
                $table->text('exception_notes')->nullable()->after('exception_status');
            }
            if (!Schema::hasColumn('refund_transactions', 'shortfall_amount_idr')) {
                $table->bigInteger('shortfall_amount_idr')->default(0)->after('exception_notes');
            }
        });
    }

    public function down(): void
    {
        Schema::table('refund_transactions', function (Blueprint $table) {
            $table->dropColumn(['exception_status', 'exception_notes', 'shortfall_amount_idr']);
        });
        Schema::table('bank_destinations', function (Blueprint $table) {
            $table->dropColumn(['verified_by_user_id', 'rejected_by_user_id', 'rejected_at', 'rejection_reason']);
        });
        Schema::table('withdrawal_requests', function (Blueprint $table) {
            $table->dropUnique('wd_bank_transfer_ref_uq');
            $table->dropColumn([
                'is_mock',
                'fee_policy_snapshot',
                'approved_by_user_id',
                'approved_at',
                'processing_by_user_id',
                'processing_at',
                'rejected_by_user_id',
                'rejected_at',
                'rejection_reason',
                'completed_by_user_id',
                'failed_by_user_id',
                'failed_at',
                'failure_reason',
                'bank_transfer_reference',
                'transfer_proof_path',
                'transfer_proof_mime',
                'transfer_proof_original_name',
                'actual_bank_fee_idr',
                'admin_notes',
            ]);
        });
    }
};
