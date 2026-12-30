import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../service_orders/models/service_order_models.dart';
import '../controllers/worker_portal_controller.dart';

/// Kartu rating teknisi di halaman Profil.
///
/// Menampilkan rata-rata rating dari pelanggan dan jumlah ulasan.
/// Ketuk kartu untuk melihat daftar rating per pekerjaan.
/// Hanya memakai data asli dari order; bila belum ada rating,
/// ditampilkan keadaan kosong yang jujur.
class WorkerRatingCard extends StatelessWidget {
  const WorkerRatingCard({super.key, required this.controller});

  final WorkerPortalController controller;

  List<ServiceOrderModel> get _ratedOrders => controller.orders
      .where((o) => o.customerWorkerRating != null)
      .toList(growable: false);

  double? get _average {
    final rated = _ratedOrders;
    if (rated.isNotEmpty) {
      final total = rated.fold<double>(
        0.0,
        (sum, o) => sum + o.customerWorkerRating!,
      );
      return total / rated.length;
    }
    return controller.workerRatingScore;
  }

  Future<void> _openDetail(BuildContext context) {
    final rated = _ratedOrders;
    final average = _average;
    return ServioBottomSheet.show<void>(
      context,
      title: 'Rating dari pelanggan',
      subtitle: average == null
          ? 'Belum ada rating yang masuk'
          : 'Rata-rata ${average.toStringAsFixed(1)} dari ${rated.length} ulasan',
      child: rated.isEmpty
          ? const _EmptyRating()
          : Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < rated.length; i++) ...[
                  if (i > 0) const SizedBox(height: AppSpacing.sm),
                  _RatingRow(order: rated[i]),
                ],
              ],
            ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final rated = _ratedOrders;
    final average = _average;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: InkWell(
        key: const Key('worker_rating_card'),
        onTap: () => _openDetail(context),
        borderRadius: AppRadius.cardAll,
        child: Row(
          children: [
            ServioIconWell.tinted(
              icon: PhosphorIconsFill.star,
              tint: colors.warningSubtle,
              ink: colors.warningInk,
              size: 44,
              iconSize: 22,
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Rating pelanggan',
                    style: textTheme.h3.copyWith(color: colors.textPrimary),
                  ),
                  const SizedBox(height: 2),
                  if (average == null)
                    Text(
                      'Belum ada rating. Rating muncul setelah pelanggan menilai pekerjaanmu.',
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    )
                  else ...[
                    _Stars(rating: average),
                    const SizedBox(height: 2),
                    Text(
                      '${rated.length} ulasan · ${controller.completedMonthCount} tugas selesai bulan ini',
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: AppSpacing.sm),
            if (average != null)
              Text(
                average.toStringAsFixed(1),
                style: AppTypography.tabularStyle(
                  textTheme.h1.copyWith(color: colors.textPrimary),
                ),
              ),
            Icon(PhosphorIconsRegular.caretRight, color: colors.textMuted),
          ],
        ),
      ),
    );
  }
}

class _Stars extends StatelessWidget {
  const _Stars({required this.rating});

  final double rating;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 1; i <= 5; i++)
          Icon(
            i <= rating.round()
                ? PhosphorIconsFill.star
                : PhosphorIconsRegular.star,
            size: 16,
            color: colors.warningInk,
          ),
      ],
    );
  }
}

class _RatingRow extends StatelessWidget {
  const _RatingRow({required this.order});

  final ServiceOrderModel order;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final review = order.customerWorkerReview?.trim();
    final customer = order.customerName?.trim();
    final reviewedAt = order.customerReviewedAtLabel?.trim();

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.surfaceSoft,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  order.serviceTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.bodyPrimary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              _Stars(rating: order.customerWorkerRating!.toDouble()),
              const SizedBox(width: AppSpacing.xs),
              Text(
                order.customerWorkerRating!.toDouble().toStringAsFixed(1),
                style: textTheme.bodyPrimary.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 2),
          Text(
            [
              if (customer != null && customer.isNotEmpty) customer,
              order.orderNumber,
              if (reviewedAt != null && reviewedAt.isNotEmpty) reviewedAt,
            ].join(' · '),
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
          if (review != null && review.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              review,
              style: textTheme.bodySecondary.copyWith(
                color: colors.textPrimary,
              ),
            ),
          ],
          if (order.customerReviewTags.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            Wrap(
              spacing: AppSpacing.xs,
              runSpacing: AppSpacing.xs,
              children: [
                for (final tag in order.customerReviewTags)
                  Chip(label: Text(tag), visualDensity: VisualDensity.compact),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _EmptyRating extends StatelessWidget {
  const _EmptyRating();

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(PhosphorIconsRegular.star, size: 40, color: colors.textMuted),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Belum ada rating',
          style: textTheme.h3.copyWith(color: colors.textPrimary),
        ),
        const SizedBox(height: AppSpacing.xs),
        Text(
          'Setelah pekerjaan selesai dan pelanggan memberi nilai, '
          'ratingnya akan tampil di sini.',
          textAlign: TextAlign.center,
          style: textTheme.bodySecondary.copyWith(color: colors.textSecondary),
        ),
      ],
    );
  }
}
