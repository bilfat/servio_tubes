import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../fixtures/mock_providers_merchants.dart';
import '../../fixtures/mock_services.dart';
import '../../fixtures/test_seeded_controllers.dart';

import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/state/location_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/bookings/models/booking_wizard_state.dart';
import 'package:servio_mobile/features/bookings/screens/booking_wizard_screen.dart';
import 'package:servio_mobile/features/discovery/controllers/discovery_catalog_controller.dart';
import 'package:servio_mobile/features/discovery/models/service_model.dart';
import 'package:servio_mobile/features/discovery/services/discovery_api_service.dart';
import 'package:servio_mobile/features/location/models/saved_address.dart';
import 'package:servio_mobile/features/location/services/address_api_service.dart';
import 'package:servio_mobile/features/location/services/emsifa_region_service.dart';
import 'package:servio_mobile/features/location/widgets/address_cascading_form.dart';
import 'package:servio_mobile/features/location/widgets/address_map_pin_preview.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/screens/live_service_tracking_screen.dart';
import 'package:servio_mobile/features/service_orders/screens/service_order_detail_screen.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_json_mappers.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_portal_controller.dart';
import 'package:servio_mobile/features/worker_portal/screens/worker_job_detail_screen.dart';
import 'package:servio_mobile/features/worker_portal/services/worker_location_sync_helper.dart';
import 'package:servio_mobile/shared/services/osrm_route_service.dart';
import 'package:servio_mobile/shared/widgets/floating_toast.dart';
import 'package:servio_mobile/shared/widgets/servio_route_map_card.dart';
import 'package:servio_mobile/shared/widgets/servio_split_tracking_shell.dart';

class _TestMemoryTileProvider extends TileProvider {
  _TestMemoryTileProvider() : super(headers: <String, String>{});

  @override
  ImageProvider getImage(TileCoordinates coordinates, TileLayer options) {
    return MemoryImage(TileProvider.transparentImage);
  }
}

