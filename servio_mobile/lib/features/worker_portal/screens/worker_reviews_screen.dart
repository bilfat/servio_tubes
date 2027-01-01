import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/worker_portal_controller.dart';
import '../models/worker_review_models.dart';

/// Dedicated Worker menu displaying accumulated rating & all customer reviews for this technician.
class WorkerReviewsScreen extends StatefulWidget {
  const WorkerReviewsScreen({
    super.key,
    required this.controller,
    this.showBackButton = true,
  });

  final WorkerPortalController controller;
  final bool showBackButton;

  @override
  State<WorkerReviewsScreen> createState() => _WorkerReviewsScreenState();
}

class _WorkerReviewsScreenState extends State<WorkerReviewsScreen> {
  int? _starFilter; // null = all, 1..5

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(widget.controller.syncWorkerReviewsRemote());
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final colors = context.servioColors;
        final summary = widget.controller.workerReviewSummary;
        final allReviews = widget.controller.workerReviews;
        final filtered = _starFilter == null
            ? allReviews
            : allReviews
                  .where((r) => r.rating == _starFilter)
                  .toList(growable: false);

        final bodyContent = RefreshIndicator(
          onRefresh: widget.controller.syncWorkerReviewsRemote,
          color: colors.primaryInk,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.md,
              AppSpacing.lg,
              AppSpacing.xxl,
            ),
            children: [
              _SummaryHeroCard(summary: summary),
              const SizedBox(height: AppSpacing.md),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _FilterChipPill(
                      label: 'Semua (${summary.totalReviews})',
                      selected: _starFilter == null,
                      onTap: () => setState(() => _starFilter = null),
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    for (var star = 5; star >= 1; star--) ...[
                      _FilterChipPill(
                        label: '$star ★ (${summary.ratingDistribution[star] ?? 0})',
                        selected: _starFilter == star,
                        onTap: () => setState(() => _starFilter = star),
                      ),
                      const SizedBox(width: AppSpacing.xs),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              if (widget.controller.isLoadingReviews && allReviews.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: AppSpacing.xxl),
                  child: Center(child: CircularProgressIndicator()),
                )
              else if (widget.controller.reviewsErrorMessage != null &&
                  allReviews.isEmpty)
                EmptyStateView(
                  title: 'Gagal memuat rating & ulasan',
                  message: widget.controller.reviewsErrorMessage!,
                  icon: PhosphorIconsRegular.warningCircle,
                  actionLabel: 'Coba Lagi',
                  onAction: () =>
                      unawaited(widget.controller.syncWorkerReviewsRemote()),
                )
              else if (filtered.isEmpty)
                EmptyStateView(
                  title: _starFilter == null
                      ? 'Belum ada rating & ulasan'
                      : 'Tidak ada ulasan $_starFilter bintang',
                  message: _starFilter == null
                      ? 'Setelah pesanan jasa selesai dan pelanggan memberi penilaian untuk kinerjamu, semuanya akan tampil di sini.'
                      : 'Pilih filter bintang lain untuk melihat ulasan lainnya.',
                  icon: PhosphorIconsRegular.star,
                  actionLabel: _starFilter != null ? 'Tampilkan Semua' : null,
                  onAction: _starFilter != null
                      ? () => setState(() => _starFilter = null)
                      : null,
                )
              else
                for (final review in filtered) ...[
                  _WorkerReviewItemCard(review: review),
                  const SizedBox(height: AppSpacing.sm),
                ],
            ],
          ),
        );

        if (!widget.showBackButton) {
          return bodyContent;
        }

        return FocusedPageScaffold(
          title: 'Rating & Ulasan',
          subtitle: summary.totalReviews > 0
              ? 'Rata-rata ${summary.averageRating.toStringAsFixed(1)} dari ${summary.totalReviews} ulasan'
              : 'Belum ada ulasan dari pelanggan',
          body: bodyContent,
        );
      },
    );
  }
}

class _SummaryHeroCard extends StatelessWidget {
  const _SummaryHeroCard({required this.summary});

