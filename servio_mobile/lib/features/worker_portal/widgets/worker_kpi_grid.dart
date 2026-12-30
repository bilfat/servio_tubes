import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/worker_portal_controller.dart';

/// Four-card operational KPI grid for Worker Dashboard Tab 1 (`WORK-01`).
///
/// Uses flexible 2-column `IntrinsicHeight` rows instead of a brittle fixed
/// `mainAxisExtent` so large system text scales (1.3x–1.5x+) never overflow.
class WorkerKpiGrid extends StatelessWidget {
  const WorkerKpiGrid({super.key, required this.controller});

  final WorkerPortalController controller;

  @override
  Widget build(BuildContext context) {
    final items = [
      (
        label: 'Sedang dikerjakan',
        value: '${controller.ongoingOrders.length}',
        sub: 'tugas aktif',
        tone: StatusBadgeTone.primary,
        icon: PhosphorIconsDuotone.wrench,
        showLiveDot: controller.ongoingOrders.isNotEmpty,
      ),
      (
        label: 'Hari ini',
        value: '${controller.todayOrders.length}',
        sub: 'tugas hari ini',
        tone: StatusBadgeTone.warning,
        icon: PhosphorIconsDuotone.calendarCheck,
        showLiveDot: false,
      ),
      (
        label: 'Jadwal berikutnya',
        value: '${controller.futureOrders.length}',
        sub: 'tugas terjadwal',
        tone: StatusBadgeTone.info,
        icon: PhosphorIconsDuotone.clock,
        showLiveDot: false,
      ),
      (
        label: 'Selesai bulan ini',
        value: '${controller.completedMonthCount}',
        sub:
            '${controller.fullRepairCompletedCount} Servis · ${controller.diagnosisOnlyCompletedCount} Diagnosa',
        tone: StatusBadgeTone.success,
        icon: PhosphorIconsDuotone.checkCircle,
        showLiveDot: false,
      ),
    ];

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < items.length; i += 2) ...[
          if (i > 0) const SizedBox(height: AppSpacing.md),
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: _KpiCardTile(item: items[i])),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: i + 1 < items.length
                      ? _KpiCardTile(item: items[i + 1])
                      : const SizedBox.shrink(),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _KpiCardTile extends StatelessWidget {
  const _KpiCardTile({required this.item});

  final ({
    String label,
    String value,
    String sub,
    StatusBadgeTone tone,
    IconData icon,
    bool showLiveDot,
  })
  item;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final toneColor = StatusBadge.resolveToneColors(colors, item.tone);

    return Container(
      decoration: BoxDecoration(
        color: toneColor.background,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: toneColor.foreground.withValues(alpha: 0.28)),
      ),
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              ServioIconWell.tinted(
                icon: item.icon,
                tint: colors.surfaceCard,
                ink: toneColor.foreground,
                size: 30,
                iconSize: 16,
              ),
              const SizedBox(width: AppSpacing.xs + 2),
              Expanded(
                child: Text(
                  item.label,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              if (item.showLiveDot)
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: colors.success,
                    shape: BoxShape.circle,
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            item.value,
            style: AppTypography.tabularStyle(
              textTheme.h1.copyWith(color: toneColor.foreground),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            item.sub,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}
