<?php

declare(strict_types=1);

namespace App\Domain\Finance\Withdrawals;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Single source of truth for Servio S-Pay withdrawal limits and tiered admin fees.
 * Fee is charged per withdrawal request and deducted from requested gross amount.
 */
final class WithdrawalFeePolicy
{
    public static function minAmountIdr(): int
    {
        return max(1, (int) config('finance.min_withdrawal_idr', 20000));
    }

    public static function maxAmountIdr(): int
    {
        return max(self::minAmountIdr(), (int) config('finance.max_withdrawal_idr', 20000000));
    }

    public static function policyVersion(): string
    {
        return (string) config('finance.withdrawal_fee_policy_version', 'WD-FEE-2027-01');
    }

    /**
     * @return array<int, array{code:string,label:string,min_amount_idr:int,max_amount_idr:int,fee_idr:int}>
     */
    public static function tiers(): array
    {
        $configured = config('finance.withdrawal_fee_tiers');
        if (is_array($configured) && count($configured) > 0) {
            return array_values(array_map(static fn (array $t): array => [
                'code' => (string) ($t['code'] ?? 'TIER'),
                'label' => (string) ($t['label'] ?? ''),
                'min_amount_idr' => (int) ($t['min_amount_idr'] ?? 0),
                'max_amount_idr' => (int) ($t['max_amount_idr'] ?? 0),
                'fee_idr' => (int) ($t['fee_idr'] ?? 0),
            ], $configured));
        }

        return [
            [
                'code' => 'TIER_1',
                'label' => 'Rp20.000 - Rp5.000.000',
                'min_amount_idr' => 20000,
                'max_amount_idr' => 5000000,
                'fee_idr' => 8000,
            ],
            [
                'code' => 'TIER_2',
                'label' => 'Rp5.000.001 - Rp20.000.000',
                'min_amount_idr' => 5000001,
                'max_amount_idr' => 20000000,
                'fee_idr' => 11000,
            ],
        ];
    }

    /**
     * Validates withdrawal amount and returns the matching fee snapshot.
     *
     * @return array{
     *   policy_version:string,
     *   tier_code:string,
     *   tier_label:string,
     *   min_amount_idr:int,
     *   max_amount_idr:int,
     *   requested_amount_idr:int,
     *   transfer_fee_idr:int,
     *   net_to_bank_idr:int,
     *   fee_type:string
     * }
     */
    public static function calculate(int $amountIdr): array
    {
        $min = self::minAmountIdr();
        $max = self::maxAmountIdr();

        if ($amountIdr < $min) {
            throw new HttpException(422, 'Saldo Anda belum memenuhi minimum penarikan Rp' . number_format($min, 0, ',', '.') . '.');
        }

        if ($amountIdr > $max) {
            throw new HttpException(422, 'Maksimum penarikan adalah Rp' . number_format($max, 0, ',', '.') . ' per pengajuan.');
        }

        $matchedTier = null;
        foreach (self::tiers() as $tier) {
            if ($amountIdr >= $tier['min_amount_idr'] && $amountIdr <= $tier['max_amount_idr']) {
                $matchedTier = $tier;
                break;
            }
        }

        if ($matchedTier === null) {
            throw new HttpException(422, 'Nominal penarikan tidak masuk ke dalam rentang kebijakan biaya yang aktif.');
        }

        $feeIdr = (int) $matchedTier['fee_idr'];
        $netToBank = $amountIdr - $feeIdr;
        if ($netToBank <= 0) {
            throw new HttpException(422, 'Nominal pencairan bersih setelah biaya administrasi harus lebih besar dari Rp0.');
        }

        return [
            'policy_version' => self::policyVersion(),
            'tier_code' => $matchedTier['code'],
            'tier_label' => $matchedTier['label'],
            'min_amount_idr' => $min,
            'max_amount_idr' => $max,
            'requested_amount_idr' => $amountIdr,
            'transfer_fee_idr' => $feeIdr,
            'net_to_bank_idr' => $netToBank,
            'fee_type' => 'ADMIN_WITHDRAWAL_FEE',
        ];
    }

    /**
     * Public API payload describing limits and fee tiers (for Web & Mobile UI).
     */
    public static function toPublicArray(): array
    {
        return [
            'policy_version' => self::policyVersion(),
            'min_withdrawal_idr' => self::minAmountIdr(),
            'max_withdrawal_idr' => self::maxAmountIdr(),
            'withdrawal_mode' => (string) config('finance.withdrawal_mode', 'manual_admin'),
            'fee_deduction' => 'FROM_REQUESTED_AMOUNT',
            'tiers' => self::tiers(),
            'notes' => 'Biaya administrasi dipotong dari nominal penarikan dan bukan pajak maupun biaya payment gateway.',
        ];
    }
}
