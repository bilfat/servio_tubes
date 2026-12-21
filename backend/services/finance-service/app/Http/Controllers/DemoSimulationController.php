<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Withdrawals\WithdrawalService;
use App\Http\Requests\SimulateWithdrawalRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class DemoSimulationController extends Controller
{
    public function __construct(
        private readonly WithdrawalService $withdrawalService,
    ) {}

    public function simulateWithdrawal(SimulateWithdrawalRequest $request, string $withdrawalId): JsonResponse
    {
        $data = $request->validated();

        $withdrawal = $this->withdrawalService->simulatePayoutOutcome(
            withdrawalId: $withdrawalId,
            outcome: $data['outcome'],
            providerEventId: $data['provider_event_id']
        );

        return ApiResponse::success([
            'withdrawal_id' => $withdrawal->id,
            'status' => $withdrawal->status,
            'requested_amount_idr' => $withdrawal->requested_amount_idr,
            'net_to_bank_idr' => $withdrawal->net_to_bank_idr,
            'completed_at' => $withdrawal->completed_at?->toIso8601String(),
            'failure_code' => $withdrawal->failure_code,
            'is_real_transfer' => false,
            'mode' => 'MOCK',
        ], 'Simulasi pencairan dana (payout) berhasil diproses.');
    }
}
