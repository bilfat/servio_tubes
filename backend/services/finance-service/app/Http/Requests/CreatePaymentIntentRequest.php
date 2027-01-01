<?php

declare(strict_types=1);

namespace App\Http\Requests;

class CreatePaymentIntentRequest extends BaseFinanceRequest
{
    public function rules(): array
    {
        return [
            'method' => [
                'required',
                'string',
                'in:FLUXPAY,FLUXPAY_CHECKOUT,HOSTED_CHECKOUT,DOKU,DOKU_CHECKOUT,QRIS,VA,VA_BCA,VA_BNI,VA_BRI,VA_MANDIRI,VA_PERMATA,EWALLET,EMONEY,CREDIT_CARD,MOCK_QRIS,MOCK_VA,MOCK_VA_BCA,MOCK_VA_BRI,MOCK_VA_BNI,MOCK_VA_MANDIRI,MOCK_VA_PERMATA',
            ],
            'quote_payload_hash' => ['required', 'string', 'size:64'],
            'order_quote_revision' => ['nullable', 'integer', 'min:1'],
            'force_refresh' => ['nullable', 'boolean'],
            'source' => ['nullable', 'string', 'in:web,mobile'],
            'callback_url' => ['nullable', 'url', 'max:500'],
        ];
    }
}
