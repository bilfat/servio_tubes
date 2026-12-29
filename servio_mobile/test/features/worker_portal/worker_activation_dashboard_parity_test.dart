import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/router/app_router.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import '../../fixtures/mock_auth_users.dart';
import '../../fixtures/test_seeded_controllers.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/worker_dashboard/screens/worker_phase1_shell_screen.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_portal_controller.dart';
import 'package:servio_mobile/features/worker_portal/screens/worker_dashboard_screen.dart';
import 'package:servio_mobile/shared/widgets/floating_toast.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  group('Phase 8 Task 6 — Role Guard & Dashboard Parity (Invitations are Web-only)', () {
    test('AppRouter does not register web-only invitation or activate routes', () {
      final builders = ServioRouteBuilders(
        workerDashboard: (_, _) => const Scaffold(body: Text('WorkerDashboard')),
      );
      expect(builders.resolveMatch('/auth/invitation'), isNull);
      expect(builders.resolveMatch('/worker/activate'), isNull);
    });

    testWidgets(
      'WorkerPhase1ShellScreen redirects non-worker to CustomerHome cleanly',
      (tester) async {
        final session = AppSessionController();
        await session.loadInitialState();
        await session.loginDemoRole(ServioRole.customer);
        String? redirectedTo;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            initialRoute: RouteNames.workerShell,
            onGenerateRoute: (s) {
              if (s.name == RouteNames.workerShell) {
                return MaterialPageRoute(
                  builder: (_) => WorkerPhase1ShellScreen(session: session),
                );
              }
              redirectedTo = s.name;
              return MaterialPageRoute(
                builder: (_) => Scaffold(body: Text('Route:${s.name}')),
              );
            },
          ),
        );
        await tester.pumpAndSettle();
        expect(redirectedTo, RouteNames.customerShell);
      },
    );

    test('WorkerPortalController persists readiness via SharedPreferences', () async {
      final ctrl1 = WorkerPortalController();
      expect(ctrl1.isOnline, isTrue);
      ctrl1.toggleReadiness();
      await Future<void>.delayed(const Duration(milliseconds: 30));
      final ctrl2 = WorkerPortalController();
      await ctrl2.loadReadinessPreference();
      expect(ctrl2.isOnline, isFalse);
    });

    testWidgets(
      'WorkerDashboardScreen Check-In, Call/WA dialogs, Schedule refresh & Performa ratio pass 360px + 1.3x Dark Mode',
      (tester) async {
        tester.view.physicalSize = const Size(360, 800);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final controller = createSeededWorkerPortalController();

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.dark(),
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaler: const TextScaler.linear(1.3),
              ),
              child: child!,
            ),
            home: Scaffold(
              body: WorkerDashboardScreen(controller: controller),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Check-In
        final checkInBtn = find.byKey(const Key('worker_checkin_gps_btn'));
        await tester.ensureVisible(checkInBtn);
        await tester.pumpAndSettle();
        await tester.tap(checkInBtn);
        await tester.pump();
        FloatingToast.dismiss();
        await tester.pumpAndSettle();
        expect(controller.isCheckedIn, isTrue);
        // Batch 2 removes duplicate 'Siap Bertugas' badge from _OperationalFieldPanel
        // (it lives permanently in WorkerTopHeader inside WorkerPhase1ShellScreen).
        expect(find.text('Siap Bertugas'), findsNothing);
        expect(find.byKey(const Key('worker_checkin_completed_banner')), findsOneWidget);
        expect(find.byKey(const Key('dashboard_sos_button')), findsNothing);
        expect(find.text('Darurat SOS'), findsNothing);

        // Hero WhatsApp confirmation dialog
        final waBtn = find.text('WhatsApp');
        await tester.ensureVisible(waBtn);
        await tester.pumpAndSettle();
        await tester.tap(waBtn);
        await tester.pumpAndSettle();
        expect(find.text('Koordinasi WhatsApp Pelanggan'), findsOneWidget);
        await tester.tap(find.text('Batal'));
        await tester.pumpAndSettle();

        // Switch to Tab 2 Schedule -> Sinkron Data & filter counts
        await tester.tap(find.text('Papan Jadwal'));
        await tester.pumpAndSettle();
        expect(find.textContaining('Semua ('), findsOneWidget);
        final syncBtn = find.text('Sinkron Data');
        await tester.ensureVisible(syncBtn);
        await tester.pumpAndSettle();
        await tester.tap(syncBtn);
        await tester.pump();
        FloatingToast.dismiss();
        await tester.pumpAndSettle();
        expect(controller.lastSyncLabel, contains('WIB'));

        // Switch to Tab 3 Performa & SOP -> completion formula
        await tester.tap(find.text('Performa & SOP'));
        await tester.pumpAndSettle();
        final expectedTotalAssigned =
            controller.completedMonthCount +
            controller.ongoingOrders.length +
            controller.todayOrders.length +
            controller.futureOrders.length;
        final expectedRate =
            ((controller.completedMonthCount / expectedTotalAssigned) * 100)
                .round();
        expect(find.text('$expectedRate% Penyelesaian'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  });
}
