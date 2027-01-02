import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:servio_mobile/app.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/core/theme/theme_controller.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/customer_ui/customer_ui.dart';
import 'package:servio_mobile/features/after_sales/controllers/after_sales_controller.dart';
import 'package:servio_mobile/features/after_sales/models/after_sales_models.dart';
import 'package:servio_mobile/features/customer_home/screens/customer_phase1_shell_screen.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/product_order_summary_model.dart';
import 'package:servio_mobile/shared/layouts/focused_page_scaffold.dart';
import '../fixtures/test_seeded_controllers.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  group('CustomerFormatters', () {
    test('formats Rupiah without space and service estimates clearly', () {
      expect(CustomerFormatters.rupiah(0), 'Rp0');
      expect(CustomerFormatters.rupiah(150000), 'Rp150.000');
      expect(CustomerFormatters.rupiah(-5000), '-Rp5.000');
      expect(
        CustomerFormatters.serviceEstimate(150000, 300000),
        'Estimasi Rp150.000–Rp300.000',
      );
      expect(
        CustomerFormatters.serviceEstimate(150000, 150000),
        'Mulai Rp150.000',
      );
    });

    test(
      'calculates true remaining warranty ratio and avoids fake 90-day math',
      () {
        final ratio30 = CustomerFormatters.warrantyRemainingRatio(
          remainingDays: 19,
          totalDays: 30,
        );
        expect(ratio30, closeTo(19 / 30, 0.001));
        expect(
          CustomerFormatters.warrantyRemainingRatio(
            remainingDays: 19,
            totalDays: null,
          ),
          isNull,
        );
        expect(
          CustomerFormatters.warrantyRemainingRatio(
            remainingDays: 19,
            totalDays: 0,
          ),
          isNull,
        );
        expect(
          CustomerFormatters.warrantyRemainingRatio(
            remainingDays: 40,
            totalDays: 30,
          ),
          1.0,
        );
        expect(
          CustomerFormatters.warrantyRemainingLabel(0),
          'Masa berlaku berakhir',
        );
        expect(CustomerFormatters.warrantyRemainingLabel(12), 'Sisa 12 hari');
      },
    );

    test(
      'masks bank account numbers and sanitizes technical error strings',
      () {
        expect(CustomerFormatters.maskAccount('1234567890'), '•••• 7890');
        expect(
          CustomerFormatters.friendlyError(
            'SocketException: Failed host lookup',
            fallback: 'Terjadi kendala.',
          ),
          'Koneksi terputus. Periksa internet dan coba lagi.',
        );
        expect(
          CustomerFormatters.friendlyError(
            'HTTP 500 internal DTO payload exception',
            fallback: 'Terjadi kendala. Silakan coba lagi.',
          ),
          'Terjadi kendala. Silakan coba lagi.',
        );
        expect(
          CustomerFormatters.friendlyError(
            'Unauthorized 401 token expired',
            fallback: 'Terjadi kendala.',
          ),
          'Silakan masuk kembali.',
        );
        expect(
          CustomerFormatters.friendlyError(
            'Failed to fetch',
            fallback: 'Terjadi kendala.',
          ),
          'Koneksi terputus. Periksa internet dan coba lagi.',
        );
      },
    );
  });

  group('CustomerStatusMapper', () {
    test('maps product and service statuses to everyday Indonesian labels', () {
      expect(
        CustomerStatusMapper.serviceSubStatus(
          ServiceOrderSubStatus.waitingCustomerConsent,
        ).label,
        'Tinjau biaya',
      );
      expect(
        CustomerStatusMapper.serviceSubStatus(
          ServiceOrderSubStatus.workerOtw,
        ).label,
        'Menuju lokasi',
      );
      expect(
        CustomerStatusMapper.productHubStatus(ProductOrderStatus.dikirim).label,
        'Dikirim',
      );
      expect(
        CustomerStatusMapper.productHubStatus(
          ProductOrderStatus.tiba,
        ).nextActionLabel,
        'Konfirmasi diterima',
      );
      expect(
        CustomerStatusMapper.checkoutPayment(
          CheckoutPaymentStatus.expired,
        ).label,
        'Kedaluwarsa',
      );
    });
  });

  group('CustomerWarrantyMetrics', () {
    test('counts active warranties separately from active claims', () {
      final controller = AfterSalesController(
        initialWarranties: const [
          WarrantyCardModel(
            id: 'w1',
            orderId: 'o1',
            orderNumber: 'ORD-1',
            title: 'Servis AC',
            partnerId: 'p1',
            partnerName: 'Mitra 1',
            category: AfterSalesCategory.service,
            validUntilLabel: '30 Hari',
            remainingDays: 19,
            totalDurationDays: 30,
            quantity: 1,
            termsSummary: 'Garansi servis',
            isActive: true,
          ),
          WarrantyCardModel(
            id: 'w2',
            orderId: 'o2',
            orderNumber: 'ORD-2',
            title: 'Kapasitor',
            partnerId: 'm1',
            partnerName: 'Toko 1',
            category: AfterSalesCategory.product,
            validUntilLabel: 'Berakhir',
            remainingDays: 0,
            totalDurationDays: 30,
            quantity: 1,
            termsSummary: 'Garansi produk',
            isActive: false,
          ),
        ],
        initialCases: const [
          WarrantyClaimCaseModel(
            id: 'c1',
            caseNumber: 'CLM-1',
            warrantyId: 'w3',
            orderId: 'o3',
            orderNumber: 'ORD-3',
            itemTitle: 'Unit AC',
            partnerName: 'Mitra 1',
            category: AfterSalesCategory.service,
            status: AfterSalesMainStatus.underReview,
            chosenSolution: ClaimSolutionType.rework,
            selectedReason: 'Belum dingin',
            description: 'AC kembali tidak dingin setelah 2 hari',
            claimedQuantity: 1,
            claimAmountIdr: 0,
          ),
        ],
      );
      addTearDown(controller.dispose);

      expect(CustomerWarrantyMetrics.activeCount(controller), 1);
      expect(CustomerWarrantyMetrics.activeClaimCount(controller), 1);
    });
  });

  group('ServioCustomerBottomNav', () {
    for (final width in [320.0, 360.0, 390.0, 430.0]) {
      testWidgets(
        'renders 5 locked tabs with no overflow at ${width.toInt()}dp',
        (tester) async {
          await tester.binding.setSurfaceSize(Size(width, 800));
          addTearDown(() => tester.binding.setSurfaceSize(null));

          int selected = 0;
          bool assistantOpened = false;
          await tester.pumpWidget(
            MaterialApp(
              theme: CustomerTheme.light(),
              home: Scaffold(
                bottomNavigationBar: StatefulBuilder(
                  builder: (_, setState) => ServioCustomerBottomNav(
                    currentIndex: selected,
                    onTap: (idx) => setState(() => selected = idx),
                    onAssistantTap: () => setState(() => assistantOpened = true),
                  ),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();

          for (final label in [
            'Beranda',
            'Jasa',
            'Produk',
            'Pesanan',
            'Akun',
          ]) {
            expect(find.text(label), findsOneWidget);
          }

          await tester.tap(find.text('Pesanan'));
          await tester.pumpAndSettle();
          expect(selected, 3);
          await tester.tap(
            find.byKey(const ValueKey('customer_bottom_diagnosa_btn')),
          );
          await tester.pumpAndSettle();
          expect(assistantOpened, isTrue);
          expect(tester.takeException(), isNull);
        },
      );
    }

    testWidgets('reflows cleanly at 1.3x and 2.0x textScale', (tester) async {
      for (final scale in [1.3, 2.0]) {
        await tester.binding.setSurfaceSize(const Size(360, 800));
        await tester.pumpWidget(
          MediaQuery(
            data: MediaQueryData(
              size: const Size(360, 800),
              textScaler: TextScaler.linear(scale),
            ),
            child: MaterialApp(
              theme: CustomerTheme.light(),
              home: Scaffold(
                bottomNavigationBar: ServioCustomerBottomNav(
                  currentIndex: 0,
                  onTap: (_) {},
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      }
      await tester.binding.setSurfaceSize(null);
    });
  });

  group('Customer Phase 1 Shell & P0/P1 Safeguards', () {
    testWidgets(
      'CustomerPhase1ShellScreen mounts all 5 tabs with IndexedStack and zero duplicate GlobalKey errors',
      (tester) async {
        SharedPreferences.setMockInitialValues({});
        await tester.binding.setSurfaceSize(const Size(360, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        final session = AppSessionController();
        final loc = createSeededLocationController();
        final cart = CartController();
        addTearDown(() {
          session.dispose();
          loc.dispose();
          cart.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: CustomerTheme.light(),
            home: CustomerPhase1ShellScreen(
              session: session,
              locationController: loc,
              cartController: cart,
              catalogController: createSeededDiscoveryController(),
              serviceOrderController: createSeededServiceOrderController(),
              productOrderController: createSeededProductOrderController(),
              spayWalletController: createSeededSPayWalletController(),
              afterSalesController: createSeededAfterSalesController(),
              notificationController: createSeededNotificationController(),
              chatController: createSeededChatController(),
              accountHubController: createSeededAccountHubController(),
              aiController: createSeededAiController(
                thinkingDelay: Duration.zero,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        for (final tabLabel in [
          'Jasa',
          'Produk',
          'Pesanan',
          'Akun',
          'Beranda',
        ]) {
          await tester.tap(find.text(tabLabel).last);
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
        }
      },
    );

    test(
      'createBuyNowCheckout creates order without modifying CartController',
      () {
        final cart = CartController();
        cart.addItem(
          productId: 'existing-p1',
          variantId: 'existing-v1',
          title: 'Existing Item',
          variantName: 'Default',
          merchantId: 'mrc-1',
          merchantName: 'Toko Existing',
          unitPrice: 50000,
          stock: 5,
          quantity: 2,
        );
        final orderCtrl = ProductOrderController();
        addTearDown(() {
          cart.dispose();
          orderCtrl.dispose();
        });

        final checkout = orderCtrl.createBuyNowCheckout(
          item: const CartLineItem(
            productId: 'bn-p1',
            variantId: 'bn-v1',
            title: 'Kapasitor AC',
            variantName: '25uF',
            merchantId: 'mrc-2',
            merchantName: 'Toko Baru',
            unitPrice: 75000,
            stock: 10,
            quantity: 1,
          ),
          recipientName: 'Budi',
          recipientPhone: '081234567890',
          addressStreet: 'Jl. Melati No. 1',
        );

        expect(checkout, isNotNull);
        expect(cart.items.length, 1);
        expect(cart.items.first.productId, 'existing-p1');
        expect(cart.items.first.quantity, 2);
        expect(orderCtrl.orders.length, 1);
        expect(orderCtrl.orders.first.items.first.productId, 'bn-p1');
      },
    );

    testWidgets(
      'CustomerThemeScope wraps Customer/Guest routes and never wraps authenticated Worker on auth/splash routes',
      (tester) async {
        SharedPreferences.setMockInitialValues({});
        final themeCtrl = ThemeController();
        final sessionCtrl = AppSessionController();
        await sessionCtrl.setAuthenticatedUserForTest(
          const AppUser(
            id: 'wrk-scope-test',
            name: 'Teknisi Scope',
            email: 'worker@servio.id',
            phone: '081200000000',
            role: ServioRole.worker,
            isVerified: true,
          ),
        );
        addTearDown(() {
          themeCtrl.dispose();
          sessionCtrl.dispose();
        });

        await tester.pumpWidget(
          ServioApp(
            themeController: themeCtrl,
            sessionController: sessionCtrl,
            controllerRegistry: createTestSeededRegistry(
              sessionController: sessionCtrl,
            ),
            initialRouteUri: Uri.parse(RouteNames.login),
          ),
        );
        await tester.pump(const Duration(milliseconds: 250));
        expect(find.byType(CustomerThemeScope), findsNothing);

        await sessionCtrl.setAuthenticatedUserForTest(
          const AppUser(
            id: 'cust-scope-test',
            name: 'Pelanggan Scope',
            email: 'customer@servio.id',
            phone: '081200000001',
            role: ServioRole.customer,
            isVerified: true,
          ),
        );
        await tester.pumpWidget(
          ServioApp(
            key: const ValueKey('customer-app'),
            themeController: themeCtrl,
            sessionController: sessionCtrl,
            controllerRegistry: createTestSeededRegistry(
              sessionController: sessionCtrl,
            ),
            initialRouteUri: Uri.parse(RouteNames.customerHome),
          ),
        );
        await tester.pump(const Duration(milliseconds: 250));
        expect(find.byType(CustomerThemeScope), findsOneWidget);
      },
    );

    test(
      'two-stage service order & payment transition preserves invoice flow',
      () {
        final ctrl = createSeededServiceOrderController();
        addTearDown(ctrl.dispose);

        // Stage 1: unpaid survey order ord-105
        final unpaid = ctrl.findOrderById('ord-105');
        expect(unpaid, isNotNull);
        expect(unpaid!.subStatus, ServiceOrderSubStatus.diagnosisPending);
        final paidSurvey = ctrl.payOrder(
          'ord-105',
          method: ServicePaymentMethod.qris,
        );
        expect(paidSurvey, isNotNull);
        expect(paidSurvey!.isSurveyPaid, isTrue);

        // Stage 2: diagnosis approval transitions ord-108 to executionPending
        final pendingConsent = ctrl.findOrderById('ord-108');
        expect(pendingConsent, isNotNull);
        expect(
          pendingConsent!.subStatus,
          ServiceOrderSubStatus.waitingCustomerConsent,
        );
        final approved = ctrl.approveDiagnosis('ord-108');
        expect(approved, isNotNull);
        expect(approved!.subStatus, ServiceOrderSubStatus.executionPending);
        final paidExec = ctrl.payOrder(
          'ord-108',
          method: ServicePaymentMethod.bcaVa,
        );
        expect(paidExec, isNotNull);
        expect(paidExec!.isExecutionPaid, isTrue);
      },
    );

    testWidgets(
      'FocusedPageScaffold back button falls back to home when navigation stack has only 1 route',
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            theme: CustomerTheme.light(),
            initialRoute: RouteNames.customerOrders,
            routes: {
              RouteNames.customerHome: (_) =>
                  const Scaffold(body: Text('Beranda Fallback')),
              RouteNames.customerOrders: (_) => const FocusedPageScaffold(
                title: 'Pesanan Saya',
                body: Text('Isi Pesanan'),
              ),
            },
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pesanan Saya'), findsOneWidget);
        await tester.tap(find.byTooltip('Kembali'));
        await tester.pumpAndSettle();
        expect(find.text('Beranda Fallback'), findsOneWidget);
      },
    );
  });
}
