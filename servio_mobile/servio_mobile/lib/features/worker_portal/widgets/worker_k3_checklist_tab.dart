import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../features/service_orders/models/service_order_stage.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/worker_portal_controller.dart';

/// Dashboard Tab 3 (`Performa Bulan Ini`, Checklist K3 & `Alur 14 Tahap SOP`, `WORK-01`).
class WorkerK3ChecklistTab extends StatefulWidget {
  const WorkerK3ChecklistTab({
    super.key,
    required this.controller,
    required this.onOpenSopGuide,
  });

  final WorkerPortalController controller;
  final VoidCallback onOpenSopGuide;

  @override
  State<WorkerK3ChecklistTab> createState() => _WorkerK3ChecklistTabState();
}

class _WorkerK3ChecklistTabState extends State<WorkerK3ChecklistTab> {
  static const List<({String key, String label})> _k3Items = [
    (
      key: 'helm_apd',
      label: 'Helm Standar & Kacamata Pelindung Mata (Safety Goggles)',
    ),
    (
      key: 'sarung_tangan',
      label: 'Sarung Tangan Isolator Listrik Anti-Shock',
    ),
    (
      key: 'multimeter',
      label: 'Multimeter Digital & Tang Ampere (Terkalibrasi)',
    ),
    (
      key: 'manifold_freon',
      label: 'Manifold Gauge & Selang Pengisian Refrigerant',
    ),
    (
      key: 'toolkit_lengkap',
      label: 'Toolkit Lengkap (Obeng Insulated, Kunci Pas, Tang)',
    ),
    (
      key: 'app_aktif',
      label: 'Aplikasi Servio Aktif di Ponsel (Baterai Minimal 40%)',
    ),
  ];

  final Map<String, bool> _checked = <String, bool>{
    'helm_apd': true,
    'sarung_tangan': true,
    'multimeter': true,
    'manifold_freon': false,
    'toolkit_lengkap': true,
    'app_aktif': true,
  };

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final controller = widget.controller;
    final totalAssigned =
        controller.completedMonthCount +
        controller.ongoingOrders.length +
        controller.todayOrders.length +
        controller.futureOrders.length;
    final rate = totalAssigned == 0
        ? 0
        : ((controller.completedMonthCount / totalAssigned) * 100).round();
    final checkedCount = _checked.values.where((v) => v).length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Ringkasan Produktivitas Bulan Ini',
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                  ),
                  StatusBadge(
                    label: '$rate% Penyelesaian',
                    tone: StatusBadgeTone.success,
                    compact: true,
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                '${controller.completedMonthCount} Total Selesai (${controller.fullRepairCompletedCount} Full Repair · ${controller.diagnosisOnlyCompletedCount} Selesai Tahap Diagnosis)',
                style: AppTypography.tabularStyle(
                  textTheme.bodySecondary.copyWith(color: colors.textSecondary),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Standar Keselamatan Kerja (K3)',
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                  ),
                  StatusBadge(
                    label: '$checkedCount/${_k3Items.length} Siap',
                    tone: checkedCount == _k3Items.length
                        ? StatusBadgeTone.success
                        : StatusBadgeTone.info,
                    compact: true,
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Pastikan seluruh kelengkapan keselamatan kerja siap sebelum menuju lokasi pelanggan.',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: AppSpacing.sm),
              for (final item in _k3Items) ...[
                InkWell(
                  key: Key('worker_k3_item_${item.key}'),
                  onTap: () => setState(
                    () => _checked[item.key] = !(_checked[item.key] ?? false),
                  ),
                  borderRadius: AppRadius.inputAll,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.sm,
                      vertical: AppSpacing.sm,
                    ),
                    decoration: BoxDecoration(
                      color: (_checked[item.key] ?? false)
                          ? colors.successSubtle
                          : colors.surfaceSoft,
                      borderRadius: AppRadius.inputAll,
                      border: Border.all(
                        color: (_checked[item.key] ?? false)
                            ? colors.success.withValues(alpha: 0.45)
                            : colors.border,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          (_checked[item.key] ?? false)
                              ? PhosphorIconsFill.checkSquare
                              : PhosphorIconsRegular.square,
                          size: 20,
                          color: (_checked[item.key] ?? false)
                              ? colors.success
                              : colors.textMuted,
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(
                          child: Text(
                            item.label,
                            style: textTheme.caption.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Alur Layanan Teknisi & Pelanggan (14 Tahap SOP)',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.sm),
              Wrap(
                spacing: AppSpacing.xs,
                runSpacing: AppSpacing.xs,
                children: [
                  for (final stage in ServiceOrderStage.allStages)
                    StatusBadge(
                      label: '${stage.number}. ${stage.shortLabel}',
                      tone: StatusBadgeTone.neutral,
                      compact: true,
                    ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              ServioButton.workerHighContrast(
                label: 'Buka Buku Saku SOP Lengkap',
                icon: PhosphorIconsBold.bookOpenText,
                onPressed: widget.onOpenSopGuide,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

