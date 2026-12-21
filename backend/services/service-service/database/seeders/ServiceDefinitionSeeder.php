<?php
declare(strict_types=1);

namespace Database\Seeders;

use App\Models\ServiceDefinition;
use Illuminate\Database\Seeder;

class ServiceDefinitionSeeder extends Seeder
{
    public function run(): void
    {
        $file = dirname(base_path(), 2).'/reference/servio-catalog.json';
        $catalog = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
        foreach ($catalog['definitions'] as $definition) {
            $record = ServiceDefinition::firstOrCreate(['code' => $definition['code']], [
                'id' => $definition['id'], 'name' => $definition['name'],
                'normalized_name' => mb_strtolower(trim($definition['name'])),
                'category_id' => $definition['category_id'], 'subcategory_id' => $definition['subcategory_id'],
                'description' => $definition['description'], 'status' => 'ACTIVE',
                'created_by_user_id' => '00000000-0000-0000-0000-000000000000', 'lock_version' => 1,
            ]);
            // Repair references created by the earlier development seeder only.
            if ($record->created_by_user_id === '00000000-0000-0000-0000-000000000000') {
                $record->update(['category_id' => $definition['category_id'], 'subcategory_id' => $definition['subcategory_id']]);
            }
        }
    }
}
