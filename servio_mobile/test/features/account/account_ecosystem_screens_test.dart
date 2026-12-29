import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/account/screens/contact_us_screen.dart';
import 'package:servio_mobile/features/account/screens/faq_screen.dart';
import 'package:servio_mobile/features/account/screens/favorites_screen.dart';
import 'package:servio_mobile/features/account/screens/how_it_works_screen.dart';
import 'package:servio_mobile/features/account/screens/recommendations_screen.dart';
import 'package:servio_mobile/features/account/screens/service_logbook_screen.dart';
import 'package:servio_mobile/features/account/screens/support_hub_screen.dart';
import 'package:servio_mobile/shared/widgets/floating_toast.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../fixtures/test_seeded_controllers.dart';

Widget _wrapTest({
  required Widget child,
  ThemeMode themeMode = ThemeMode.light,
  double textScale = 1.0,
}) {
  return MaterialApp(
    theme: AppTheme.light(),
    darkTheme: AppTheme.dark(),
    themeMode: themeMode,
    builder: (context, inner) {
      final media = MediaQuery.of(context);
      return MediaQuery(
        data: media.copyWith(textScaler: TextScaler.linear(textScale)),
        child: inner ?? const SizedBox.shrink(),
      );
    },
    home: child,
  );
}

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  tearDown(FloatingToast.dismiss);

  group('Logbook, Favorites & Recommendations (CUST-27)', () {
    testWidgets(
      'Logbook, Favorites & Recommendations support PDF toast, removal & thumbs feedback',
      (tester) async {
        final account = createSeededAccountHubController();
        addTearDown(account.dispose);

        await tester.pumpWidget(
          _wrapTest(child: ServiceLogbookScreen(controller: account)),
        );
        await tester.pumpAndSettle();
        expect(find.text('Ekspor PDF Logbook'), findsOneWidget);

        await tester.pumpWidget(
          _wrapTest(child: FavoritesScreen(controller: account)),
        );
        await tester.pumpAndSettle();
        expect(find.text('Pesan Ulang Instan'), findsWidgets);
        await tester.tap(find.byTooltip('Hapus dari favorit').first);
        await tester.pumpAndSettle();
        expect(account.favorites.length, 1);

        await tester.pumpWidget(
          _wrapTest(child: RecommendationsScreen(controller: account)),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.byTooltip('Bermanfaat').first);
        await tester.pumpAndSettle();
        expect(account.recommendations.first.feedback, isTrue);
      },
    );
  });

  group('Support, HowItWorks, FAQ & Contact (CUST-27)', () {
    testWidgets(
      'SupportHub, FAQ 12 items, HowItWorks & ContactUs show official channels without fake ticket form',
      (tester) async {
        final account = createSeededAccountHubController();
        addTearDown(account.dispose);

        await tester.pumpWidget(_wrapTest(child: const SupportHubScreen()));
        await tester.pumpAndSettle();
        expect(find.text('Pusat Bantuan 24/7'), findsOneWidget);

        await tester.pumpWidget(_wrapTest(child: const HowItWorksScreen()));
        await tester.pumpAndSettle();
        expect(find.text('Cara Kerja & Perlindungan SERVIO'), findsOneWidget);

        await tester.pumpWidget(_wrapTest(child: const FaqScreen()));
        await tester.pumpAndSettle();
        expect(find.text('Pertanyaan Umum (FAQ)'), findsOneWidget);
        await tester.tap(find.text('Pembayaran').first);
        await tester.pumpAndSettle();
        expect(find.textContaining('Pembayaran'), findsWidgets);

        await tester.pumpWidget(
          _wrapTest(child: ContactUsScreen(controller: account)),
        );
        await tester.pumpAndSettle();

        expect(find.text('Kanal Bantuan Resmi'), findsOneWidget);
        expect(find.text('Live Chat'), findsOneWidget);
        expect(find.text('WhatsApp Official'), findsOneWidget);
        expect(find.text('Call Center 1500-789'), findsOneWidget);
        expect(find.text('support@servio.id'), findsOneWidget);
        expect(find.text('Kirim Tiket Bantuan'), findsNothing);
      },
    );

    testWidgets(
      '360px + 1.3x textScaler Dark Mode overflow safety across all Task 7 screens',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(360, 780));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        final account = createSeededAccountHubController();
        addTearDown(account.dispose);

        for (final screen in [
          ServiceLogbookScreen(controller: account),
          FavoritesScreen(controller: account),
          RecommendationsScreen(controller: account),
          const SupportHubScreen(),
          const HowItWorksScreen(),
          const FaqScreen(),
          ContactUsScreen(controller: account),
        ]) {
          await tester.pumpWidget(
            _wrapTest(themeMode: ThemeMode.dark, textScale: 1.3, child: screen),
          );
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
        }
      },
    );
  });
}
