<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Infrastructure\Identity\FakeIdentityServiceClient;
use App\Models\ServiceOrder;
use App\Services\ProviderDispatchService;
use App\Support\AuthenticatedActor;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class ProviderDispatchAvailabilityTest extends TestCase
{
    private function order(): ServiceOrder
    {
        return ServiceOrder::forceCreate([
            'id' => '01J00000000000000000000001',
            'order_no' => 'TEST-DISPATCH-01',
            'customer_id' => 'CUSTOMER-01',
            'provider_org_id' => 'ORG-001',
            'service_offering_id' => 'OFFER-01',
            'service_snapshot' => [],
            'recipient_snapshot' => [],
            'address_snapshot' => [],
            'complaint_text' => 'Test',
            'status' => 'PAID_WAITING_DISPATCH',
            'provider_decision_status' => 'ACCEPTED',
            'version' => 1,
        ]);
    }

    public function test_unavailable_worker_is_rejected(): void
    {
        $order = $this->order();
        $service = new ProviderDispatchService(new FakeIdentityServiceClient(['availability' => 'UNAVAILABLE']));
        try {
            $service->assignWorker(new AuthenticatedActor('PROV-01', 'PROVIDER', 'ORG-001'), $order->id, 'W-001');
            $this->fail('Unavailable worker must be rejected.');
        } catch (HttpException $exception) {
            $this->assertSame(422, $exception->getStatusCode());
            $this->assertStringContainsString('Istirahat', $exception->getMessage());
        }
    }

    public function test_available_worker_passes_availability_guard(): void
    {
        $order = $this->order();
        $service = new ProviderDispatchService(new FakeIdentityServiceClient(['availability' => 'AVAILABLE']));
        try {
            $service->assignWorker(new AuthenticatedActor('PROV-01', 'PROVIDER', 'ORG-001'), $order->id, 'W-001');
            $this->fail('A booking is required.');
        } catch (HttpException $exception) {
            $this->assertSame(500, $exception->getStatusCode());
            $this->assertStringContainsString('Jadwal reservasi', $exception->getMessage());
        }
    }

    public function test_missing_availability_fails_closed(): void
    {
        $order = $this->order();
        $client = new class extends FakeIdentityServiceClient {
            public function verifyWorkerEligibility(string $workerId, string $providerOrgId): array
            {
                return ['is_active' => true, 'is_member' => true];
            }
        };
        try {
            (new ProviderDispatchService($client))->assignWorker(
                new AuthenticatedActor('PROV-01', 'PROVIDER', 'ORG-001'), $order->id, 'W-001'
            );
            $this->fail('Missing availability must be rejected.');
        } catch (HttpException $exception) {
            $this->assertSame(422, $exception->getStatusCode());
        }
    }
}
