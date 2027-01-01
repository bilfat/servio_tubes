import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/router/route_names.dart';
import '../../../core/router/url_strategy.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/layouts/worker_shell_scaffold.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../chat/controllers/chat_controller.dart';
import '../../chat/screens/chat_inbox_screen.dart';
import '../../worker_portal/controllers/worker_notification_controller.dart';
import '../../worker_portal/controllers/worker_portal_controller.dart';
import '../../worker_portal/models/worker_portal_enums.dart';
import '../../worker_portal/screens/worker_dashboard_screen.dart';
import '../../worker_portal/screens/worker_guide_screen.dart';
import '../../worker_portal/screens/worker_jobs_screen.dart';
import '../../worker_portal/screens/worker_profile_hub_screen.dart';
import '../../worker_portal/screens/worker_reviews_screen.dart';
import '../widgets/worker_top_bar_with_profile.dart';

/// Canonical 5-Destination Worker Portal Shell (`Dashboard`, `Pekerjaan Saya`, `Chat Pelanggan`, `Bantuan & SOP`, `Profil & Portofolio`) matching Website `RoleSidebar`.
class WorkerPhase1ShellScreen extends StatefulWidget {
  const WorkerPhase1ShellScreen({
    super.key,
    required this.session,
    this.themeController,
    this.workerController,
    this.notificationController,
    this.chatController,
    this.initialTabIndex = 0,
    this.initialJobsTab = WorkerJobTab.incoming,
    this.initialChatParams,
  });

  final AppSessionController session;
  final ThemeController? themeController;
  final WorkerPortalController? workerController;
  final WorkerNotificationController? notificationController;
  final ChatController? chatController;
  final int initialTabIndex;
  final WorkerJobTab initialJobsTab;
  final Map<String, String>? initialChatParams;

  @override
  State<WorkerPhase1ShellScreen> createState() =>
      _WorkerPhase1ShellScreenState();
}

class _WorkerPhase1ShellScreenState extends State<WorkerPhase1ShellScreen> {
  late int _currentIndex;
  ThemeController? _ownedThemeController;
  WorkerPortalController? _ownedWorkerController;
  WorkerNotificationController? _ownedNotifController;
  ChatController? _ownedChatController;

  ThemeController get _themeController =>
      widget.themeController ?? (_ownedThemeController ??= ThemeController());

  WorkerPortalController get _workerController =>
      widget.workerController ??
      (_ownedWorkerController ??= WorkerPortalController());

  WorkerNotificationController get _notifController =>
      widget.notificationController ??
      (_ownedNotifController ??= WorkerNotificationController());

  ChatController get _chatController =>
      widget.chatController ?? (_ownedChatController ??= ChatController());

  bool _didRedirectNonWorker = false;

