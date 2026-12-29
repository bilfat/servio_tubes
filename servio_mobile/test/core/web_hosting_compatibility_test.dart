import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:servio_mobile/core/navigation/payment_deep_link_handler.dart';
import 'package:servio_mobile/core/network/api_config.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/splash/screens/splash_screen.dart';

import '../fixtures/mock_auth_users.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  group('Web Hosting & DOKU Return Compatibility', () {
    test(
      'parseDokuWebReturnUri parses Firebase/Vercel HTTPS return paths with IDs and rejects bare/non-return URLs',
      () {
        final webAppPayload = parseDokuWebReturnUri(
          Uri.parse(
            'https://servio-app.web.app/payments/doku-return?payment_id=PAY-2&invoice=INV-2&order_domain=PRODUCT&checkout_group_id=CHK-2',
          ),
        );
        expect(webAppPayload, isNotNull);
        expect(webAppPayload!.isServiceOrder, isFalse);
        expect(webAppPayload.preferredOrderRef, 'CHK-2');

        final firebaseAppPayload = parseDokuWebReturnUri(
          Uri.parse(
            'https://servio-app.firebaseapp.com/payments/doku-return/?payment_id=PAY-3&order_domain=SERVICE&order_id=ORD-15',
          ),
        );
        expect(firebaseAppPayload, isNotNull);
        expect(firebaseAppPayload!.isServiceOrder, isTrue);
        expect(firebaseAppPayload.orderId, 'ORD-15');

        expect(
          parseDokuWebReturnUri(
            Uri.parse('https://servio-app.web.app/payments/doku-return'),
          ),
          isNull,
        );
        expect(
          parseDokuWebReturnUri(
            Uri.parse('https://servio-app.web.app/orders/ORD-15'),
          ),
          isNull,
        );

        final nativePayload = parseDokuCallbackUri(
          Uri.parse(
            'servio://payment-callback?payment_id=PAY-1&invoice=INV-1&order_domain=SERVICE&order_id=ORD-9',
          ),
        );
        expect(nativePayload, isNotNull);
        expect(nativePayload!.orderId, 'ORD-9');
      },
    );

    test('resolveWebPaymentCallbackUrl returns null in non-web test environment', () {
      expect(ApiConfig.resolveWebPaymentCallbackUrl(), isNull);
    });

    testWidgets(
      'SplashScreen preserves initialRouteUri deep path with zero splash delay for authenticated customer',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          AppSessionController.onboardingStorageKey: true,
          AppSessionController.sessionUserStorageKey: jsonEncode(
            MockAuthUsers.demoCustomer.toJson(),
          ),
        });
        final session = AppSessionController();
        String? navigatedRoute;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            initialRoute: RouteNames.splash,
            onGenerateRoute: (settings) {
              if (settings.name == RouteNames.splash) {
                return MaterialPageRoute(
                  builder: (_) => SplashScreen(
                    session: session,
                    minimumDisplayDuration: Duration.zero,
                    initialRouteUri: Uri.parse('/orders/ORD-777?tab=detail'),
                  ),
                );
              }
              navigatedRoute = settings.name;
              return MaterialPageRoute(
                builder: (_) => Scaffold(body: Text('Route: ${settings.name}')),
              );
            },
          ),
        );

        await tester.pumpAndSettle();
        expect(navigatedRoute, '/orders/ORD-777?tab=detail');
      },
    );

    testWidgets(
      'SplashScreen dispatches onDokuWebReturn when initialRouteUri matches /payments/doku-return',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          AppSessionController.onboardingStorageKey: true,
          AppSessionController.sessionUserStorageKey: jsonEncode(
            MockAuthUsers.demoCustomer.toJson(),
          ),
        });
        final session = AppSessionController();
        DokuCallbackPayload? capturedPayload;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: SplashScreen(
              session: session,
              minimumDisplayDuration: Duration.zero,
              initialRouteUri: Uri.parse(
                '/payments/doku-return?payment_id=PAY-77&invoice=INV-77&order_domain=PRODUCT&checkout_group_id=CHK-77',
              ),
              onDokuWebReturn: (payload) async {
                capturedPayload = payload;
              },
            ),
          ),
        );

        await tester.pumpAndSettle();
        expect(capturedPayload, isNotNull);
        expect(capturedPayload!.paymentId, 'PAY-77');
        expect(capturedPayload!.checkoutGroupId, 'CHK-77');
      },
    );
  });
}
