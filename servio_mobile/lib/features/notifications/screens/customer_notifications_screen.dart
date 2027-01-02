import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/customer_guest_prompt.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../controllers/customer_notification_controller.dart';
import '../models/notification_models.dart';
import '../widgets/notification_filter_pills.dart';
import '../widgets/notification_item_card.dart';
import '../widgets/notification_sync_error_banner.dart';

/// Customer Notifications screen (`/notifications`, `CUST-22`), embeddable or standalone with [showScaffoldAppBar].
class CustomerNotificationsScreen extends StatefulWidget {
  const CustomerNotificationsScreen({
    super.key,
    required this.session,
    this.controller,
    this.onNavigateRoute,
    this.showScaffoldAppBar = false,
  });

  final AppSessionController session;
  final CustomerNotificationController? controller;
  final ValueChanged<String>? onNavigateRoute;
  final bool showScaffoldAppBar;

  @override
  State<CustomerNotificationsScreen> createState() =>
      _CustomerNotificationsScreenState();
}

class _CustomerNotificationsScreenState
    extends State<CustomerNotificationsScreen>
    with
        WidgetsBindingObserver,
        ForegroundAutoRefreshMixin<CustomerNotificationsScreen> {
  CustomerNotificationController? _ownedController;
  NotificationCategory? _selectedCategory;
  bool _didInitialLiveSync = false;

  CustomerNotificationController get _controller =>
      widget.controller ??
      (_ownedController ??= CustomerNotificationController());

  @override
  Duration get autoRefreshInterval => const Duration(seconds: 15);

  @override
  bool get shouldAutoRefresh =>
      !widget.session.isGuest &&
      widget.session.isAuthenticated &&
      widget.session.isLiveAuth;

  @override
  Future<void> onAutoRefresh() => _controller.syncRemote();

  @override
  void initState() {
    super.initState();
    widget.session.addListener(_onSessionChanged);
    startForegroundAutoRefresh();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _maybeTriggerInitialLiveSync();
    });
  }

  @override
  void didUpdateWidget(covariant CustomerNotificationsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.session != widget.session) {
      oldWidget.session.removeListener(_onSessionChanged);
      widget.session.addListener(_onSessionChanged);
    }
    if (oldWidget.session != widget.session ||
        oldWidget.controller != widget.controller) {
      _didInitialLiveSync = false;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _maybeTriggerInitialLiveSync();
      });
    }
  }

  void _onSessionChanged() {
    if (!mounted) return;
    if (widget.session.isGuest) {
      _didInitialLiveSync = false;
      return;
    }
    if (!_didInitialLiveSync) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _maybeTriggerInitialLiveSync();
      });
    }
  }

  void _maybeTriggerInitialLiveSync() {
    if (widget.session.isGuest) {
      _didInitialLiveSync = false;
      return;
    }
    if (_didInitialLiveSync) return;
    if (widget.session.isAuthenticated &&
        widget.session.isLiveAuth &&
        !_controller.hasSyncedRemote &&
        !_controller.isLoading) {
      _didInitialLiveSync = true;
      unawaited(_controller.syncRemote());
    }
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    widget.session.removeListener(_onSessionChanged);
    _ownedController?.dispose();
    super.dispose();
  }

  void _handleItemTap(CustomerNotificationItem item) {
    _controller.markAsRead(item.id);
    if (widget.onNavigateRoute != null) {
      widget.onNavigateRoute!(item.targetRoute);
      return;
    }
    Navigator.of(context).pushNamed(item.targetRoute);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final bottomPad = widget.showScaffoldAppBar
        ? AppSpacing.xxl
        : AppSpacing.bottomNavClearance(context);

    final content = ListenableBuilder(
      listenable: Listenable.merge([widget.session, _controller]),
      builder: (context, _) {
        if (widget.session.isGuest) {
          return ListView(
            padding: EdgeInsets.fromLTRB(
              CustomerSpace.listMargin,
              CustomerSpace.s4,
              CustomerSpace.listMargin,
              bottomPad,
            ),
            children: [
              CustomerGuestPrompt(
                icon: PhosphorIconsRegular.bell,
                title: 'Lihat pembaruan pesananmu',
                message:
                    'Masuk untuk memantau pembaruan pesanan, garansi, dan pengembalian dana.',
                onLogin: () => Navigator.of(context).pushNamed(
                  RouteNames.authDestination(
                    RouteNames.login,
                    RouteNames.notifications,
                  ),
                ),
                onRegister: () => Navigator.of(context).pushNamed(
                  RouteNames.authDestination(
                    RouteNames.register,
                    RouteNames.notifications,
                  ),
                ),
              ),
            ],
          );
        }

        final items = _controller.filteredBy(_selectedCategory);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.md,
                AppSpacing.lg,
                AppSpacing.sm,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (!widget.showScaffoldAppBar) ...[
                    SizedBox(
                      width: double.infinity,
                      child: Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.xs,
                        children: [
                          Text(
                            'Notifikasi',
                            style: textTheme.h1.copyWith(
                              color: colors.textPrimary,
                            ),
                          ),
                          TextButton.icon(
                            onPressed: _controller.unreadCount > 0
                                ? () {
                                    _controller.markAllRead();
                                    FloatingToast.show(
                                      context,
                                      message:
                                          'Semua notifikasi ditandai sudah dibaca.',
                                      type: ToastType.success,
                                    );
                                  }
                                : null,
                            icon: const Icon(
                              PhosphorIconsRegular.checks,
                              size: 18,
                            ),
                            label: const Text('Tandai Semua Dibaca'),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                  NotificationFilterPills(
                    selected: _selectedCategory,
                    onSelected: (cat) =>
                        setState(() => _selectedCategory = cat),
                  ),
                ],
              ),
            ),
            if (_controller.isLoading && items.isNotEmpty)
              const LinearProgressIndicator(minHeight: 2),
            if (_controller.errorMessage != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.lg,
                  0,
                  AppSpacing.lg,
                  AppSpacing.sm,
                ),
                child: NotificationSyncErrorBanner(
                  message: _controller.errorMessage!,
                  onRetry: _controller.isLoading
                      ? null
                      : () => unawaited(_controller.syncRemote()),
                ),
              ),
            Expanded(
              child: (_controller.isLoading &&
                      items.isEmpty &&
                      !_controller.hasSyncedRemote)
                  ? const CustomerLoadingList(itemCount: 5, itemHeight: 76)
                  : RefreshIndicator(
                      onRefresh: _controller.syncRemote,
                      child: items.isEmpty
                          ? ListView(
                              physics: const AlwaysScrollableScrollPhysics(),
                              padding: EdgeInsets.fromLTRB(
                                AppSpacing.lg,
                                AppSpacing.lg,
                                AppSpacing.lg,
                                bottomPad,
                              ),
                              children: const [
                                EmptyStateView(
                                  title: 'Belum Ada Notifikasi',
                                  message:
                                      'Semua pembaruan transaksi dan garansi pada kategori ini akan muncul di sini.',
                                  icon: PhosphorIconsRegular.bellSlash,
                                ),
                              ],
                            )
                          : ListView.separated(
                              physics: const AlwaysScrollableScrollPhysics(),
                              padding: EdgeInsets.fromLTRB(
                                AppSpacing.lg,
                                AppSpacing.sm,
                                AppSpacing.lg,
                                bottomPad,
                              ),
                              itemCount: items.length,
                              separatorBuilder: (_, _) =>
                                  const SizedBox(height: AppSpacing.sm),
                              itemBuilder: (context, index) {
                                final item = items[index];
                                return NotificationItemCard(
                                  item: item,
                                  onTap: () => _handleItemTap(item),
                                );
                              },
                            ),
                    ),
            ),
          ],
        );
      },
    );

    if (widget.showScaffoldAppBar) {
      return FocusedPageScaffold(
        title: 'Notifikasi',
        subtitle: 'Pembaruan pesanan, garansi, dan pengembalian dana',
        actions: [
          if (!widget.session.isGuest)
            ListenableBuilder(
              listenable: _controller,
              builder: (context, _) => IconButton(
                tooltip: 'Tandai semua dibaca',
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                onPressed: _controller.unreadCount > 0
                    ? () {
                        _controller.markAllRead();
                        FloatingToast.show(
                          context,
                          message: 'Semua notifikasi ditandai sudah dibaca.',
                          type: ToastType.success,
                        );
                      }
                    : null,
                icon: const Icon(PhosphorIconsRegular.checks),
              ),
            ),
        ],
        body: content,
      );
    }

    return SafeArea(bottom: false, child: content);
  }
}
