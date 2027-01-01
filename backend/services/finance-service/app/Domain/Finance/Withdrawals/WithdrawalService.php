<?php

namespace App\Domain\Finance\Withdrawals;

use App\Domain\Finance\Notifications\NotificationClient;
use App\Models\BankDestination;
use App\Models\FinanceAuditLog;
use App\Models\LedgerJournal;
use App\Models\LedgerLine;
use App\Models\PayoutEvent;
use App\Models\SPayAccount;
use App\Models\SPayMovement;
use App\Models\WithdrawalRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class WithdrawalService
{
    /**
     * Quotes a withdrawal request using the single authoritative WithdrawalFeePolicy.
     */
    public function quoteWithdrawal(string $ownerType, string $ownerExternalId, int $amountIdr, string $bankDestinationId): array
    {
        $feeSnapshot = WithdrawalFeePolicy::calculate($amountIdr);

        $bank = BankDestination::find($bankDestinationId);
        if (!$bank) {
            throw new HttpException(404, 'Rekening bank tujuan tidak ditemukan.');
        }

        if ($bank->owner_type !== $ownerType || $bank->owner_external_id !== $ownerExternalId) {
            throw new HttpException(403, 'Rekening bank bukan milik entitas penarik dana.');
        }

        if ($bank->verification_status !== 'VERIFIED') {
            throw new HttpException(422, 'Rekening bank tujuan belum diverifikasi oleh tim Finance Operations.');
        }

        $account = SPayAccount::where('owner_type', $ownerType)
            ->where('owner_external_id', $ownerExternalId)
            ->first();

        $available = $account ? (int) $account->available_idr : 0;
        if ($available < $amountIdr) {
            throw new HttpException(409, 'Saldo S-Pay tersedia tidak mencukupi untuk nominal pencairan ini.');
        }

        $transferFee = $feeSnapshot['transfer_fee_idr'];
        $netToBank = $feeSnapshot['net_to_bank_idr'];
        $withdrawalMode = (string) config('finance.withdrawal_mode', 'manual_admin');

        $quoteId = 'wdq-' . (string) Str::uuid();
        $quoteData = [
            'quote_id' => $quoteId,
            'owner_type' => $ownerType,
            'owner_external_id' => $ownerExternalId,
            'amount_idr' => $amountIdr,
            'requested_amount_idr' => $amountIdr,
            'transfer_fee_idr' => $transferFee,
            'net_to_bank_idr' => $netToBank,
            'fee_policy_snapshot' => $feeSnapshot,
            'min_withdrawal_idr' => $feeSnapshot['min_amount_idr'],
            'max_withdrawal_idr' => $feeSnapshot['max_amount_idr'],
            'tier_code' => $feeSnapshot['tier_code'],
            'tier_label' => $feeSnapshot['tier_label'],
            'bank_destination_id' => $bank->id,
            'bank' => [
                'bank_code' => $bank->bank_code,
                'account_last4' => $bank->account_last4,
                'account_holder_name_masked' => $bank->account_holder_name_masked,
            ],
            'withdrawal_mode' => $withdrawalMode,
            'expires_at' => now()->addMinutes(10)->toIso8601String(),
            'is_real_transfer' => $withdrawalMode === 'manual_admin',
            'warning' => 'Pastikan bank, nomor rekening, dan nama pemilik rekening sudah benar. Pencairan diverifikasi dan ditransfer manual oleh tim admin.',
        ];

        Cache::put("finance_quote_{$quoteId}", $quoteData, now()->addMinutes(10));

        return $quoteData;
    }

    /**
     * Executes withdrawal creation, atomically locking the requested funds.
     */
    public function createWithdrawal(
        string $actorUserId,
        string $ownerType,
        string $ownerExternalId,
        string $quoteId,
        string $bankDestinationId,
        ?string $stepUpReference = null,
        ?string $idempotencyKey = null
    ): WithdrawalRequest {
        $quote = Cache::get("finance_quote_{$quoteId}");
        if (!$quote) {
            throw new HttpException(410, 'Penawaran pencairan (quote) telah kedaluwarsa atau tidak valid.');
        }

        if ($quote['owner_type'] !== $ownerType || $quote['owner_external_id'] !== $ownerExternalId) {
            throw new HttpException(403, 'Konteks pemilik penarikan tidak cocok dengan quote.');
        }

        // FIX 03: Ensure bank destination has NOT changed from quote
        if ($bankDestinationId !== $quote['bank_destination_id']) {
            throw new HttpException(422, 'Rekening bank tujuan berbeda dengan kutipan penarikan (quote). Buat quote baru jika ingin mengubah rekening.');
        }

        // Verify that bank destination exists, belongs to owner, and is currently VERIFIED
        $bank = BankDestination::find($bankDestinationId);
        if (!$bank || $bank->verification_status !== 'VERIFIED') {
            throw new HttpException(422, 'Rekening bank tujuan tidak ditemukan atau belum berstatus VERIFIED.');
        }

        if ($bank->owner_type !== $ownerType || $bank->owner_external_id !== $ownerExternalId) {
            throw new HttpException(403, 'Rekening bank tujuan bukan milik entitas penarik dana.');
        }

        // Require valid security step-up confirmation proof before locking funds
        $stepUpReference = (string) $stepUpReference;
        if (empty($stepUpReference) || trim($stepUpReference) === '' || in_array(strtolower(trim($stepUpReference)), ['null', 'undefined', 'none', 'false'], true)) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan tambahan (step_up_reference) diperlukan.');
        }

        $idempotencyHash = hash('sha256', (string) ($idempotencyKey ?: $quoteId));

        return DB::transaction(function () use (
            $actorUserId,
            $ownerType,
            $ownerExternalId,
            $quote,
            $bankDestinationId,
            $stepUpReference,
            $idempotencyHash
        ) {
            /** @var SPayAccount $account */
            $account = SPayAccount::where('owner_type', $ownerType)
                ->where('owner_external_id', $ownerExternalId)
                ->lockForUpdate()
                ->first();

            if (!$account) {
                throw new HttpException(404, 'Akun S-Pay tidak ditemukan.');
            }

            // Idempotent check
            $existing = WithdrawalRequest::where('spay_account_id', $account->id)
                ->where('idempotency_key_hash', $idempotencyHash)
                ->first();

            if ($existing) {
                return $existing;
            }

            $amountIdr = (int) $quote['amount_idr'];

            // Cryptographic Step-Up Proof Verification (Parameter-bound, Anti-Replay, Expiration, Fail-Closed)
            // MUST succeed before any balance modification or locking!
            $this->verifyStepUpProof(
                stepUpReference: $stepUpReference,
                actorUserId: $actorUserId,
                ownerType: $ownerType,
                ownerExternalId: $ownerExternalId,
                spayAccountId: $account->id,
                amountIdr: $amountIdr,
                bankDestinationId: $bankDestinationId
            );

            if ($account->available_idr < $amountIdr) {
                throw new HttpException(409, 'Saldo S-Pay tersedia tidak mencukupi saat proses penguncian dana.');
            }

            // Lock funds
            $beforeAvailable = $account->available_idr;
            $account->available_idr -= $amountIdr;
            $afterAvailable = $account->available_idr;

            $beforeLocked = $account->withdrawal_locked_idr;
            $account->withdrawal_locked_idr += $amountIdr;
            $afterLocked = $account->withdrawal_locked_idr;

            $account->last_movement_at = now();
            $account->save();

            $withdrawalMode = (string) config('finance.withdrawal_mode', 'manual_admin');
            $isMock = $withdrawalMode === 'mock' && !app()->environment('production') && config('finance.mock_payout_enabled');

            $withdrawal = WithdrawalRequest::create([
                'spay_account_id' => $account->id,
                'bank_destination_id' => $bankDestinationId,
                'requested_by_user_id' => $actorUserId,
                'requested_amount_idr' => $amountIdr,
                'transfer_fee_idr' => (int) $quote['transfer_fee_idr'],
                'net_to_bank_idr' => (int) $quote['net_to_bank_idr'],
                'fee_policy_snapshot' => $quote['fee_policy_snapshot'] ?? WithdrawalFeePolicy::calculate($amountIdr),
                'status' => 'PENDING',
                'idempotency_key_hash' => $idempotencyHash,
                'provider' => $isMock ? 'MOCK' : 'MANUAL_ADMIN',
                'is_mock' => $isMock,
                'provider_reference' => ($isMock ? 'MOCK-WD-' : 'WD-') . strtoupper(Str::random(12)),
                'step_up_proof_reference' => $stepUpReference,
                'bank_snapshot_masked' => $quote['bank'],
                'initiated_at' => now(),
            ]);

            // Movement: WITHDRAWAL_LOCK
            SPayMovement::create([
                'spay_account_id' => $account->id,
                'movement_type' => 'WITHDRAWAL_LOCK',
                'direction' => 'LOCK',
                'amount_idr' => $amountIdr,
                'source_type' => 'WithdrawalRequest',
                'source_id' => $withdrawal->id,
                'available_before_idr' => $beforeAvailable,
                'available_after_idr' => $afterAvailable,
                'locked_before_idr' => $beforeLocked,
                'locked_after_idr' => $afterLocked,
                'created_at' => now(),
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $actorUserId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_REQUEST_LOCKED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $withdrawal->id,
                'result' => 'SUCCESS',
                'after_state' => ['requested_amount_idr' => $amountIdr],
            ]);

            return $withdrawal;
        });
    }

    /**
     * Manual Admin Payout Step 1: Approve a PENDING withdrawal request.
     * Note: APPROVED does NOT mean funds are transferred; balance remains locked.
     */
    public function approveWithdrawal(string $withdrawalId, string $adminUserId, ?string $notes = null): WithdrawalRequest
    {
        $withdrawal = DB::transaction(function () use ($withdrawalId, $adminUserId, $notes) {
            /** @var WithdrawalRequest|null $req */
            $req = WithdrawalRequest::where('id', $withdrawalId)->lockForUpdate()->first();
            if (!$req) {
                throw new HttpException(404, 'Permintaan pencairan dana tidak ditemukan.');
            }
            if ($req->status !== 'PENDING') {
                throw new HttpException(409, "Pengajuan tidak dapat disetujui dari status {$req->status} (harus PENDING).");
            }
            $before = ['status' => $req->status];
            $req->update([
                'status' => 'APPROVED',
                'approved_by_user_id' => $adminUserId,
                'approved_at' => now(),
                'admin_notes' => $notes ?: $req->admin_notes,
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $adminUserId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_APPROVED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $req->id,
                'result' => 'SUCCESS',
                'before_state' => $before,
                'after_state' => ['status' => 'APPROVED', 'notes' => $notes],
            ]);

            return $req->load(['spayAccount', 'bankDestination']);
        });

        $this->notifyWithdrawalStatus($withdrawal, 'APPROVED', 'Pengajuan Penarikan Disetujui', 'Pengajuan penarikan Anda telah disetujui dan menunggu proses transfer manual oleh admin.');

        return $withdrawal;
    }

    /**
     * Manual Admin Payout Step 2a: Reject a PENDING or APPROVED withdrawal request and unlock funds atomically.
     */
    public function rejectWithdrawal(string $withdrawalId, string $adminUserId, string $reason): WithdrawalRequest
    {
        $trimmedReason = trim($reason);
        if ($trimmedReason === '') {
            throw new HttpException(422, 'Alasan penolakan wajib diisi.');
        }

        $withdrawal = DB::transaction(function () use ($withdrawalId, $adminUserId, $trimmedReason) {
            /** @var WithdrawalRequest|null $req */
            $req = WithdrawalRequest::where('id', $withdrawalId)->lockForUpdate()->first();
            if (!$req) {
                throw new HttpException(404, 'Permintaan pencairan dana tidak ditemukan.');
            }
            if (!in_array($req->status, ['PENDING', 'APPROVED'], true)) {
                throw new HttpException(409, "Pengajuan tidak dapat ditolak dari status {$req->status}.");
            }

            /** @var SPayAccount $account */
            $account = SPayAccount::where('id', $req->spay_account_id)->lockForUpdate()->firstOrFail();
            if ($account->withdrawal_locked_idr < $req->requested_amount_idr) {
                throw new HttpException(409, 'Saldo terkunci tidak mencukupi untuk mengembalikan pengajuan ini. Wajib rekonsiliasi manual.');
            }

            $before = ['status' => $req->status];
            $beforeLocked = (int) $account->withdrawal_locked_idr;
            $beforeAvailable = (int) $account->available_idr;

            $account->withdrawal_locked_idr -= $req->requested_amount_idr;
            $account->available_idr += $req->requested_amount_idr;
            $account->last_movement_at = now();
            $account->save();

            $req->update([
                'status' => 'REJECTED',
                'rejected_by_user_id' => $adminUserId,
                'rejected_at' => now(),
                'rejection_reason' => $trimmedReason,
                'failure_code' => 'ADMIN_REJECTED',
            ]);

            SPayMovement::create([
                'spay_account_id' => $account->id,
                'movement_type' => 'WITHDRAWAL_UNLOCK',
                'direction' => 'UNLOCK',
                'amount_idr' => $req->requested_amount_idr,
                'source_type' => 'WithdrawalRequest',
                'source_id' => $req->id,
                'available_before_idr' => $beforeAvailable,
                'available_after_idr' => (int) $account->available_idr,
                'locked_before_idr' => $beforeLocked,
                'locked_after_idr' => (int) $account->withdrawal_locked_idr,
                'created_at' => now(),
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $adminUserId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_REJECTED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $req->id,
                'result' => 'SUCCESS',
                'before_state' => $before,
                'after_state' => ['status' => 'REJECTED', 'rejection_reason' => $trimmedReason],
            ]);

            return $req->load(['spayAccount', 'bankDestination']);
        });

        $this->notifyWithdrawalStatus($withdrawal, 'REJECTED', 'Pengajuan Penarikan Ditolak', "Pengajuan penarikan Anda ditolak ({$trimmedReason}). Dana dikembalikan penuh ke saldo S-Pay tersedia.");

        return $withdrawal;
    }

    /**
     * Manual Admin Payout Step 2b: Transition APPROVED request to PROCESSING before performing manual bank transfer.
     */
    public function startProcessingWithdrawal(string $withdrawalId, string $adminUserId, ?string $notes = null): WithdrawalRequest
    {
        $withdrawal = DB::transaction(function () use ($withdrawalId, $adminUserId, $notes) {
            /** @var WithdrawalRequest|null $req */
            $req = WithdrawalRequest::where('id', $withdrawalId)->lockForUpdate()->first();
            if (!$req) {
                throw new HttpException(404, 'Permintaan pencairan dana tidak ditemukan.');
            }
            if ($req->status !== 'APPROVED') {
                throw new HttpException(409, "Transfer hanya dapat dimulai dari status APPROVED (saat ini: {$req->status}).");
            }
            $before = ['status' => $req->status];
            $req->update([
                'status' => 'PROCESSING',
                'processing_by_user_id' => $adminUserId,
                'processing_at' => now(),
                'admin_notes' => $notes ?: $req->admin_notes,
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $adminUserId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_PROCESSING_STARTED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $req->id,
                'result' => 'SUCCESS',
                'before_state' => $before,
                'after_state' => ['status' => 'PROCESSING', 'notes' => $notes],
            ]);

            return $req->load(['spayAccount', 'bankDestination']);
        });

        $this->notifyWithdrawalStatus($withdrawal, 'PROCESSING', 'Transfer Sedang Diproses', 'Tim admin sedang memproses transfer manual penarikan dana ke rekening tujuan Anda.');

        return $withdrawal;
    }

    /**
     * Manual Admin Payout Step 3a: Confirm manual bank transfer SUCCEEDED with unique transfer reference & proof.
     */
    public function completeManualWithdrawal(
        string $withdrawalId,
        string $adminUserId,
        string $bankTransferReference,
        ?int $actualBankFeeIdr = null,
        ?array $proofMeta = null,
        ?string $notes = null
    ): WithdrawalRequest {
        $ref = trim($bankTransferReference);
        if ($ref === '') {
            throw new HttpException(422, 'Referensi transfer bank wajib diisi.');
        }

        $withdrawal = DB::transaction(function () use ($withdrawalId, $adminUserId, $ref, $actualBankFeeIdr, $proofMeta, $notes) {
            /** @var WithdrawalRequest|null $req */
            $req = WithdrawalRequest::where('id', $withdrawalId)->lockForUpdate()->first();
            if (!$req) {
                throw new HttpException(404, 'Permintaan pencairan dana tidak ditemukan.');
            }
            if ($req->status === 'SUCCEEDED') {
                throw new HttpException(409, 'Transfer ini sudah pernah dikonfirmasi berhasil (anti-double-confirmation).');
            }
            if ($req->status !== 'PROCESSING') {
                throw new HttpException(409, "Konfirmasi transfer berhasil hanya dapat dilakukan pada status PROCESSING (saat ini: {$req->status}).");
            }

            $duplicateRef = WithdrawalRequest::where('bank_transfer_reference', $ref)
                ->where('id', '!=', $req->id)
                ->exists();
            if ($duplicateRef) {
                throw new HttpException(409, 'Referensi transfer bank ini sudah digunakan pada transaksi pencairan lain.');
            }

            /** @var SPayAccount $account */
            $account = SPayAccount::where('id', $req->spay_account_id)->lockForUpdate()->firstOrFail();
            if ($account->withdrawal_locked_idr < $req->requested_amount_idr) {
                throw new HttpException(409, 'Saldo terkunci tidak mencukupi untuk menyelesaikan pencairan ini. Wajib rekonsiliasi manual.');
            }

            $before = ['status' => $req->status];
            $beforeLocked = (int) $account->withdrawal_locked_idr;
            $account->withdrawal_locked_idr -= $req->requested_amount_idr;
            $account->last_movement_at = now();
            $account->save();

            $req->update([
                'status' => 'SUCCEEDED',
                'is_mock' => false,
                'provider' => 'MANUAL_ADMIN',
                'bank_transfer_reference' => $ref,
                'transfer_proof_path' => $proofMeta['path'] ?? $req->transfer_proof_path,
                'transfer_proof_mime' => $proofMeta['mime'] ?? $req->transfer_proof_mime,
                'transfer_proof_original_name' => $proofMeta['original_name'] ?? $req->transfer_proof_original_name,
                'actual_bank_fee_idr' => $actualBankFeeIdr,
                'admin_notes' => $notes ?: $req->admin_notes,
                'completed_by_user_id' => $adminUserId,
                'completed_at' => now(),
            ]);

            SPayMovement::create([
                'spay_account_id' => $account->id,
                'movement_type' => 'WITHDRAWAL_SUCCEEDED',
                'direction' => 'DEBIT',
                'amount_idr' => $req->requested_amount_idr,
                'source_type' => 'WithdrawalRequest',
                'source_id' => $req->id,
                'available_before_idr' => (int) $account->available_idr,
                'available_after_idr' => (int) $account->available_idr,
                'locked_before_idr' => $beforeLocked,
                'locked_after_idr' => (int) $account->withdrawal_locked_idr,
                'created_at' => now(),
            ]);

            // Balanced Double-Entry Ledger Journal (separating admin withdrawal fee from actual bank fee & gateway fees):
            // DEBIT  SPAY_MERCHANT_PAYABLE / SPAY_CUSTOMER_REFUND_PAYABLE = requested_amount_idr
            // CREDIT BANK_DISBURSEMENT_CLEARING                           = net_to_bank_idr
            // CREDIT WITHDRAWAL_ADMIN_FEE_REVENUE                         = transfer_fee_idr
            $journal = LedgerJournal::create([
                'journal_type' => 'WITHDRAWAL_SETTLEMENT',
                'source_type' => 'WithdrawalRequest',
                'source_id' => $req->id,
                'withdrawal_request_id' => $req->id,
                'currency' => 'IDR',
                'posted_at' => now(),
                'description' => "Pencairan manual bank berhasil (ref: {$ref})",
            ]);

            $debitAccount = $account->owner_type === 'MERCHANT_ORGANIZATION'
                ? 'SPAY_MERCHANT_PAYABLE'
                : 'SPAY_CUSTOMER_REFUND_PAYABLE';

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => $debitAccount,
                'owner_type' => $account->owner_type,
                'owner_external_id' => $account->owner_external_id,
                'entry_side' => 'DEBIT',
                'amount_idr' => $req->requested_amount_idr,
            ]);

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => 'BANK_DISBURSEMENT_CLEARING',
                'entry_side' => 'CREDIT',
                'amount_idr' => $req->net_to_bank_idr,
            ]);

            if ($req->transfer_fee_idr > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'WITHDRAWAL_ADMIN_FEE_REVENUE',
                    'entry_side' => 'CREDIT',
                    'amount_idr' => $req->transfer_fee_idr,
                ]);
            }

            PayoutEvent::create([
                'withdrawal_request_id' => $req->id,
                'provider' => 'MANUAL_ADMIN',
                'provider_event_id' => 'MANUAL-' . hash('sha256', $ref),
                'event_type' => 'PAYOUT_SUCCEEDED',
                'reported_net_idr' => $req->net_to_bank_idr,
                'validation_result' => 'VALID',
                'payload' => [
                    'bank_transfer_reference' => $ref,
                    'actual_bank_fee_idr' => $actualBankFeeIdr,
                    'confirmed_by_user_id' => $adminUserId,
                ],
                'received_at' => now(),
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $adminUserId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_MANUAL_COMPLETED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $req->id,
                'result' => 'SUCCESS',
                'before_state' => $before,
                'after_state' => [
                    'status' => 'SUCCEEDED',
                    'bank_transfer_reference' => $ref,
                    'net_to_bank_idr' => $req->net_to_bank_idr,
                    'transfer_fee_idr' => $req->transfer_fee_idr,
                    'actual_bank_fee_idr' => $actualBankFeeIdr,
                    'has_proof' => !empty($proofMeta['path']),
                ],
            ]);

            return $req->load(['spayAccount', 'bankDestination']);
        });

        $this->notifyWithdrawalStatus($withdrawal, 'SUCCEEDED', 'Penarikan Dana Berhasil', 'Transfer dana penarikan Anda telah berhasil dikonfirmasi oleh admin.');

        return $withdrawal;
    }

    /**
     * Manual Admin Payout Step 3b: Mark a verified FAILED transfer and unlock balance atomically.
     */
    public function failManualWithdrawal(string $withdrawalId, string $adminUserId, string $reason, ?string $failureCode = null): WithdrawalRequest
    {
        $trimmedReason = trim($reason);
        if ($trimmedReason === '') {
            throw new HttpException(422, 'Alasan kegagalan transfer wajib diisi setelah verifikasi bank.');
        }

        $withdrawal = DB::transaction(function () use ($withdrawalId, $adminUserId, $trimmedReason, $failureCode) {
            /** @var WithdrawalRequest|null $req */
            $req = WithdrawalRequest::where('id', $withdrawalId)->lockForUpdate()->first();
            if (!$req) {
                throw new HttpException(404, 'Permintaan pencairan dana tidak ditemukan.');
            }
            if ($req->status !== 'PROCESSING') {
                throw new HttpException(409, "Penandaan gagal hanya dapat dilakukan dari status PROCESSING (saat ini: {$req->status}).");
            }

            /** @var SPayAccount $account */
            $account = SPayAccount::where('id', $req->spay_account_id)->lockForUpdate()->firstOrFail();
            if ($account->withdrawal_locked_idr < $req->requested_amount_idr) {
                throw new HttpException(409, 'Saldo terkunci tidak mencukupi untuk mengembalikan dana gagal. Wajib rekonsiliasi manual.');
            }

            $before = ['status' => $req->status];
            $beforeLocked = (int) $account->withdrawal_locked_idr;
            $beforeAvailable = (int) $account->available_idr;

            $account->withdrawal_locked_idr -= $req->requested_amount_idr;
            $account->available_idr += $req->requested_amount_idr;
            $account->last_movement_at = now();
            $account->save();

            $req->update([
                'status' => 'FAILED',
                'failure_code' => $failureCode ?: 'MANUAL_TRANSFER_FAILED',
                'failed_by_user_id' => $adminUserId,
                'failed_at' => now(),
                'failure_reason' => $trimmedReason,
            ]);

            SPayMovement::create([
                'spay_account_id' => $account->id,
                'movement_type' => 'WITHDRAWAL_UNLOCK',
                'direction' => 'UNLOCK',
                'amount_idr' => $req->requested_amount_idr,
                'source_type' => 'WithdrawalRequest',
                'source_id' => $req->id,
                'available_before_idr' => $beforeAvailable,
                'available_after_idr' => (int) $account->available_idr,
                'locked_before_idr' => $beforeLocked,
                'locked_after_idr' => (int) $account->withdrawal_locked_idr,
                'created_at' => now(),
            ]);

            PayoutEvent::create([
                'withdrawal_request_id' => $req->id,
                'provider' => 'MANUAL_ADMIN',
                'provider_event_id' => 'MANUAL-FAIL-' . $req->id . '-' . Str::random(8),
                'event_type' => 'PAYOUT_FAILED',
                'reported_net_idr' => 0,
                'validation_result' => 'VALID',
                'payload' => ['reason' => $trimmedReason, 'verified_by_user_id' => $adminUserId],
                'received_at' => now(),
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $adminUserId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_MANUAL_FAILED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $req->id,
                'result' => 'SUCCESS',
                'before_state' => $before,
                'after_state' => ['status' => 'FAILED', 'failure_reason' => $trimmedReason],
            ]);

            return $req->load(['spayAccount', 'bankDestination']);
        });

        $this->notifyWithdrawalStatus($withdrawal, 'FAILED', 'Transfer Penarikan Gagal', "Transfer penarikan gagal terverifikasi ({$trimmedReason}). Dana dikembalikan penuh ke saldo S-Pay tersedia.");

        return $withdrawal;
    }

    private function notifyWithdrawalStatus(WithdrawalRequest $withdrawal, string $status, string $title, string $summary): void
    {
        if (empty($withdrawal->requested_by_user_id)) {
            return;
        }
        $ownerType = $withdrawal->spayAccount?->owner_type;
        $recipientRole = match ($ownerType) {
            'MERCHANT_ORGANIZATION', 'MERCHANT' => 'MERCHANT',
            default => 'CUSTOMER',
        };
        $formattedNet = number_format((int) $withdrawal->net_to_bank_idr, 0, ',', '.');

        app(NotificationClient::class)->dispatchAfterCommit([
            'recipient_user_id' => (string) $withdrawal->requested_by_user_id,
            'recipient_role' => $recipientRole,
            'category' => 'PAYMENT',
            'event_type' => 'WITHDRAWAL_' . $status,
            'source_service' => 'finance-service',
            'dedup_key' => substr("06:withdrawal:{$withdrawal->id}:{$status}", 0, 160),
            'title' => $title,
            'summary' => $summary . " (Nominal bersih: Rp{$formattedNet}).",
            'target_route' => '/spay',
            'badge_label' => match ($status) {
                'SUCCEEDED' => 'Berhasil',
                'REJECTED' => 'Ditolak',
                'FAILED' => 'Gagal',
                'APPROVED' => 'Disetujui',
                default => 'Diproses',
            },
            'metadata' => [
                'withdrawal_id' => (string) $withdrawal->id,
                'status' => $status,
                'requested_amount_idr' => (int) $withdrawal->requested_amount_idr,
                'transfer_fee_idr' => (int) $withdrawal->transfer_fee_idr,
                'net_to_bank_idr' => (int) $withdrawal->net_to_bank_idr,
            ],
        ]);
    }

    /**
     * Simulates payout outcome (SUCCESS / FAILED) by mock payout provider (STRICTLY NON-PRODUCTION ONLY).
     */
    public function simulatePayoutOutcome(string $withdrawalId, string $outcome, string $providerEventId): WithdrawalRequest
    {
        if (app()->environment('production') || !config('finance.mock_payout_enabled')) {
            throw new HttpException(404, 'Simulator pencairan dana hanya tersedia pada environment development/testing.');
        }
        $outcome = strtoupper($outcome);
        if (!in_array($outcome, ['SUCCESS', 'FAILED'], true)) {
            throw new HttpException(422, 'Outcome simulator hanya boleh SUCCESS atau FAILED.');
        }

        $transitionedStatus = null;
        $ownerType = null;

        $withdrawal = DB::transaction(function () use ($withdrawalId, $outcome, $providerEventId, &$transitionedStatus, &$ownerType) {
            /** @var WithdrawalRequest|null $req */
            $req = WithdrawalRequest::where('id', $withdrawalId)->lockForUpdate()->first();
            if (!$req) {
                throw new HttpException(404, 'Permintaan pencairan dana tidak ditemukan.');
            }

            // Idempotent event check
            $existingEvent = PayoutEvent::where('provider', 'MOCK')
                ->where('provider_event_id', $providerEventId)
                ->first();

            if ($existingEvent) {
                return $req;
            }

            if ($req->status === 'SUCCEEDED' || $req->status === 'FAILED') {
                return $req;
            }

            /** @var SPayAccount $account */
            $account = SPayAccount::where('id', $req->spay_account_id)->lockForUpdate()->first();
            $ownerType = $account?->owner_type;

            if ($outcome === 'SUCCESS') {
                $req->update([
                    'status' => 'SUCCEEDED',
                    'completed_at' => now(),
                ]);
                $transitionedStatus = 'SUCCEEDED';

                // Consume locked amount
                $beforeLocked = $account->withdrawal_locked_idr;
                $account->withdrawal_locked_idr -= $req->requested_amount_idr;
                $afterLocked = $account->withdrawal_locked_idr;
                $account->last_movement_at = now();
                $account->save();

                SPayMovement::create([
                    'spay_account_id' => $account->id,
                    'movement_type' => 'WITHDRAWAL_SUCCEEDED',
                    'direction' => 'DEBIT',
                    'amount_idr' => $req->requested_amount_idr,
                    'source_type' => 'WithdrawalRequest',
                    'source_id' => $req->id,
                    'available_before_idr' => $account->available_idr,
                    'available_after_idr' => $account->available_idr,
                    'locked_before_idr' => $beforeLocked,
                    'locked_after_idr' => $afterLocked,
                    'created_at' => now(),
                ]);

                // Balanced Ledger Journal:
                // Debit: SPAY_MERCHANT_PAYABLE or SPAY_CUSTOMER_REFUND_PAYABLE = requested_amount_idr
                // Credit: MOCK_PROVIDER_CLEARING = net_to_bank_idr
                // Credit: MOCK_PAYOUT_FEE_CLEARING = transfer_fee_idr
                $journal = LedgerJournal::create([
                    'journal_type' => 'WITHDRAWAL_SETTLEMENT',
                    'source_type' => 'WithdrawalRequest',
                    'source_id' => $req->id,
                    'withdrawal_request_id' => $req->id,
                    'currency' => 'IDR',
                    'posted_at' => now(),
                    'description' => 'Pencairan dana ke bank berhasil diselesaikan',
                ]);

                $debitAccount = $account->owner_type === 'MERCHANT_ORGANIZATION'
                    ? 'SPAY_MERCHANT_PAYABLE'
                    : 'SPAY_CUSTOMER_REFUND_PAYABLE';

                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => $debitAccount,
                    'owner_type' => $account->owner_type,
                    'owner_external_id' => $account->owner_external_id,
                    'entry_side' => 'DEBIT',
                    'amount_idr' => $req->requested_amount_idr,
                ]);

                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'MOCK_PROVIDER_CLEARING',
                    'entry_side' => 'CREDIT',
                    'amount_idr' => $req->net_to_bank_idr,
                ]);

                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'MOCK_PAYOUT_FEE_CLEARING',
                    'entry_side' => 'CREDIT',
                    'amount_idr' => $req->transfer_fee_idr,
                ]);
            } else {
                // Confirmed failure: release locked back to available
                $req->update([
                    'status' => 'FAILED',
                    'failure_code' => 'MOCK_TRANSFER_REJECTED',
                ]);
                $transitionedStatus = 'FAILED';

                $beforeLocked = $account->withdrawal_locked_idr;
                $account->withdrawal_locked_idr -= $req->requested_amount_idr;
                $afterLocked = $account->withdrawal_locked_idr;

                $beforeAvailable = $account->available_idr;
                $account->available_idr += $req->requested_amount_idr;
                $afterAvailable = $account->available_idr;

                $account->last_movement_at = now();
                $account->save();

                SPayMovement::create([
                    'spay_account_id' => $account->id,
                    'movement_type' => 'WITHDRAWAL_UNLOCK',
                    'direction' => 'UNLOCK',
                    'amount_idr' => $req->requested_amount_idr,
                    'source_type' => 'WithdrawalRequest',
                    'source_id' => $req->id,
                    'available_before_idr' => $beforeAvailable,
                    'available_after_idr' => $afterAvailable,
                    'locked_before_idr' => $beforeLocked,
                    'locked_after_idr' => $afterLocked,
                    'created_at' => now(),
                ]);
            }

            PayoutEvent::create([
                'withdrawal_request_id' => $req->id,
                'provider' => 'MOCK',
                'provider_event_id' => $providerEventId,
                'event_type' => 'PAYOUT_' . $outcome,
                'reported_net_idr' => $req->net_to_bank_idr,
                'validation_result' => 'VALID',
                'payload' => ['outcome' => $outcome],
                'received_at' => now(),
            ]);

            FinanceAuditLog::create([
                'actor_service' => 'finance-service',
                'action' => 'PAYOUT_SIMULATED_' . $outcome,
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $req->id,
                'result' => 'SUCCESS',
                'after_state' => ['status' => $req->status],
            ]);

            return $req;
        });

        if ($transitionedStatus !== null && !empty($withdrawal->requested_by_user_id)) {
            $formattedAmount = number_format((int) $withdrawal->requested_amount_idr, 0, ',', '.');
            $isSuccess = $transitionedStatus === 'SUCCEEDED';
            $recipientRole = match ($ownerType) {
                'WORKER_TECHNICIAN', 'TECHNICIAN', 'SERVICE_PROVIDER' => 'WORKER_TECHNICIAN',
                'MERCHANT_ORGANIZATION', 'MERCHANT' => 'MERCHANT',
                default => 'CUSTOMER',
            };

            app(NotificationClient::class)->dispatchAfterCommit([
                'recipient_user_id' => (string) $withdrawal->requested_by_user_id,
                'recipient_role' => $recipientRole,
                'category' => 'PAYMENT',
                'event_type' => 'WITHDRAWAL_' . $transitionedStatus,
                'source_service' => 'finance-service',
                'dedup_key' => substr("06:withdrawal:{$withdrawal->id}:{$transitionedStatus}", 0, 160),
                'title' => $isSuccess ? 'Penarikan Dana Berhasil' : 'Penarikan Dana Gagal',
                'summary' => $isSuccess
                    ? "Penarikan dana sebesar Rp{$formattedAmount} telah berhasil ditransfer ke rekening tujuan."
                    : "Penarikan dana sebesar Rp{$formattedAmount} gagal diproses dan dana dikembalikan ke saldo S-Pay Anda.",
                'target_route' => '/spay',
                'badge_label' => $isSuccess ? 'Berhasil' : 'Gagal',
                'metadata' => [
                    'withdrawal_id' => (string) $withdrawal->id,
                    'amount_idr' => (int) $withdrawal->requested_amount_idr,
                    'status' => $transitionedStatus,
                ],
            ]);
        }

        return $withdrawal;
    }

    /**
     * Verifies cryptographic step-up authorization proof.
     */
    public function verifyStepUpProof(
        string $stepUpReference,
        string $actorUserId,
        string $ownerType,
        string $ownerExternalId,
        string $spayAccountId,
        int $amountIdr,
        string $bankDestinationId
    ): void {
        if (empty($stepUpReference) || trim($stepUpReference) === '' || in_array(strtolower(trim($stepUpReference)), ['null', 'undefined', 'none', 'false'], true)) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan tambahan (step_up_reference) diperlukan.');
        }

        // Strictly disable demo bypass in production!
        if ($stepUpReference === 'DEMO_STEP_UP_VERIFIED') {
            if (!app()->environment('production') && (app()->environment('testing') || config('finance.mock_payout_enabled'))) {
                return;
            }
            throw new HttpException(422, 'Verifikasi keamanan demo tidak diizinkan pada environment production.');
        }

        $secret = config('finance.step_up_secret');
        if (empty($secret)) {
            // If Identity contract / secret is not configured, fail-closed safely
            throw new HttpException(503, 'PENDING_IDENTITY_DEPENDENCY: Step-up verification provider is not configured or pending Modul 01 contract.');
        }

        // Expected format: stp_<base64url_payload>.<signature>
        if (!str_starts_with($stepUpReference, 'stp_') || !str_contains($stepUpReference, '.')) {
            throw new HttpException(422, 'Format bukti konfirmasi keamanan tidak sah.');
        }

        $rawToken = substr($stepUpReference, 4);
        $parts = explode('.', $rawToken, 2);
        if (count($parts) !== 2) {
            throw new HttpException(422, 'Struktur bukti konfirmasi keamanan tidak valid.');
        }

        [$payloadB64, $signature] = $parts;

        // Verify cryptographic signature (HMAC-SHA256)
        $expectedSignature = hash_hmac('sha256', $payloadB64, (string) $secret);
        if (!hash_equals($expectedSignature, $signature)) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan palsu atau tanda tangan digital tidak sah.');
        }

        $jsonStr = base64_decode(strtr($payloadB64, '-_', '+/'), true);
        if ($jsonStr === false) {
            throw new HttpException(422, 'Payload bukti konfirmasi keamanan tidak dapat di-decode.');
        }

        $payload = json_decode($jsonStr, true);
        if (!is_array($payload)) {
            throw new HttpException(422, 'Payload bukti konfirmasi keamanan rusak.');
        }

        // 1. Purpose check
        if (($payload['purpose'] ?? '') !== 'WITHDRAWAL') {
            throw new HttpException(422, 'Tujuan bukti keamanan tidak sesuai (harus WITHDRAWAL).');
        }

        // 2. Additional authentication verification (proof of OTP/PIN/Biometric from Identity Service)
        $authMethod = $payload['auth_method'] ?? null;
        if (!in_array($authMethod, ['OTP', 'PIN', 'BIOMETRIC'], true)) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan tidak menyertakan bukti autentikasi tambahan yang sah dari Identity Service.');
        }

        $challengeId = $payload['challenge_id'] ?? $payload['assertion_id'] ?? null;
        if (empty($challengeId) || trim((string) $challengeId) === '') {
            throw new HttpException(422, 'Bukti konfirmasi keamanan tidak menyertakan identifikasi tantangan autentikasi dari Identity Service.');
        }

        // 3. Identity service timeout / connectivity check
        if (config('finance.identity_step_up_timeout_simulate') || config('services.identity.simulate_timeout')) {
            throw new HttpException(503, 'Verifikasi layanan Identity gagal atau timeout, pencairan dana tidak dapat dilanjutkan demi keamanan.');
        }

        // 4. Expiration check
        $expiresAt = (int) ($payload['expires_at'] ?? 0);
        if ($expiresAt <= now()->timestamp) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan telah kedaluwarsa.');
        }

        // 5. User binding check
        if (($payload['user_id'] ?? '') !== $actorUserId) {
            throw new HttpException(403, 'Bukti konfirmasi keamanan bukan milik pengguna yang sedang login.');
        }

        // 6. Organization binding check
        if ($ownerType === 'MERCHANT_ORGANIZATION') {
            if (($payload['organization_id'] ?? '') !== $ownerExternalId) {
                throw new HttpException(403, 'Bukti konfirmasi keamanan tidak terikat pada organisasi penarik dana.');
            }
        }

        // 7. S-Pay Account binding check
        if (($payload['spay_account_id'] ?? '') !== $spayAccountId) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan tidak terikat pada akun S-Pay yang dimaksud.');
        }

        // 8. Amount binding check
        if ((int) ($payload['amount_idr'] ?? 0) !== $amountIdr) {
            throw new HttpException(422, "Nominal penarikan (Rp{$amountIdr}) tidak cocok dengan bukti konfirmasi keamanan.");
        }

        // 9. Bank destination binding check
        if (($payload['bank_destination_id'] ?? '') !== $bankDestinationId) {
            throw new HttpException(422, 'Rekening bank tujuan tidak cocok dengan bukti konfirmasi keamanan.');
        }

        // 10. Anti-replay check: ensure token has not been used in an existing withdrawal
        $alreadyUsed = WithdrawalRequest::where('step_up_proof_reference', $stepUpReference)->exists();
        if ($alreadyUsed) {
            throw new HttpException(422, 'Bukti konfirmasi keamanan telah digunakan sebelumnya (anti-replay).');
        }
    }

    /**
     * Generates a signed cryptographic step-up proof token.
     */
    public static function generateStepUpProof(array $params, ?string $secret = null): string
    {
        $secret = $secret ?: config('finance.step_up_secret');
        if (empty($secret)) {
            throw new \RuntimeException('STEP_UP_SECRET is not configured');
        }

        $params['auth_method'] = $params['auth_method'] ?? 'OTP';
        $params['challenge_id'] = $params['challenge_id'] ?? ('chl-' . bin2hex(random_bytes(6)));
        $params['authenticated_at'] = $params['authenticated_at'] ?? now()->timestamp;
        unset($params['nonce']);

        $payloadJson = json_encode($params, JSON_UNESCAPED_SLASHES);
        $payloadB64 = rtrim(strtr(base64_encode($payloadJson), '+/', '-_'), '=');
        $sig = hash_hmac('sha256', $payloadB64, (string) $secret);

        return 'stp_' . $payloadB64 . '.' . $sig;
    }
}
