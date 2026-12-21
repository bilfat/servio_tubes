<?php
declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class DomainPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        $kycReview = Permission::where('code', 'identity.kyc.review')->firstOrFail();
        Role::where('code', 'ADMIN_OPERATIONS')->firstOrFail()->permissions()->detach($kycReview->id);
        Role::where('code', 'CEO_PRODUCT_OWNER')->firstOrFail()->permissions()->syncWithoutDetaching([$kycReview->id]);
        $categoryPublic = ['category.taxonomy.read_active'];
        $categoryOwn = ['category.request.submit', 'category.request.read_own'];
        $categoryAdmin = ['category.taxonomy.create', 'category.taxonomy.update',
            'category.taxonomy.change_status', 'category.taxonomy.hard_delete', 'category.request.review'];
        $categoryGovernance = ['category.taxonomy.read_inactive', 'category.request.read_all', 'category.audit.read'];
        $productPublic = [];
        $productOwn = ['product.own.read', 'product.own.create', 'product.own.update', 'product.own.status',
            'product.own.delete', 'product.variant.manage', 'product.media.manage', 'product.audit.read'];
        $productGovernance = ['product.governance.read', 'product.audit.read'];
        $servicePublic = ['service.catalog.read_public'];
        $serviceOwn = ['service.offering.read_own', 'service.offering.create', 'service.offering.update_own',
            'service.offering.publish_own', 'service.offering.archive_own', 'service.definition_request.submit',
            'service.definition_request.read_own', 'service.worker_capability.manage_own_org',
            'service.definition.read_active', 'service.capability.read_active', 'service.audit.read'];
        $serviceAdmin = ['service.definition.manage', 'service.capability.manage', 'service.definition_request.review'];
        $serviceGovernance = ['service.offering.read_all', 'service.definition.read_all',
            'service.capability.read_all', 'service.definition_request.read_all', 'service.definition.read_active',
            'service.capability.read_active', 'service.audit.read'];

        $grants = [
            'CUSTOMER' => [],
            'WORKER_TECHNICIAN' => [],
            'CUSTOMER_SUPPORT' => [],
            'FINANCE_PAYMENT_OPS' => [],
            'SUPPLIER' => $categoryOwn,
            'MERCHANT' => array_merge($categoryOwn, $productOwn),
            'SERVICE_PROVIDER' => array_merge($categoryOwn, $serviceOwn),
            'ADMIN_OPERATIONS' => array_merge($categoryAdmin, $categoryGovernance, $productGovernance, $serviceAdmin, $serviceGovernance),
            'CEO_PRODUCT_OWNER' => array_merge($categoryGovernance, $productGovernance, $serviceGovernance),
        ];
        foreach ($grants as $roleCode => $permissions) {
            $role = Role::where('code', $roleCode)->firstOrFail();
            $ids = [];
            foreach (array_unique(array_merge($categoryPublic, $productPublic, $servicePublic, $permissions)) as $code) {
                $parts = explode('.', $code);
                $permission = Permission::updateOrCreate(['code' => $code], [
                    'resource' => $parts[1], 'action' => end($parts),
                    'scope_type' => str_contains($code, '_own') || str_contains($code, '.own.') ? 'ORGANIZATION' : 'GLOBAL',
                    'owner_service' => $parts[0].'-service', 'is_active' => true,
                ]);
                $ids[] = $permission->id;
            }
            $role->permissions()->syncWithoutDetaching($ids);
        }
    }
}
