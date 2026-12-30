import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../controllers/worker_portal_controller.dart';
import '../models/worker_portal_enums.dart';

/// Compact sync action pill displayed above the Worker Jobs summary strip.
class WorkerJobsSyncPill extends StatelessWidget {
  const WorkerJobsSyncPill({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final isDark = context.isDarkMode;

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
          decoration: BoxDecoration(
            color: colors.surfaceSoft,
            borderRadius: AppRadius.pillAll,
            border: isDark ? Border.all(color: colors.border) : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 15,
                color: colors.primaryInk,
              ),
              const SizedBox(width: AppSpacing.xs),
              Text(
                label,
                style: textTheme.caption.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Four-tile summary strip showing Worker Jobs counts across lifecycle stages.
class WorkerJobsMetricsStrip extends StatelessWidget {
  const WorkerJobsMetricsStrip({super.key, required this.controller});

  final WorkerPortalController controller;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final incoming = controller.jobsForTab(WorkerJobTab.incoming).length +
        controller.reworksForTab(WorkerJobTab.incoming).length;
    final ready = controller.jobsForTab(WorkerJobTab.today).length +
        controller.jobsForTab(WorkerJobTab.scheduled).length +
        controller.reworksForTab(WorkerJobTab.today).length +
        controller.reworksForTab(WorkerJobTab.scheduled).length;
    final ongoing = controller.jobsForTab(WorkerJobTab.ongoing).length +
        controller.reworksForTab(WorkerJobTab.ongoing).length;
    final done = controller.jobsForTab(WorkerJobTab.completed).length +
        controller.reworksForTab(WorkerJobTab.completed).length;

    final metrics = [
      (
        'Tugas Masuk',
        incoming,
        PhosphorIconsFill.trayArrowDown,
        colors.warningSubtle,
        colors.warningInk,
      ),
      (
        'Siap Jadwal',
        ready,
        PhosphorIconsFill.calendarCheck,
        colors.skyLight,
        colors.primaryInk,
      ),
      (
        'Berlangsung',
        ongoing,
        PhosphorIconsFill.wrench,
        colors.infoSubtle,
        colors.infoInk,
      ),
      (
        'Tuntas',
        done,
        PhosphorIconsFill.checkCircle,
        colors.successSubtle,
        colors.successInk,
      ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final textScale = MediaQuery.textScalerOf(context).scale(1.0);
        final useTwoColumn = constraints.maxWidth < 360 || textScale > 1.15;

        Widget buildTile(
          (String, int, IconData, Color, Color) m, {
          required int maxLabelLines,
        }) {
          return GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.sm,
              vertical: AppSpacing.sm,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                ServioIconWell.tinted(
                  icon: m.$3,
                  tint: m.$4,
                  ink: m.$5,
                  size: 28,
                  iconSize: 14,
                  borderRadius: AppRadius.xsAll,
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  '${m.$2}',
                  style: AppTypography.tabularStyle(
                    textTheme.h3.copyWith(color: m.$5),
                  ),
                ),
                Text(
                  m.$1,
                  maxLines: maxLabelLines,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(color: colors.textSecondary),
                ),
              ],
            ),
          );
        }

        if (useTwoColumn) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < metrics.length; i += 2) ...[
                if (i > 0) const SizedBox(height: AppSpacing.xs),
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: buildTile(metrics[i], maxLabelLines: 2),
                      ),
                      const SizedBox(width: AppSpacing.xs),
                      Expanded(
                        child: i + 1 < metrics.length
                            ? buildTile(metrics[i + 1], maxLabelLines: 2)
                            : const SizedBox.shrink(),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < metrics.length; i++) ...[
                Expanded(
                  child: buildTile(metrics[i], maxLabelLines: 2),
                ),
                if (i < metrics.length - 1) const SizedBox(width: AppSpacing.xs),
              ],
            ],
          ),
        );
      },
    );
  }
}

/// Filter tab pill for the 6 Worker Jobs lifecycle tabs.
class WorkerJobStatusTabPill extends StatelessWidget {
  const WorkerJobStatusTabPill({
    super.key,
    required this.label,
    required this.count,
    required this.selected,
    required this.hasAlert,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool selected;
  final bool hasAlert;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    final Color bgColor;
    final Color borderColor;
    final Color textColor;
    if (hasAlert) {
      if (selected) {
        bgColor = colors.warning;
        borderColor = colors.warning;
        textColor = colors.contrastOn(colors.warning);
      } else {
        bgColor = colors.warningSubtle;
        borderColor = colors.warning.withValues(alpha: 0.45);
        textColor = colors.warningInk;
      }
    } else {
      bgColor = selected ? colors.skyLight : colors.surfaceCard;
      borderColor = selected ? colors.primaryBright : colors.border;
      textColor = selected ? colors.primaryInk : colors.textSecondary;
    }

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
            color: bgColor,
            borderRadius: AppRadius.pillAll,
            border: Border.all(
              color: borderColor,
              width: hasAlert ? 1.4 : 1.0,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (hasAlert) ...[
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    color: selected ? textColor : colors.warning,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: AppSpacing.xs),
              ],
              Text(
                '$label ($count)',
                style: textTheme.caption.copyWith(
                  color: textColor,
                  fontWeight:
                      (selected || hasAlert) ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
