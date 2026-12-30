import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../../shared/widgets/servio_stagger_item.dart';
import '../../service_orders/models/service_order_enums.dart';
import '../controllers/worker_portal_controller.dart';
import '../models/worker_portal_enums.dart';
import '../widgets/worker_active_job_hero.dart';
import '../widgets/worker_checkin_attendance_card.dart';
import '../widgets/worker_k3_checklist_tab.dart';
import '../widgets/worker_kpi_grid.dart';
import '../widgets/worker_schedule_tab.dart';

/// Complete 3-Tab Worker Dashboard (`Operasional`, `Papan Jadwal`, `Performa & SOP`, `WORK-01`).
class WorkerDashboardScreen extends StatefulWidget {
  const WorkerDashboardScreen({
    super.key,
    this.controller,
    this.onOpenJobsTab,
    this.onOpenGuide,
    this.onOpenJobDetail,
  });

  final WorkerPortalController? controller;
  final VoidCallback? onOpenJobsTab;
  final VoidCallback? onOpenGuide;
  final ValueChanged<String>? onOpenJobDetail;

  @override
  State<WorkerDashboardScreen> createState() => _WorkerDashboardScreenState();
}

class _WorkerDashboardScreenState extends State<WorkerDashboardScreen>
    with
        WidgetsBindingObserver,
        ForegroundAutoRefreshMixin<WorkerDashboardScreen> {
  WorkerPortalController? _ownedController;
  WorkerDashboardTab _selectedTab = WorkerDashboardTab.operational;

  WorkerPortalController get _controller =>
      widget.controller ?? (_ownedController ??= WorkerPortalController());

  @override
  Duration get autoRefreshInterval => const Duration(seconds: 15);

  @override
  Future<void> onAutoRefresh() => _controller.syncRemote();

  @override
  void initState() {
    super.initState();
    startForegroundAutoRefresh();
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    _ownedController?.dispose();
    super.dispose();
  }

  void _openJob(String jobId) {
    if (widget.onOpenJobDetail != null) {
      widget.onOpenJobDetail!(jobId);
      return;
    }
    Navigator.of(context).pushNamed(RouteNames.workerJobDetail(jobId));
  }

  void _openGuide() {
    if (widget.onOpenGuide != null) {
      widget.onOpenGuide!();
      return;
    }
    Navigator.of(context).pushNamed(RouteNames.workerGuide);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final isDark = context.isDarkMode;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.md,
                AppSpacing.lg,
                AppSpacing.xs,
              ),
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.xs),
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.pillAll,
                  border: Border.all(color: colors.border),
                ),
                child: Row(
                  children: [
                    for (final tab in WorkerDashboardTab.values)
                      Expanded(
                        child: InkWell(
                          onTap: () => setState(() => _selectedTab = tab),
                          borderRadius: AppRadius.pillAll,
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(minHeight: 48),
                            child: Container(
                              alignment: Alignment.center,
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppSpacing.xs,
                                vertical: AppSpacing.xs,
                              ),
                              decoration: BoxDecoration(
                                color: _selectedTab == tab
                                    ? (isDark
                                          ? colors.skyLight
                                          : colors.surfaceCard)
                                    : Colors.transparent,
                                borderRadius: AppRadius.pillAll,
                                border: _selectedTab == tab
                                    ? Border.all(
                                        color: isDark
                                            ? colors.primaryBright.withValues(
                                                alpha: 0.45,
                                              )
                                            : colors.border,
                                      )
                                    : null,
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(
                                    switch (tab) {
                                      WorkerDashboardTab.operational =>
                                        PhosphorIconsRegular.wrench,
                                      WorkerDashboardTab.schedule =>
                                        PhosphorIconsRegular.calendarBlank,
                                      WorkerDashboardTab.performanceSop =>
                                        PhosphorIconsRegular.shieldCheck,
                                    },
                                    size: 14,
                                    color: _selectedTab == tab
                                        ? colors.primaryInk
                                        : colors.textSecondary,
                                  ),
                                  const SizedBox(width: AppSpacing.xs),
                                  Flexible(
                                    child: Text(
                                      switch (tab) {
                                        WorkerDashboardTab.operational =>
                                          'Hari ini',
                                        WorkerDashboardTab.schedule => 'Jadwal',
                                        WorkerDashboardTab.performanceSop =>
                                          'K3 & SOP',
                                      },
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: textTheme.caption.copyWith(
                                        color: _selectedTab == tab
                                            ? colors.primaryInk
                                            : colors.textSecondary,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                onRefresh: _controller.syncRemote,
                color: colors.primaryBright,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(
                    AppSpacing.lg,
                    AppSpacing.sm,
                    AppSpacing.lg,
                    AppSpacing.xxl,
                  ),
                  children: [
                    if (_controller.actionErrorMessage != null) ...[
                      Container(
                        key: const Key('worker_dashboard_error_banner'),
                        margin: const EdgeInsets.only(bottom: AppSpacing.md),
                        padding: AppSpacing.cardPadding,
                        decoration: BoxDecoration(
                          color: colors.errorSubtle,
                          borderRadius: AppRadius.inputAll,
                        ),
                        child: Row(
                          children: [
                            Icon(
                              PhosphorIconsFill.warningCircle,
                              size: 18,
                              color: colors.errorInk,
                            ),
                            const SizedBox(width: AppSpacing.sm),
                            Expanded(
                              child: Text(
                                _controller.actionErrorMessage!,
                                style: textTheme.caption.copyWith(
                                  color: colors.errorInk,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Tutup',
                              constraints: const BoxConstraints(
                                minWidth: 48,
                                minHeight: 48,
                              ),
                              onPressed: _controller.clearActionError,
                              icon: Icon(
                                PhosphorIconsRegular.x,
                                size: 16,
                                color: colors.errorInk,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    switch (_selectedTab) {
                      WorkerDashboardTab.operational => _OperationalView(
                        controller: _controller,
                        onOpenJobsTab: widget.onOpenJobsTab,
                        onSwitchToSchedule: () => setState(
                          () => _selectedTab = WorkerDashboardTab.schedule,
                        ),
                        onOpenJob: _openJob,
                      ),
                      WorkerDashboardTab.schedule => WorkerScheduleTab(
                        controller: _controller,
                        onOpenJobDetail: _openJob,
                      ),
                      WorkerDashboardTab.performanceSop => WorkerK3ChecklistTab(
                        controller: _controller,
                        onOpenSopGuide: _openGuide,
                      ),
                    },
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _OperationalView extends StatelessWidget {
  const _OperationalView({
    required this.controller,
    required this.onOpenJobsTab,
    required this.onSwitchToSchedule,
    required this.onOpenJob,
  });

  final WorkerPortalController controller;
  final VoidCallback? onOpenJobsTab;
  final VoidCallback onSwitchToSchedule;
  final ValueChanged<String> onOpenJob;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final heroJobId = controller.heroActiveJob?.id;
    final todayQueue = controller.todayOrders
        .where(
          (o) =>
              o.id != heroJobId &&
              o.subStatus.mainStatus != ServiceOrderMainStatus.completed &&
              o.subStatus.mainStatus != ServiceOrderMainStatus.cancelled &&
              o.subStatus != ServiceOrderSubStatus.workFinished &&
              o.subStatus != ServiceOrderSubStatus.visitClosed,
        )
        .toList(growable: false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ServioStaggerItem(
          index: 0,
          child: WorkerCheckinAttendanceCard(controller: controller),
        ),
        const SizedBox(height: AppSpacing.md),
        ServioStaggerItem(
          index: 1,
          child: WorkerKpiGrid(controller: controller),
        ),
        const SizedBox(height: AppSpacing.md),
        ServioStaggerItem(
          index: 2,
          child: _OperationalFieldPanel(controller: controller),
        ),
        const SizedBox(height: AppSpacing.md),
        ServioStaggerItem(
          index: 3,
          child: WorkerActiveJobHero(
            job: controller.heroActiveJob,
            isOnline: controller.isOnline,
            onAcceptAssignment: (id) {
              unawaited(() async {
                final updated = await controller.respondAssignmentAsync(
                  id,
                  decision: 'ACCEPT',
                );
                if (!context.mounted) return;
                if (updated == null) {
                  FloatingToast.show(
                    context,
                    message:
                        controller.actionErrorMessage ??
                        'Gagal menerima tugas.',
                    type: ToastType.error,
                  );
                  return;
                }
                FloatingToast.show(
                  context,
                  message: 'Tugas diterima.',
                  type: ToastType.success,
                );
              }());
            },
            onStartTrip: (id) {
              unawaited(() async {
                final started = await controller.triggerVisitActionAsync(
                  id,
                  action: 'OTW',
                );
                if (!context.mounted) return;
                if (started == null) {
                  FloatingToast.show(
                    context,
                    message:
                        controller.actionErrorMessage ??
                        'Gagal memulai perjalanan.',
                    type: ToastType.error,
                  );
                  return;
                }
                FloatingToast.show(
                  context,
                  message: 'Kamu berangkat ke lokasi.',
                  type: ToastType.success,
                );
              }());
            },
            onArriveAtLocation: (id) {
              unawaited(() async {
                final arrived = await controller.triggerVisitActionAsync(
                  id,
                  action: 'ARRIVED',
                );
                if (!context.mounted) return;
                if (arrived == null) {
                  FloatingToast.show(
                    context,
                    message:
                        controller.actionErrorMessage ??
                        'Gagal mencatat tiba di lokasi.',
                    type: ToastType.error,
                  );
                  return;
                }
                FloatingToast.show(
                  context,
                  message: 'Tiba di lokasi tercatat.',
                  type: ToastType.success,
                );
              }());
            },
            onOpenJobDetail: onOpenJob,
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Row(
          children: [
            Expanded(
              child: Text(
                'Tugas lain hari ini (${todayQueue.length})',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
            ),
            TextButton(
              onPressed: onSwitchToSchedule,
              child: Text(
                'Lihat jadwal',
                style: textTheme.caption.copyWith(
                  color: colors.primaryInk,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.xs),
        if (todayQueue.isEmpty)
          Container(
            decoration: BoxDecoration(
              color: colors.skyLight,
              borderRadius: AppRadius.cardAll,
              border: Border.all(
                color: colors.primaryInk.withValues(alpha: 0.22),
              ),
            ),
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Tidak ada tugas hari ini.',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                if (onOpenJobsTab != null) ...[
                  const SizedBox(height: AppSpacing.sm),
                  ServioButton.outline(
                    label: 'Lihat pekerjaan',
                    icon: PhosphorIconsRegular.wrench,
                    isExpanded: false,
                    onPressed: onOpenJobsTab,
                  ),
                ],
              ],
            ),
          )
        else
          for (final order in todayQueue) ...[
            Container(
              decoration: BoxDecoration(
                color: colors.warningSubtle,
                borderRadius: AppRadius.cardAll,
                border: Border.all(
                  color: colors.warningInk.withValues(alpha: 0.28),
                ),
              ),
              padding: AppSpacing.cardPadding,
              child: ListTile(
                contentPadding: EdgeInsets.zero,
                onTap: () => onOpenJob(order.id),
                title: Text(
                  order.serviceTitle,
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                subtitle: Text(
                  '${order.orderNumber} · ${order.scheduledTimeLabel} · ${order.cityLabel}',
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                trailing: Icon(
                  PhosphorIconsRegular.caretRight,
                  color: colors.textMuted,
                ),
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
      ],
    );
  }
}

class _OperationalFieldPanel extends StatelessWidget {
  const _OperationalFieldPanel({required this.controller});

  final WorkerPortalController controller;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      decoration: BoxDecoration(
        color: colors.skyLight,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.primaryInk.withValues(alpha: 0.22)),
      ),
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              ServioIconWell.tinted(
                icon: PhosphorIconsRegular.arrowsClockwise,
                tint: colors.skyLight,
                ink: colors.primaryInk,
                size: 38,
                iconSize: 18,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Data tugas',
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Terakhir diperbarui: ${controller.lastSyncLabel}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Align(
            alignment: Alignment.centerRight,
            child: ServioButton.outline(
              key: const Key('dashboard_sync_button'),
              label: controller.isSyncing ? 'Memperbarui...' : 'Perbarui',
              icon: PhosphorIconsRegular.arrowsClockwise,
              isExpanded: false,
              onPressed: controller.isSyncing
                  ? null
                  : () => unawaited(controller.syncRemote()),
            ),
          ),
        ],
      ),
    );
  }
}
