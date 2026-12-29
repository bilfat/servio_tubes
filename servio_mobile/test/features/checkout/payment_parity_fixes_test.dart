import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/core/utils/currency_formatter.dart';
import 'package:servio_mobile/features/checkout/widgets/checkout_breakdown_card.dart';
import 'package:servio_mobile/features/checkout/widgets/payment_instruction_panel.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_models.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_api_service.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_json_mappers.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/screens/service_payment_screen.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';
import 'package:servio_mobile/features/service_orders/widgets/service_payment_sections.dart';
import 'package:servio_mobile/features/spay/services/finance_api_service.dart';
import 'package:servio_mobile/shared/widgets/floating_toast.dart';
import 'package:servio_mobile/shared/widgets/servio_button.dart';

ServiceOrderModel _makeServiceOrder({
  String id = 'ord-jasa-1',
  ServicePaymentMethod? method = ServicePaymentMethod.bcaVa,
}) {
  return ServiceOrderModel(
    id: id,
    orderNumber: 'JSA-2026-001',
    mainStatus: ServiceOrderMainStatus.pendingPayment,
    subStatus: ServiceOrderSubStatus.diagnosisPending,
    serviceId: 'srv-1',
    serviceTitle: 'Servis AC Split',
    providerId: 'prov-1',
    providerName: 'Bengkel AC Jaya',
    brand: 'Daikin',
    issueDetails: 'Kurang dingin',
    addressStreet: 'Jl. Kemang 1',
    cityCode: 'JKT-SELATAN',
    cityLabel: 'Jakarta Selatan',
    scheduleMode: 'TODAY',
    scheduledDateLabel: 'Hari ini',
    scheduledTimeLabel: '10:00',
    surveyFee: 50000,
    paymentMethod: method,
  );
}

