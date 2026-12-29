import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:servio_mobile/core/constants/app_constants.dart';
import 'package:servio_mobile/core/constants/servio_city_coverage.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/core/state/location_controller.dart';
import 'package:servio_mobile/features/location/models/saved_address.dart';
import '../../fixtures/test_seeded_controllers.dart';

void main() {
  group('ServioCityCoverage', () {
    test('provides official cities, name/code lookup, and nearest centroid resolution', () {
      expect(
        AppConstants.officialCities.any((c) => c.code == 'JKT-BARAT'),
        isTrue,
      );
      expect(
        ServioCityCoverage.officialCities.any((c) => c.code == 'JKT-SELATAN'),
        isTrue,
      );
      expect(ServioCityCoverage.findCityByCode('BANDUNG')?.label, 'Bandung');
      expect(
        ServioCityCoverage.findCityByName('Kota Adm. Jakarta Selatan')?.code,
        'JKT-SELATAN',
      );
      expect(
        ServioCityCoverage.nearestCity(-6.9175, 107.6191).code,
        'BANDUNG',
      );
    });
  });

  group('LocationController', () {
    test('starts cleanly empty by default and updates active location with real GPS provider', () async {
      final clean = LocationController();
      addTearDown(clean.dispose);
      expect(clean.savedAddresses, isEmpty);

      final mockClient = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'address': {
              'city': 'Jakarta Selatan',
              'suburb': 'Kebayoran Baru',
            },
          }),
          200,
        ),
      );
      final controller = LocationController(
        initialSavedAddresses: testSeededAddresses,
        gpsPositionProvider: () async =>
            (latitude: -6.2442, longitude: 106.7988),
        httpClient: mockClient,
      );
      addTearDown(controller.dispose);

      var notifyCount = 0;
      controller.addListener(() => notifyCount++);

      expect(controller.savedAddresses.length, greaterThanOrEqualTo(2));
      expect(
        controller.savedAddresses.any((a) => a.city == 'Jakarta Selatan'),
        isTrue,
      );
      expect(
        controller.savedAddresses.any((a) => a.city == 'Jakarta Barat'),
        isTrue,
      );
      expect(controller.activeLocation.label, isNotEmpty);

      final gpsResult = await controller.detectGps();
      expect(gpsResult.success, isTrue);
      expect(controller.isGpsActive, isTrue);
      expect(controller.activeLocation.isGpsActive, isTrue);
      expect(controller.activeLocation.cityCode, 'JKT-SELATAN');
      expect(notifyCount, greaterThanOrEqualTo(2));

      final notifyBeforeSelect = notifyCount;
      final jakartaBarat = controller.savedAddresses.firstWhere(
        (a) => a.city == 'Jakarta Barat',
      );
      controller.selectAddress(jakartaBarat);
      expect(controller.isGpsActive, isFalse);
      expect(controller.activeLocation.cityCode, 'JKT-BARAT');
      expect(controller.activeLocation.latitude, jakartaBarat.latitude);
      expect(notifyCount, notifyBeforeSelect + 1);

      controller.selectCityCode('BANDUNG', 'Bandung');
      expect(controller.activeLocation.cityCode, 'BANDUNG');
      expect(controller.activeLocation.label, 'Bandung');
      expect(controller.isGpsActive, isFalse);
      expect(notifyCount, notifyBeforeSelect + 2);

      const newAddress = SavedAddress(
        id: 'addr-custom-1',
        label: 'Apartemen',
        recipientName: 'Budi Santoso',
        phone: '081234567890',
        province: 'DKI Jakarta',
        city: 'Jakarta Pusat',
        district: 'Menteng',
        village: 'Menteng',
        postalCode: '10310',
        streetAddress: 'Jl. Teuku Umar No. 12',
        rtRw: '002/004',
        landmark: 'Dekat Taman Suropati',
        latitude: -6.1944,
        longitude: 106.8318,
        isDefault: true,
      );
      controller.addAddress(newAddress);
      expect(
        controller.savedAddresses.where((a) => a.isDefault).single.id,
        'addr-custom-1',
      );
      expect(controller.activeLocation.cityCode, 'JKT-PUSAT');
    });

    test('detectGps handles provider errors and Nominatim fallback cleanly', () async {
      final failingCtrl = LocationController(
        gpsPositionProvider: () async => throw StateError('GPS denied'),
      );
      addTearDown(failingCtrl.dispose);

      final failResult = await failingCtrl.detectGps();
      expect(failResult.success, isFalse);
      expect(failResult.message, contains('Gagal mendapatkan koordinat GPS'));
      expect(failingCtrl.isGpsActive, isFalse);
      expect(failingCtrl.isDetectingGps, isFalse);

      final fallbackCtrl = LocationController(
        gpsPositionProvider: () async => (
          latitude: -6.9175,
          longitude: 107.6191,
        ),
        httpClient: MockClient((_) async => http.Response('Upstream error', 502)),
      );
      addTearDown(fallbackCtrl.dispose);

      final fallbackResult = await fallbackCtrl.detectGps();
      expect(fallbackResult.success, isTrue);
      expect(fallbackCtrl.isGpsActive, isTrue);
      expect(fallbackCtrl.activeLocation.cityCode, 'BANDUNG');
      expect(fallbackCtrl.activeLocation.label, 'Bandung (GPS Aktif)');
    });
  });

  group('CartController', () {
    test('merges duplicate product+variant items clamped at stock and computes totals', () {
      final cart = CartController();
      addTearDown(cart.dispose);

      var notifyCount = 0;
      cart.addListener(() => notifyCount++);

      expect(cart.items, isEmpty);
      expect(cart.totalItemCount, 0);

      cart.addItem(
        productId: 'prd-1',
        variantId: 'var-a',
        title: 'Kapasitor AC 30uF',
        variantName: '30uF Original',
        merchantId: 'mrc-1',
        merchantName: 'Toko Dingin Jaya',
        unitPrice: 65000,
        stock: 3,
        quantity: 2,
      );
      expect(cart.items.length, 1);
      expect(cart.totalItemCount, 2);
      expect(cart.selectedSubtotal, 130000);
      expect(notifyCount, 1);

      // Adding same productId + variantId merges and clamps to stock (3)
      cart.addItem(
        productId: 'prd-1',
        variantId: 'var-a',
        title: 'Kapasitor AC 30uF',
        variantName: '30uF Original',
        merchantId: 'mrc-1',
        merchantName: 'Toko Dingin Jaya',
        unitPrice: 65000,
        stock: 3,
        quantity: 5,
      );
      expect(cart.items.length, 1);
      expect(cart.items.first.quantity, 3);
      expect(cart.totalItemCount, 3);

      // Adding different variant creates second line item
      cart.addItem(
        productId: 'prd-1',
        variantId: 'var-b',
        title: 'Kapasitor AC 30uF',
        variantName: '45uF Heavy Duty',
        merchantId: 'mrc-1',
        merchantName: 'Toko Dingin Jaya',
        unitPrice: 85000,
        stock: 5,
        quantity: 1,
      );
      expect(cart.items.length, 2);
      expect(cart.totalItemCount, 4);
      expect(cart.selectedSubtotal, 3 * 65000 + 85000);

      cart.updateQuantity('prd-1', 'var-a', 1);
      expect(cart.totalItemCount, 2);

      cart.updateQuantity('prd-1', 'var-a', 0);
      expect(cart.items.length, 1);
      expect(cart.items.first.variantId, 'var-b');

      cart.removeItem('prd-1', 'var-b');
      expect(cart.items, isEmpty);

      cart.addItem(
        productId: 'prd-2',
        variantId: 'var-1',
        title: 'Freon R32',
        variantName: 'Kaleng 1kg',
        merchantId: 'mrc-1',
        merchantName: 'Toko Dingin Jaya',
        unitPrice: 120000,
        stock: 4,
      );
      expect(cart.totalItemCount, 1);
      cart.clear();
      expect(cart.items, isEmpty);
      expect(cart.totalItemCount, 0);
    });
  });
}
