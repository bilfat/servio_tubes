<?php
declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Category;
use App\Models\CategoryMaster;
use App\Models\Subcategory;
use Illuminate\Database\Seeder;

class CatalogReferenceSeeder extends Seeder
{
    public function run(): void
    {
        $file = dirname(base_path(), 2).'/reference/servio-catalog.json';
        $catalog = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
        foreach ($catalog['categories'] as $item) {
            $master = CategoryMaster::where('code', $item['master'])->firstOrFail();
            $category = Category::firstOrCreate(['id' => $item['id']], [
                'master_id' => $master->id, 'name' => $item['name'],
                'normalized_name' => mb_strtolower(trim($item['name'])), 'status' => 'ACTIVE', 'lock_version' => 1,
            ]);
            foreach ($item['subcategories'] as $sub) {
                Subcategory::firstOrCreate(['id' => $sub['id']], [
                    'category_id' => $category->id, 'name' => $sub['name'],
                    'normalized_name' => mb_strtolower(trim($sub['name'])), 'status' => 'ACTIVE', 'lock_version' => 1,
                ]);
            }
        }
    }
}
