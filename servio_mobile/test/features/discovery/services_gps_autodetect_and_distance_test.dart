import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/app_controller_registry.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/state/location_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/core/utils/distance_calculator.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/discovery/controllers/discovery_catalog_controller.dart';
import 'package:servio_mobile/features/discovery/models/service_model.dart';
import 'package:servio_mobile/features/discovery/screens/products_catalog_screen.dart';
import 'package:servio_mobile/features/discovery/screens/services_catalog_screen.dart';
import 'package:servio_mobile/features/discovery/services/discovery_api_service.dart';
import 'package:servio_mobile/features/discovery/services/discovery_review_mappers.dart';
import 'package:servio_mobile/features/location/services/address_api_service.dart';

http.Response _json(Object body, {int status = 200}) {
  return http.Response(
    jsonEncode(body),
    status,
    headers: const {'content-type': 'application/json'},
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  group('LocationController auto-GPS & login sync guard', () {
    test(
      'syncAddressesFromBackend does not overwrite active or in-flight auto-GPS location',
      () async {
        final tokenStorage = TokenStorage();
        await tokenStorage.saveToken('cust-live-token');

        final gpsCompleter = Completer<({double latitude, double longitude})>();
        final mockClient = MockClient((request) async {
          if (request.url.path.endsWith('/me/addresses')) {
            return _json({
              'success': true,
              'data': [
                {
                  'id': 'addr-saved-1',
                  'label': 'Rumah Utama',
                  'recipient_name': 'Budi',
                  'phone': '08123456789',
                  'province': 'DKI JAKARTA',
                  'city': 'KOTA ADM. JAKARTA SELATAN',
                  'district': 'KEBAYORAN BARU',
                  'village': 'SENAYAN',
                  'postal_code': '12190',
                  'street_address': 'Jl. Sudirman No. 45',
                  'latitude': -6.2297,
                  'longitude': 106.8075,
                  'is_default': true,
                },
              ],
            });
          }
          return _json({
            'address': {'city': 'Kota Bandung', 'suburb': 'Coblong'},
          });
        });

        final apiClient = ApiClient(
          httpClient: mockClient,
          tokenStorage: tokenStorage,
        );
        final controller = LocationController(
          addressService: AddressApiService(
            client: apiClient,
            tokenStorage: tokenStorage,
            baseUrl: 'http://127.0.0.1:8001/api/v1',
          ),
          gpsPositionProvider: () => gpsCompleter.future,
          httpClient: mockClient,
        );
        addTearDown(() {
          controller.dispose();
          apiClient.close();
        });

        controller.prepareAutoGpsOnLogin();
        final autoGpsFuture = controller.autoDetectGpsOnLaunch();
        expect(controller.isDetectingGps, isTrue);

        // Backend saved-addresses sync arrives while GPS detection is in-flight.
        final synced = await controller.syncAddressesFromBackend();
        expect(synced, isTrue);
        expect(controller.savedAddresses.single.id, 'addr-saved-1');
        // Saved address must NOT overwrite default/in-flight GPS state.
        expect(controller.activeLocation.selectedAddressId, isNull);

        // Device GPS resolves in Bandung.
        gpsCompleter.complete((latitude: -6.8915, longitude: 107.6107));
        final gpsRes = await autoGpsFuture;
        expect(gpsRes?.success, isTrue);
        expect(controller.isGpsActive, isTrue);
        expect(controller.activeLocation.cityCode, 'BANDUNG');
        expect(controller.activeLocation.latitude, closeTo(-6.8915, 0.0001));
        expect(controller.activeLocation.longitude, closeTo(107.6107, 0.0001));

        // Subsequent backend sync after GPS is already active must preserve GPS.
        await controller.syncAddressesFromBackend();
        expect(controller.isGpsActive, isTrue);
        expect(controller.activeLocation.cityCode, 'BANDUNG');
      },
    );

    test(
      'AppControllerRegistry login transition detects GPS and reloads catalog with GPS coordinates',
      () async {
        final tokenStorage = TokenStorage();
        final serviceRequests = <Uri>[];
        final productRequests = <Uri>[];

        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/me/addresses')) {
            return _json({
              'success': true,
              'data': [
                {
                  'id': 'addr-saved-jkt',
                  'label': 'Rumah Utama',
                  'recipient_name': 'Budi',
                  'phone': '08123456789',
                  'province': 'DKI JAKARTA',
                  'city': 'KOTA ADM. JAKARTA SELATAN',
                  'district': 'KEBAYORAN BARU',
                  'village': 'SENAYAN',
                  'postal_code': '12190',
                  'street_address': 'Jl. Sudirman No. 45',
                  'latitude': -6.2297,
                  'longitude': 106.8075,
                  'is_default': true,
                },
              ],
            });
          }
          if (path.endsWith('/categories/tree') ||
              path.endsWith('/categories/domains')) {
            return _json({'success': true, 'data': []});
          }
          if (path.endsWith('/services')) {
            serviceRequests.add(request.url);
            return _json({
              'success': true,
              'data': {'items': []},
            });
          }
          if (path.endsWith('/products')) {
            productRequests.add(request.url);
            return _json({
              'success': true,
              'data': {'items': []},
            });
          }
          return _json({
            'address': {'city': 'Jakarta Barat', 'suburb': 'Kebon Jeruk'},
          });
        });

        final apiClient = ApiClient(
          httpClient: mockClient,
          tokenStorage: tokenStorage,
        );
        final session = AppSessionController(tokenStorage: tokenStorage);
        final location = LocationController(
          addressService: AddressApiService(
            client: apiClient,
            tokenStorage: tokenStorage,
            baseUrl: 'http://127.0.0.1:8001/api/v1',
          ),
          gpsPositionProvider: () async =>
              (latitude: -6.1754, longitude: 106.7905),
          httpClient: mockClient,
        );
        final discovery = DiscoveryCatalogController(
          apiService: DiscoveryApiService(
            httpClient: mockClient,
            categoryBaseUrl: 'http://127.0.0.1:8002/api/v1',
            productBaseUrl: 'http://127.0.0.1:8003/api/v1',
            serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
            orderBarangBaseUrl: 'http://127.0.0.1:8005/api/v1',
            afterSalesBaseUrl: 'http://127.0.0.1:8008/api/v1',
          ),
          useRemoteApi: true,
        );

        final registry = AppControllerRegistry(
          injectedApiClient: apiClient,
          injectedTokenStorage: tokenStorage,
          injectedSessionController: session,
          injectedLocationController: location,
          injectedDiscoveryController: discovery,
        );
        addTearDown(() {
          registry.dispose();
          session.dispose();
          discovery.dispose();
          apiClient.close();
        });

        registry.init();
        await session.setAuthenticatedUserForTest(
          const AppUser(
            id: 'cust-live-gps',
            name: 'Customer GPS',
            email: 'cust@servio.id',
            phone: '08123456789',
            role: ServioRole.customer,
            isVerified: true,
          ),
          bearerToken: 'cust-token-123',
        );

        await Future<void>.delayed(const Duration(milliseconds: 80));

        expect(location.isGpsActive, isTrue);
        expect(location.activeLocation.cityCode, 'JKT-BARAT');
        expect(
          serviceRequests.any((u) => u.queryParameters['city_code'] == 'JKT-BARAT'),
          isTrue,
        );
        expect(
          productRequests.any((u) => u.queryParameters['city_code'] == 'JKT-BARAT'),
          isTrue,
        );
      },
    );
  });

  group('DiscoveryReviewMappers & ServicesCatalogScreen distance + GPS', () {
    test(
      'mergeServiceRating preserves coverageRadiusKm, coverageMode, withinCoverage, and supportedCityLabels',
      () {
        const baseService = ServiceItemModel(
          id: 'srv-cov-1',
          categoryId: 'cat-1',
          subcategoryId: 'sub-1',
          domainId: 'repair',
          title: 'Service AC Rumah',
          description: 'Cuci dan cek freon',
          providerId: 'prv-1',
          providerName: 'PT Servio Mandiri Teknik',
          providerCity: 'KOTA JAKARTA TIMUR',
          minPrice: 85000,
          maxPrice: 150000,
          surveyFee: 50000,
          surveyRequirement: SurveyRequirement.optional,
          rating: 0,
          completedJobs: 0,
          warrantyDays: 30,
          warrantyName: 'Garansi 30 Hari',
          warrantyCoverage: 'Kebocoran ulang',
          warrantyExclusions: 'Suku cadang',
          warrantyTerms: 'Ketentuan berlaku',
          sopSteps: ['Cek unit'],
          includedItems: ['Cuci unit'],
          excludedItems: ['Isi freon'],
          customerRequirements: ['Akses listrik'],
          supportedCities: ['JKT-TIMUR'],
          serviceModes: ['HOME_SERVICE'],
          latitude: -6.2250,
          longitude: 106.9000,
          imageIconKey: 'wrench',
          coverageRadiusKm: 15.0,
          coverageMode: 'RADIUS_ONLY',
          withinCoverage: true,
          supportedCityLabels: ['Kota Jakarta Timur'],
        );

        final merged = DiscoveryReviewMappers.mergeServiceRating(
          baseService,
          (average: 4.9, count: 12),
        );

        expect(merged.rating, 4.9);
        expect(merged.coverageRadiusKm, 15.0);
        expect(merged.coverageMode, 'RADIUS_ONLY');
        expect(merged.withinCoverage, isTrue);
        expect(merged.supportedCityLabels, ['Kota Jakarta Timur']);
      },
    );

    testWidgets(
      'ServicesCatalogScreen auto-detects GPS when embedded in shell, refreshes /services, and calculates distance consistently',
      (tester) async {
        final serviceRequests = <Uri>[];
        // Customer GPS in Jakarta Barat (-6.1754, 106.7905)
        // Provider workshop at -6.2088, 106.8456 (distance ~7.1 km)
        const gpsLat = -6.1754;
        const gpsLng = 106.7905;
        const providerLat = -6.2088;
        const providerLng = 106.8456;

        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/categories/tree') ||
              path.endsWith('/categories/domains')) {
            return _json({'success': true, 'data': []});
          }
          if (path.endsWith('/services')) {
            serviceRequests.add(request.url);
            return _json({
              'success': true,
              'data': {
                'items': [
                  {
                    'id': 'srv-live-dist-1',
                    'display_name': 'Kelistrikan & Panel Listrik',
                    'pricing': {
                      'min_price_idr': 75000,
                      'max_price_idr': 150000,
                    },
                    'survey_summary': {
                      'requirement': 'NONE',
                      'fee_model': 'FREE',
                      'fee_idr': 0,
                    },
                    'provider': {
                      'organization_id': 'org-srv-1',
                      'display_name': 'PT Servio Mandiri Teknik',
                      'store_name': 'PT Servio Mandiri Teknik',
                      'city': 'Jakarta Pusat',
                      'office_city': 'Jakarta Pusat',
                      'latitude': providerLat,
                      'longitude': providerLng,
                      'coverage_radius_km': 25.0,
                      'coverage_mode': 'HYBRID',
                    },
                    'service_area': {
                      'serviceable': true,
                      'coverage_radius_km': 25.0,
                      'coverage_mode': 'HYBRID',
                    },
                  },
                ],
              },
            });
          }
          if (path.endsWith('/products')) {
            return _json({
              'success': true,
              'data': {'items': []},
            });
          }
          if (path.contains('/after-sales/')) {
            return _json({'success': true, 'data': {}});
          }
          return _json({
            'address': {'city': 'Jakarta Barat', 'suburb': 'Kebon Jeruk'},
          });
        });

        final location = LocationController(
          gpsPositionProvider: () async =>
              (latitude: gpsLat, longitude: gpsLng),
          httpClient: mockClient,
        );
        final catalog = DiscoveryCatalogController(
          apiService: DiscoveryApiService(
            httpClient: mockClient,
            categoryBaseUrl: 'http://127.0.0.1:8002/api/v1',
            productBaseUrl: 'http://127.0.0.1:8003/api/v1',
            serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
            orderBarangBaseUrl: 'http://127.0.0.1:8005/api/v1',
            afterSalesBaseUrl: 'http://127.0.0.1:8008/api/v1',
          ),
          useRemoteApi: true,
        );
        addTearDown(() {
          location.dispose();
          catalog.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: ServicesCatalogScreen(
              embeddedInShell: true,
              locationController: location,
              catalogController: catalog,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(location.isGpsActive, isTrue);
        expect(location.activeLocation.cityCode, 'JKT-BARAT');
        expect(
          find.byKey(const ValueKey('services_location_pill')),
          findsOneWidget,
        );
        expect(find.textContaining('GPS Aktif'), findsOneWidget);
        expect(find.text('Jakarta Pusat'), findsOneWidget);

        final expectedKm = DistanceCalculator.calculateKm(
          gpsLat,
          gpsLng,
          providerLat,
          providerLng,
        );
        final expectedLabel = DistanceCalculator.formatDistance(expectedKm);
        expect(find.text(expectedLabel), findsOneWidget);
        expect(
          serviceRequests.any(
            (u) => u.queryParameters['city_code'] == 'JKT-BARAT',
          ),
          isTrue,
        );
      },
    );

    testWidgets(
      'ServicesCatalogScreen shows Aktifkan GPS pill when GPS inactive and tapping it activates GPS & refreshes /services',
      (tester) async {
        var allowGps = false;
        final serviceRequests = <Uri>[];
        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/categories/tree') ||
              path.endsWith('/categories/domains')) {
            return _json({'success': true, 'data': []});
          }
          if (path.endsWith('/services')) {
            serviceRequests.add(request.url);
            return _json({
              'success': true,
              'data': {'items': []},
            });
          }
          if (path.endsWith('/products')) {
            return _json({
              'success': true,
              'data': {'items': []},
            });
          }
          return _json({
            'address': {'city': 'Jakarta Pusat', 'suburb': 'Gambir'},
          });
        });

        final location = LocationController(
          gpsPositionProvider: () async {
            if (!allowGps) {
              throw Exception('GPS off');
            }
            return (latitude: -6.1751, longitude: 106.8272);
          },
          httpClient: mockClient,
        );
        final catalog = DiscoveryCatalogController(
          apiService: DiscoveryApiService(
            httpClient: mockClient,
            categoryBaseUrl: 'http://127.0.0.1:8002/api/v1',
            productBaseUrl: 'http://127.0.0.1:8003/api/v1',
            serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
            orderBarangBaseUrl: 'http://127.0.0.1:8005/api/v1',
            afterSalesBaseUrl: 'http://127.0.0.1:8008/api/v1',
          ),
          useRemoteApi: true,
        );
        addTearDown(() {
          location.dispose();
          catalog.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: ServicesCatalogScreen(
              embeddedInShell: true,
              locationController: location,
              catalogController: catalog,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(location.isGpsActive, isFalse);
        expect(
          find.byKey(const ValueKey('services_detect_gps_pill')),
          findsOneWidget,
        );

        allowGps = true;
        await tester.tap(find.byKey(const ValueKey('services_detect_gps_pill')));
        await tester.pumpAndSettle();

        expect(location.isGpsActive, isTrue);
        expect(location.activeLocation.cityCode, 'JKT-PUSAT');
        expect(
          find.byKey(const ValueKey('services_detect_gps_pill')),
          findsNothing,
        );
        expect(
          serviceRequests.any(
            (u) => u.queryParameters['city_code'] == 'JKT-PUSAT',
          ),
          isTrue,
        );
      },
    );

    testWidgets(
      'ProductsCatalogScreen shows GPS pill when embedded in shell and auto-syncs /products on GPS detection',
      (tester) async {
        tester.view.physicalSize = const Size(390, 844);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final productRequests = <Uri>[];
        const gpsLat = -6.1754;
        const gpsLng = 106.7905;
        const merchantLat = -6.2088;
        const merchantLng = 106.8456;

        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/categories/tree') ||
              path.endsWith('/categories/domains')) {
            return _json({'success': true, 'data': []});
          }
          if (path.endsWith('/services')) {
            return _json({
              'success': true,
              'data': {'items': []},
            });
          }
          if (path.endsWith('/products')) {
            productRequests.add(request.url);
            return _json({
              'success': true,
              'data': {
                'items': [
                  {
                    'id': 'prd-live-dist-1',
                    'name': 'Kapasitor AC 35uF',
                    'brand_name': 'SERVIO',
                    'merchant': {
                      'organization_id': 'org-mrc-1',
                      'store_name': 'Sinar AC & Sparepart Glodok',
                      'city': 'Jakarta Pusat',
                      'latitude': merchantLat,
                      'longitude': merchantLng,
                      'max_delivery_radius_km': 25.0,
                    },
                    'variants': [
                      {
                        'id': 'var-1',
                        'name': '35uF',
                        'price_idr': 85000,
                        'stock_qty': 10,
                        'status': 'ACTIVE',
                      },
                    ],
                  },
                ],
              },
            });
          }
          if (path.contains('/after-sales/')) {
            return _json({'success': true, 'data': {}});
          }
          return _json({
            'address': {'city': 'Jakarta Barat', 'suburb': 'Kebon Jeruk'},
          });
        });

        final location = LocationController(
          gpsPositionProvider: () async =>
              (latitude: gpsLat, longitude: gpsLng),
          httpClient: mockClient,
        );
        final catalog = DiscoveryCatalogController(
          apiService: DiscoveryApiService(
            httpClient: mockClient,
            categoryBaseUrl: 'http://127.0.0.1:8002/api/v1',
            productBaseUrl: 'http://127.0.0.1:8003/api/v1',
            serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
            orderBarangBaseUrl: 'http://127.0.0.1:8005/api/v1',
            afterSalesBaseUrl: 'http://127.0.0.1:8008/api/v1',
          ),
          useRemoteApi: true,
        );
        addTearDown(() {
          location.dispose();
          catalog.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: ProductsCatalogScreen(
              embeddedInShell: true,
              locationController: location,
              catalogController: catalog,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(location.isGpsActive, isTrue);
        expect(
          find.byKey(const ValueKey('products_location_pill')),
          findsOneWidget,
        );
        expect(find.textContaining('GPS Aktif'), findsOneWidget);
        final expectedKm = DistanceCalculator.calculateKm(
          gpsLat,
          gpsLng,
          merchantLat,
          merchantLng,
        );
        expect(
          find.text(DistanceCalculator.formatDistance(expectedKm)),
          findsWidgets,
        );
        expect(
          productRequests.any(
            (u) => u.queryParameters['city_code'] == 'JKT-BARAT',
          ),
          isTrue,
        );
      },
    );
  });
}
