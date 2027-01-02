import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/core/state/location_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/account/screens/address_book_screen.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/checkout/screens/product_checkout_screen.dart';
import 'package:servio_mobile/features/location/models/saved_address.dart';
import 'package:servio_mobile/features/location/services/address_geocoding_service.dart';
import 'package:servio_mobile/features/location/widgets/address_cascading_form.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_api_service.dart';
import 'package:servio_mobile/shared/widgets/floating_toast.dart';

import '../../fixtures/mock_auth_users.dart';
import '../../fixtures/test_seeded_controllers.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  tearDown(() {
    FloatingToast.dismiss();
  });

  group('SavedAddress.fullAddress deduplication', () {
    test('deduplicates identical village and district names', () {
      const addr = SavedAddress(
        id: 'addr-uuid-1',
        label: 'Rumah',
        recipientName: 'Ahmad Fauzi',
        phone: '+628163344556',
        province: 'JAWA BARAT',
        city: 'Bandung',
        district: 'Antapani Tengah',
        village: 'Antapani Tengah',
        postalCode: '40291',
        streetAddress: 'Jalan Cikajang',
        latitude: -6.918323,
        longitude: 107.664846,
      );

      expect(
        addr.fullAddress,
        'Jalan Cikajang, Antapani Tengah, Bandung, JAWA BARAT 40291',
      );
    });
  });

  group('AddressCascadingForm optional block detail & geocoding', () {
    testWidgets(
      'merges optional Blok/Nomor detail into saved streetAddress while keeping geocoding query clean',
      (tester) async {
        tester.view.physicalSize = const Size(390, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final queriedUrls = <String>[];
        final mockGeoHttp = MockClient((req) async {
          queriedUrls.add(req.url.toString());
          return http.Response(
            jsonEncode([
              {'lat': '-6.9183234', 'lon': '107.6648459'},
            ]),
            200,
          );
        });
        final geocoding = AddressGeocodingService(httpClient: mockGeoHttp);
        addTearDown(geocoding.close);

        final regionService = createMockEmsifaRegionService();
        SavedAddress? submitted;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: AddressCascadingForm(
                  isCustomer: true,
                  regionService: regionService,
                  geocodingService: geocoding,
                  onSubmit: (addr) => submitted = addr,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Pick Provinsi -> Kota -> Kecamatan
        await tester.tap(
          find.byKey(const ValueKey('address_province_dropdown')),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('Jawa Barat').last);
        await tester.pumpAndSettle();

        await tester.tap(find.byKey(const ValueKey('address_city_dropdown')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Bandung').last);
        await tester.pumpAndSettle();

        await tester.tap(
          find.byKey(const ValueKey('address_district_dropdown')),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('Coblong').last);
        await tester.pumpAndSettle();

        final streetField = find.byKey(const ValueKey('address_street_field'));
        await tester.ensureVisible(streetField);
        await tester.enterText(streetField, 'Jl. Cikajang');
        await tester.pumpAndSettle();

        final detailField = find.byKey(
          const ValueKey('address_block_detail_field'),
        );
        await tester.ensureVisible(detailField);
        await tester.enterText(detailField, 'Blok A No. 12');
        await tester.pumpAndSettle();

        final submitBtn = find.byKey(const ValueKey('address_submit_btn'));
        await tester.ensureVisible(submitBtn);
        await tester.tap(submitBtn);
        await tester.pumpAndSettle();

        expect(submitted, isNotNull);
        expect(submitted!.streetAddress, 'Jl. Cikajang, Blok A No. 12');
        expect(submitted!.village, isEmpty);
        expect(submitted!.latitude, closeTo(-6.918323, 0.001));
        expect(submitted!.longitude, closeTo(107.664846, 0.001));
        // Geocoding query should not include optional block detail text
        expect(
          queriedUrls.any((u) => u.toLowerCase().contains('blok')),
          isFalse,
        );
      },
    );
  });

  group('ProductCheckoutScreen quote errors & Buku Alamat selection sync', () {
    testWidgets(
      'displays real backend shipping error, avoids stuck loading & false free shipping, and recalculates on selected address from Buku Alamat',
      (tester) async {
        tester.view.physicalSize = const Size(390, 844);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final tokenStorage = TokenStorage();
        await tokenStorage.saveToken('tok-test');

        final quotedAddressIds = <String>[];
        final mockClient = MockClient((req) async {
          if (req.url.path.endsWith('/cart')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'groups': [
                    {
                      'merchant_org_id': 'mrc-glodok',
                      'merchant_name': 'Sinar AC & Sparepart Glodok',
                      'items': [
                        {
                          'id': 'ci-1',
                          'product_id': 'p1',
                          'variant_id': 'v1',
                          'product_title': 'baut',
                          'variant_name': 'Standard',
                          'unit_price_idr': 1000,
                          'quantity': 1,
                          'stock_qty': 10,
                          'selected': true,
                        },
                      ],
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/checkout-quotes')) {
            final body = jsonDecode(req.body) as Map<String, dynamic>;
            final addressId = (body['address_id'] ?? '').toString();
            quotedAddressIds.add(addressId);
            if (addressId == 'uuid-bdg') {
              return http.Response(
                jsonEncode({
                  'success': false,
                  'code': 'ORDER_VALIDATION_FAILED',
                  'message':
                      'Jarak pengiriman (119.4 km) melebihi jangkauan maksimum toko (80 km).',
                }),
                422,
              );
            }
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'total_products_subtotal_idr': 1000,
                  'total_shipping_fee_idr': 12000,
                  'customer_app_fee_idr': 0,
                  'tax_idr': 0,
                  'customer_grand_total_idr': 13000,
                  'merchant_orders': [
                    {
                      'merchant_org_id': 'mrc-glodok',
                      'product_subtotal_idr': 1000,
                      'shipping_fee_idr': 12000,
                      'distance_km': 4.2,
                      'distance_method': 'HAVERSINE',
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/active-customer-fee')) {
            return http.Response(jsonEncode({'data': {}}), 200);
          }
          return http.Response(jsonEncode({'data': {}}), 200);
        });

        final apiClient = ApiClient(
          httpClient: mockClient,
          tokenStorage: tokenStorage,
        );
        final orderApi = OrderBarangApiService(
          client: apiClient,
          tokenStorage: tokenStorage,
          baseUrl: 'http://127.0.0.1:8005/api/v1',
        );
        final orderCtrl = ProductOrderController(
          apiService: orderApi,
          canUseRemote: () => true,
        );

        const addrBandung = SavedAddress(
          id: 'uuid-bdg',
          label: 'Rumah Bandung',
          recipientName: 'Ahmad Fauzi',
          phone: '+628163344556',
          province: 'JAWA BARAT',
          city: 'Bandung',
          district: 'Antapani Tengah',
          village: 'Antapani Tengah',
          postalCode: '40291',
          streetAddress: 'Jalan Cikajang',
          latitude: -6.918323,
          longitude: 107.664846,
          isDefault: true,
        );
        const addrJakarta = SavedAddress(
          id: 'uuid-jkt',
          label: 'Kantor Jakarta',
          recipientName: 'Ahmad Fauzi',
          phone: '+628163344556',
          province: 'DKI JAKARTA',
          city: 'Jakarta Pusat',
          district: 'Senen',
          village: 'Kramat',
          postalCode: '10450',
          streetAddress: 'Jl. Salemba Raya No. 10',
          latitude: -6.1805,
          longitude: 106.8284,
          isDefault: false,
        );

        final locationCtrl = LocationController(
          initialSavedAddresses: const [addrBandung, addrJakarta],
        );
        final session = AppSessionController();
        await session.loginDemoRole(ServioRole.customer);
        final cart = CartController(
          apiService: orderApi,
          canUseRemote: () => true,
        );
        await cart.syncFromRemote();

        addTearDown(() {
          apiClient.close();
          orderCtrl.dispose();
          locationCtrl.dispose();
          session.dispose();
          cart.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            onGenerateRoute: (settings) {
              if (settings.name?.startsWith(RouteNames.profileAddresses) ??
                  false) {
                return MaterialPageRoute<bool>(
                  builder: (_) => AddressBookScreen(
                    session: session,
                    locationController: locationCtrl,
                    selectAndReturn: true,
                  ),
                );
              }
              return null;
            },
            home: ProductCheckoutScreen(
              cartController: cart,
              locationController: locationCtrl,
              session: session,
              productOrderController: orderCtrl,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // 1. Shows real backend 422 message (not swallowed generic message)
        expect(
          find.textContaining('melebihi jangkauan maksimum toko (80 km)'),
          findsOneWidget,
        );
        // Does NOT remain stuck on "Sedang menghitung total pesanan..."
        expect(find.text('Sedang menghitung total pesanan...'), findsNothing);
        expect(find.text('Ongkos kirim belum dapat dihitung'), findsOneWidget);
        // Does NOT falsely show "Gratis Ongkir (Rp 0)" on failed quote
        expect(find.text('Gratis Ongkir (Rp 0)'), findsNothing);
        expect(find.text('Belum tersedia'), findsWidgets);
        expect(quotedAddressIds, contains('uuid-bdg'));

        // 2. Open Buku Alamat, select Jakarta without changing default, return & recalculate
        await tester.tap(
          find.byKey(const ValueKey('checkout_manage_addresses_btn')),
        );
        await tester.pumpAndSettle();

        final selectJktBtn = find.byKey(
          const ValueKey('address_book_select_uuid-jkt'),
        );
        await tester.ensureVisible(selectJktBtn);
        await tester.tap(selectJktBtn);
        await tester.pumpAndSettle();

        // Default flag remains intact on Bandung
        expect(
          locationCtrl.savedAddresses
              .firstWhere((a) => a.id == 'uuid-bdg')
              .isDefault,
          isTrue,
        );
        expect(locationCtrl.activeLocation.selectedAddressId, 'uuid-jkt');

        final useBtn = find.text('Gunakan alamat ini');
        await tester.ensureVisible(useBtn);
        await tester.tap(useBtn);
        await tester.pumpAndSettle();

        // 3. Error clears and quote recalculates for uuid-jkt
        expect(quotedAddressIds.last, 'uuid-jkt');
        expect(
          find.byKey(const ValueKey('checkout_quote_error_banner')),
          findsNothing,
        );
        expect(find.text('Rp 13.000'), findsWidgets);
      },
    );
  });
}
