<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

interface PaymentGatewayInterface
{
    public function driver(): string;

    public function providerName(): string;

    public function isEnabled(): bool;

    public function getSafeStatusSummary(): array;

    public function probeConnection(): array;
}
