import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../models/worker_sop_guide_content.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/status_badge.dart';
import '../models/worker_portal_enums.dart';
import '../widgets/sop_step_accordion_card.dart';

/// Four-Tab Worker SOP Pocket Book & Authority Limits (`/worker/guide`, `WORK-05`).
class WorkerGuideScreen extends StatefulWidget {
  const WorkerGuideScreen({
    super.key,
    this.showBackButton = true,
    this.onOpenJobsTab,
    this.onOpenDashboardTab,
  });

  final bool showBackButton;
  final VoidCallback? onOpenJobsTab;
  final VoidCallback? onOpenDashboardTab;

  @override
  State<WorkerGuideScreen> createState() => _WorkerGuideScreenState();
}

class _WorkerGuideScreenState extends State<WorkerGuideScreen> {
  final TextEditingController _searchController = TextEditingController();
  WorkerGuideTab _activeTab = WorkerGuideTab.steps;
  final Set<int> _expandedSteps = <int>{1};

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    final listContent = ListView(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.md,
        AppSpacing.lg,
        AppSpacing.xxl,
      ),
      children: [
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
              const StatusBadge(
                label: 'Panduan teknisi',
                icon: PhosphorIconsFill.bookOpenText,
                tone: StatusBadgeTone.primary,
                compact: true,
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Cara kerja di lapangan',
                style: textTheme.h2.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Ikuti 8 langkah ini setiap mengerjakan tugas.',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: AppSpacing.sm),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (
                      var i = 0;
                      i < WorkerSopGuideContent.flowNodes.length;
                      i++
                    ) ...[
                      StatusBadge(
                        label:
                            '${i + 1}. ${WorkerSopGuideContent.flowNodes[i]}',
                        tone: StatusBadgeTone.neutral,
                        compact: true,
                      ),
                      if (i < WorkerSopGuideContent.flowNodes.length - 1)
                        Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.xs,
                          ),
                          child: Icon(
                            PhosphorIconsRegular.arrowRight,
                            size: 14,
                            color: colors.primaryBright,
                          ),
                        ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final tab in WorkerGuideTab.values) ...[
                ChoiceChip(
                  label: Text(switch (tab) {
                    WorkerGuideTab.steps => '8 langkah',
                    WorkerGuideTab.roleLock => 'Boleh & tidak boleh',
                    WorkerGuideTab.costMaterial => 'Biaya & sparepart',
                    WorkerGuideTab.postService => 'Setelah servis',
                  }),
                  selected: _activeTab == tab,
                  onSelected: (_) => setState(() => _activeTab = tab),
                ),
                const SizedBox(width: AppSpacing.xs),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        switch (_activeTab) {
          WorkerGuideTab.steps => _buildStepsTab(colors, textTheme),
          WorkerGuideTab.roleLock => _buildRoleLockTab(colors, textTheme),
          WorkerGuideTab.costMaterial => _buildCostMaterialTab(
            colors,
            textTheme,
          ),
          WorkerGuideTab.postService => _buildPostServiceTab(colors, textTheme),
        },
        const SizedBox(height: AppSpacing.md),
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Aturan di lapangan',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.sm),
              for (
                var i = 0;
                i < WorkerSopGuideContent.operationalFieldRules.length;
                i++
              ) ...[
                if (i > 0) const SizedBox(height: AppSpacing.sm),
                Text(
                  WorkerSopGuideContent.operationalFieldRules[i].title,
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  WorkerSopGuideContent.operationalFieldRules[i].detail,
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Siap bekerja?',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Ikuti langkah di atas agar kerja aman dan pelanggan puas.',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: AppSpacing.md),
              Wrap(
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.xs,
                children: [
                  ServioButton.outline(
                    label: 'Lihat pekerjaan',
                    isExpanded: false,
                    onPressed:
                        widget.onOpenJobsTab ??
                        () => Navigator.of(
                          context,
                        ).pushNamed(RouteNames.workerJobs),
                  ),
                  ServioButton.workerHighContrast(
                    label: 'Ke Dashboard',
                    icon: PhosphorIconsRegular.arrowRight,
                    isExpanded: false,
                    onPressed:
                        widget.onOpenDashboardTab ??
                        () => Navigator.of(
                          context,
                        ).pushNamed(RouteNames.workerDashboard),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );

    if (!widget.showBackButton) {
      return listContent;
    }

    return FocusedPageScaffold(
      title: 'Panduan SOP',
      subtitle: 'Cara kerja teknisi Servio',
      body: listContent,
    );
  }

  Widget _buildStepsTab(ServioColorTokens colors, TextTheme textTheme) {
    final q = _searchController.text.trim().toLowerCase();
    final steps = WorkerSopGuideContent.sopSteps
        .where(
          (s) =>
              q.isEmpty ||
              s.title.toLowerCase().contains(q) ||
              s.purpose.toLowerCase().contains(q) ||
              s.requiredContext.toLowerCase().contains(q) ||
              s.realExample.toLowerCase().contains(q) ||
              s.absoluteRule.toLowerCase().contains(q) ||
              s.aftermath.toLowerCase().contains(q) ||
              s.expertTip.toLowerCase().contains(q) ||
              s.nextStepHint.toLowerCase().contains(q) ||
              s.actions.any((a) => a.toLowerCase().contains(q)) ||
              s.prohibitions.any((p) => p.toLowerCase().contains(q)),
        )
        .toList(growable: false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ServioTextField(
          key: const Key('guide_sop_search_field'),
          controller: _searchController,
          hint: 'Cari langkah atau aturan...',
          prefixIcon: PhosphorIconsRegular.magnifyingGlass,
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: AppSpacing.sm),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.xs,
          children: [
            ServioButton.outline(
              label: 'Buka semua',
              isExpanded: false,
              onPressed: () => setState(() {
                _expandedSteps.addAll(
                  WorkerSopGuideContent.sopSteps.map((s) => s.stepNumber),
                );
              }),
            ),
            ServioButton.outline(
              label: 'Tutup semua',
              isExpanded: false,
              onPressed: () => setState(() => _expandedSteps.clear()),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        if (steps.isEmpty)
          EmptyStateView(
            title: 'Tidak ditemukan',
            message: 'Tidak ada hasil untuk "$q".',
            icon: PhosphorIconsRegular.magnifyingGlass,
            actionLabel: 'Hapus pencarian',
            onAction: () => setState(() => _searchController.clear()),
          )
        else
          for (final step in steps) ...[
            SopStepAccordionCard(
              step: step,
              expanded: _expandedSteps.contains(step.stepNumber),
              onToggle: () => setState(() {
                if (!_expandedSteps.add(step.stepNumber)) {
                  _expandedSteps.remove(step.stepNumber);
                }
              }),
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
      ],
    );
  }

  Widget _buildRoleLockTab(ServioColorTokens colors, TextTheme textTheme) {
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
              const StatusBadge(
                label: 'BOLEH DILAKUKAN',
                tone: StatusBadgeTone.success,
                compact: true,
              ),
              const SizedBox(height: AppSpacing.sm),
              for (
                var i = 0;
                i < WorkerSopGuideContent.workerRights.length;
                i++
              )
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Text(
                    '${i + 1}. ${WorkerSopGuideContent.workerRights[i]}',
                    style: textTheme.caption.copyWith(
                      color: colors.textPrimary,
                    ),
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
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const StatusBadge(
                label: 'TIDAK BOLEH DILAKUKAN',
                tone: StatusBadgeTone.error,
                compact: true,
              ),
              const SizedBox(height: AppSpacing.sm),
              for (
                var i = 0;
                i < WorkerSopGuideContent.workerProhibitions.length;
                i++
              )
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Text(
                    '${i + 1}. ${WorkerSopGuideContent.workerProhibitions[i]}',
                    style: textTheme.caption.copyWith(
                      color: colors.textPrimary,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildCostMaterialTab(ServioColorTokens colors, TextTheme textTheme) {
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
              const StatusBadge(
                label: 'Persetujuan pelanggan',
                tone: StatusBadgeTone.warning,
                compact: true,
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Biaya atau sparepart tambahan harus disetujui pelanggan dulu. '
                'Kalau pelanggan menolak atau stok kosong, jadwal bisa diubah tanpa biaya.',
                style: textTheme.bodySecondary.copyWith(
                  color: colors.textPrimary,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        // 4-Step Official Price Adjustment Flowchart
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Kalau ada biaya tambahan',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.sm),
              for (final step in WorkerSopGuideContent.priceAdjustmentFlowSteps)
                Container(
                  margin: const EdgeInsets.only(bottom: AppSpacing.xs),
                  padding: const EdgeInsets.all(AppSpacing.sm),
                  decoration: BoxDecoration(
                    color: colors.surfaceSoft,
                    borderRadius: AppRadius.inputAll,
                    border: Border.all(color: colors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        step.title,
                        style: textTheme.bodySecondary.copyWith(
                          fontWeight: FontWeight.w700,
                          color: colors.textPrimary,
                        ),
                      ),
                      Text(
                        step.subtitle,
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        // 2 Presence Modes (In-Person vs Remote)
        for (final mode in WorkerSopGuideContent.presenceModes) ...[
          GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  mode.title,
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  mode.detail,
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
        // Red Alert Box: Service Blocking Rule
        Container(
          padding: AppSpacing.cardPadding,
          decoration: BoxDecoration(
            color: colors.errorSubtle,
            borderRadius: AppRadius.cardAll,
            border: Border.all(color: colors.error),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(
                    PhosphorIconsFill.warningOctagon,
                    size: 18,
                    color: colors.error,
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  Expanded(
                    child: Text(
                      WorkerSopGuideContent.serviceBlockingRuleTitle,
                      style: textTheme.h3.copyWith(color: colors.errorInk),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                WorkerSopGuideContent.serviceBlockingRuleBody,
                style: textTheme.caption.copyWith(color: colors.textPrimary),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        for (final src in WorkerSopGuideContent.sparepartSources) ...[
          GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  src.title,
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                const SizedBox(height: 2),
                Text(
                  src.summary,
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
      ],
    );
  }

  Widget _buildPostServiceTab(ServioColorTokens colors, TextTheme textTheme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final card in WorkerSopGuideContent.postServiceCards) ...[
          GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  card.title,
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                const SizedBox(height: 4),
                Text(
                  card.detail,
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
      ],
    );
  }
}
