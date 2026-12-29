import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/app_auto_refresh.dart';
import 'package:servio_mobile/core/state/app_controller_registry.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/auth/services/auth_api_service.dart';
import 'package:servio_mobile/features/discovery/controllers/discovery_catalog_controller.dart';

class _AutoRefreshHarness extends StatefulWidget {
  const _AutoRefreshHarness({
    required this.onTick,
    this.enabled = true,
  });

  final Future<void> Function() onTick;
  final bool enabled;

  @override
  State<_AutoRefreshHarness> createState() => _AutoRefreshHarnessState();
}

class _AutoRefreshHarnessState extends State<_AutoRefreshHarness>
    with WidgetsBindingObserver, ForegroundAutoRefreshMixin<_AutoRefreshHarness> {
  @override
  Duration get autoRefreshInterval => const Duration(milliseconds: 60);

  @override
  Duration get autoRefreshMinGap => Duration.zero;

  @override
  bool get shouldAutoRefresh => widget.enabled;

  @override
  Future<void> onAutoRefresh() => widget.onTick();

  @override
  void initState() {
    super.initState();
    startForegroundAutoRefresh();
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets(
    'ForegroundAutoRefreshMixin polls periodically, pauses on background, and deduplicates in-flight syncs',
    (tester) async {
      var ticks = 0;
      var holdFirstFuture = true;
      final blocker = Completer<void>();

      await tester.pumpWidget(
        MaterialApp(
          home: _AutoRefreshHarness(
            onTick: () async {
              ticks++;
              if (holdFirstFuture) {
                await blocker.future;
              }
            },
          ),
        ),
      );

      // First interval fires and holds in-flight lock
      await tester.pump(const Duration(milliseconds: 80));
      expect(ticks, 1);

      // Overlapping timer ticks do not start a second request while in-flight
      await tester.pump(const Duration(milliseconds: 80));
      expect(ticks, 1);

      holdFirstFuture = false;
      blocker.complete();
      await tester.pump();

      // Next interval runs cleanly after release
      await tester.pump(const Duration(milliseconds: 80));
      expect(ticks, greaterThanOrEqualTo(2));
      final beforeBackground = ticks;

      // App moved to background -> timer skips polling
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await tester.pump(const Duration(milliseconds: 140));
      expect(ticks, beforeBackground);

      // App returns to foreground -> immediate resume sync executes
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();
      expect(ticks, greaterThan(beforeBackground));

      // Disabled terminal state stops polling immediately
      final beforeDisabled = ticks;
      await tester.pumpWidget(
        MaterialApp(
          home: _AutoRefreshHarness(
            enabled: false,
            onTick: () async {
              ticks++;
            },
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 150));
      expect(ticks, beforeDisabled);
    },
  );

  test(
    'AppControllerRegistry.refreshOnResume syncs orders, chat, after-sales, and SPay even after initial user sync',
    () async {
      SharedPreferences.setMockInitialValues(<String, Object>{
        TokenStorage.tokenKey: 'live_resume_tok',
        AppSessionController.sessionUserStorageKey: jsonEncode(
          const AppUser(
            id: 'cust-resume-1',
            name: 'Pelanggan Resume',
            email: 'resume@servio.id',
            phone: '081200001111',
            role: ServioRole.customer,
            isVerified: true,
          ).toJson(),
        ),
      });

      final hitCounts = <String, int>{};
      final mockClient = MockClient((request) async {
        final path = request.url.path;
        hitCounts[path] = (hitCounts[path] ?? 0) + 1;

        if (path.endsWith('/auth/me')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'id': 'cust-resume-1',
                'fullName': 'Pelanggan Resume',
                'email': 'resume@servio.id',
                'phone': '081200001111',
                'role': 'CUSTOMER',
                'status': 'ACTIVE',
              },
            }),
            200,
          );
        }
        if (path.contains('/chat/conversations')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {'total_unread': 0, 'conversations': []},
            }),
            200,
          );
        }
        return http.Response(
          jsonEncode({'success': true, 'data': []}),
          200,
        );
      });

      final tokenStorage = TokenStorage();
      final apiClient = ApiClient(
        httpClient: mockClient,
        tokenStorage: tokenStorage,
      );
      final session = AppSessionController(
        authService: AuthApiService(
          client: apiClient,
          tokenStorage: tokenStorage,
          baseUrl: 'http://127.0.0.1:8001/api/v1',
        ),
        tokenStorage: tokenStorage,
      );
      await session.loadInitialState();

      final registry = AppControllerRegistry(
        injectedSessionController: session,
        injectedDiscoveryController: DiscoveryCatalogController(useRemoteApi: false),
        injectedApiClient: apiClient,
        injectedTokenStorage: tokenStorage,
      );

      registry.init();
      await Future<void>.delayed(const Duration(milliseconds: 80));

      final initialChatHits = hitCounts.entries
          .where((e) => e.key.contains('/chat/conversations'))
          .fold<int>(0, (sum, e) => sum + e.value);
      expect(initialChatHits, greaterThanOrEqualTo(1));

      // Trigger resume sync for same logged-in user (must NOT be skipped by _syncedUserId guard)
      await registry.refreshOnResume(force: true);

      final postResumeChatHits = hitCounts.entries
          .where((e) => e.key.contains('/chat/conversations'))
          .fold<int>(0, (sum, e) => sum + e.value);
      expect(postResumeChatHits, greaterThan(initialChatHits));

      final serviceOrderHits = hitCounts.entries
          .where((e) => e.key.contains('/orders'))
          .fold<int>(0, (sum, e) => sum + e.value);
      expect(serviceOrderHits, greaterThanOrEqualTo(2));

      registry.dispose();
    },
  );
}
