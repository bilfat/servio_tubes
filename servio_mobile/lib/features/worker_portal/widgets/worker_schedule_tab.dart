import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/worker_order_transitions.dart';
import '../controllers/worker_portal_controller.dart';
import '../models/worker_portal_enums.dart';
import 'worker_status_label.dart';

/// Dashboard Tab 2 (`Papan Jadwal & Antrean`, `WORK-01`).
class WorkerScheduleTab extends StatefulWidget {
  const WorkerScheduleTab({
    super.key,
    required this.controller,
    required this.onOpenJobDetail,
  });

  final WorkerPortalController controller;
  final ValueChanged<String> onOpenJobDetail;

  @override
  State<WorkerScheduleTab> createState() => _WorkerScheduleTabState();
}

class _WorkerScheduleTabState extends State<WorkerScheduleTab> {
  final TextEditingController _searchController = TextEditingController();
  WorkerScheduleFilter _filter = WorkerScheduleFilter.today;

  static const _visibleFilters = [
    WorkerScheduleFilter.today,
    WorkerScheduleFilter.ongoing,
    WorkerScheduleFilter.future,
  ];

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final jobs = widget.controller.filteredSchedule(
      _filter,
      query: _searchController.text,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Jadwal tugas (${jobs.length})',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
            ),
            ServioButton.outline(
              label: 'Perbarui',
              icon: PhosphorIconsRegular.arrowsClockwise,
              isExpanded: false,
              onPressed: () async {
                if (widget.controller.isRemoteEnabled) {
                  await widget.controller.syncRemote();
                } else {
                  await widget.controller.refreshJobs();
                }
                if (!context.mounted) return;
                FloatingToast.show(
                  context,
                  message:
                      'Jadwal sudah diperbarui (${widget.controller.lastSyncLabel}).',
                  type: ToastType.success,
                );
              },
            ),
          ],
        ),
        const SizedBox(height: 2),
        Text(
          'Jadwal tugasmu. Kelola tugas di menu Pekerjaan Saya.',
          style: textTheme.caption.copyWith(color: colors.textSecondary),
        ),
        const SizedBox(height: AppSpacing.sm),
        ServioTextField(
          key: const Key('worker_schedule_search_field'),
          controller: _searchController,
          hint: 'Cari #order, layanan, kota, atau alamat...',
          prefixIcon: PhosphorIconsRegular.magnifyingGlass,
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: AppSpacing.sm),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final pill in _visibleFilters) ...[
                _ScheduleFilterChip(
                  label:
                      '${pill.labelId} (${widget.controller.filteredSchedule(pill).length})',
                  selected: _filter == pill,
                  tint: switch (pill) {
                    WorkerScheduleFilter.all => colors.skyLight,
                    WorkerScheduleFilter.ongoing => colors.infoSubtle,
                    WorkerScheduleFilter.today => colors.warningSubtle,
                    WorkerScheduleFilter.future => colors.secondarySubtle,
                    WorkerScheduleFilter.completed => colors.successSubtle,
                  },
                  ink: switch (pill) {
                    WorkerScheduleFilter.all => colors.primaryInk,
                    WorkerScheduleFilter.ongoing => colors.infoInk,
                    WorkerScheduleFilter.today => colors.warningInk,
                    WorkerScheduleFilter.future => colors.secondaryInk,
                    WorkerScheduleFilter.completed => colors.successInk,
                  },
                  onTap: () => setState(() => _filter = pill),
                ),
                const SizedBox(width: AppSpacing.xs),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        if (jobs.isEmpty)
          const EmptyStateView(
            title: 'Tidak ada jadwal',
            message:
                'Belum ada tugas pada pilihan ini. Tugas selesai ada di Pekerjaan Saya.',
            icon: PhosphorIconsRegular.calendarBlank,
          )
        else
          for (final job in jobs) ...[
            Builder(
              builder: (context) {
                final isToday = WorkerOrderTransitions.isTodaySchedule(job);
                return InkWell(
                  onTap: () => widget.onOpenJobDetail(job.id),
                  borderRadius: AppRadius.cardAll,
                  child: Container(
                    decoration: isToday
                        ? BoxDecoration(
                            borderRadius: AppRadius.cardAll,
                            border: Border.all(
                              color: colors.warning,
                              width: 1.5,
                            ),
                          )
                        : null,
                    child: GlassContainer(
                      tier: GlassTier.solid,
                      borderRadius: AppRadius.cardAll,
                      padding: AppSpacing.cardPadding,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: double.infinity,
                            child: Wrap(
                              spacing: AppSpacing.xs,
                              runSpacing: AppSpacing.xs,
                              alignment: WrapAlignment.spaceBetween,
                              children: [
                                Wrap(
                                  spacing: AppSpacing.xs,
                                  runSpacing: AppSpacing.xs,
                                  children: [
                                    StatusBadge(
                                      label: job.subStatus.workerLabelId,
                                      tone: job.subStatus.workerTone,
                                      compact: true,
                                    ),
                                    if (isToday)
                                      const StatusBadge(
                                        label: 'Hari Ini',
                                        tone: StatusBadgeTone.warning,
                                        compact: true,
                                      ),
                                  ],
                                ),
                                Text(
                                  job.orderNumber,
                                  style: AppTypography.tabularStyle(
                                    textTheme.microLabel.copyWith(
                                      color: colors.textSecondary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          Text(
                            job.serviceTitle,
                            style: textTheme.h3.copyWith(
                              color: colors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${job.customerName ?? 'Pelanggan'} · ${job.scheduledDateLabel} · ${job.scheduledTimeLabel} · ${job.cityLabel}',
                            style: textTheme.caption.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          Align(
                            alignment: Alignment.centerRight,
                            child: Text(
                              'Buka Detail →',
                              style: textTheme.microLabel.copyWith(
                                color: colors.primaryBright,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
      ],
    );
  }
}

class _ScheduleFilterChip extends StatelessWidget {
  const _ScheduleFilterChip({
    required this.label,
    required this.selected,
    required this.tint,
    required this.ink,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final Color tint;
  final Color ink;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.servioText;

    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.pillAll,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.xs,
          ),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: tint,
            borderRadius: AppRadius.pillAll,
            border: Border.all(
              color: selected ? ink : ink.withValues(alpha: 0.3),
              width: selected ? 1.6 : 1,
            ),
          ),
          child: Text(
            label,
            style: textTheme.caption.copyWith(
              color: ink,
              fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}
