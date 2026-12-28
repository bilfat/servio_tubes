import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/bookings/screens/booking_wizard_screen.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_photo_gallery_field.dart';
import 'package:servio_mobile/shared/widgets/floating_toast.dart';
import 'package:servio_mobile/shared/widgets/servio_media_picker.dart';
import 'package:servio_mobile/shared/widgets/servio_photo_preview_art.dart';

import '../../fixtures/test_seeded_controllers.dart';

const List<int> _validTestPng = <int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
];

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({
      TokenStorage.tokenKey: 'test_token_media_123',
    });
  });

  tearDown(() {
    FloatingToast.dismiss();
    ServioMediaPicker.debugImagePickerOverride = null;
    ServioMediaPicker.debugVideoPickerOverride = null;
    ServioMediaPicker.debugMultiImagePickerOverride = null;
    WorkerPhotoGalleryField.debugImagePickerOverride = null;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/image_picker'),
          null,
        );
  });

  Widget wrapApp(WidgetTester tester, Widget child, {List<String>? pushed}) {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    return MaterialApp(
      theme: AppTheme.light(),
      onGenerateRoute: (settings) {
        if (settings.name != null) pushed?.add(settings.name!);
        return MaterialPageRoute<void>(
          settings: settings,
          builder: (_) => Scaffold(body: Text('Dest: ${settings.name}')),
        );
      },
      home: child,
    );
  }

  Future<void> fillWizardThroughStep4(WidgetTester tester) async {
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const ValueKey('wizard_brand_field')),
      'Daikin Inverter',
    );
    await tester.enterText(
      find.byKey(const ValueKey('wizard_issue_field')),
      'AC bocor dan keluar bunyi bising',
    );
    final addPhotoBtn = find.byKey(const ValueKey('wizard_add_photo_btn'));
    await tester.ensureVisible(addPhotoBtn);
    await tester.pumpAndSettle();
    await tester.tap(addPhotoBtn);
    await tester.pumpAndSettle();

    // Advance Step 1 -> 2 -> 3 -> 4
    for (var step = 1; step <= 3; step++) {
      await tester.tap(find.text('Lanjut'));
      await tester.pumpAndSettle();
    }
    // Select payment method (srv-perbaikan-ac has Rp 50.000 survey fee) & accept terms on Step 4
    final qrisFinder = find.byKey(const ValueKey('wizard_pay_QRIS'));
    await tester.scrollUntilVisible(
      qrisFinder,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(qrisFinder);
    await tester.pumpAndSettle();
    await tester.tap(qrisFinder);
    await tester.pumpAndSettle();

    final termsFinder = find.byKey(const ValueKey('wizard_terms_checkbox'));
    await tester.scrollUntilVisible(
      termsFinder,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(termsFinder);
    await tester.pumpAndSettle();
    await tester.tap(termsFinder);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'BookingWizard uploads real complaint bytes to /order-jasa/media and sends returned URL in customer_media_refs',
    (tester) async {
      final calls = <String>[];
      Map<String, dynamic>? capturedOrderBody;

      final mockClient = MockClient((request) async {
        calls.add('${request.method} ${request.url.path}');
        if (request.method == 'POST' &&
            request.url.path.endsWith('/order-jasa/media')) {
          expect(request.headers['content-type'], contains('multipart/form-data'));
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'url': '/api/v1/order-jasa/media/customer_media/real_ac_01.png',
              },
            }),
            201,
            headers: {'content-type': 'application/json'},
          );
        }
        if (request.method == 'POST' &&
            request.url.path.endsWith('/order-jasa/orders')) {
          capturedOrderBody =
              jsonDecode(request.body) as Map<String, dynamic>;
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'id': 'ord-live-media-1',
                'order_number': 'SRV-MEDIA-001',
                'status': 'WAITING_PAYMENT',
              },
            }),
            201,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': []}), 200);
      });

      final tokenStorage = TokenStorage();
      final api = OrderJasaApiService(
        client: ApiClient(httpClient: mockClient, tokenStorage: tokenStorage),
        tokenStorage: tokenStorage,
        baseUrl: 'http://127.0.0.1:8007/api/v1',
      );
      final orderCtrl = ServiceOrderController(
        apiService: api,
        canUseRemote: () => true,
      );
      final locationCtrl = createSeededLocationController();
      final pushed = <String>[];
      addTearDown(() {
        orderCtrl.dispose();
        locationCtrl.dispose();
      });

      ServioMediaPicker.debugImagePickerOverride = (_) async => (
        bytes: _validTestPng,
        name: 'keluhan_asli.png',
      );

      await tester.pumpWidget(
        wrapApp(
          tester,
          BookingWizardScreen(
            catalogController: createSeededDiscoveryController(),
            serviceOrderController: orderCtrl,
            locationController: locationCtrl,
            serviceId: 'srv-perbaikan-ac',
          ),
          pushed: pushed,
        ),
      );

      await fillWizardThroughStep4(tester);
      await tester.tap(find.text('Booking & Bayar'));
      await tester.pumpAndSettle();

      expect(
        calls.where((c) => c.endsWith('/order-jasa/media')).length,
        1,
      );
      expect(
        calls.where((c) => c.endsWith('/order-jasa/orders')).length,
        1,
      );
      expect(
        capturedOrderBody?['customer_media_refs'],
        ['/api/v1/order-jasa/media/customer_media/real_ac_01.png'],
      );
      expect(pushed, contains(RouteNames.servicePayment('ord-live-media-1')));
    },
  );

  testWidgets(
    'BookingWizard aborts booking creation when /order-jasa/media upload fails',
    (tester) async {
      final calls = <String>[];

      final mockClient = MockClient((request) async {
        calls.add('${request.method} ${request.url.path}');
        if (request.method == 'POST' &&
            request.url.path.endsWith('/order-jasa/media')) {
          return http.Response(
            jsonEncode({'success': false, 'message': 'Upload gagal'}),
            500,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': []}), 200);
      });

      final tokenStorage = TokenStorage();
      final api = OrderJasaApiService(
        client: ApiClient(httpClient: mockClient, tokenStorage: tokenStorage),
        tokenStorage: tokenStorage,
        baseUrl: 'http://127.0.0.1:8007/api/v1',
      );
      final orderCtrl = ServiceOrderController(
        apiService: api,
        canUseRemote: () => true,
      );
      final locationCtrl = createSeededLocationController();
      addTearDown(() {
        orderCtrl.dispose();
        locationCtrl.dispose();
      });

      ServioMediaPicker.debugImagePickerOverride = (_) async => (
        bytes: _validTestPng,
        name: 'keluhan_gagal.png',
      );

      await tester.pumpWidget(
        wrapApp(
          tester,
          BookingWizardScreen(
            catalogController: createSeededDiscoveryController(),
            serviceOrderController: orderCtrl,
            locationController: locationCtrl,
            serviceId: 'srv-perbaikan-ac',
          ),
        ),
      );

      await fillWizardThroughStep4(tester);
      await tester.tap(find.text('Booking & Bayar'));
      await tester.pumpAndSettle();

      expect(
        calls.where((c) => c.endsWith('/order-jasa/media')).length,
        1,
      );
      expect(
        calls.where((c) => c.endsWith('/order-jasa/orders')),
        isEmpty,
      );
    },
  );

  testWidgets(
    'Unsupported platform picker never fabricates dummy filenames in ServioMediaPicker or WorkerPhotoGalleryField',
    (tester) async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(
            const MethodChannel('plugins.flutter.io/image_picker'),
            (call) async => throw MissingPluginException('No picker plugin'),
          );

      final img = await ServioMediaPicker.pickImageBytes(ImageSource.camera);
      expect(img.unsupported, isTrue);
      expect(img.bytes, isNull);
      expect(img.name, isNull);

      final vid = await ServioMediaPicker.pickVideoBytes(ImageSource.gallery);
      expect(vid.unsupported, isTrue);
      expect(vid.bytes, isNull);
      expect(vid.name, isNull);

      final added = <String>[];
      await tester.pumpWidget(
        wrapApp(
          tester,
          Scaffold(
            body: WorkerPhotoGalleryField(
              title: 'Bukti Kerja',
              photos: const <String>[],
              kind: ServioPhotoArtKind.after,
              addPrefix: 'bukti_kerja_',
              addButtonKey: const Key('worker_add_photo_test_btn'),
              onAddPhoto: added.add,
            ),
          ),
        ),
      );
      await tester.tap(find.byKey(const Key('worker_add_photo_test_btn')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('photo_source_gallery_btn')));
      await tester.pumpAndSettle();

      expect(added, isEmpty);
      expect(find.textContaining('tidak tersedia'), findsWidgets);
    },
  );
}
