import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/core/theme/theme_controller.dart';
import 'package:servio_mobile/customer_ui/customer_ui.dart';
import 'package:servio_mobile/features/account/screens/address_book_screen.dart';
import 'package:servio_mobile/features/account/screens/customer_settings_screen.dart';
import 'package:servio_mobile/features/account/screens/favorites_screen.dart';
import 'package:servio_mobile/features/account/screens/profile_detail_screen.dart';
import 'package:servio_mobile/features/account/screens/security_screen.dart';
import 'package:servio_mobile/features/account/screens/support_hub_screen.dart';
import 'package:servio_mobile/features/after_sales/screens/my_reviews_hub_screen.dart';
import 'package:servio_mobile/features/after_sales/screens/warranties_hub_screen.dart';
import 'package:servio_mobile/features/ai_diagnosis/screens/ai_discovery_tab.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/auth/screens/forgot_password_screen.dart';
import 'package:servio_mobile/features/auth/screens/login_screen.dart';
import 'package:servio_mobile/features/auth/screens/register_customer_screen.dart';
import 'package:servio_mobile/features/bookings/screens/booking_wizard_screen.dart';
import 'package:servio_mobile/features/cart/screens/cart_screen.dart';
import 'package:servio_mobile/features/chat/screens/chat_inbox_screen.dart';
import 'package:servio_mobile/features/checkout/screens/product_checkout_screen.dart';
import 'package:servio_mobile/features/customer_home/screens/customer_phase1_shell_screen.dart';
import 'package:servio_mobile/features/discovery/controllers/discovery_catalog_controller.dart';
import 'package:servio_mobile/features/discovery/services/discovery_api_service.dart';
import 'package:servio_mobile/features/discovery/screens/categories_screen.dart';
import 'package:servio_mobile/features/discovery/screens/product_detail_screen.dart';
import 'package:servio_mobile/features/discovery/screens/service_detail_screen.dart';
import 'package:servio_mobile/features/discovery/screens/services_catalog_screen.dart';
import 'package:servio_mobile/features/discovery/screens/unified_search_screen.dart';
import 'package:servio_mobile/features/notifications/screens/customer_notifications_screen.dart';
import 'package:servio_mobile/features/onboarding/screens/onboarding_screen.dart';
import 'package:servio_mobile/features/product_orders/screens/product_order_detail_screen.dart';
import 'package:servio_mobile/features/service_orders/models/order_hub_filters.dart';
import 'package:servio_mobile/features/service_orders/screens/orders_hub_tab.dart';
import 'package:servio_mobile/features/service_orders/screens/quotation_review_screen.dart';
import 'package:servio_mobile/features/service_orders/screens/service_order_detail_screen.dart';
import 'package:servio_mobile/features/spay/screens/spay_wallet_screen.dart';
import 'package:servio_mobile/shared/layouts/focused_page_scaffold.dart';

import '../fixtures/test_seeded_controllers.dart';

final _outDir = Directory('docs/ui-evidence/v3');

Future<void> _loadRealFonts() async {
  Future<void> loadFont(String family, List<String> paths) async {
    final loader = FontLoader(family);
    var added = false;
    for (final p in paths) {
      final f = File(p);
      if (f.existsSync()) {
        final bytes = await f.readAsBytes();
        loader.addFont(Future.value(ByteData.sublistView(bytes)));
        added = true;
      }
    }
    if (added) {
      await loader.load();
    }
  }

  const segoe = [
    r'C:\Windows\Fonts\segoeui.ttf',
    r'C:\Windows\Fonts\segoeuib.ttf',
  ];
  await loadFont('Plus Jakarta Sans', segoe);
  await loadFont('Sora', segoe);
  await loadFont('Roboto', segoe);

  const phBase =
      r'C:\Users\ASUS\AppData\Local\Pub\Cache\hosted\pub.dev\phosphor_flutter-2.1.0\lib\fonts';
  await loadFont('packages/phosphor_flutter/PhosphorRegular', [
    '$phBase\\Phosphor.ttf',
  ]);
  await loadFont('packages/phosphor_flutter/PhosphorFill', [
    '$phBase\\Phosphor-Fill.ttf',
  ]);
  await loadFont('packages/phosphor_flutter/PhosphorBold', [
    '$phBase\\Phosphor-Bold.ttf',
  ]);
  await loadFont('packages/phosphor_flutter/PhosphorDuotone', [
    '$phBase\\Phosphor-Duotone.ttf',
  ]);
}

