import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/checkout/widgets/payment_instruction_panel.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_models.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_api_service.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';

class _StubTokenStorage extends TokenStorage {
  @override
  Future<String?> readToken() async => 'test-bearer-token';
}

CheckoutGroupModel _buildCheckoutGroup({
  ProductPaymentChannel channel = ProductPaymentChannel.qris,
}) {
  final now = DateTime.now();
  return CheckoutGroupModel(
    id: 'chk-retry-1',
    checkoutNumber: 'CHK-RETRY-001',
    paymentStatus: CheckoutPaymentStatus.pending,
    paymentChannel: channel,
    createdAt: now,
    checkoutDeadline: now.add(const Duration(hours: 6)),
    channelDeadline: now.add(const Duration(minutes: 60)),
    orderIds: const <String>['ord-1'],
    itemsSubtotal: 11000,
    shippingFee: 0,
    customerServiceFee: 0,
    customerPaymentFee: 0,
    customerTax: 0,
    totalAmount: 11000,
    recipientName: 'Ahmad',
    recipientPhone: '081234',
    addressStreet: 'Jl. Merdeka',
    cityLabel: 'Bandung',
  );
}

ServiceOrderModel _buildServiceOrder() {
  return ServiceOrderModel(
    id: 'ord-jasa-retry-1',
    orderNumber: 'JSA-RETRY-001',
    mainStatus: ServiceOrderMainStatus.inProgress,
    subStatus: ServiceOrderSubStatus.diagnosisPending,
    serviceId: 'svc-1',
    serviceTitle: 'Servis AC',
    providerId: 'prov-1',
    providerName: 'Teknisi Pro',
    brand: 'Daikin',
    issueDetails: 'AC tidak dingin',
    addressStreet: 'Jl. Merdeka',
    cityCode: 'BDG',
    cityLabel: 'Bandung',
    scheduleMode: 'ASAP',
    scheduledDateLabel: 'Hari ini',
    scheduledTimeLabel: '09:00',
    surveyFee: 35000,
    createdAtLabel: 'Baru saja',
    paymentMethod: ServicePaymentMethod.qris,
  );
}

