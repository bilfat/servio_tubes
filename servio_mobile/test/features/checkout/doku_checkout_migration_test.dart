import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/navigation/payment_deep_link_handler.dart';
import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/checkout/widgets/payment_instruction_panel.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_models.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_api_service.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';
import 'package:servio_mobile/features/service_orders/widgets/service_payment_sections.dart';
import 'package:servio_mobile/features/spay/services/finance_json_mappers.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  GoogleFonts.config.allowRuntimeFetching = false;

  CheckoutGroupModel makeCheckout({
    ProductPaymentChannel channel = ProductPaymentChannel.qris,
  }) {
    final now = DateTime.now();
    return CheckoutGroupModel(
      id: 'chk-doku-1',
      checkoutNumber: 'CHK-DOKU-2026-001',
      paymentStatus: CheckoutPaymentStatus.pending,
      paymentChannel: channel,
      orderIds: const ['ord-prod-1'],
      itemsSubtotal: 100000,
      shippingFee: 10000,
      customerServiceFee: 2000,
      customerPaymentFee: 874,
      customerTax: 0,
      totalAmount: 112874,
      recipientName: 'Budi',
      recipientPhone: '081234567890',
      addressStreet: 'Jl. Merdeka No. 1',
      cityLabel: 'Jakarta Pusat',
      checkoutDeadline: now.add(const Duration(hours: 6)),
      channelDeadline: now.add(const Duration(hours: 6)),
      qrSeedVersion: 1,
      createdAt: now,
    );
  }

  group('DOKU Checkout Mobile Migration', () {
    test('parseDokuCallbackUri parses valid product and service return URIs without trusting query status', () {
      final prodUri = Uri.parse(
        'servio://payment-callback?payment_id=pay-1&invoice=SRV-ABC&order_domain=PRODUCT&checkout_group_id=chk-99&status=SUCCESS',
      );
      final prod = parseDokuCallbackUri(prodUri);
      expect(prod, isNotNull);
      expect(prod!.paymentId, 'pay-1');
      expect(prod.invoice, 'SRV-ABC');
      expect(prod.isServiceOrder, isFalse);
      expect(prod.preferredOrderRef, 'chk-99');

      final svcUri = Uri.parse(
        'servio://payment-callback?payment_id=pay-2&invoice=SRV-DEF&order_domain=SERVICE&order_id=ord-jsa-77',
      );
      final svc = parseDokuCallbackUri(svcUri);
      expect(svc, isNotNull);
      expect(svc!.isServiceOrder, isTrue);
      expect(svc.orderId, 'ord-jsa-77');

      expect(
        parseDokuCallbackUri(Uri.parse('https://servio-tubes.vercel.app/payments/doku-return')),
        isNull,
      );
      expect(
        parseDokuCallbackUri(Uri.parse('servio://other-host?payment_id=1')),
        isNull,
      );
    });

    test('mapFinancePaymentStatus extracts DOKU Checkout payment_url and provider_reference', () {
      final dto = mapFinancePaymentStatus(<String, dynamic>{
        'payment_id': '01DOKUPAY',
        'status': 'PENDING',
        'method': 'QRIS',
        'channel_code': 'QRIS',
        'provider': 'DOKU',
        'gateway_env': 'production',
        'provider_reference': 'SRV-01TESTULID12345678901234',
        'amount_idr': 112874,
        'base_amount_idr': 112000,
        'gateway_fee_idr': 874,
        'synced': false,
        'payment_instruction': <String, dynamic>{
          'type': 'DOKU_CHECKOUT',
          'payment_url': 'https://checkout.doku.com/checkout/session-token-123',
        },
      });

      expect(dto.paymentUrl, 'https://checkout.doku.com/checkout/session-token-123');
      expect(dto.providerReference, 'SRV-01TESTULID12345678901234');
      expect(dto.provider, 'DOKU');
      expect(dto.gatewayEnv, 'production');
      expect(dto.amountIdr, 112874);
    });

    test('OrderBarangApiService & OrderJasaApiService send source=mobile without exposing DOKU secrets', () async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final capturedBodies = <Map<String, dynamic>>[];

      final mockClient = MockClient((req) async {
        if (req.body.isNotEmpty) {
          capturedBodies.add(jsonDecode(req.body) as Map<String, dynamic>);
        }
        return http.Response(
          jsonEncode(<String, dynamic>{
            'success': true,
            'data': <String, dynamic>{
              'payment_id': 'pay-doku-99',
              'method': 'QRIS',
              'channel_code': 'QRIS',
              'provider': 'DOKU',
              'provider_reference': 'SRV-01TESTINVOICEREF123456',
              'status': 'PENDING',
              'amount_idr': 50000,
              'base_amount_idr': 50000,
              'gateway_fee_idr': 0,
              'payment_url': 'https://checkout.doku.com/p/test-token',
              'payment_instruction': <String, dynamic>{
                'type': 'DOKU_CHECKOUT',
                'payment_url': 'https://checkout.doku.com/p/test-token',
              },
            },
          }),
          201,
        );
      });

      final tokenStorage = TokenStorage();
      await tokenStorage.saveToken('test-bearer-token');
      final apiClient = ApiClient(httpClient: mockClient, tokenStorage: tokenStorage);

      final barangApi = OrderBarangApiService(
        client: apiClient,
        baseUrl: 'https://api.example.test/api/v1/order-barang',
      );
      final intent = await barangApi.createPaymentIntent(
        checkoutGroupId: 'chk-1',
        method: 'QRIS',
      );
      expect(intent.paymentUrl, 'https://checkout.doku.com/p/test-token');
      expect(intent.providerReference, 'SRV-01TESTINVOICEREF123456');

      final jasaApi = OrderJasaApiService(
        client: apiClient,
        baseUrl: 'https://api.example.test/api/v1/order-jasa',
      );
      final switched = await jasaApi.switchPaymentMethod(
        orderId: 'ord-1',
        obligationId: 'obl-1',
        paymentMethod: 'VA_BCA',
      );
      expect(switched['payment_url'], 'https://checkout.doku.com/p/test-token');

      expect(capturedBodies.length, 2);
      for (final body in capturedBodies) {
        expect(body['source'], 'mobile');
        expect(body.containsKey('client_id'), isFalse);
        expect(body.containsKey('secret_key'), isFalse);
      }
    });

    testWidgets('PaymentInstructionPanel renders DOKU Checkout CTA and invokes launcher callback', (tester) async {
      var launched = false;
      final checkout = makeCheckout(channel: ProductPaymentChannel.vaBca);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: PaymentInstructionPanel(
                checkout: checkout,
                isRemoteMode: true,
                paymentUrlOverride: 'https://checkout.doku.com/p/product-url',
                providerReferenceOverride: 'SRV-01PRODINVOICE123',
                onLaunchCheckoutUrl: () => launched = true,
                onRegenerateQr: () {},
              ),
            ),
          ),
        ),
      );

      expect(find.byKey(const ValueKey('product_doku_checkout_panel')), findsOneWidget);
      expect(find.text('DOKU Checkout Resmi'), findsOneWidget);
      expect(find.text('SRV-01PRODINVOICE123'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('product_launch_doku_btn')));
      await tester.pump();
      expect(launched, isTrue);
    });

    testWidgets('PaymentInstructionCard renders DOKU Checkout CTA for Service Orders', (tester) async {
      var launched = false;

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: PaymentInstructionCard(
                method: ServicePaymentMethod.qris,
                vaNumber: '',
                isRemoteMode: true,
                paymentUrlOverride: 'https://checkout.doku.com/p/service-url',
                providerReferenceOverride: 'SRV-01SVCINVOICE456',
                onLaunchCheckoutUrl: () => launched = true,
                onCopyVa: () {},
              ),
            ),
          ),
        ),
      );

      expect(find.byKey(const ValueKey('service_doku_checkout_panel')), findsOneWidget);
      expect(find.text('SRV-01SVCINVOICE456'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('service_launch_doku_btn')));
      await tester.pump();
      expect(launched, isTrue);
    });
  });
}
