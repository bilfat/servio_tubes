<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('booking_schedule_revisions')) {
            Schema::table('booking_schedule_revisions', function (Blueprint $table) {
                if (!Schema::hasColumn('booking_schedule_revisions', 'customer_decision_notes')) {
                    $table->text('customer_decision_notes')->nullable()->after('customer_decided_at');
                }
            });
        }

        if (Schema::hasTable('diagnosis_versions')) {
            Schema::table('diagnosis_versions', function (Blueprint $table) {
                if (!Schema::hasColumn('diagnosis_versions', 'revision_notes')) {
                    $table->text('revision_notes')->nullable()->after('client_visibility_evidence_json');
                }
                if (!Schema::hasColumn('diagnosis_versions', 'revision_requested_at')) {
                    $table->dateTime('revision_requested_at', 6)->nullable()->after('revision_notes');
                }
                if (!Schema::hasColumn('diagnosis_versions', 'revision_requested_by')) {
                    $table->string('revision_requested_by', 64)->nullable()->after('revision_requested_at');
                }
            });
        }

        if (Schema::hasTable('service_executions')) {
            Schema::table('service_executions', function (Blueprint $table) {
                if (!Schema::hasColumn('service_executions', 'proof_review_status')) {
                    $table->string('proof_review_status', 32)->default('PENDING')->after('completion_evidence_validated_at');
                }
                if (!Schema::hasColumn('service_executions', 'revision_notes')) {
                    $table->text('revision_notes')->nullable()->after('proof_review_status');
                }
                if (!Schema::hasColumn('service_executions', 'revision_requested_at')) {
                    $table->dateTime('revision_requested_at', 6)->nullable()->after('revision_notes');
                }
                if (!Schema::hasColumn('service_executions', 'revision_requested_by')) {
                    $table->string('revision_requested_by', 64)->nullable()->after('revision_requested_at');
                }
            });
        }

        if (Schema::hasTable('service_warranty_jobs')) {
            Schema::table('service_warranty_jobs', function (Blueprint $table) {
                if (!Schema::hasColumn('service_warranty_jobs', 'rejection_reason')) {
                    $table->text('rejection_reason')->nullable()->after('notes');
                }
                if (!Schema::hasColumn('service_warranty_jobs', 'rejected_by_worker_id')) {
                    $table->string('rejected_by_worker_id', 64)->nullable()->after('rejection_reason');
                }
                if (!Schema::hasColumn('service_warranty_jobs', 'rejected_at')) {
                    $table->timestamp('rejected_at')->nullable()->after('rejected_by_worker_id');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('booking_schedule_revisions') && Schema::hasColumn('booking_schedule_revisions', 'customer_decision_notes')) {
            Schema::table('booking_schedule_revisions', fn (Blueprint $table) => $table->dropColumn('customer_decision_notes'));
        }
        if (Schema::hasTable('diagnosis_versions')) {
            Schema::table('diagnosis_versions', function (Blueprint $table) {
                $cols = array_filter(['revision_notes', 'revision_requested_at', 'revision_requested_by'], fn ($c) => Schema::hasColumn('diagnosis_versions', $c));
                if (!empty($cols)) $table->dropColumn($cols);
            });
        }
        if (Schema::hasTable('service_executions')) {
            Schema::table('service_executions', function (Blueprint $table) {
                $cols = array_filter(['proof_review_status', 'revision_notes', 'revision_requested_at', 'revision_requested_by'], fn ($c) => Schema::hasColumn('service_executions', $c));
                if (!empty($cols)) $table->dropColumn($cols);
            });
        }
        if (Schema::hasTable('service_warranty_jobs')) {
            Schema::table('service_warranty_jobs', function (Blueprint $table) {
                $cols = array_filter(['rejection_reason', 'rejected_by_worker_id', 'rejected_at'], fn ($c) => Schema::hasColumn('service_warranty_jobs', $c));
                if (!empty($cols)) $table->dropColumn($cols);
            });
        }
    }
};
