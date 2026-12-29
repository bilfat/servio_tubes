import 'dart:async';

import 'package:flutter/widgets.dart';

/// Shared foreground-only periodic & app-resume auto-refresh mixin for StatefulWidget screens.
mixin ForegroundAutoRefreshMixin<T extends StatefulWidget>
    on State<T>, WidgetsBindingObserver {
  Timer? _autoRefreshTimer;
  bool _refreshInFlight = false;
  DateTime? _lastAutoRefreshAt;

  /// Override with the screen's periodic sync interval (e.g. 8–15 seconds).
  Duration get autoRefreshInterval;

  /// Minimum time gap between resume-triggered refreshes to avoid request bursts.
  Duration get autoRefreshMinGap => const Duration(seconds: 2);

  /// Override to return `false` while a screen is in terminal state or unauthenticated.
  bool get shouldAutoRefresh => true;

  /// Override to perform the remote sync call.
  Future<void> onAutoRefresh();

  void startForegroundAutoRefresh() {
    WidgetsBinding.instance.addObserver(this);
    _restartAutoRefreshTimer();
  }

  void stopForegroundAutoRefresh() {
    _autoRefreshTimer?.cancel();
    _autoRefreshTimer = null;
    WidgetsBinding.instance.removeObserver(this);
  }

  void _restartAutoRefreshTimer() {
    _autoRefreshTimer?.cancel();
    if (autoRefreshInterval <= Duration.zero) return;
    _autoRefreshTimer = Timer.periodic(autoRefreshInterval, (_) {
      unawaited(triggerAutoRefresh(force: false));
    });
  }

  Future<void> triggerAutoRefresh({bool force = false}) async {
    if (!mounted || _refreshInFlight || !shouldAutoRefresh) return;
    final lifecycle = WidgetsBinding.instance.lifecycleState;
    if (lifecycle != null && lifecycle != AppLifecycleState.resumed) {
      return;
    }
    final now = DateTime.now();
    if (!force &&
        _lastAutoRefreshAt != null &&
        now.difference(_lastAutoRefreshAt!) < autoRefreshMinGap) {
      return;
    }
    _lastAutoRefreshAt = now;
    _refreshInFlight = true;
    try {
      await onAutoRefresh();
    } catch (_) {
      // Screens retain their own error UI cleanly.
    } finally {
      _refreshInFlight = false;
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(triggerAutoRefresh(force: false));
    }
  }
}
