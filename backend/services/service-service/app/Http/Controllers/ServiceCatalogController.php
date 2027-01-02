<?php

namespace App\Http\Controllers;

use App\Infrastructure\CityRegistry\CityRegistryClient;
use App\Infrastructure\Identity\IdentityServiceClient;
use App\Models\Capability;
use App\Models\ServiceDefinition;
use App\Models\ServiceOffering;
use App\Models\ServiceOfferingMedia;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use App\Support\PersistentMediaStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ServiceCatalogController extends Controller
{
    public function __construct(
        protected IdentityServiceClient $identityClient
    ) {}

    /**
     * Resolve the provider profile from the unified schema.
     */
    private function resolveOrganizationProfile(string $orgId): array
    {
        try {
            $row = \App\Support\UnifiedTables::table('identity', 'organization_profiles')
                ->where('organization_id', $orgId)
                ->first();
            if ($row) {
                $addr = is_array($row->address_json ?? null)
                    ? $row->address_json
                    : (json_decode($row->address_json ?? '{}', true) ?: []);
                if (is_string($addr)) {
                    $addr = json_decode($addr, true) ?: [];
                }
                $nestedAddr = is_array($addr['address_json'] ?? null)
                    ? $addr['address_json']
                    : (is_string($addr['address_json'] ?? null)
                        ? (json_decode($addr['address_json'], true) ?: [])
                        : []);
                $name = $row->display_name ?: $row->legal_name ?: 'Mitra Resmi SERVIO';

                $rawLat = $addr['latitude'] ?? $addr['lat'] ?? $nestedAddr['latitude'] ?? $nestedAddr['lat'] ?? null;
                $rawLng = $addr['longitude'] ?? $addr['lng'] ?? $nestedAddr['longitude'] ?? $nestedAddr['lng'] ?? null;
                $lat = is_numeric($rawLat) && (float) $rawLat != 0.0 ? (float) $rawLat : -6.2361;
                $lng = is_numeric($rawLng) && (float) $rawLng != 0.0 ? (float) $rawLng : 106.8522;

                $cityVal = $addr['city_name']
                    ?? $addr['city']
                    ?? $addr['regency_name']
                    ?? $addr['regency']
                    ?? $addr['kota']
                    ?? $nestedAddr['city_name']
                    ?? $nestedAddr['city']
                    ?? $nestedAddr['regency']
                    ?? null;
                $cityClean = is_string($cityVal) && trim($cityVal) !== '' ? trim($cityVal) : 'KOTA JAKARTA TIMUR';

                $streetVal = $addr['street_address']
                    ?? $addr['address']
                    ?? $nestedAddr['street_address']
                    ?? $nestedAddr['address']
                    ?? null;
                $postalVal = $addr['postal_code']
                    ?? $addr['postalCode']
                    ?? $nestedAddr['postal_code']
                    ?? $nestedAddr['postalCode']
                    ?? null;

                return [
                    'organization_id' => $orgId,
                    'store_name' => $name,
                    'display_name' => $name,
                    'legal_name' => $row->legal_name,
                    'city' => $cityClean,
                    'office_city' => $cityClean,
                    'province' => $addr['province_name'] ?? $addr['province'] ?? $nestedAddr['province_name'] ?? $nestedAddr['province'] ?? null,
                    'district' => $addr['district_name'] ?? $addr['district'] ?? $nestedAddr['district_name'] ?? $nestedAddr['district'] ?? null,
                    'street_address' => $streetVal,
                    'address' => $streetVal,
                    'postal_code' => $postalVal,
                    'latitude' => $lat,
                    'longitude' => $lng,
                    'operational_hours' => json_decode($row->operational_hours_json ?? '{}', true) ?: null,
                    'service_area' => json_decode($row->service_area_json ?? '{}', true) ?: null,
                    'is_verified' => true,
                ];
            }
        } catch (\Throwable) {}

        return [
            'organization_id' => $orgId,
            'store_name' => 'sukses gembira',
            'display_name' => 'sukses gembira',
            'legal_name' => 'PT Servio Mandiri Teknik',
            'city' => 'KOTA JAKARTA TIMUR',
            'office_city' => 'KOTA JAKARTA TIMUR',
            'street_address' => null,
            'postal_code' => null,
            'latitude' => -6.2361,
            'longitude' => 106.8522,
            'operational_hours' => null,
            'service_area' => null,
            'is_verified' => true,
        ];
    }

    private function fallbackOrganizationProfile(string $orgId): array
    {
        return $this->resolveOrganizationProfile($orgId);
    }

    private function normalizeCityToken(string $raw): string
    {
        $clean = strtoupper(trim($raw));
        $clean = str_replace(['-', '_'], ' ', $clean);
        $clean = preg_replace('/^(KOTA|KABUPATEN|KAB\.?|ADM\.?)\s+/', '', $clean) ?? $clean;
        $clean = str_replace('JKT ', 'JAKARTA ', $clean);
        $clean = str_replace('TNG ', 'TANGERANG ', $clean);
        $clean = str_replace('BKS ', 'BEKASI ', $clean);
        $clean = str_replace('DPK ', 'DEPOK ', $clean);
        $clean = str_replace('BGR ', 'BOGOR ', $clean);
        $clean = str_replace('BDG ', 'BANDUNG ', $clean);
        $clean = str_replace('SBY ', 'SURABAYA ', $clean);
        $clean = preg_replace('/\s+/', ' ', $clean) ?? $clean;
        return trim($clean);
    }

    private function calculateDistanceKm(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371; // km
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat / 2) * sin($dLat / 2) +
            cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
            sin($dLon / 2) * sin($dLon / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
        return $earthRadius * $c;
    }

    /**
     * P01: Public Catalog Listing with GPS/Distance Filtering
     */
    public function index(Request $request): JsonResponse
    {
        $limit = min(max((int) $request->query('limit', 20), 1), 100);
        $userLat = $request->query('lat') ?? $request->query('latitude') ?? $request->query('user_lat');
        $userLng = $request->query('lng') ?? $request->query('longitude') ?? $request->query('user_lng');
        $userCityCode = $request->query('city_code') ?? $request->query('city');

        $query = ServiceOffering::query()
            ->with(['definition', 'primaryMedia'])
            ->where('status', 'ACTIVE')
            ->whereHas('definition', function ($q) {
                $q->where('status', 'ACTIVE');
            });

        // Filter: search
        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('display_name', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Filter: categories (comma-separated UUIDs)
        if ($categories = $request->query('categories') ?? $request->query('category')) {
            $catIds = array_filter(explode(',', $categories));
            if (! empty($catIds)) {
                $query->whereHas('definition', function ($q) use ($catIds) {
                    $q->whereIn('category_id', $catIds);
                });
            }
        }

        // Filter: subcategories (comma-separated UUIDs)
        if ($subcategories = $request->query('subcategories') ?? $request->query('subcategory')) {
            $subcatIds = array_filter(explode(',', $subcategories));
            if (! empty($subcatIds)) {
                $query->whereHas('definition', function ($q) use ($subcatIds) {
                    $q->whereIn('subcategory_id', $subcatIds);
                });
            }
        }

        // Filter: provider_id
        if ($providerId = $request->query('provider_id')) {
            $query->where('provider_organization_id', $providerId);
        }

        // Filter: price_model
        if ($priceModel = $request->query('price_model')) {
            $query->where('price_model', strtoupper($priceModel));
        }

        // Filter: price_min and price_max for RANGE/FREE models ("Batas Harga Mulai")
        if ($priceMin = $request->query('price_min')) {
            $query->where('min_price_idr', '>=', (int) $priceMin);
        }
        if ($priceMax = $request->query('price_max')) {
            $maxVal = (int) $priceMax;
            $query->where(function ($q) use ($maxVal) {
                $q->where('price_model', 'FREE')
                  ->orWhere('min_price_idr', '<=', $maxVal);
            });
        }

        // Filter: survey_requirement (supports OPTIONAL, REQUIRED, or NONE/FREE/GRATIS)
        if ($surveyReq = $request->query('survey_requirement')) {
            $normalizedReq = strtoupper(trim((string) $surveyReq));
            if (in_array($normalizedReq, ['NONE', 'FREE', 'GRATIS'], true)) {
                $query->where(function ($q) {
                    $q->where('survey_fee_model', 'FREE')
                      ->orWhere('survey_requirement', 'NONE')
                      ->orWhere('survey_availability', 'NOT_AVAILABLE');
                });
            } else {
                $query->where('survey_requirement', $normalizedReq);
            }
        }

        // Sorting
        $sort = $request->query('sort', 'newest');
        switch ($sort) {
            case 'price_asc':
                $query->orderByRaw('CASE WHEN price_model = "AFTER_SURVEY" THEN 1 ELSE 0 END')
                      ->orderBy('min_price_idr', 'asc')
                      ->orderBy('id', 'asc');
                break;
            case 'price_desc':
                $query->orderByRaw('CASE WHEN price_model = "AFTER_SURVEY" THEN 1 ELSE 0 END')
                      ->orderBy('max_price_idr', 'desc')
                      ->orderBy('id', 'desc');
                break;
            case 'name_asc':
                $query->orderBy('normalized_display_name', 'asc')->orderBy('id', 'asc');
                break;
            case 'newest':
            default:
                $query->orderBy('created_at', 'desc')->orderBy('id', 'desc');
                break;
        }

        $items = $query->limit($limit)->get();

        $profileCache = [];

        $formatted = $items->map(function (ServiceOffering $offering) use ($userLat, $userLng, $userCityCode, &$profileCache) {
            $primaryMedia = $offering->primaryMedia;
            $orgId = $offering->provider_organization_id;

            if (! isset($profileCache[$orgId])) {
                $profileCache[$orgId] = $this->resolveOrganizationProfile($orgId);
            }
            $profile = $profileCache[$orgId];
            $providerName = $profile['store_name'] ?? $profile['display_name'] ?? $profile['legal_name'] ?? 'Mitra Resmi SERVIO';

            // Provider workshop location & coverage radius from Area & Cakupan setting
            $provLat = isset($profile['latitude']) ? (float) $profile['latitude'] : -6.2361; // Default Tebet Barat, Jakarta Selatan
            $provLng = isset($profile['longitude']) ? (float) $profile['longitude'] : 106.8522;

            $serviceArea = $profile['service_area'] ?? [];
            if (is_string($serviceArea)) {
                $serviceArea = json_decode($serviceArea, true) ?: [];
            }
            $provRadiusKm = (float) ($serviceArea['coverageRadiusKm'] ?? $serviceArea['radius_km'] ?? 25.0);
            $coverageMode = strtoupper((string) ($serviceArea['coverageMode'] ?? $serviceArea['mode'] ?? 'HYBRID'));

            $activeCityCodes = [];
            $activeCityNames = [];
            $activeCityLabels = [];
            if (! empty($serviceArea['serviceAreas']) && is_array($serviceArea['serviceAreas'])) {
                foreach ($serviceArea['serviceAreas'] as $sa) {
                    if (is_string($sa)) {
                        $activeCityCodes[] = strtoupper(trim($sa));
                        $activeCityNames[] = $this->normalizeCityToken($sa);
                        $activeCityLabels[] = trim($sa);
                    } elseif (is_array($sa)) {
                        if (! empty($sa['code'])) {
                            $activeCityCodes[] = strtoupper(trim($sa['code']));
                        }
                        if (! empty($sa['name'])) {
                            $activeCityNames[] = $this->normalizeCityToken($sa['name']);
                            $activeCityLabels[] = trim((string) $sa['name']);
                        }
                    }
                }
            }

            $distanceKm = null;
            $distanceLabel = null;
            $withinCoverage = true;

            if ($userLat !== null && $userLng !== null && is_numeric($userLat) && is_numeric($userLng)) {
                $distanceKm = $this->calculateDistanceKm((float)$userLat, (float)$userLng, $provLat, $provLng);
                $distanceLabel = $distanceKm < 1 ? round($distanceKm * 1000) . ' m' : round($distanceKm, 1) . ' km';

                $cityMatch = false;
                if ($userCityCode) {
                    $uCode = strtoupper(trim($userCityCode));
                    $uNorm = $this->normalizeCityToken($userCityCode);
                    $codeMatched = in_array($uCode, $activeCityCodes, true) ||
                        collect($activeCityCodes)->contains(fn ($c) => $c !== '' && (str_contains($uCode, $c) || str_contains($c, $uCode)));
                    $nameMatched = $uNorm !== '' && collect($activeCityNames)->contains(
                        fn ($n) => $n !== '' && (str_contains($uNorm, $n) || str_contains($n, $uNorm))
                    );
                    $cityMatch = $codeMatched || $nameMatched;
                }

                // 3 Provider Modes: RADIUS_ONLY, CITY_ONLY, HYBRID
                if ($coverageMode === 'RADIUS_ONLY') {
                    $withinCoverage = $distanceKm <= $provRadiusKm;
                } elseif ($coverageMode === 'CITY_ONLY') {
                    $withinCoverage = $userCityCode ? $cityMatch : ($distanceKm <= $provRadiusKm);
                } else {
                    // HYBRID: city match OR within radius
                    $withinCoverage = $cityMatch || ($distanceKm <= $provRadiusKm);
                }
            }

            return [
                'id' => $offering->id,
                'display_name' => $offering->display_name,
                'primary_media' => $primaryMedia ? [
                    'id' => $primaryMedia->id,
                    'url' => "/api/v1/service-media/{$primaryMedia->id}",
                ] : null,
                'pricing' => [
                    'model' => $offering->price_model,
                    'min_price_idr' => $offering->min_price_idr,
                    'max_price_idr' => $offering->max_price_idr,
                    'currency' => $offering->currency,
                ],
                'survey_summary' => [
                    'available' => $offering->survey_availability === 'AVAILABLE',
                    'required' => $offering->survey_requirement === 'REQUIRED',
                    'requirement' => $offering->survey_requirement,
                    'fee_model' => $offering->survey_fee_model,
                    'fee_idr' => $offering->survey_fee_idr,
                ],
                'provider' => [
                    'organization_id' => $offering->provider_organization_id,
                    'display_name' => $providerName,
                    'store_name' => $providerName,
                    'logo_url' => $profile['logo_url'] ?? null,
                    'city' => $profile['city'] ?? 'KOTA JAKARTA TIMUR',
                    'office_city' => $profile['office_city'] ?? $profile['city'] ?? 'KOTA JAKARTA TIMUR',
                    'latitude' => $provLat,
                    'longitude' => $provLng,
                    'coverage_radius_km' => $provRadiusKm,
                    'coverage_mode' => $coverageMode,
                ],
                'category' => [
                    'id' => $offering->definition?->category_id,
                    'name' => 'Kategori Jasa',
                ],
                'subcategory' => [
                    'id' => $offering->definition?->subcategory_id,
                    'name' => $offering->definition?->name,
                ],
                'description' => $offering->description,
                'distance_km' => $distanceKm !== null ? round($distanceKm, 1) : null,
                'distance' => $distanceLabel,
                'within_coverage' => $withinCoverage,
                'service_area' => [
                    'serviceable' => $withinCoverage,
                    'coverage_radius_km' => $provRadiusKm,
                    'coverage_mode' => $coverageMode,
                    'supported_cities' => array_values(array_unique(array_merge($activeCityCodes, $activeCityNames))),
                    'supported_city_names' => array_values(array_unique(array_filter($activeCityLabels))),
                ],
                'warranty_config' => $offering->warranty_config,
                'status' => $offering->status,
            ];
        });

        // Filter out services where customer distance > provider radius
        if ($userLat !== null && $userLng !== null && is_numeric($userLat) && is_numeric($userLng)) {
            $formatted = $formatted->filter(fn ($item) => $item['within_coverage'])->values();
        }

        return ApiResponse::success([
            'items' => $formatted,
            'location_required' => false,
            'facets' => [
                'categories' => [],
                'subcategories' => [],
                'pricing_models' => ['FREE', 'RANGE', 'AFTER_SURVEY'],
            ],
            'pagination' => [
                'next_cursor' => null,
                'limit' => $limit,
                'has_more' => false,
            ],
        ], 'SERVICE_CATALOG_OK');
    }

    /**
     * P02: Public Detail of a single offering
     */
    public function show(Request $request, string $id): JsonResponse
    {
        $offering = ServiceOffering::with(['definition', 'media'])
            ->where('status', 'ACTIVE')
            ->find($id);

        if (! $offering || ! $offering->definition || $offering->definition->status !== 'ACTIVE') {
            return ApiResponse::error(
                'SERVICE_NOT_FOUND',
                'Layanan jasa tidak ditemukan atau tidak tersedia untuk publik.',
                404
            );
        }

        $lat = $request->query('lat');
        $lng = $request->query('lng');
        $cityCode = $request->query('city_code');

        $profile = $this->resolveOrganizationProfile($offering->provider_organization_id);

        $providerLat = isset($profile['latitude']) ? (float) $profile['latitude'] : -6.2361;
        $providerLng = isset($profile['longitude']) ? (float) $profile['longitude'] : 106.8522;

        $serviceArea = $profile['service_area'] ?? [];
        if (is_string($serviceArea)) {
            $serviceArea = json_decode($serviceArea, true) ?: [];
        }
        $coverageRadiusKm = (float) ($serviceArea['coverageRadiusKm'] ?? $serviceArea['radius_km'] ?? 25.0);
        $coverageMode = strtoupper((string) ($serviceArea['coverageMode'] ?? $serviceArea['mode'] ?? 'HYBRID'));

        $activeCityCodes = [];
        $activeCityNames = [];
        $activeCityLabels = [];
        if (! empty($serviceArea['serviceAreas']) && is_array($serviceArea['serviceAreas'])) {
            foreach ($serviceArea['serviceAreas'] as $sa) {
                if (is_string($sa)) {
                    $activeCityCodes[] = strtoupper(trim($sa));
                    $activeCityNames[] = $this->normalizeCityToken($sa);
                    $activeCityLabels[] = trim($sa);
                } elseif (is_array($sa)) {
                    if (! empty($sa['code'])) {
                        $activeCityCodes[] = strtoupper(trim($sa['code']));
                    }
                    if (! empty($sa['name'])) {
                        $activeCityNames[] = $this->normalizeCityToken($sa['name']);
                        $activeCityLabels[] = trim((string) $sa['name']);
                    }
                }
            }
        }

        $serviceable = true;
        $locationRequired = false;
        $reasonCode = 'ELIGIBLE';
        $distanceKm = null;

        if ($lat !== null && $lng !== null && is_numeric($lat) && is_numeric($lng)) {
            $distanceKm = $this->calculateDistanceKm((float) $lat, (float) $lng, $providerLat, $providerLng);

            $cityMatch = false;
            if ($cityCode) {
                $uCode = strtoupper(trim($cityCode));
                $uNorm = $this->normalizeCityToken($cityCode);
                $codeMatched = in_array($uCode, $activeCityCodes, true) ||
                    collect($activeCityCodes)->contains(fn ($c) => $c !== '' && (str_contains($uCode, $c) || str_contains($c, $uCode)));
                $nameMatched = $uNorm !== '' && collect($activeCityNames)->contains(
                    fn ($n) => $n !== '' && (str_contains($uNorm, $n) || str_contains($n, $uNorm))
                );
                $cityMatch = $codeMatched || $nameMatched;
            }

            if ($coverageMode === 'RADIUS_ONLY') {
                $serviceable = $distanceKm <= $coverageRadiusKm;
            } elseif ($coverageMode === 'CITY_ONLY') {
                $serviceable = $cityCode ? $cityMatch : ($distanceKm <= $coverageRadiusKm);
            } else {
                $serviceable = $cityMatch || ($distanceKm <= $coverageRadiusKm);
            }

            $reasonCode = $serviceable ? 'ELIGIBLE' : 'OUTSIDE_SERVICE_COVERAGE';
        }

        $gallery = $offering->media->map(function (ServiceOfferingMedia $m) {
            return [
                'id' => $m->id,
                'url' => "/api/v1/service-media/{$m->id}",
                'is_primary' => (bool) $m->is_primary,
                'sort_order' => $m->sort_order,
            ];
        });

        // Optional related services
        $related = [];
        if (str_contains((string) $request->query('include'), 'related')) {
            $relatedQuery = ServiceOffering::with('primaryMedia')
                ->where('status', 'ACTIVE')
                ->where('id', '!=', $offering->id)
                ->where('service_definition_id', $offering->service_definition_id);

            $related = $relatedQuery->limit(4)->get()->map(function (ServiceOffering $rel) {
                $relProfile = $this->resolveOrganizationProfile($rel->provider_organization_id);
                $relPrimary = $rel->primaryMedia;
                return [
                    'id' => $rel->id,
                    'display_name' => $rel->display_name,
                    'primary_media' => $relPrimary ? [
                        'id' => $relPrimary->id,
                        'url' => "/api/v1/service-media/{$relPrimary->id}",
                    ] : null,
                    'pricing' => [
                        'model' => $rel->price_model,
                        'min_price_idr' => $rel->min_price_idr,
                        'max_price_idr' => $rel->max_price_idr,
                        'currency' => $rel->currency,
                    ],
                    'provider' => [
                        'organization_id' => $rel->provider_organization_id,
                        'store_name' => $relProfile['store_name'] ?? $relProfile['display_name'] ?? 'Mitra Resmi SERVIO',
                        'office_city' => $relProfile['city'] ?? null,
                        'latitude' => $relProfile['latitude'] ?? -6.2361,
                        'longitude' => $relProfile['longitude'] ?? 106.8522,
                    ],
                ];
            });
        }

        // Optional same provider services
        $otherProvider = [];
        if (str_contains((string) $request->query('include'), 'same_provider')) {
            $otherProvider = ServiceOffering::with('primaryMedia')
                ->where('status', 'ACTIVE')
                ->where('id', '!=', $offering->id)
                ->where('provider_organization_id', $offering->provider_organization_id)
                ->limit(4)
                ->get()
                ->map(function (ServiceOffering $o) use ($profile, $providerLat, $providerLng) {
                    $oPrimary = $o->primaryMedia;
                    return [
                        'id' => $o->id,
                        'display_name' => $o->display_name,
                        'primary_media' => $oPrimary ? [
                            'id' => $oPrimary->id,
                            'url' => "/api/v1/service-media/{$oPrimary->id}",
                        ] : null,
                        'pricing' => [
                            'model' => $o->price_model,
                            'min_price_idr' => $o->min_price_idr,
                            'max_price_idr' => $o->max_price_idr,
                            'currency' => $o->currency,
                        ],
                        'provider' => [
                            'organization_id' => $o->provider_organization_id,
                            'store_name' => $profile['store_name'] ?? $profile['display_name'] ?? 'Mitra Resmi SERVIO',
                            'office_city' => $profile['city'] ?? $profile['office_city'] ?? null,
                            'latitude' => $providerLat,
                            'longitude' => $providerLng,
                        ],
                    ];
                });
        }

        $coverageList = $activeCityCodes;

        return ApiResponse::success([
            'id' => $offering->id,
            'service_definition' => [
                'id' => $offering->definition->id,
                'name' => $offering->definition->name,
            ],
            'display_name' => $offering->display_name,
            'gallery' => $gallery,
            'description' => $offering->description,
            'included_items' => $offering->included_items ?: [],
            'excluded_items' => $offering->excluded_items ?: [],
            'customer_requirements' => $offering->customer_requirements ?: [],
            'pricing' => [
                'model' => $offering->price_model,
                'min_price_idr' => $offering->min_price_idr,
                'max_price_idr' => $offering->max_price_idr,
                'currency' => $offering->currency,
            ],
            'survey' => [
                'availability' => $offering->survey_availability,
                'requirement' => $offering->survey_requirement,
                'fee_model' => $offering->survey_fee_model,
                'fee_idr' => $offering->survey_fee_idr,
            ],
            'coverage_cities' => $coverageList,
            'service_area' => [
                'serviceable' => $serviceable,
                'coverage_radius_km' => $coverageRadiusKm,
                'coverage_mode' => $coverageMode,
                'supported_cities' => array_values(array_unique(array_merge($activeCityCodes, $activeCityNames))),
                'supported_city_names' => array_values(array_unique(array_filter($activeCityLabels))),
            ],
            'provider' => [
                'organization_id' => $offering->provider_organization_id,
                'display_name' => $profile['store_name'] ?? $profile['display_name'] ?? $profile['legal_name'] ?? 'Mitra Resmi SERVIO',
                'store_name' => $profile['store_name'] ?? $profile['display_name'] ?? $profile['legal_name'] ?? 'Mitra Resmi SERVIO',
                'office_city' => $profile['city'] ?? $profile['office_city'] ?? null,
                'latitude' => $providerLat,
                'longitude' => $providerLng,
                'coverage_radius_km' => $coverageRadiusKm,
                'coverage_mode' => $coverageMode,
                'service_area' => $serviceArea,
            ],
            'location' => [
                'selected_city_code' => $cityCode ? CityRegistryClient::normalize($cityCode) : null,
                'serviceable' => $serviceable,
                'location_required' => $locationRequired,
            ],
            'next_action' => [
                'kind' => 'ORDER_JASA',
                'enabled' => $serviceable,
                'reason_code' => $reasonCode,
            ],
            'warranty_config' => $offering->warranty_config,
            'related_services' => $related,
            'other_provider_services' => $otherProvider,
        ], 'SERVICE_DETAIL_OK');
    }

    /**
     * P03: Public Provider Storefront
     */
    public function storefront(Request $request, string $provider_org_id): JsonResponse
    {
        $cityCode = $request->query('city_code');
        $profile = $this->resolveOrganizationProfile($provider_org_id);

        $query = ServiceOffering::where('status', 'ACTIVE')
            ->where('provider_organization_id', $provider_org_id);

        $items = $query->get()->map(function (ServiceOffering $o) {
            $primaryMedia = $o->primaryMedia;
            return [
                'id' => $o->id,
                'display_name' => $o->display_name,
                'primary_media' => $primaryMedia ? [
                    'id' => $primaryMedia->id,
                    'url' => "/api/v1/service-media/{$primaryMedia->id}",
                ] : null,
                'pricing' => [
                    'model' => $o->price_model,
                    'min_price_idr' => $o->min_price_idr,
                    'max_price_idr' => $o->max_price_idr,
                    'currency' => $o->currency,
                ],
                'survey_summary' => [
                    'available' => $o->survey_availability === 'AVAILABLE',
                    'fee_model' => $o->survey_fee_model,
                    'fee_idr' => $o->survey_fee_idr,
                ],
                'category' => [
                    'id' => $o->definition?->category_id,
                    'name' => 'Kategori Jasa',
                ],
                'subcategory' => [
                    'id' => $o->definition?->subcategory_id,
                    'name' => $o->definition?->name,
                ],
                'description' => $o->description,
                'status' => $o->status,
            ];
        });

        $providerName = $profile['store_name'] ?? $profile['display_name'] ?? $profile['legal_name'] ?? 'Mitra Resmi SERVIO';

        return ApiResponse::success([
            'provider_public_profile' => [
                'organization_id' => $provider_org_id,
                'display_name' => $providerName,
                'store_name' => $providerName,
                'logo_url' => $profile['logo_url'] ?? null,
                'office_city' => $profile['city'] ?? $profile['office_city'] ?? null,
                'city' => $profile['city'] ?? $profile['office_city'] ?? null,
                'province' => $profile['province'] ?? null,
                'district' => $profile['district'] ?? null,
                'postal_code' => $profile['postal_code'] ?? null,
                'street_address' => $profile['street_address'] ?? null,
                'address' => $profile['address'] ?? null,
                'latitude' => $profile['latitude'] ?? -6.2361,
                'longitude' => $profile['longitude'] ?? 106.8522,
                'operational_hours' => $profile['operational_hours'] ?? null,
                'service_area' => $profile['service_area'] ?? null,
                'is_verified' => true,
            ],
            'selected_city_code' => $cityCode ? CityRegistryClient::normalize($cityCode) : null,
            'items' => $items,
        ], 'SERVICE_STOREFRONT_OK');
    }

    /**
     * P04: List Canonical Service Definitions
     */
    public function definitions(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor|null $actor */
        $actor = $request->attributes->get('actor');

        $query = ServiceDefinition::query();

        // If not Admin or CEO, show only ACTIVE
        if (! $actor || (! $actor->isAdmin() && ! $actor->isCeo())) {
            $query->where('status', 'ACTIVE');
        } elseif ($status = $request->query('status')) {
            $query->where('status', strtoupper($status));
        }

        if ($catId = $request->query('category_id')) {
            $query->where('category_id', $catId);
        }
        if ($subcatId = $request->query('subcategory_id')) {
            $query->where('subcategory_id', $subcatId);
        }
        if ($search = $request->query('search')) {
            $normSearch = ServiceDefinition::normalizeCanonicalName((string) $search);
            $query->where(function ($q) use ($search, $normSearch) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('normalized_name', 'like', "%{$normSearch}%");
            });
        }

        $items = $query->orderBy('name')->get();

        return ApiResponse::success($items, 'SERVICE_DEFINITIONS_OK');
    }

    /**
     * P04B: Check global availability of a canonical master service name (case & whitespace insensitive)
     */
    public function checkAvailability(Request $request): JsonResponse
    {
        $rawName = (string) $request->query('name', '');
        $excludeId = $request->query('exclude_id') ? (string) $request->query('exclude_id') : null;
        $normalized = ServiceDefinition::normalizeCanonicalName($rawName);

        if ($normalized === '') {
            return ApiResponse::success([
                'available' => false,
                'normalized_name' => '',
                'conflict' => null,
            ], 'SERVICE_DEFINITION_AVAILABILITY_OK');
        }

        $conflict = ServiceDefinition::findGlobalDuplicate($rawName, $excludeId);

        return ApiResponse::success([
            'available' => $conflict === null,
            'normalized_name' => $normalized,
            'conflict' => $conflict ? [
                'id' => $conflict->id,
                'name' => $conflict->name,
                'normalized_name' => $conflict->normalized_name,
                'category_id' => $conflict->category_id,
                'subcategory_id' => $conflict->subcategory_id,
                'status' => $conflict->status,
            ] : null,
        ], 'SERVICE_DEFINITION_AVAILABILITY_OK');
    }

    /**
     * P05: List Capabilities
     */
    public function capabilities(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor|null $actor */
        $actor = $request->attributes->get('actor');

        $query = Capability::query();

        // If not Admin or CEO, show only ACTIVE
        if (! $actor || (! $actor->isAdmin() && ! $actor->isCeo())) {
            $query->where('status', 'ACTIVE');
        } elseif ($status = $request->query('status')) {
            $query->where('status', strtoupper($status));
        }

        if ($search = $request->query('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $items = $query->orderBy('name')->get();

        return ApiResponse::success($items, 'SERVICE_CAPABILITIES_OK');
    }

    /**
     * P06: Serve media image
     */
    public function media(string $media_id)
    {
        $media = ServiceOfferingMedia::with(['offering' => fn ($q) => $q->withTrashed()])->find($media_id);

        if (! $media) {
            return ApiResponse::error('SERVICE_MEDIA_NOT_FOUND', 'File gambar tidak ditemukan.', 404);
        }

        // Offering must be ACTIVE and not deleted, or actor must be owner/admin
        $offering = $media->offering;
        $isPublic = $offering && $offering->status === 'ACTIVE' && $offering->deleted_at === null;

        /** @var AuthenticatedActor|null $actor */
        $actor = request()->attributes->get('actor');
        $isOwner = $actor
            && ! $actor->isGuest
            && ! empty($actor->organizationId)
            && $offering
            && $actor->organizationId === $offering->provider_organization_id;
        $isAdmin = $actor && ($actor->isAdmin() || $actor->isCeo());

        if (! $isPublic && ! $isOwner && ! $isAdmin) {
            return ApiResponse::error('SERVICE_MEDIA_FORBIDDEN', 'Akses ke media ini dibatasi.', 403);
        }

        $diskName = $media->storage_disk ?: 'local';
        $disk = Storage::disk($diskName);
        $path = $disk->path('private/' . $media->storage_key);
        if (! file_exists($path)) {
            $fallbackPath = $disk->path($media->storage_key);
            if (file_exists($fallbackPath)) {
                $path = $fallbackPath;
            } else {
                $blob = PersistentMediaStore::restoreToDisk($diskName, 'private/' . $media->storage_key, $media->storage_key);
                if ($blob === null) {
                    return ApiResponse::error('SERVICE_MEDIA_NOT_FOUND', 'File pada disk tidak ditemukan.', 404);
                }
                if (! file_exists($path)) {
                    return response($blob['content'], 200, [
                        'Content-Type' => $media->mime_type ?: $blob['mime_type'],
                        'Access-Control-Allow-Origin' => '*',
                        'X-Content-Type-Options' => 'nosniff',
                        'Cache-Control' => $isPublic ? 'public, max-age=86400' : 'private, max-age=3600',
                    ]);
                }
            }
        }

        return response()->file($path, [
            'Content-Type' => $media->mime_type,
            'Access-Control-Allow-Origin' => '*',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => $isPublic ? 'public, max-age=86400' : 'private, max-age=3600',
        ]);
    }
}

