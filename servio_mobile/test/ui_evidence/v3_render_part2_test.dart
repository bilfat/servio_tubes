import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/state/cart_controller.dart';
import 'package:servio_mobile/customer_ui/customer_ui.dart';
import 'package:servio_mobile/features/account/screens/contact_us_screen.dart';
import 'package:servio_mobile/features/account/screens/faq_screen.dart';
import 'package:servio_mobile/features/account/screens/how_it_works_screen.dart';
import 'package:servio_mobile/features/account/screens/recommendations_screen.dart';
import 'package:servio_mobile/features/account/screens/service_logbook_screen.dart';
import 'package:servio_mobile/features/after_sales/screens/order_review_screen.dart';
import 'package:servio_mobile/features/after_sales/screens/return_detail_screen.dart';
import 'package:servio_mobile/features/after_sales/screens/return_eligibility_screen.dart';
import 'package:servio_mobile/features/after_sales/screens/warranty_detail_screen.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/auth/screens/reset_password_screen.dart';
import 'package:servio_mobile/features/bookings/screens/bookings_list_screen.dart';
import 'package:servio_mobile/features/chat/screens/chat_room_screen.dart';
import 'package:servio_mobile/features/checkout/screens/product_payment_screen.dart';
import 'package:servio_mobile/features/discovery/screens/category_detail_screen.dart';
import 'package:servio_mobile/features/discovery/screens/merchant_storefront_screen.dart';
import 'package:servio_mobile/features/discovery/screens/provider_storefront_screen.dart';
import 'package:servio_mobile/features/product_orders/screens/shipment_tracking_screen.dart';
import 'package:servio_mobile/features/service_orders/screens/live_service_tracking_screen.dart';
import 'package:servio_mobile/features/service_orders/screens/proof_review_screen.dart';
import 'package:servio_mobile/features/service_orders/screens/service_completion_screen.dart';
import 'package:servio_mobile/features/service_orders/screens/service_payment_screen.dart';
import 'package:servio_mobile/features/splash/screens/splash_screen.dart';

import '../fixtures/test_seeded_controllers.dart';

final _outDir = Directory('docs/ui-evidence/v3');
bool _assetsPrecached = false;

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