ServiceItemModel _buildServiceWithCoverage({
  required String id,
  required String coverageMode,
  required double coverageRadiusKm,
  required List<String> supportedCities,
}) {
  final base = MockServices.all.first;
  return ServiceItemModel(
    id: id,
    categoryId: base.categoryId,
    subcategoryId: base.subcategoryId,
    domainId: base.domainId,
    title: base.title,
    description: base.description,
    providerId: base.providerId,
    providerName: base.providerName,
    providerCity: base.providerCity,
    minPrice: base.minPrice,
    maxPrice: base.maxPrice,
    surveyFee: base.surveyFee,
    surveyRequirement: base.surveyRequirement,
    rating: base.rating,
    completedJobs: base.completedJobs,
    warrantyDays: base.warrantyDays,
    warrantyName: base.warrantyName,
    warrantyCoverage: base.warrantyCoverage,
    warrantyExclusions: base.warrantyExclusions,
    warrantyTerms: base.warrantyTerms,
    sopSteps: base.sopSteps,
    includedItems: base.includedItems,
    excludedItems: base.excludedItems,
    customerRequirements: base.customerRequirements,
    supportedCities: supportedCities,
    serviceModes: base.serviceModes,
    latitude: -6.2560,
    longitude: 106.8095,
    imageIconKey: base.imageIconKey,
    coverageMode: coverageMode,
    coverageRadiusKm: coverageRadiusKm,
  );
}

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues(<String, Object>{});
    ServioRouteMapCard.debugTileProvider = _TestMemoryTileProvider();
    AddressMapPinPreview.debugTileProvider = _TestMemoryTileProvider();
    ServioRouteMapCard.debugRouteFetcher = (from, to) async => OsrmRouteResult(
          points: <LatLng>[from, to],
          distanceKm: 3.4,
          durationMinutes: 12,
          isFallbackStraightLine: false,
        );
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (call) async {
          if (call.method == 'Clipboard.setData') return null;
          return null;
        });
  });

  tearDown(() {
    ServioRouteMapCard.debugTileProvider = null;
    ServioRouteMapCard.debugRouteFetcher = null;
    AddressMapPinPreview.debugTileProvider = null;
    AddressCascadingForm.debugGpsOverride = null;
    FloatingToast.dismiss();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, null);
  });

  Widget buildHarness(
    WidgetTester tester, {
    required Widget home,
    List<String>? pushedRoutes,
    ThemeData? theme,
  }) {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    return MediaQuery(
      data: const MediaQueryData(size: Size(390, 844)),
      child: MaterialApp(
        theme: theme ?? AppTheme.light(),
        onGenerateRoute: (settings) {
          if (settings.name != null) {
            pushedRoutes?.add(settings.name!);
          }
          return MaterialPageRoute<void>(
            settings: settings,
            builder: (_) => Scaffold(body: Text('Route: ${settings.name}')),
          );
        },
        home: home,
      ),
    );
  }

  group('BookingWizardState evaluateCoverage with RADIUS_ONLY / CITY_ONLY / HYBRID', () {
    test('enforces RADIUS_ONLY, CITY_ONLY, and HYBRID provider rules', () {
      final radiusOnlySvc = _buildServiceWithCoverage(
        id: 'srv-radius-only',
        coverageMode: 'RADIUS_ONLY',
        coverageRadiusKm: 10.0,
        supportedCities: const <String>['JKT-SELATAN'],
      );
      final cityOnlySvc = _buildServiceWithCoverage(
        id: 'srv-city-only',
        coverageMode: 'CITY_ONLY',
        coverageRadiusKm: 5.0,
        supportedCities: const <String>['JKT-PUSAT'],
      );
      final hybridSvc = _buildServiceWithCoverage(
        id: 'srv-hybrid',
        coverageMode: 'HYBRID',
        coverageRadiusKm: 5.0,
        supportedCities: const <String>['DEPOK'],
      );

      // RADIUS_ONLY: within 10 km covers even if city is unlisted
      final nearDiffCity = BookingWizardState.initial(
        serviceId: 'srv-radius-only',
        catalogServices: <ServiceItemModel>[radiusOnlySvc],
        catalogProviders: MockProvidersMerchants.providers,
        cityCode: 'JKT-TIMUR',
        cityLabel: 'Jakarta Timur',
        latitude: -6.2600,
        longitude: 106.8200,
      );
      expect(nearDiffCity.evaluateCoverage().isCovered, isTrue);

      // CITY_ONLY: far distance (>5 km) still covered if city matches
      final listedFarCity = BookingWizardState.initial(
        serviceId: 'srv-city-only',
        catalogServices: <ServiceItemModel>[cityOnlySvc],
        catalogProviders: MockProvidersMerchants.providers,
        cityCode: 'JKT-PUSAT',
        cityLabel: 'Jakarta Pusat',
        latitude: -6.1700,
        longitude: 106.8300,
      );
      expect(listedFarCity.evaluateCoverage().isCovered, isTrue);

      // HYBRID: either matching city OR within radius
      final unlistedOutsideRadius = BookingWizardState.initial(
        serviceId: 'srv-hybrid',
        catalogServices: <ServiceItemModel>[hybridSvc],
        catalogProviders: MockProvidersMerchants.providers,
        cityCode: 'BOGOR',
        cityLabel: 'Bogor',
        latitude: -6.5971,
        longitude: 106.8060,
      );
      expect(unlistedOutsideRadius.evaluateCoverage().isCovered, isFalse);
    });
  });

  group('Step 2 Manual Cascading Address + Map Pin + Auto Save', () {
    testWidgets(
      'switches to Isi Alamat Baru, renders AddressCascadingForm + AddressMapPinPreview, saves address & advances to Step 3',
      (tester) async {
        final orderCtrl = createSeededServiceOrderController();
        final locCtrl = createSeededLocationController();
        final catalogCtrl = createSeededDiscoveryController();
        addTearDown(() {
          orderCtrl.dispose();
          locCtrl.dispose();
          catalogCtrl.dispose();
        });

        final regionService = EmsifaRegionService(
          httpClient: MockClient((req) async {
            final path = req.url.path;
            if (path.endsWith('/provinces.json')) {
              return http.Response(
                jsonEncode(<Map<String, String>>[
                  {'id': '31', 'name': 'DKI JAKARTA'},
                ]),
                200,
              );
            }
            if (path.endsWith('/regencies/31.json')) {
              return http.Response(
                jsonEncode(<Map<String, String>>[
                  {
                    'id': '3174',
                    'province_id': '31',
                    'name': 'KOTA JAKARTA SELATAN',
                  },
                ]),
                200,
              );
            }
            if (path.endsWith('/districts/3174.json')) {
              return http.Response(
                jsonEncode(<Map<String, String>>[
                  {
                    'id': '317407',
                    'regency_id': '3174',
                    'name': 'KEBAYORAN BARU',
                  },
                ]),
                200,
              );
            }
            if (path.endsWith('/villages/317407.json')) {
              return http.Response(
                jsonEncode(<Map<String, String>>[
                  {'id': '3174071001', 'district_id': '317407', 'name': 'SENAYAN'},
                ]),
                200,
              );
            }
            return http.Response('[]', 200);
          }),
        );

        AddressCascadingForm.debugGpsOverride = () async => (
          latitude: -6.2442,
          longitude: 106.7988,
          province: 'DKI JAKARTA',
          city: 'KOTA JAKARTA SELATAN',
          district: 'KEBAYORAN BARU',
          village: 'SENAYAN',
          postalCode: '12190',
          street: 'Jl. Senopati No. 77',
        );

        final initialAddrCount = locCtrl.savedAddresses.length;

        await tester.pumpWidget(
          buildHarness(
            tester,
            home: BookingWizardScreen(
              serviceOrderController: orderCtrl,
              locationController: locCtrl,
              catalogController: catalogCtrl,
              regionService: regionService,
              serviceId: 'srv-cuci-ac',
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Fill Step 1 and advance to Step 2
        await tester.enterText(
          find.byKey(const ValueKey('wizard_brand_field')),
          'Daikin',
        );
        await tester.enterText(
          find.byKey(const ValueKey('wizard_issue_field')),
          'AC ruang kerja tidak dingin sejak semalam',
        );
        await tester.tap(find.text('Lanjut ke Lokasi'));
        await tester.pumpAndSettle();

        expect(find.text('Langkah 2 dari 4'), findsOneWidget);
        expect(find.byKey(const ValueKey('wizard_mode_address_book')), findsOneWidget);
        expect(find.byKey(const ValueKey('wizard_mode_manual_address')), findsOneWidget);

        // Switch to Isi Alamat Baru
        await tester.tap(find.byKey(const ValueKey('wizard_mode_manual_address')));
        await tester.pumpAndSettle();

        expect(find.byType(AddressCascadingForm), findsOneWidget);
        expect(find.byType(AddressMapPinPreview), findsOneWidget);
        expect(find.byType(FlutterMap), findsOneWidget);

        // Use GPS autofill helper to populate region + street + coordinates cleanly
        final gpsBtn = find.byKey(const ValueKey('address_gps_autofill_btn'));
        await tester.ensureVisible(gpsBtn);
        await tester.tap(gpsBtn);
        await tester.pumpAndSettle();
        FloatingToast.dismiss();

        expect(find.text('TERJANGKAU'), findsOneWidget);

        // Advance Step 2 -> automatically validates, saves to LocationController & enters Step 3
        await tester.tap(find.text('Pilih Jadwal'));
        await tester.pumpAndSettle();
        FloatingToast.dismiss();

        expect(find.text('Langkah 3 dari 4'), findsOneWidget);
        expect(locCtrl.savedAddresses.length, initialAddrCount + 1);
        expect(locCtrl.savedAddresses.any((a) => a.streetAddress == 'Jl. Senopati No. 77'), isTrue);
      },
    );
  });

  group('Customer Order Timeline CTA & Split Tracking UIs', () {
    testWidgets(
      'ServiceOrderDetailScreen shows Lacak Live button inside Progres pesanan card for workerOtw and hides on completed',
      (tester) async {
        final controller = createSeededServiceOrderController();
        addTearDown(controller.dispose);
        final pushedRoutes = <String>[];

        await tester.pumpWidget(
          buildHarness(
            tester,
            pushedRoutes: pushedRoutes,
            home: ServiceOrderDetailScreen(
              orderId: 'ord-104',
              serviceOrderController: controller,
            ),
          ),
        );
        await tester.pumpAndSettle();

        final trackBtn = find.byKey(const Key('timeline_live_tracking_btn'));
        expect(trackBtn, findsOneWidget);
        expect(find.text('Lacak Live'), findsOneWidget);

        await tester.ensureVisible(trackBtn);
        await tester.pumpAndSettle();
        await tester.tap(trackBtn);
        await tester.pumpAndSettle();
        expect(pushedRoutes, contains(RouteNames.trackingService('ord-104')));

        // Completed order does not render the OTW timeline tracking CTA
        await tester.pumpWidget(
          buildHarness(
            tester,
            pushedRoutes: pushedRoutes,
            home: ServiceOrderDetailScreen(
              orderId: 'ord-109',
              serviceOrderController: controller,
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('timeline_live_tracking_btn')), findsNothing);
      },
    );

    testWidgets(
      'WorkerJobDetailScreen switches to ServioSplitTrackingShell on workerOtw and surfaces field issue alert at top',
      (tester) async {
        final controller = createSeededWorkerPortalController();

        await tester.pumpWidget(
          buildHarness(
            tester,
            home: WorkerJobDetailScreen(
              jobId: 'ord-w04',
              controller: controller,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(ServioSplitTrackingShell), findsOneWidget);
        expect(find.byType(ServioRouteMapCard), findsOneWidget);
        expect(find.text('Location Tracking'), findsOneWidget);
        expect(find.byKey(const Key('servio_open_gmaps_btn')), findsOneWidget);
        expect(find.byType(DraggableScrollableSheet), findsOneWidget);
        expect(find.text('Saya Sudah Tiba di Lokasi'), findsOneWidget);

        // Tap top warning action to report an issue -> banner displays immediately at top
        await tester.tap(find.byKey(const Key('worker_header_report_issue_button')));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('worker_issue_description_field')),
          'Jalan menuju lokasi sedang ada perbaikan portal',
        );
        await tester.tap(find.text('Kirim Laporan Kendala'));
        await tester.pumpAndSettle();
        FloatingToast.dismiss();

        expect(find.byKey(const Key('worker_active_field_issue_banner')), findsOneWidget);

        // Stop periodic OTW tracking timer before testWidgets invariant check.
        await tester.pumpWidget(const SizedBox.shrink());
        controller.dispose();
        await tester.pump();
      },
    );

    testWidgets(
      'LiveServiceTrackingScreen renders split Location Tracking UI with 10s live controls and waiting-GPS banner when 0,0',
      (tester) async {
        final controller = createSeededServiceOrderController();
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          buildHarness(
            tester,
            home: LiveServiceTrackingScreen(
              orderId: 'ord-104',
              serviceOrderController: controller,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(ServioSplitTrackingShell), findsOneWidget);
        expect(find.byType(ServioRouteMapCard), findsOneWidget);
        expect(find.text('Location Tracking'), findsOneWidget);
        expect(find.byKey(const Key('tracking_last_updated_pill')), findsOneWidget);
        expect(find.byKey(const Key('tracking_waiting_gps_banner')), findsNothing);

        // Test waiting GPS order (0, 0)
        final baseOrder = controller.findOrderById('ord-104')!;
        final waitingOrder = baseOrder.copyWith(
          trackingLat: 0,
          trackingLng: 0,
        );
        final waitCtrl = ServiceOrderController(
          initialOrders: <ServiceOrderModel>[waitingOrder],
        );
        addTearDown(waitCtrl.dispose);
        await tester.pumpWidget(
          buildHarness(
            tester,
            home: LiveServiceTrackingScreen(
              orderId: waitingOrder.id,
              serviceOrderController: waitCtrl,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('tracking_waiting_gps_banner')), findsOneWidget);
        expect(find.textContaining('Menunggu koordinat GPS'), findsOneWidget);
      },
    );

    testWidgets(
      'Map TileLayers configure valid {s}.tile.openstreetmap.fr subdomains + Carto fallback and distinguish Customer Titik Saya vs Worker pins',
      (tester) async {
        final mappedOrder = mapServiceOrder(<String, dynamic>{
          'id': 'ord-bandung-full',
          'order_no': 'SO-20270102-FULL01',
          'status': 'WORKER_ON_THE_WAY',
          'service_offering_id': 'srv-ac-1',
          'provider_org_id': 'org-1',
          'provider_name': 'PT Servio Mandiri Teknik',
          'complaint_text': 'AC tidak dingin',
          'address_snapshot': <String, dynamic>{
            'street_address': 'Jl. Cikajang Raya No. 18',
            'rt_rw': '003/007',
            'village': 'Antapani Tengah',
            'district': 'Antapani',
            'city': 'Kota Bandung',
            'province': 'Jawa Barat',
            'postal_code': '40291',
            'latitude': -6.9147,
            'longitude': 107.6619,
          },
          'visit': <String, dynamic>{
            'last_worker_lat': -6.9210,
            'last_worker_lng': 107.6480,
            'distance_km': 2.1,
            'eta_minutes': 8,
          },
          'assigned_worker': <String, dynamic>{
            'worker_id': 'wrk-1',
            'worker_name': 'Ahmad Teknisi',
            'status': 'ACCEPTED',
          },
        });

        expect(
          mappedOrder.fullFormattedAddress,
          'Jl. Cikajang Raya No. 18, RT/RW 003/007, Kel. Antapani Tengah, Kec. Antapani, Kota Bandung, Jawa Barat 40291',
        );

        final ctrl = ServiceOrderController(initialOrders: [mappedOrder]);
        addTearDown(ctrl.dispose);

        await tester.pumpWidget(
          buildHarness(
            tester,
            home: LiveServiceTrackingScreen(
              orderId: mappedOrder.id,
              serviceOrderController: ctrl,
            ),
          ),
        );
        await tester.pumpAndSettle();

        final routeTileLayer = tester.widget<TileLayer>(
          find.byType(TileLayer).first,
        );
        expect(
          routeTileLayer.urlTemplate,
          'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
        );
        expect(routeTileLayer.subdomains, ['a', 'b', 'c']);
        expect(
          routeTileLayer.fallbackUrl,
          'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
        );
        expect(find.text('Titik Saya'), findsOneWidget);
        expect(find.text('Ahmad Teknisi'), findsWidgets);
        expect(find.text('Titik Saya (Lokasi Layanan)'), findsOneWidget);
        expect(
          find.textContaining('Kel. Antapani Tengah, Kec. Antapani'),
          findsWidgets,
        );

        // Verify AddressMapPinPreview uses valid {s}.tile.openstreetmap.fr subdomains too
        await tester.pumpWidget(
          buildHarness(
            tester,
            home: Scaffold(
              body: AddressMapPinPreview(
                latitude: -6.9147,
                longitude: 107.6619,
                cityLabel: 'Kota Bandung',
                onAdjustPin: (_, _) {},
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        final pinTileLayer = tester.widget<TileLayer>(
          find.byType(TileLayer).first,
        );
        expect(
          pinTileLayer.urlTemplate,
          'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
        );
        expect(pinTileLayer.subdomains, ['a', 'b', 'c']);
      },
    );

    test(
      'WorkerLocationSyncHelper live OTW stream moves WorkerPortalController order trackingLat and trackingLng immediately',
      () async {
        final streamCtrl = StreamController<WorkerGpsSample>.broadcast();
        addTearDown(streamCtrl.close);

        final locationHelper = WorkerLocationSyncHelper(
          isLocationServiceEnabled: () async => true,
          fetchCurrentSample: () async => WorkerGpsSample(
            latitude: -6.9180,
            longitude: 107.6550,
            accuracyMeters: 10,
            timestamp: DateTime.now(),
          ),
          positionStreamFactory: ({bool isOtwActive = false}) =>
              streamCtrl.stream,
        );
        final seededOrders = createSeededWorkerPortalController().orders;
        final otwOrder = seededOrders
            .firstWhere((o) => o.subStatus == ServiceOrderSubStatus.workerOtw)
            .copyWith(
              destinationLat: -6.9147,
              destinationLng: 107.6619,
            );
        final workerCtrl = WorkerPortalController(
          initialOrders: [otwOrder],
          locationHelper: locationHelper,
          canUseRemote: () => true,
        );
        addTearDown(() async {
          await locationHelper.dispose();
          workerCtrl.dispose();
        });

        workerCtrl.ensureActiveTrackingStarted();
        streamCtrl.add(
          WorkerGpsSample(
            latitude: -6.9155,
            longitude: 107.6601,
            accuracyMeters: 8,
            timestamp: DateTime.now(),
          ),
        );
        await Future<void>.delayed(const Duration(milliseconds: 50));

        final updated = workerCtrl.findJobById(otwOrder.id)!;
        expect(updated.trackingLat, closeTo(-6.9155, 0.0001));
        expect(updated.trackingLng, closeTo(107.6601, 0.0001));
        expect(updated.trackingDistanceKm, greaterThan(0));
      },
    );

    testWidgets(
      'BookingWizardScreen saves new manual address via POST /me/addresses and submits POST /orders with new address_id (never old book address)',
      (tester) async {
        final postedOrderBodies = <Map<String, dynamic>>[];
        final postedAddressBodies = <Map<String, dynamic>>[];

        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/provinces.json')) {
            return http.Response(
              jsonEncode([
                {'id': '32', 'name': 'JAWA BARAT'},
              ]),
              200,
            );
          }
          if (path.endsWith('/regencies/32.json')) {
            return http.Response(
              jsonEncode([
                {'id': '3273', 'province_id': '32', 'name': 'KOTA BANDUNG'},
              ]),
              200,
            );
          }
          if (path.endsWith('/districts/3273.json')) {
            return http.Response(
              jsonEncode([
                {'id': '3273140', 'regency_id': '3273', 'name': 'ANTAPANI'},
              ]),
              200,
            );
          }
          if (path.endsWith('/villages/3273140.json')) {
            return http.Response(
              jsonEncode([
                {
                  'id': '3273140001',
                  'district_id': '3273140',
                  'name': 'ANTAPANI TENGAH',
                },
              ]),
              200,
            );
          }
          if (path.contains('nominatim.openstreetmap.org') ||
              request.url.host.contains('nominatim') ||
              request.url.host.contains('photon')) {
            return http.Response(
              jsonEncode([
                {'lat': '-6.9147', 'lon': '107.6619'},
              ]),
              200,
            );
          }
          if (path.endsWith('/me/addresses') && request.method == 'POST') {
            final body = jsonDecode(request.body) as Map<String, dynamic>;
            postedAddressBodies.add(body);
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'id': '11111111-2222-4333-8444-555555555599',
                  'label': body['label'] ?? 'Rumah',
                  'recipientName': body['recipientName'] ?? 'Budi',
                  'phone': body['phone'] ?? '08123456789',
                  'province': body['province'],
                  'city': body['city'],
                  'district': body['district'],
                  'village': body['village'],
                  'postalCode': body['postalCode'] ?? '40291',
                  'addressLine': body['addressLine'],
                  'latitude': -6.9147,
                  'longitude': 107.6619,
                  'isDefault': false,
                },
              }),
              201,
            );
          }
          if (path.endsWith('/orders') && request.method == 'POST') {
            final body = jsonDecode(request.body) as Map<String, dynamic>;
            postedOrderBodies.add(body);
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'id': 'ord-bandung-created',
                  'order_no': 'SO-20270102-NEW01',
                  'status': 'PAID_WAITING_DISPATCH',
                  'phase': 'WORKER_ASSIGNMENT_PENDING',
                  'service_offering_id': body['service_offering_id'],
                  'provider_org_id': 'org-bandung-1',
                  'provider_name': 'Bengkel Bandung',
                  'diagnosis_fee_idr': 0,
                  'complaint_text': body['complaint_text'],
                  'address_snapshot': {
                    'id': body['address_id'],
                    'address_line': body['address_id'],
                    'city': 'Kota Bandung',
                    'district': 'ANTAPANI',
                    'village': 'ANTAPANI TENGAH',
                    'province': 'JAWA BARAT',
                    'postal_code': '40291',
                    'latitude': -6.9147,
                    'longitude': 107.6619,
                  },
                },
              }),
              201,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': []}), 200);
        });

        final tokenStorage = TokenStorage();
        await tokenStorage.saveToken('cust-token');
        final apiClient = ApiClient(
          httpClient: mockClient,
          tokenStorage: tokenStorage,
        );
        final locationCtrl = LocationController(
          initialSavedAddresses: const [
            SavedAddress(
              id: 'addr-old-jkt-1',
              label: 'Rumah Lama',
              recipientName: 'Budi',
              phone: '081234567890',
              province: 'DKI JAKARTA',
              city: 'Jakarta Selatan',
              district: 'Kebayoran Baru',
              village: 'Senayan',
              postalCode: '12190',
              streetAddress: 'Jl. Sudirman Lama No. 1',
              latitude: -6.2297,
              longitude: 106.8075,
              isDefault: true,
              cityCode: 'JKT-SELATAN',
            ),
          ],
          addressService: AddressApiService(
            client: apiClient,
            tokenStorage: tokenStorage,
            baseUrl: 'http://127.0.0.1:8001/api/v1',
          ),
          httpClient: mockClient,
        );
        final orderCtrl = ServiceOrderController(
          apiService: OrderJasaApiService(
            client: apiClient,
            baseUrl: 'http://127.0.0.1:8007/api/v1',
          ),
          canUseRemote: () => true,
        );
        final bandungService = ServiceItemModel(
          id: 'srv-bdg-1',
          categoryId: 'cat-1',
          subcategoryId: 'sub-1',
          domainId: 'repair',
          title: 'Service AC Bandung',
          description: 'Cuci & isi freon',
          providerId: 'prv-bdg-1',
          providerName: 'Bengkel Bandung',
          providerCity: 'Kota Bandung',
          minPrice: 80000,
          maxPrice: 120000,
          surveyFee: 0,
          surveyRequirement: SurveyRequirement.gratis,
          rating: 4.9,
          completedJobs: 10,
          warrantyDays: 30,
          warrantyName: 'Garansi 30 hari',
          warrantyCoverage: 'Kebocoran',
          warrantyExclusions: 'Sparepart',
          warrantyTerms: 'Ketentuan berlaku',
          sopSteps: const ['Cek AC'],
          includedItems: const ['Cuci'],
          excludedItems: const ['Part'],
          customerRequirements: const ['Listrik'],
          supportedCities: const ['BANDUNG'],
          serviceModes: const ['HOME_SERVICE'],
          latitude: -6.9175,
          longitude: 107.6191,
          imageIconKey: 'wrench',
          coverageMode: 'HYBRID',
          coverageRadiusKm: 25.0,
        );
        final catalogCtrl = DiscoveryCatalogController(
          apiService: DiscoveryApiService(httpClient: mockClient),
          useRemoteApi: false,
          initialServices: [bandungService],
          initialProviders: MockProvidersMerchants.providers,
        );
        final regionSvc = EmsifaRegionService(httpClient: mockClient);

        addTearDown(() {
          locationCtrl.dispose();
          orderCtrl.dispose();
          catalogCtrl.dispose();
          regionSvc.close();
          apiClient.close();
        });

        await tester.pumpWidget(
          buildHarness(
            tester,
            home: BookingWizardScreen(
              serviceOrderController: orderCtrl,
              locationController: locationCtrl,
              catalogController: catalogCtrl,
              regionService: regionSvc,
              serviceId: bandungService.id,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Step 1: fill brand + issue -> continue
        await tester.enterText(
          find.byType(TextFormField).at(0),
          'Daikin Inverter',
        );
        await tester.enterText(
          find.byType(TextFormField).at(1),
          'AC bocor air dan tidak dingin',
        );
        await tester.tap(find.text('Lanjut ke Lokasi'));
        await tester.pumpAndSettle();

        // Step 2: switch to Isi Alamat Baru
        await tester.tap(find.byKey(const ValueKey('wizard_mode_manual_address')));
        await tester.pumpAndSettle();

        Future<void> scrollTap(Finder f) async {
          await Scrollable.ensureVisible(
            tester.element(f),
            alignment: 0.45,
            duration: Duration.zero,
          );
          await tester.pumpAndSettle();
          await tester.tap(f);
          await tester.pumpAndSettle();
        }

        await scrollTap(find.byKey(const ValueKey('address_province_dropdown')));
        await tester.tap(find.text('JAWA BARAT').last);
        await tester.pumpAndSettle();

        await scrollTap(find.byKey(const ValueKey('address_city_dropdown')));
        await tester.tap(find.text('KOTA BANDUNG').last);
        await tester.pumpAndSettle();

        await scrollTap(find.byKey(const ValueKey('address_district_dropdown')));
        await tester.tap(find.text('ANTAPANI').last);
        await tester.pumpAndSettle();

        await Scrollable.ensureVisible(
          tester.element(find.byKey(const ValueKey('address_street_field'))),
          alignment: 0.45,
          duration: Duration.zero,
        );
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const ValueKey('address_street_field')),
          'Jl. Cikajang Raya No. 18',
        );
        await Scrollable.ensureVisible(
          tester.element(find.byKey(const ValueKey('address_recipient_field'))),
          alignment: 0.45,
          duration: Duration.zero,
        );
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const ValueKey('address_recipient_field')),
          'Nadia Bandung',
        );
        await Scrollable.ensureVisible(
          tester.element(find.byKey(const ValueKey('address_phone_field'))),
          alignment: 0.45,
          duration: Duration.zero,
        );
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const ValueKey('address_phone_field')),
          '081299887766',
        );
        await tester.pumpAndSettle();

        await tester.tap(find.text('Pilih Jadwal'));
        await tester.pumpAndSettle();
        FloatingToast.dismiss();

        expect(postedAddressBodies, isNotEmpty);
        expect(
          postedAddressBodies.single['city'].toString().toUpperCase(),
          contains('BANDUNG'),
        );
        expect(postedAddressBodies.single['district'], 'ANTAPANI');
        expect(
          postedAddressBodies.single['addressLine'],
          'Jl. Cikajang Raya No. 18',
        );

        // Step 3 -> Step 4
        await tester.tap(find.text('Lihat Ringkasan'));
        await tester.pumpAndSettle();

        await scrollTap(find.byKey(const ValueKey('wizard_terms_checkbox')));
        await tester.tap(find.text('Buat Pesanan'));
        await tester.pumpAndSettle();
        FloatingToast.dismiss();

        expect(postedOrderBodies, isNotEmpty);
        expect(
          postedOrderBodies.single['address_id'],
          '11111111-2222-4333-8444-555555555599',
        );
        expect(
          postedOrderBodies.single['address_id'],
          isNot('addr-old-jkt-1'),
        );
      },
    );
  });
}