CheckoutGroupModel _makeCheckoutGroup({
  String id = 'chk-1',
  ProductPaymentChannel channel = ProductPaymentChannel.vaMandiri,
  int customerPaymentFee = 4440,
  int totalAmount = 154440,
}) {
  final now = DateTime.now();
  return CheckoutGroupModel(
    id: id,
    checkoutNumber: 'CHK-2026-001',
    paymentStatus: CheckoutPaymentStatus.pending,
    paymentChannel: channel,
    orderIds: const ['ord-1'],
    itemsSubtotal: 130000,
    shippingFee: 18000,
    customerServiceFee: 2000,
    customerPaymentFee: customerPaymentFee,
    customerTax: 0,
    totalAmount: totalAmount,
    recipientName: 'Budi',
    recipientPhone: '081234567890',
    addressStreet: 'Jl. Kemang 1',
    cityLabel: 'Jakarta Selatan',
    checkoutDeadline: now.add(const Duration(hours: 6)),
    channelDeadline: now.add(const Duration(minutes: 30)),
    createdAt: now,
  );
}

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  tearDown(FloatingToast.dismiss);

  group('Order Jasa (05B) payment parity & switch guard', () {
    test(
      'syncPaymentDetailsRemote does NOT call switch-method when backend returns VA_BCA for bcaVa',
      () async {
        var switchMethodCalls = 0;
        final mockJasa = MockClient((req) async {
          if (req.url.path.endsWith('/orders/ord-jasa-1/payments')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'obligations': [
                    {
                      'id': 'obl-1',
                      'state': 'PENDING',
                      'active_finance_payment_id': 'pay-fin-1',
                      'attempts': [
                        {
                          'is_current': true,
                          'finance_payment_id': 'pay-fin-1',
                          'method': 'VA_BCA',
                          'amount_due_idr': 50000,
                        },
                      ],
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/orders/ord-jasa-1') &&
              req.method == 'GET') {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'id': 'ord-jasa-1',
                  'order_no': 'JSA-2026-001',
                  'status': 'PENDING_DIAGNOSIS_PAYMENT',
                  'diagnosis_fee_idr': 50000,
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/payments/switch-method')) {
            switchMethodCalls += 1;
            return http.Response(jsonEncode({'success': false}), 500);
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final mockFinance = MockClient((req) async {
          if (req.url.path.endsWith('/payments/pay-fin-1')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'payment_id': 'pay-fin-1',
                  'status': 'PENDING',
                  'method': 'VA_BCA',
                  'channel_code': 'VA_BCA',
                  'base_amount_idr': 50000,
                  'gateway_fee_idr': 4440,
                  'amount_idr': 54440,
                  'payment_instruction': {'va_number': '39010812345678'},
                },
              }),
              200,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final controller = ServiceOrderController(
          apiService: OrderJasaApiService(
            client: ApiClient(tokenStorage: TokenStorage(), httpClient: mockJasa),
            baseUrl: 'http://127.0.0.1:8007/api/v1/order-jasa',
          ),
          financeApiService: FinanceApiService(
            client: ApiClient(
              tokenStorage: TokenStorage(),
              httpClient: mockFinance,
            ),
            baseUrl: 'http://127.0.0.1:8006/api/v1',
          ),
          canUseRemote: () => true,
          initialOrders: [_makeServiceOrder()],
        );
        addTearDown(controller.dispose);

        final meta = await controller.syncPaymentDetailsRemote(
          'ord-jasa-1',
          switchToMethod: ServicePaymentMethod.bcaVa,
        );

        expect(switchMethodCalls, 0);
        expect(meta, isNotNull);
        expect(meta!.vaNumber, '39010812345678');
        expect(meta.baseAmountIdr, 50000);
        expect(meta.gatewayFeeIdr, 4440);
        expect(meta.amountIdr, 54440);
      },
    );

    testWidgets(
      'ServicePaymentScreen live mode shows VA_PERMATA, live fee/total, no fake VA, and Cek Status never triggers switch-method',
      (tester) async {
        tester.view.physicalSize = const Size(390, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        var switchCalls = 0;
        var syncCalls = 0;
        final mockJasa = MockClient((req) async {
          if (req.url.path.endsWith('/orders/ord-jasa-1/payments')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'obligations': [
                    {
                      'id': 'obl-1',
                      'state': 'PENDING',
                      'active_finance_payment_id': 'pay-fin-2',
                      'attempts': [
                        {
                          'is_current': true,
                          'finance_payment_id': 'pay-fin-2',
                          'method': 'VA_BCA',
                          'amount_due_idr': 50000,
                        },
                      ],
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/orders/ord-jasa-1') &&
              req.method == 'GET') {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'id': 'ord-jasa-1',
                  'order_no': 'JSA-2026-001',
                  'status': 'PENDING_DIAGNOSIS_PAYMENT',
                  'diagnosis_fee_idr': 50000,
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/payments/switch-method')) {
            switchCalls += 1;
            return http.Response(jsonEncode({'message': 'Gagal switch'}), 503);
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final mockFinance = MockClient((req) async {
          if (req.url.path.endsWith('/payments/pay-fin-2')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'payment_id': 'pay-fin-2',
                  'status': 'PENDING',
                  'method': 'VA_BCA',
                  'channel_code': 'VA_BCA',
                  'base_amount_idr': 50000,
                  'gateway_fee_idr': 4440,
                  'amount_idr': 54440,
                  'payment_instruction': {},
                },
              }),
              200,
            );
          }
          if (req.url.path.endsWith('/payments/pay-fin-2/sync-status')) {
            syncCalls += 1;
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'payment_id': 'pay-fin-2',
                  'status': 'PENDING',
                  'method': 'VA_BCA',
                  'channel_code': 'VA_BCA',
                  'base_amount_idr': 50000,
                  'gateway_fee_idr': 4440,
                  'amount_idr': 54440,
                  'synced': true,
                  'payment_instruction': {},
                },
              }),
              200,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final controller = ServiceOrderController(
          apiService: OrderJasaApiService(
            client: ApiClient(tokenStorage: TokenStorage(), httpClient: mockJasa),
            baseUrl: 'http://127.0.0.1:8007/api/v1/order-jasa',
          ),
          financeApiService: FinanceApiService(
            client: ApiClient(
              tokenStorage: TokenStorage(),
              httpClient: mockFinance,
            ),
            baseUrl: 'http://127.0.0.1:8006/api/v1',
          ),
          canUseRemote: () => true,
          initialOrders: [_makeServiceOrder()],
        );
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: ServicePaymentScreen(
              paymentId: 'ord-jasa-1',
              serviceOrderController: controller,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // VA_PERMATA is available in live mode.
        expect(find.text('Permata Virtual Account'), findsOneWidget);
        // No fabricated VA in live mode when backend returns empty instruction.
        expect(find.text('Menunggu nomor Virtual Account...'), findsOneWidget);
        expect(find.textContaining('8801 0812'), findsNothing);
        // Scroll down to PaymentBreakdownCard & check button so lazy ListView builds them.
        await tester.scrollUntilVisible(
          find.text('Biaya Admin Kanal Pembayaran'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        // Live fee & total displayed.
        expect(find.text(CurrencyFormatter.formatIdr(4440)), findsWidgets);
        expect(find.text(CurrencyFormatter.formatIdr(54440)), findsWidgets);

        // Tap Cek Status Pembayaran -> sync-status called, switch-method NEVER called.
        final checkBtn = find.text('Cek Status Pembayaran');
        await tester.scrollUntilVisible(
          checkBtn,
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(checkBtn);
        await tester.pumpAndSettle();

        expect(syncCalls, 1);
        expect(switchCalls, 0);
        FloatingToast.dismiss();

        // Tap Permata Virtual Account when switch-method returns 503 -> reverts & shows error toast.
        final permataTile = find.text('Permata Virtual Account');
        await tester.scrollUntilVisible(
          permataTile,
          -200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.ensureVisible(permataTile);
        await tester.pump();
        await tester.tap(permataTile);
        await tester.pumpAndSettle();

        expect(switchCalls, 1);
        expect(find.textContaining('Nomor Virtual Account (BCA Virtual Account)'), findsOneWidget);
        expect(find.textContaining('Nomor Virtual Account (Permata Virtual Account)'), findsNothing);
        FloatingToast.dismiss();
      },
    );

    testWidgets(
      'PaymentInstructionCard in remote mode uses live billerCodeOverride and never hardcodes 70012',
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: PaymentInstructionCard(
                method: ServicePaymentMethod.mandiriVa,
                vaNumber: '',
                billerCodeOverride: null,
                isRemoteMode: true,
                onCopyVa: () {},
              ),
            ),
          ),
        );
        expect(find.text('70012'), findsNothing);
        expect(find.text('Menunggu kode biller...'), findsOneWidget);
        expect(find.text('Menunggu Bill Key...'), findsOneWidget);

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: PaymentInstructionCard(
                method: ServicePaymentMethod.mandiriVa,
                vaNumber: '9988776655',
                billerCodeOverride: '70999',
                isRemoteMode: true,
                onCopyVa: () {},
              ),
            ),
          ),
        );
        expect(find.text('70999'), findsOneWidget);
        expect(find.text('9988776655'), findsOneWidget);
        expect(find.text('70012'), findsNothing);
      },
    );
  });

  group('Order Barang (05A) payment parity & instruction guard', () {
    test(
      'createCheckoutRemote parses fee/total/biller_code and keeps cart items; loadCheckoutPaymentMetaRemote preserves totalAmount if Finance fails',
      () async {
        final mock05a = MockClient((req) async {
          if (req.url.path.endsWith('/checkouts') && req.method == 'POST') {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'id': 'chk-1',
                  'checkout_number': 'CHK-2026-001',
                  'payment_status_projection': 'PENDING',
                  'customer_subtotal_idr': 130000,
                  'customer_shipping_total_idr': 18000,
                  'customer_app_fee_idr': 2000,
                  'customer_tax_total_idr': 0,
                  'customer_total_idr': 150000,
                  'orders': [],
                },
              }),
              201,
            );
          }
          if (req.url.path.endsWith('/checkouts/chk-1/payment-intents')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'finance_payment_id': 'pay-fin-mandiri',
                  'method': 'VA_MANDIRI',
                  'status': 'PENDING',
                  'base_amount_idr': 150000,
                  'gateway_fee_idr': 4440,
                  'amount_idr': 154440,
                  'payment_instruction': {
                    'biller_code': '70123',
                    'bill_key': '5544332211',
                  },
                },
              }),
              201,
            );
          }
          if (req.url.path.endsWith('/checkouts/chk-1/payment')) {
            // Order-barang showPayment returns base_amount only (no gateway_fee_idr).
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'finance_payment_id': 'pay-fin-mandiri',
                  'payment_status': 'PENDING',
                  'amount_idr': 150000,
                },
              }),
              200,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
        });

        final mockFinanceDown = MockClient((req) async {
          if (req.url.path.endsWith('/payment-channels/active')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'channels': [
                    {
                      'code': 'VA_PERMATA',
                      'fee_type': 'FIXED',
                      'fee_fixed_idr': 4440,
                      'estimated_fee_idr': 4440,
                    },
                    {
                      'code': 'QRIS',
                      'fee_type': 'PERCENTAGE',
                      'fee_percentage': 0.78,
                      'estimated_fee_idr': 1560,
                    },
                  ],
                },
              }),
              200,
            );
          }
          return http.Response('Service unavailable', 503);
        });

        final cart = CartController()
          ..addItem(
            productId: 'p1',
            variantId: 'v1',
            title: 'Freon R32',
            variantName: '800g',
            merchantId: 'mrc-1',
            merchantName: 'Sentra HVAC',
            unitPrice: 130000,
            stock: 5,
          );
        addTearDown(cart.dispose);

        final controller = ProductOrderController(
          apiService: OrderBarangApiService(
            client: ApiClient(tokenStorage: TokenStorage(), httpClient: mock05a),
            baseUrl: 'http://127.0.0.1:8005/api/v1',
          ),
          financeApiService: FinanceApiService(
            client: ApiClient(
              tokenStorage: TokenStorage(),
              httpClient: mockFinanceDown,
            ),
            baseUrl: 'http://127.0.0.1:8006/api/v1',
          ),
          canUseRemote: () => true,
        );
        addTearDown(controller.dispose);

        final created = await controller.createCheckoutRemote(
          cartController: cart,
          addressId: 'addr-1',
          recipientName: 'Budi',
          recipientPhone: '081234',
          addressStreet: 'Jl. Kemang 1',
          paymentChannel: ProductPaymentChannel.vaMandiri,
        );

        expect(created, isNotNull);
        expect(created!.customerPaymentFee, 4440);
        expect(created.totalAmount, 154440);
        expect(
          controller.paymentIntentFor('chk-1')?.billerCode,
          '70123',
        );
        expect(
          controller.paymentIntentFor('chk-1')?.vaNumber,
          '5544332211',
        );
        expect(cart.items, isNotEmpty);

        // Finance :8006 returns 503 -> must NOT overwrite totalAmount with 150000.
        await controller.loadCheckoutPaymentMetaRemote('chk-1');
        expect(controller.findCheckoutById('chk-1')?.totalAmount, 154440);
        expect(controller.findCheckoutById('chk-1')?.customerPaymentFee, 4440);

        final fees = await controller.fetchChannelFeesRemote(amountIdr: 200000);
        expect(fees['VA_PERMATA'], 4440);
        expect(fees['QRIS'], 1560);
      },
    );

    testWidgets(
      'PaymentInstructionPanel in remote mode omits empty biller code parens and hardcoded 70012',
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: PaymentInstructionPanel(
                checkout: _makeCheckoutGroup(),
                isRemoteMode: true,
                billerCodeOverride: null,
                vaNumberOverride: null,
                onRegenerateQr: () {},
              ),
            ),
          ),
        );

        expect(find.text('70012'), findsNothing);
        expect(find.textContaining('()'), findsNothing);
        expect(find.text('Menunggu kode biller...'), findsOneWidget);
        expect(find.text('Menunggu Bill Key...'), findsOneWidget);
      },
    );

    testWidgets(
      'CheckoutStickyPayBar disables button when isDisabled or isLoading',
      (tester) async {
        var tapped = 0;
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: CheckoutStickyPayBar(
                grandTotal: 154440,
                isDisabled: true,
                onPay: () => tapped += 1,
              ),
            ),
          ),
        );
        final btnDisabled = tester.widget<ServioButton>(
          find.byType(ServioButton),
        );
        expect(btnDisabled.onPressed, isNull);
        expect(tapped, 0);

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: CheckoutStickyPayBar(
                grandTotal: 154440,
                isLoading: true,
                onPay: () => tapped += 1,
              ),
            ),
          ),
        );
        final btnLoading = tester.widget<ServioButton>(
          find.byType(ServioButton),
        );
        expect(btnLoading.isLoading, isTrue);
        expect(btnLoading.onPressed, isNull);
      },
    );

    test(
      'mapCheckoutGroup sums product_subtotal_idr & shipping_customer_idr from orders when header omits them',
      () {
        final group = mapCheckoutGroup({
          'id': '01MAAHD169V6DR87GN92SGXA3Y',
          'customer_total_idr': 110858,
          'payment_status_projection': 'PENDING',
          'orders': [
            {
              'id': 'ord-1',
              'product_subtotal_idr': 100000,
              'shipping_customer_idr': 10000,
              'app_fee_allocated_idr': 0,
              'customer_tax_allocated_idr': 0,
              'customer_total_idr': 110000,
            },
          ],
        });

        expect(group.itemsSubtotal, 100000);
        expect(group.shippingFee, 10000);
        expect(group.customerServiceFee, 0);
        expect(group.customerTax, 0);
        expect(group.totalAmount, 110858);
      },
    );

    testWidgets(
      'PaymentInstructionPanel does NOT render fake QrMatrixPreview in remote mode or when Midtrans QR image fails',
      (tester) async {
        final checkout = _makeCheckoutGroup(channel: ProductPaymentChannel.qris);

        // Case 1: remote mode, no qrUrl yet
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: PaymentInstructionPanel(
                checkout: checkout,
                isRemoteMode: true,
                onRegenerateQr: () {},
              ),
            ),
          ),
        );
        expect(
          find.byKey(const ValueKey('product_qris_matrix_preview')),
          findsNothing,
        );
        expect(
          find.text('Menunggu instruksi pembayaran resmi dari gateway...'),
          findsOneWidget,
        );

        // Case 2: qrUrl present but Image.network fails (mocked 400 in test env)
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: PaymentInstructionPanel(
                checkout: checkout,
                isRemoteMode: true,
                paymentIdOverride: 'pay-midtrans-123',
                qrUrlOverride:
                    'https://api.sandbox.midtrans.com/v2/qris/fake/qr-code',
                onRegenerateQr: () {},
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.byKey(const ValueKey('product_qris_matrix_preview')),
          findsNothing,
        );
        expect(
          find.byKey(const ValueKey('product_qris_load_error')),
          findsOneWidget,
        );
        expect(
          find.byKey(const ValueKey('product_copy_qris_url_btn')),
          findsOneWidget,
        );
      },
    );
  });
}
