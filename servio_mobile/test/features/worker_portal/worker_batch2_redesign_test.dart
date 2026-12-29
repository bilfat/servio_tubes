import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/theme/app_colors.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/core/theme/theme_controller.dart';
import '../../fixtures/mock_auth_users.dart';
import '../../fixtures/test_seeded_controllers.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/spay/controllers/spay_wallet_controller.dart';
import 'package:servio_mobile/features/spay/widgets/add_bank_account_sheet.dart';
import 'package:servio_mobile/features/spay/widgets/spay_withdraw_sheet.dart';
import 'package:servio_mobile/features/worker_dashboard/screens/worker_phase1_shell_screen.dart';
import 'package:servio_mobile/features/worker_portal/screens/worker_dashboard_screen.dart';
import 'package:servio_mobile/features/worker_portal/screens/worker_jobs_screen.dart';
import 'package:servio_mobile/features/worker_portal/screens/worker_profile_hub_screen.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_report_delay_sheet.dart';
import 'package:servio_mobile/shared/widgets/servio_icon_well.dart';
import 'package:servio_mobile/shared/widgets/worker_top_header.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  Widget wrap360At15x({required ThemeData theme, required Widget child}) {
    return MaterialApp(
      theme: theme,
      builder: (context, inner) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: const TextScaler.linear(1.5),
        ),
        child: inner!,
      ),
      home: Scaffold(body: child),
    );
  }

  for (final isDark in [false, true]) {
    final modeLabel = isDark ? 'Dark' : 'Light';

    testWidgets(
      'WorkerDashboardScreen passes 360px + 1.5x overflow check in $modeLabel Mode',
      (tester) async {
        tester.view.physicalSize = const Size(360, 800);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final controller = createSeededWorkerPortalController();
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          wrap360At15x(
            theme: isDark ? AppTheme.dark() : AppTheme.light(),
            child: WorkerDashboardScreen(controller: controller),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('worker_checkin_gps_btn')), findsOneWidget);
        expect(find.byKey(const Key('dashboard_sync_button')), findsOneWidget);
        expect(find.text('Siap Bertugas'), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'WorkerJobsScreen passes 360px + 1.5x overflow check in $modeLabel Mode with scrollable metrics',
      (tester) async {
        tester.view.physicalSize = const Size(360, 800);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final controller = createSeededWorkerPortalController();
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          wrap360At15x(
            theme: isDark ? AppTheme.dark() : AppTheme.light(),
            child: WorkerJobsScreen(controller: controller),
          ),
        );
        await tester.pumpAndSettle();

        // Metrics header sits inside the scrollable ListView (not pinned outside).
        final listView = find.byType(ListView).first;
        expect(
          find.descendant(
            of: listView,
            matching: find.text('Ringkasan Tugas'),
          ),
          findsOneWidget,
        );
        expect(
          find.byKey(const Key('worker_jobs_search_field')),
          findsOneWidget,
        );
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'WorkerProfileHubScreen passes 360px + 1.5x overflow check in $modeLabel Mode with navy hero',
      (tester) async {
        tester.view.physicalSize = const Size(360, 800);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final session = AppSessionController();
        await session.loginDemoRole(ServioRole.worker);
        final themeController = ThemeController();
        final controller = createSeededWorkerPortalController();
        addTearDown(() {
          session.dispose();
          themeController.dispose();
          controller.dispose();
        });

        await tester.pumpWidget(
          wrap360At15x(
            theme: isDark ? AppTheme.dark() : AppTheme.light(),
            child: WorkerProfileHubScreen(
              session: session,
              themeController: themeController,
              controller: controller,
              onLogout: () {},
            ),
          ),
        );
        await tester.pumpAndSettle();

        final expectedGradient = ServioColorTokens.heroGradientFor(isDark);
        expect(
          find.byWidgetPredicate((widget) {
            if (widget is Container && widget.decoration is BoxDecoration) {
              return (widget.decoration! as BoxDecoration).gradient ==
                  expectedGradient;
            }
            return false;
          }),
          findsOneWidget,
        );
        expect(find.byType(ServioIconWell), findsWidgets);
        expect(
          find.byKey(const Key('worker_profile_availability_switch')),
          findsOneWidget,
        );
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets(
    'WorkerPhase1ShellScreen keeps hamburger Drawer and displays Siap Bertugas only once in WorkerTopHeader',
    (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      final session = AppSessionController();
      await session.loginDemoRole(ServioRole.worker);
      final workerController = createSeededWorkerPortalController();
      addTearDown(() {
        session.dispose();
        workerController.dispose();
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          builder: (context, inner) => MediaQuery(
            data: MediaQuery.of(context).copyWith(
              textScaler: const TextScaler.linear(1.5),
            ),
            child: inner!,
          ),
          home: WorkerPhase1ShellScreen(
            session: session,
            workerController: workerController,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        find.byKey(const ValueKey('worker_sidebar_menu_btn')),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byType(WorkerTopHeader),
          matching: find.text('Siap Bertugas'),
        ),
        findsOneWidget,
      );
      expect(find.text('Siap Bertugas'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  for (final isDark in [false, true]) {
    final modeLabel = isDark ? 'Dark' : 'Light';
    testWidgets(
      'WorkerProfileHubScreen metric cards grow cleanly at 360px + 2.0x in $modeLabel Mode',
      (tester) async {
        tester.view.physicalSize = const Size(360, 800);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final session = AppSessionController();
        await session.loginDemoRole(ServioRole.worker);
        final themeController = ThemeController();
        final controller = createSeededWorkerPortalController();
        addTearDown(() {
          session.dispose();
          themeController.dispose();
          controller.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: isDark ? AppTheme.dark() : AppTheme.light(),
            builder: (context, inner) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaler: const TextScaler.linear(2.0),
              ),
              child: inner!,
            ),
            home: Scaffold(
              body: WorkerProfileHubScreen(
                session: session,
                themeController: themeController,
                controller: controller,
                onLogout: () {},
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        await tester.scrollUntilVisible(
          find.text('Provider Naungan'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.pumpAndSettle();
        expect(find.text('Provider Naungan'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets(
    'Wrap pills stay compact (>= 48dp tall, vertically centered) in WorkerReportDelaySheet, SPayWithdrawSheet, and AddBankAccountSheet',
    (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: const Scaffold(
            body: SingleChildScrollView(
              padding: EdgeInsets.all(16),
              child: WorkerReportDelaySheet(orderNumber: 'ORD-001'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final delayChip = find.byKey(const Key('worker_delay_chip_15'));
      final delayChipSize = tester.getSize(delayChip);
      expect(delayChipSize.height, greaterThanOrEqualTo(48));
      expect(delayChipSize.width, lessThan(220));
      final delayCenter = tester.getCenter(delayChip);
      final delayTextCenter = tester.getCenter(find.text('+15 Menit'));
      expect((delayCenter.dy - delayTextCenter.dy).abs(), lessThan(2.0));

      final spay = SPayWalletController();
      addTearDown(spay.dispose);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: SPayWithdrawSheet(controller: spay),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final presetText = find.text('20rb');
      final presetChip = find.ancestor(
        of: presetText,
        matching: find.byType(InkWell),
      ).first;
      final presetSize = tester.getSize(presetChip);
      expect(presetSize.height, greaterThanOrEqualTo(48));
      expect(presetSize.width, lessThan(180));
      expect(
        (tester.getCenter(presetChip).dy - tester.getCenter(presetText).dy).abs(),
        lessThan(2.0),
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: AddBankAccountSheet(controller: spay),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final bankText = find.text('BCA');
      final bankChip = find.ancestor(
        of: bankText,
        matching: find.byType(InkWell),
      ).first;
      final bankSize = tester.getSize(bankChip);
      expect(bankSize.height, greaterThanOrEqualTo(48));
      expect(bankSize.width, lessThan(160));
      expect(
        (tester.getCenter(bankChip).dy - tester.getCenter(bankText).dy).abs(),
        lessThan(2.0),
      );
      expect(tester.takeException(), isNull);
    },
  );
}