  final WorkerReviewSummary summary;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final total = summary.totalReviews;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                total > 0 ? summary.averageRating.toStringAsFixed(1) : '-',
                style: AppTypography.tabularStyle(
                  textTheme.displayHero.copyWith(color: colors.textPrimary),
                ),
              ),
              const SizedBox(height: 2),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (var i = 1; i <= 5; i++)
                    Icon(
                      total > 0 && i <= summary.averageRating.round()
                          ? PhosphorIconsFill.star
                          : PhosphorIconsRegular.star,
                      size: 15,
                      color: colors.warningInk,
                    ),
                ],
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                '$total ulasan',
                style: textTheme.caption.copyWith(
                  color: colors.textSecondary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(width: AppSpacing.lg),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (var star = 5; star >= 1; star--) ...[
                  _DistributionBarRow(
                    star: star,
                    count: summary.ratingDistribution[star] ?? 0,
                    total: total,
                  ),
                  if (star > 1) const SizedBox(height: 5),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DistributionBarRow extends StatelessWidget {
  const _DistributionBarRow({
    required this.star,
    required this.count,
    required this.total,
  });

  final int star;
  final int count;
  final int total;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final ratio = total > 0 ? (count / total).clamp(0.0, 1.0) : 0.0;

    return Row(
      children: [
        SizedBox(
          width: 14,
          child: Text(
            '$star',
            style: AppTypography.tabularStyle(
              textTheme.microLabel.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ),
        Icon(PhosphorIconsFill.star, size: 11, color: colors.warningInk),
        const SizedBox(width: AppSpacing.xs),
        Expanded(
          child: ClipRRect(
            borderRadius: AppRadius.pillAll,
            child: LinearProgressIndicator(
              value: ratio,
              minHeight: 7,
              backgroundColor: colors.surfaceSoft,
              valueColor: AlwaysStoppedAnimation<Color>(colors.warningInk),
            ),
          ),
        ),
        const SizedBox(width: AppSpacing.xs),
        SizedBox(
          width: 24,
          child: Text(
            '$count',
            textAlign: TextAlign.end,
            style: AppTypography.tabularStyle(
              textTheme.microLabel.copyWith(color: colors.textSecondary),
            ),
          ),
        ),
      ],
    );
  }
}

class _FilterChipPill extends StatelessWidget {
  const _FilterChipPill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.pillAll,
      child: Container(
        constraints: const BoxConstraints(minHeight: 38),
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.md,
          vertical: AppSpacing.xs,
        ),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? colors.primary : colors.surfaceCard,
          borderRadius: AppRadius.pillAll,
          border: Border.all(
            color: selected ? colors.primary : colors.border,
          ),
        ),
        child: Text(
          label,
          style: textTheme.caption.copyWith(
            color: selected ? Colors.white : colors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}

class _WorkerReviewItemCard extends StatelessWidget {
  const _WorkerReviewItemCard({required this.review});

  final WorkerCustomerReviewItem review;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final orderLabel = (review.orderNo?.trim().isNotEmpty ?? false)
        ? review.orderNo!.trim()
        : review.sourceOrderId;
    final title = (review.serviceTitle?.trim().isNotEmpty ?? false)
        ? review.serviceTitle!.trim()
        : 'Pesanan Jasa';
    final text = review.text?.trim() ?? '';
    final reply = review.replyText?.trim() ?? '';

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    StatusBadge(
                      label: orderLabel,
                      tone: StatusBadgeTone.neutral,
                      compact: true,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.sm,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: colors.warningSubtle,
                  borderRadius: AppRadius.pillAll,
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      PhosphorIconsFill.star,
                      size: 13,
                      color: colors.warningInk,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '${review.rating}.0',
                      style: AppTypography.tabularStyle(
                        textTheme.caption.copyWith(
                          color: colors.warningInk,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            '${review.customerDisplayName} · ${review.formattedDateLabel}',
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (text.isNotEmpty)
            Text(
              text,
              style: textTheme.bodySecondary.copyWith(color: colors.textPrimary),
            )
          else
            Text(
              'Pelanggan memberikan penilaian bintang tanpa ulasan teks.',
              style: textTheme.caption.copyWith(
                color: colors.textMuted,
                fontStyle: FontStyle.italic,
              ),
            ),
          if (reply.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            Container(
              width: double.infinity,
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
                    'Balasan Bengkel',
                    style: textTheme.microLabel.copyWith(
                      color: colors.primaryInk,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    reply,
                    style: textTheme.caption.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
