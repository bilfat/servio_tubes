<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Domain\Finance\Withdrawals\WithdrawalFeePolicy;

class WithdrawalQuoteRequest extends BaseFinanceRequest
{
    public function rules(): array
    {
        $min = WithdrawalFeePolicy::minAmountIdr();
        $max = WithdrawalFeePolicy::maxAmountIdr();

        return [
            'owner_type' => ['required', 'string', 'in:CUSTOMER,MERCHANT_ORGANIZATION'],
            'owner_id' => ['nullable', 'string', 'max:64'],
            'amount_idr' => ['required', 'integer', "min:{$min}", "max:{$max}"],
            'bank_destination_id' => ['required', 'string', 'size:26'],
        ];
    }

    public function messages(): array
    {
        $minFmt = number_format(WithdrawalFeePolicy::minAmountIdr(), 0, ',', '.');
        $maxFmt = number_format(WithdrawalFeePolicy::maxAmountIdr(), 0, ',', '.');

        return [
            'amount_idr.min' => "Saldo Anda belum memenuhi minimum penarikan Rp{$minFmt}.",
            'amount_idr.max' => "Maksimum penarikan adalah Rp{$maxFmt} per pengajuan.",
        ];
    }
}