  @override
  void initState() {
    super.initState();
    _currentIndex = widget.initialTabIndex.clamp(0, 5);
    if (widget.session.isWorker) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _workerController.loadReadinessPreference();
        if (!_workerController.hasSyncedRemote &&
            !_workerController.isSyncing) {
          unawaited(_workerController.syncRemote());
        } else {
          unawaited(_workerController.syncWorkerReviewsRemote());
        }
        if (!_notifController.hasSyncedRemote && !_notifController.isLoading) {
          unawaited(_notifController.syncRemote());
        }
        if (_chatController.hasRemoteSupport && !_chatController.isSyncing) {
          unawaited(_chatController.syncInboxRemote());
        }
      });
    }
  }

  void _refreshOnTabSelected(int index) {
    if (!widget.session.isWorker || !widget.session.isLiveAuth) return;
    if (index == 0 || index == 1 || index == 4) {
      if (!_workerController.isSyncing) {
        unawaited(_workerController.syncRemote());
      }
    }
    if (index == 5) {
      unawaited(_workerController.syncWorkerReviewsRemote());
    }
    if (index == 2 && _chatController.hasRemoteSupport) {
      unawaited(_chatController.syncInboxRemote(silent: true));
    }
  }

  @override
  void dispose() {
    _ownedThemeController?.dispose();
    _ownedWorkerController?.dispose();
    _ownedNotifController?.dispose();
    _ownedChatController?.dispose();
    super.dispose();
  }

  Future<void> _logout() async {
    _workerController.resetForLogout();
    _notifController.resetForLogout();
    _chatController.resetForLogout();
    await widget.session.logout();
    if (!mounted) return;
    replaceBrowserPath(RouteNames.login);
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil(RouteNames.login, (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        widget.session,
        _workerController,
        _notifController,
        _chatController,
      ]),
      builder: (context, _) {
        if (widget.session.isInitialized && !widget.session.isWorker) {
          if (!_didRedirectNonWorker) {
            _didRedirectNonWorker = true;
            final target = widget.session.isCustomer
                ? RouteNames.customerShell
                : RouteNames.login;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (!context.mounted) return;
              Navigator.of(
                context,
              ).pushNamedAndRemoveUntil(target, (_) => false);
            });
          }
          return const Scaffold(
            body: Center(child: Text('Mengalihkan sesuai peran akun...')),
          );
        }

        final user = widget.session.currentUser;
        final isOnline = _workerController.isOnline;

        Future<void> handleToggleOnline() async {
          final ok = await _workerController.toggleAvailabilityAsync();
          if (!context.mounted) return;
          if (!ok) {
            FloatingToast.show(
              context,
              message:
                  _workerController.actionErrorMessage ??
                  'Gagal mengubah status siap/istirahat.',
              type: ToastType.error,
            );
            return;
          }
          FloatingToast.show(
            context,
            message: _workerController.isOnline
                ? 'Status diubah ke Siap Bertugas.'
                : 'Status diubah ke Istirahat.',
            type: ToastType.info,
          );
        }

        final pageTitle = switch (_currentIndex) {
          0 => 'Dashboard',
          1 => 'Pekerjaan Saya',
          2 => 'Chat Pelanggan',
          3 => 'Bantuan & SOP',
          5 => 'Rating & Ulasan',
          _ => 'Profil & Portofolio',
        };

        final body = switch (_currentIndex) {
          0 => WorkerDashboardScreen(
            controller: _workerController,
            onOpenJobsTab: () => setState(() => _currentIndex = 1),
          ),
          1 => WorkerJobsScreen(
            controller: _workerController,
            chatController: _chatController,
            initialTab: widget.initialJobsTab,
          ),
          2 => ChatInboxScreen(
            controller: _chatController,
            isWorkerMode: true,
            showBackButton: false,
            initialQueryParams: widget.initialChatParams,
          ),
          3 => WorkerGuideScreen(
            showBackButton: false,
            onOpenDashboardTab: () => setState(() => _currentIndex = 0),
            onOpenJobsTab: () => setState(() => _currentIndex = 1),
          ),
          5 => WorkerReviewsScreen(
            controller: _workerController,
            showBackButton: false,
          ),
          _ => WorkerProfileHubScreen(
            session: widget.session,
            themeController: _themeController,
            controller: _workerController,
            onLogout: _logout,
          ),
        };

        return WorkerShellScaffold(
          currentIndex: _currentIndex,
          onTabTap: (index) {
            setState(() => _currentIndex = index);
            _refreshOnTabSelected(index);
          },
          workerName: user?.name ?? 'Teknisi',
          orgName:
              _workerController.providerOrganizationName ??
              user?.organizationName ??
              'Mitra Penyedia Jasa',
          employeeId: user?.employeeId ?? '-',
          isOnline: isOnline,
          avatarLabel: _workerController.avatarLabel ?? user?.avatarLabel,
          avatarUrl:
              (user?.avatarUrl != null &&
                  user!.avatarUrl!.trim() != '/brand/logo.png')
              ? user.avatarUrl
              : null,
          onToggleOnline: () => unawaited(handleToggleOnline()),
          onLogout: _logout,
          navItems: WorkerShellScaffold.defaultDrawerItems(
            jobsBadgeCount: _workerController.pendingBadgeCount,
            unreadChatCount: _chatController.totalUnreadCount,
          ),
          topHeader: WorkerTopBarWithProfile(
            pageTitle: pageTitle,
            isOnline: isOnline,
            notifCount: _notifController.unreadCount,
            onToggleOnline: () => unawaited(handleToggleOnline()),
            onNotifTap: () =>
                Navigator.of(context).pushNamed(RouteNames.workerNotifications),
            onProfileTap: () => setState(() => _currentIndex = 4),
            workerName: user?.name ?? 'Teknisi',
            avatarUrl:
                (user?.avatarUrl != null &&
                    user!.avatarUrl!.trim() != '/brand/logo.png')
                ? user.avatarUrl
                : null,
          ),
          body: body,
        );
      },
    );
  }
}