bool _assetsPrecached = false;

Future<void> _capture(
  WidgetTester tester,
  String filename,
  Widget screen, {
  Size size = const Size(390, 844),
  double textScale = 1.0,
  bool dark = false,
}) async {
  await tester.binding.setSurfaceSize(size);
  final key = GlobalKey();
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: dark ? CustomerTheme.dark() : CustomerTheme.light(),
      home: MediaQuery(
        data: MediaQueryData(
          size: size,
          textScaler: TextScaler.linear(textScale),
          disableAnimations: true,
        ),
        child: RepaintBoundary(key: key, child: screen),
      ),
    ),
  );
  await tester.pump();
  if (!_assetsPrecached) {
    await tester.runAsync(() async {
      final ctx = key.currentContext;
      if (ctx != null) {
        for (final asset in const [
          'assets/images/logo_servio.png',
          'assets/images/logo_spay.png',
          'assets/images/onboarding_1.jpg',
          'assets/images/onboarding_2.jpg',
        ]) {
          await precacheImage(AssetImage(asset), ctx);
        }
        _assetsPrecached = true;
      }
    });
  }
  await tester.pump(const Duration(milliseconds: 80));
  await tester.pumpAndSettle(const Duration(milliseconds: 80));

  expect(
    tester.takeException(),
    isNull,
    reason: 'Render exception on $filename (${size.width}x${size.height} @ ${textScale}x)',
  );

  final boundary =
      key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  await tester.runAsync(() async {
    final image = await boundary.toImage(pixelRatio: 1.0);
    final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
    if (byteData != null) {
      final file = File('${_outDir.path}/$filename');
      await file.writeAsBytes(byteData.buffer.asUint8List());
    }
    image.dispose();
  });
}

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    if (!_outDir.existsSync()) {
      _outDir.createSync(recursive: true);
    }
      await _loadRealFonts();
  });

  tearDown(() async {
    // Allow disposal before next capture.
  });

  testWidgets('captures real Flutter V3 visual evidence PNGs', (tester) async {
    final themeCtrl = ThemeController();
    final guestSession = AppSessionController();
    await guestSession.enterGuestMode();

    final custSession = AppSessionController();
    await custSession.setAuthenticatedUserForTest(
      const AppUser(
        id: 'cust-ev-1',
        name: 'Nadia Putri',
        email: 'nadia@contoh.id',
        phone: '081298765432',
        role: ServioRole.customer,
        isVerified: true,
      ),
    );

    final loc = createSeededLocationController();
    final cart = CartController();
    final catalog = createSeededDiscoveryController();
    final svcOrders = createSeededServiceOrderController();
    final prdOrders = createSeededProductOrderController();
    final spay = createSeededSPayWalletController();
    final afterSales = createSeededAfterSalesController();
    final notifs = createSeededNotificationController();
    final chat = createSeededChatController();
    final account = createSeededAccountHubController();
    final ai = createSeededAiController(thinkingDelay: Duration.zero);

    if (catalog.products.isNotEmpty && catalog.products.first.variants.isNotEmpty) {
      final p = catalog.products.first;
      final v = p.variants.first;
      cart.addItem(
        productId: p.id,
        variantId: v.id,
        title: p.title,
        variantName: v.name,
        merchantId: p.merchantId,
        merchantName: p.merchantName,
        unitPrice: v.price,
        stock: v.stock,
        quantity: 1,
        imageUrl: p.primaryImageUrl,
      );
    }

    addTearDown(() {
      themeCtrl.dispose();
      guestSession.dispose();
      custSession.dispose();
      loc.dispose();
      cart.dispose();
      catalog.dispose();
      svcOrders.dispose();
      prdOrders.dispose();
      spay.dispose();
      afterSales.dispose();
      notifs.dispose();
      chat.dispose();
      account.dispose();
      ai.dispose();
    });

    Widget shell(AppSessionController s, int tab) => CustomerPhase1ShellScreen(
      key: ValueKey('shell_${s.isGuest}_$tab'),
      session: s,
      themeController: themeCtrl,
      locationController: loc,
      cartController: cart,
      catalogController: catalog,
      serviceOrderController: svcOrders,
      productOrderController: prdOrders,
      spayWalletController: spay,
      afterSalesController: afterSales,
      notificationController: notifs,
      chatController: chat,
      accountHubController: account,
      aiController: ai,
      initialTabIndex: tab,
    );

    // 1. Auth & Onboarding
    await _capture(tester, '02-onboarding.png', OnboardingScreen(session: guestSession));
    await _capture(tester, '03-login.png', LoginScreen(session: guestSession));
    await _capture(tester, '04-register.png', RegisterCustomerScreen(session: guestSession));
    await _capture(tester, '05-forgot.png', ForgotPasswordScreen(session: guestSession));

    // 2. Guest shell tabs
    await _capture(tester, '06-home-guest.png', shell(guestSession, 0));
    await _capture(tester, '16-orders-guest.png', shell(guestSession, 3));
    await _capture(tester, '29-account-guest.png', shell(guestSession, 4));
    await _capture(
      tester,
      '31-settings-guest.png',
      CustomerSettingsScreen(
        session: guestSession,
        themeController: themeCtrl,
        onLogout: () {},
      ),
    );
    await _capture(
      tester,
      '27-assistant-guest.png',
      FocusedPageScaffold(
        title: 'Asisten SERVIO',
        body: AiDiscoveryTab(
          session: guestSession,
          controller: ai,
          catalogController: catalog,
          compactMode: true,
        ),
      ),
    );

    // 3. Authenticated Customer 5 shell tabs
    await _capture(tester, '07-home-customer.png', shell(custSession, 0));
    await _capture(tester, '08-services-catalog.png', shell(custSession, 1));
    await _capture(tester, '09-products-catalog.png', shell(custSession, 2));
    await _capture(tester, '17-orders-all.png', shell(custSession, 3));
    await _capture(tester, '30-account-customer.png', shell(custSession, 4));

    // 4. Discovery & Detail
    await _capture(
      tester,
      '10-search.png',
      UnifiedSearchScreen(
        session: custSession,
        locationController: loc,
        cartController: cart,
        catalogController: catalog,
      ),
    );
    await _capture(
      tester,
      '10b-categories.png',
      CategoriesScreen(catalogController: catalog),
    );
    if (catalog.services.isNotEmpty) {
      await _capture(
        tester,
        '11-service-detail.png',
        ServiceDetailScreen(
          serviceId: catalog.services.first.id,
          session: custSession,
          locationController: loc,
          cartController: cart,
          catalogController: catalog,
          accountController: account,
        ),
      );
    }
    if (catalog.products.isNotEmpty) {
      await _capture(
        tester,
        '12-product-detail.png',
        ProductDetailScreen(
          productId: catalog.products.first.id,
          session: custSession,
          locationController: loc,
          cartController: cart,
          catalogController: catalog,
          accountController: account,
        ),
      );
    }

    // 5. Booking, Cart, Checkout
    await _capture(
      tester,
      '13-booking-wizard.png',
      BookingWizardScreen(
        serviceOrderController: svcOrders,
        locationController: loc,
        catalogController: catalog,
        serviceId: catalog.services.isNotEmpty ? catalog.services.first.id : null,
      ),
    );
    await _capture(
      tester,
      '14-cart.png',
      CartScreen(cartController: cart, session: custSession),
    );
    await _capture(
      tester,
      '15-checkout.png',
      ProductCheckoutScreen(
        cartController: cart,
        locationController: loc,
        session: custSession,
        productOrderController: prdOrders,
      ),
    );

    // 6. Order Details & Quotation
    if (svcOrders.orders.isNotEmpty) {
      await _capture(
        tester,
        '19-service-order-detail.png',
        ServiceOrderDetailScreen(
          orderId: svcOrders.orders.first.id,
          serviceOrderController: svcOrders,
          afterSalesController: afterSales,
        ),
      );
    }
    final quotOrder = svcOrders.quotations.isNotEmpty
        ? svcOrders.quotations.first.orderId
        : null;
    if (quotOrder != null) {
      await _capture(
        tester,
        '20-quotation-review.png',
        QuotationReviewScreen(
          quotationId: quotOrder,
          serviceOrderController: svcOrders,
        ),
      );
    }
    if (prdOrders.orders.isNotEmpty) {
      await _capture(
        tester,
        '21-product-order-detail.png',
        ProductOrderDetailScreen(
          orderId: prdOrders.orders.first.id,
          productOrderController: prdOrders,
          afterSalesController: afterSales,
        ),
      );
    }

    // 7. After-sales, S-Pay, Reviews, Chat, Notif, Assistant, Account subpages
    await _capture(
      tester,
      '22-warranties-hub.png',
      WarrantiesHubScreen(controller: afterSales),
    );
    await _capture(
      tester,
      '23-spay-wallet.png',
      SPayWalletScreen(
        controller: spay,
        productOrderController: prdOrders,
        serviceOrderController: svcOrders,
      ),
    );
    await _capture(
      tester,
      '24-reviews-hub.png',
      MyReviewsHubScreen(
        afterSalesController: afterSales,
        productOrderController: prdOrders,
        serviceOrderController: svcOrders,
      ),
    );
    await _capture(
      tester,
      '25-chat-inbox.png',
      ChatInboxScreen(controller: chat, catalogController: catalog),
    );
    await _capture(
      tester,
      '26-notifications.png',
      CustomerNotificationsScreen(
        session: custSession,
        controller: notifs,
        showScaffoldAppBar: true,
      ),
    );
    await _capture(
      tester,
      '28-assistant-customer.png',
      FocusedPageScaffold(
        title: 'Asisten SERVIO',
        body: AiDiscoveryTab(
          session: custSession,
          controller: ai,
          catalogController: catalog,
          compactMode: true,
        ),
      ),
    );
    await _capture(
      tester,
      '32-settings-customer.png',
      CustomerSettingsScreen(
        session: custSession,
        themeController: themeCtrl,
        onLogout: () {},
      ),
    );
    await _capture(
      tester,
      '32b-profile.png',
      ProfileDetailScreen(session: custSession, locationController: loc),
    );
    await _capture(
      tester,
      '32c-addresses.png',
      AddressBookScreen(session: custSession, locationController: loc),
    );
    await _capture(
      tester,
      '32d-security.png',
      SecurityScreen(session: custSession, accountController: account),
    );
    await _capture(
      tester,
      '32e-favorites.png',
      FavoritesScreen(controller: account),
    );
    await _capture(tester, '32f-support.png', const SupportHubScreen());

    // 8. Responsive nav matrix (V04) + dark mode + error state
    for (final width in [320.0, 360.0, 390.0, 430.0]) {
      await _capture(
        tester,
        '33-nav-${width.toInt()}.png',
        shell(custSession, 3),
        size: Size(width, 844),
      );
    }
    await _capture(
      tester,
      '37-nav-200pct.png',
      shell(custSession, 3),
      size: const Size(320, 844),
      textScale: 2.0,
    );
    await _capture(
      tester,
      '38-orders-dark.png',
      shell(custSession, 3),
      dark: true,
    );

    final failingClient = MockClient(
      (_) async => http.Response('{"message":"Failed to fetch"}', 503),
    );
    final errCatalog = DiscoveryCatalogController(
      apiService: DiscoveryApiService(
        httpClient: failingClient,
        timeout: const Duration(milliseconds: 250),
      ),
      useRemoteApi: true,
    );
    await tester.runAsync(() => errCatalog.loadInitialCatalog());
    addTearDown(errCatalog.dispose);
    await _capture(
      tester,
      '39-services-error.png',
      ServicesCatalogScreen(
        embeddedInShell: true,
        session: guestSession,
        locationController: loc,
        catalogController: errCatalog,
      ),
    );
    await _capture(
      tester,
      '40-orders-product-tab.png',
      OrdersHubTab(
        session: custSession,
        serviceOrderController: svcOrders,
        productOrderController: prdOrders,
        afterSalesController: afterSales,
        initialDomain: OrderHubDomain.product,
        showScaffoldAppBar: true,
      ),
    );
  });
}
