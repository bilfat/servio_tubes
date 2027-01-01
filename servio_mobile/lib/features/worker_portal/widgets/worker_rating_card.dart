import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../controllers/worker_portal_controller.dart';
import '../screens/worker_reviews_screen.dart';

/// Kartu rating teknisi di halaman Profil.
///
/// Menampilkan rata-rata rating dari pelanggan dan jumlah ulasan asli dari backend.
/// Ketuk kartu untuk membuka halaman penuh Rating & Ulasan teknisi.
class WorkerRatingCard extends StatelessWidget {
  const WorkerRatingCard({super.key, required this.controller});

  final WorkerPortalController controller;

  int get _totalReviews {
    final fromApi = controller.workerTotalReviews;
    if (fromApi > 0) return fromApi;
    return controller.orders.where((o) => o.customerWorkerRating != null).length;
  }

  double? get _average {
    final fromApi = controller.workerRatingScore;
    if (fromApi != null) return fromApi;
    final rated = controller.orders
        .where((o) => o.customerWorkerRating != null)
        .toList(growable: false);
    if (rated.isEmpty) return null;
    final total = rated.fold<double>(
      0.0,
      (sum, o) => sum + o.customerWorkerRating!,
    );
    return total / rated.length;
  }

  void _openDetail(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => WorkerReviewsScreen(controller: controller),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final totalReviews = _totalReviews;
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
                      '$totalReviews ulasan · ${controller.completedMonthCount} tugas selesai',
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