void main() {
  group('DOKU Checkout resilience & retry flows', () {
    test(
      'createCheckoutRemote preserves checkout group and records syncError if createPaymentIntent fails with 502',
      () async {
        final mock05a = MockClient((req) async {
          if (req.url.path.endsWith('/checkouts')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'checkout_group_id': 'chk-partial-1',
                  'checkout_group_number': 'CHK-PARTIAL-01',
                  'payment_status_projection': 'PENDING',
                  'customer_total_idr': 11000,
                  'orders': [
                    {
                      'id': 'ord-p-1',
                      'order_number': 'ORD-P-1',
                      'status': 'PAYMENT_PENDING',
                      'merchant_org_id': 'mrc-1',
                      'product_subtotal_idr': 11000,
                      'shipping_customer_idr': 0,
                      'customer_total_idr': 11000,
                      'items': const [],
                    },
                  ],
                },
              }),
              201,
            );
          }
          if (req.url.path.endsWith('/payment-intents')) {
            return http.Response('502 Bad Gateway', 502);
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final cart = CartController()
          ..addItem(
            productId: 'p1',
            variantId: 'v1',
            title: 'Baut AC',
            variantName: 'Pack',
            merchantId: 'mrc-1',
            merchantName: 'Tekno Part',
            unitPrice: 11000,
            stock: 5,
          );
        addTearDown(cart.dispose);

        final controller = ProductOrderController(
          apiService: OrderBarangApiService(
            client: ApiClient(tokenStorage: _StubTokenStorage(), httpClient: mock05a),
            baseUrl: 'http://127.0.0.1:8005/api/v1',
          ),
          canUseRemote: () => true,
        );
        addTearDown(controller.dispose);

        final created = await controller.createCheckoutRemote(
          cartController: cart,
          addressId: 'addr-1',
          recipientName: 'Ahmad',
          recipientPhone: '081234',
          addressStreet: 'Jl. Merdeka',
          paymentChannel: ProductPaymentChannel.vaBca,
        );

        expect(created, isNotNull);
        expect(created!.id, 'chk-partial-1');
        expect(created.paymentChannel, ProductPaymentChannel.vaBca);
        expect(controller.findCheckoutById('chk-partial-1'), isNotNull);
        expect(controller.syncError, isNotNull);
      },
    );

    testWidgets(
      'PaymentInstructionPanel shows Buat Sesi DOKU Checkout retry button and error when remote DOKU URL is missing',
      (tester) async {
        var retried = false;
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: SingleChildScrollView(
                child: PaymentInstructionPanel(
                  checkout: _buildCheckoutGroup(channel: ProductPaymentChannel.vaBca),
                  isRemoteMode: true,
                  errorMessage: 'Koneksi ke DOKU Checkout timeout.',
                  onRetrySession: () => retried = true,
                  onRegenerateQr: () {},
                ),
              ),
            ),
          ),
        );

        expect(find.text('Buat Sesi DOKU Checkout'), findsOneWidget);
        expect(find.textContaining('Koneksi ke DOKU Checkout timeout.'), findsOneWidget);

        await tester.tap(find.byKey(const ValueKey('product_retry_doku_btn')));
        await tester.pump();
        expect(retried, isTrue);
      },
    );

    test(
      'syncPaymentDetailsRemote issues missing initial attempt via switch-method when obligation has empty active_finance_payment_id',
      () async {
        var switchCalls = 0;
        final mockJasa = MockClient((req) async {
          if (req.url.path.endsWith('/payments')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'obligations': [
                    {
                      'id': 'obl-missing-1',
                      'state': 'INVOICE_PENDING',
                      'active_finance_payment_id': null,
                      'attempts': const [],
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/payments/switch-method')) {
            switchCalls += 1;
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'payment_id': 'fin-self-healed-1',
                  'method': 'QRIS',
                  'channel_code': 'QRIS',
                  'payment_url': 'https://checkout.doku.com/p/self-healed',
                  'base_amount_idr': 35000,
                  'gateway_fee_idr': 273,
                  'amount_idr': 35273,
                },
              }),
              200,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final controller = ServiceOrderController(
          apiService: OrderJasaApiService(
            client: ApiClient(tokenStorage: _StubTokenStorage(), httpClient: mockJasa),
            baseUrl: 'http://127.0.0.1:8007/api/v1/order-jasa',
          ),
          canUseRemote: () => true,
          initialOrders: [_buildServiceOrder()],
        );
        addTearDown(controller.dispose);

        final meta = await controller.syncPaymentDetailsRemote(
          'ord-jasa-retry-1',
          switchToMethod: ServicePaymentMethod.qris,
        );

        expect(switchCalls, 1);
        expect(meta, isNotNull);
        expect(meta!.paymentUrl, 'https://checkout.doku.com/p/self-healed');
        expect(meta.amountIdr, 35273);
      },
    );

    test(
      'switchPaymentChannelRemote formats Load failed cleanly and clears syncError on retry success',
      () async {
        var attempts = 0;
        final mock05a = MockClient((req) async {
          if (req.url.path.endsWith('/payment-intents')) {
            attempts += 1;
            if (attempts <= 2) {
              // Both initial + automatic 1x ApiClient retry fail -> surfaces to controller
              throw http.ClientException('Load failed', req.url);
            }
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'payment_id': 'fin-recovered-1',
                  'method': 'QRIS',
                  'channel_code': 'QRIS',
                  'amount_idr': 11086,
                  'base_amount_idr': 11000,
                  'gateway_fee_idr': 86,
                  'payment_url': 'https://checkout.doku.com/p/recovered-1',
                  'expires_at': DateTime.now()
                      .add(const Duration(hours: 6))
                      .toIso8601String(),
                },
              }),
              201,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final controller = ProductOrderController(
          apiService: OrderBarangApiService(
            client: ApiClient(
              tokenStorage: _StubTokenStorage(),
              httpClient: mock05a,
              transientRetryDelay: Duration.zero,
            ),
            baseUrl: 'http://127.0.0.1:8005/api/v1',
          ),
          canUseRemote: () => true,
          initialCheckouts: [_buildCheckoutGroup()],
        );
        addTearDown(controller.dispose);

        final first = await controller.switchPaymentChannelRemote(
          'chk-retry-1',
          ProductPaymentChannel.qris,
        );
        expect(first, isNull);
        expect(controller.syncError, isNotNull);
        expect(controller.syncError, isNot(contains('ApiException(')));
        expect(controller.syncError, contains('terputus sementara'));

        final retried = await controller.switchPaymentChannelRemote(
          'chk-retry-1',
          ProductPaymentChannel.qris,
        );
        expect(retried, isNotNull);
        expect(controller.syncError, isNull);
        expect(
          controller.paymentIntentFor('chk-retry-1')?.paymentUrl,
          'https://checkout.doku.com/p/recovered-1',
        );
      },
    );
  });
}