Future<void> _capture(
  WidgetTester tester,
  String filename,
  Widget screen, {
  Size size = const Size(390, 844),
  bool settle = true,
}) async {
  await tester.binding.setSurfaceSize(size);
  final key = GlobalKey();
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: CustomerTheme.light(),
      home: MediaQuery(
        data: MediaQueryData(
          size: size,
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
        ]) {
          await precacheImage(AssetImage(asset), ctx);
        }
        _assetsPrecached = true;
      }
    });
  }
  await tester.pump(const Duration(milliseconds: 80));
  if (settle) {
    await tester.pumpAndSettle(const Duration(milliseconds: 80));
  }

  expect(
    tester.takeException(),
    isNull,
    reason: 'Render exception on $filename',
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
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/path_provider'),
          (call) async => Directory.systemTemp.path,
        );
    if (!_outDir.existsSync()) {
      _outDir.createSync(recursive: true);
    }
    await _loadRealFonts();
  });

  testWidgets('captures remaining customer screens part 2', (tester) async {
    final guestSession = AppSessionController();
    await guestSession.enterGuestMode();

    final custSession = AppSessionController();
    await custSession.setAuthenticatedUserForTest(
      const AppUser(
        id: 'cust-ev-2',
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
    final afterSales = createSeededAfterSalesController();
    final chat = createSeededChatController();
    final account = createSeededAccountHubController();

    addTearDown(() {
      guestSession.dispose();
      custSession.dispose();
      loc.dispose();
      cart.dispose();
      catalog.dispose();
      svcOrders.dispose();
      prdOrders.dispose();
      afterSales.dispose();
      chat.dispose();
      account.dispose();
    });

    await _capture(
      tester,
      '01-splash.png',
      SplashScreen(
        session: guestSession,
        minimumDisplayDuration: const Duration(seconds: 60),
      ),
      settle: false,
    );
    await _capture(
      tester,
      '05b-reset-password.png',
      ResetPasswordScreen(
        session: guestSession,
        token: 'sample-reset',
        email: 'nadia@contoh.id',
      ),
    );
    if (catalog.categories.isNotEmpty) {
      await _capture(
        tester,
        '10c-category-detail.png',
        CategoryDetailScreen(
          categoryId: catalog.categories.first.id,
          locationController: loc,
          cartController: cart,
          catalogController: catalog,
        ),
      );
    }
    await _capture(
      tester,
      '10d-recommendations.png',
      RecommendationsScreen(controller: account),
    );
    if (catalog.providers.isNotEmpty) {
      await _capture(
        tester,
        '11b-provider-storefront.png',
        ProviderStorefrontScreen(
          providerId: catalog.providers.first.id,
          session: custSession,
          locationController: loc,
          catalogController: catalog,
        ),
      );
    }
    if (catalog.merchants.isNotEmpty) {
      await _capture(
        tester,
        '12b-merchant-storefront.png',
        MerchantStorefrontScreen(
          merchantId: catalog.merchants.first.id,
          session: custSession,
          locationController: loc,
          cartController: cart,
          catalogController: catalog,
        ),
      );
    }
    await _capture(
      tester,
      '18-bookings-list.png',
      BookingsListScreen(serviceOrderController: svcOrders),
    );
    if (svcOrders.orders.isNotEmpty) {
      final orderId = svcOrders.orders.first.id;
      await _capture(
        tester,
        '18b-service-payment.png',
        ServicePaymentScreen(
          paymentId: orderId,
          serviceOrderController: svcOrders,
        ),
      );
      await _capture(
        tester,
        '19b-live-tracking.png',
        LiveServiceTrackingScreen(
          orderId: orderId,
          serviceOrderController: svcOrders,
        ),
      );
      await _capture(
        tester,
        '19c-proof-review.png',
        ProofReviewScreen(
          orderId: orderId,
          serviceOrderController: svcOrders,
        ),
      );
      await _capture(
        tester,
        '19d-service-completion.png',
        ServiceCompletionScreen(
          orderId: orderId,
          serviceOrderController: svcOrders,
          afterSalesController: afterSales,
        ),
      );
    }
    if (prdOrders.orders.isNotEmpty) {
      final prd = prdOrders.orders.first;
      await _capture(
        tester,
        '15b-product-payment.png',
        ProductPaymentScreen(
          paymentId: prd.checkoutGroupId,
          productOrderController: prdOrders,
        ),
      );
      await _capture(
        tester,
        '21b-shipment-tracking.png',
        ShipmentTrackingScreen(
          shipmentId: prd.id,
          productOrderController: prdOrders,
        ),
      );
      await _capture(
        tester,
        '24b-order-review.png',
        OrderReviewScreen(
          orderId: prd.id,
          controller: afterSales,
          productOrderController: prdOrders,
          serviceOrderController: svcOrders,
        ),
      );
    }
    if (afterSales.activeWarranties.isNotEmpty) {
      await _capture(
        tester,
        '22b-warranty-detail.png',
        WarrantyDetailScreen(
          warrantyId: afterSales.activeWarranties.first.id,
          controller: afterSales,
        ),
      );
    }
    await _capture(
      tester,
      '22c-return-eligibility.png',
      ReturnEligibilityScreen(controller: afterSales),
    );
    if (afterSales.returns.isNotEmpty) {
      await _capture(
        tester,
        '22d-return-detail.png',
        ReturnDetailScreen(
          returnId: afterSales.returns.first.id,
          controller: afterSales,
        ),
      );
    }
    if (chat.conversations.isNotEmpty) {
      await _capture(
        tester,
        '25b-chat-room.png',
        ChatRoomScreen(
          conversationId: chat.conversations.first.id,
          controller: chat,
          catalogController: catalog,
        ),
      );
    }
    await _capture(tester, '34-how-it-works.png', const HowItWorksScreen());
    await _capture(tester, '35-faq.png', const FaqScreen());
    await _capture(tester, '36-contact-us.png', ContactUsScreen(controller: account));
    await _capture(tester, '36b-service-logbook.png', ServiceLogbookScreen(controller: account));

    // Dispose SplashScreen timer cleanly.
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
