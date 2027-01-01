import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../../after_sales/widgets/review_shared_widgets.dart';
import '../controllers/product_order_controller.dart';
import '../models/product_order_enums.dart';
import '../models/product_order_models.dart';
import 'product_order_action_sheets.dart';

/// Card 4 (`05A`): Secondary after-sales & digital document actions (`Aktivitas & Layanan Purnajual`).
class ProductOrderActionsSection extends StatelessWidget {
  const ProductOrderActionsSection({
    super.key,
    required this.controller,
    required this.order,
    required this.checkout,
    this.afterSalesController,
  });

  final ProductOrderController controller;
  final ProductOrderModel order;
  final CheckoutGroupModel? checkout;
  final AfterSalesController? afterSalesController;

  /// Returns `true` when there is at least one active record or secondary action to render.
  static bool hasContent(
    ProductOrderModel order, {
    AfterSalesController? afterSalesController,
  }) {
    final status = order.canonicalStatus;
    final hasRecords =
        order.isReviewed ||
        order.returnRecord != null ||
        order.warrantyClaimId != null;
    final hasSecondaryActions =
        order.paymentStatus == CheckoutPaymentStatus.paid ||
        (status != CanonicalOrderStatus.cancelled && !status.isUnpaid) ||
        status == CanonicalOrderStatus.delivered ||
        status == CanonicalOrderStatus.completed;
    return hasRecords || hasSecondaryActions;
  }

  @override
  Widget build(BuildContext context) {
    final resolvedAfterSales =
        afterSalesController ?? controller.afterSalesController;
    if (!hasContent(order, afterSalesController: resolvedAfterSales)) {
      return const SizedBox.shrink();
    }

    final colors = context.servioColors;
    final textTheme = context.servioText;
    final status = order.canonicalStatus;
    final buttons = _buildSecondaryButtons(context, status);

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(
                PhosphorIconsFill.lifebuoy,
                size: 20,
                color: colors.primaryBright,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  'Aktivitas & Layanan Purnajual',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          if (order.isReviewed) ...[
            _AfterSalesNoteBox(
              icon: PhosphorIconsFill.star,
              tone: StatusBadgeTone.warning,
              title: 'Ulasan Anda: ${order.customerRating}/5 ★',
              subtitle:
                  (order.customerReview != null &&
                      order.customerReview!.trim().isNotEmpty)
                  ? order.customerReview!.trim()
                  : 'Terima kasih atas ulasan Anda.',
            ),
            if (order.customerReviewTags.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.xs),
              ReviewPresetTagSelector(
                selectedTags: order.customerReviewTags,
                readOnly: true,
              ),
            ],
            if (order.customerReviewPhotos.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.xs),
              ReviewPhotoThumbnailGrid(photoLabels: order.customerReviewPhotos),
            ],
            if (order.partnerReviewReply != null &&
                order.partnerReviewReply!.trim().isNotEmpty) ...[
              const SizedBox(height: AppSpacing.sm),
              ReviewBusinessReplyCard(
                partnerName: order.merchantName,
                replyText: order.partnerReviewReply!.trim(),
              ),
            ],
            const SizedBox(height: AppSpacing.sm),
          ],
          if (order.returnRecord != null) ...[
            _AfterSalesNoteBox(
              icon: PhosphorIconsFill.arrowCounterClockwise,
              tone: StatusBadgeTone.info,
              title:
                  'Retur Diajukan (${order.returnRecord!.chosenSolution}) · ${order.returnRecord!.id}',
              subtitle:
                  '${order.returnRecord!.returnQuantity} barang · ${order.returnRecord!.reason}',
              actionLabel: 'Pantau Retur',
              onActionTap: () => Navigator.of(
                context,
              ).pushNamed(RouteNames.returnDetail(order.returnRecord!.id)),
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
          ...buttons,
        ],
      ),
    );
  }

  List<Widget> _buildSecondaryButtons(
    BuildContext context,
    CanonicalOrderStatus status,
  ) {
    final actions = <Widget>[];

    void addAction(Widget button) {
      if (actions.isNotEmpty) {
        actions.add(const SizedBox(height: AppSpacing.sm));
      }
      actions.add(button);
    }

    if (order.paymentStatus == CheckoutPaymentStatus.paid) {
      addAction(
        ServioButton.outline(
          label: 'Lihat Struk Digital',
          icon: PhosphorIconsRegular.receipt,
          onPressed: () => showReceiptModal(
            context,
            order: order,
            checkout: checkout,
          ),
        ),
      );
    }

    if (status != CanonicalOrderStatus.cancelled && !status.isUnpaid) {
      addAction(
        ServioButton.outline(
          label: 'Riwayat pengiriman',
          icon: PhosphorIconsRegular.truck,
          onPressed: () => showTrackingModal(context, order: order),
        ),
      );
    }

    if (status == CanonicalOrderStatus.completed && !order.isReviewed) {
      addAction(
        ServioButton.primary(
          label: 'Beri Ulasan',
          icon: PhosphorIconsRegular.star,
          onPressed: () =>
              Navigator.of(context).pushNamed(RouteNames.orderReview(order.id)),
        ),
      );
    }

    if (status == CanonicalOrderStatus.delivered ||
        status == CanonicalOrderStatus.completed) {
      if (order.returnRecord == null) {
        addAction(
          ServioButton.outline(
            label: 'Ajukan Retur Barang',
            icon: PhosphorIconsRegular.arrowCounterClockwise,
            onPressed: () => showProductReturnModal(
              context,
              controller: controller,
              order: order,
            ),
          ),
        );
      }
      if (order.warrantyClaimId == null) {
        addAction(
          ServioButton.outline(
            label: 'Ajukan Klaim Garansi',
            icon: PhosphorIconsRegular.shieldCheck,
            onPressed: () => showWarrantyClaimModal(
              context,
              controller: controller,
              order: order,
            ),
          ),
        );
      } else {
        addAction(
          ServioButton.outline(
            label: 'Pusat Garansi',
            icon: PhosphorIconsRegular.shieldCheck,
            onPressed: () =>
                Navigator.of(context).pushNamed(RouteNames.warranties),
          ),
        );
      }
      addAction(
        ServioButton.outline(
          label: 'Cek Kelayakan Retur / Garansi',
          icon: PhosphorIconsRegular.clipboardText,
          onPressed: () => Navigator.of(
            context,
          ).pushNamed('${RouteNames.returnsNew}?orderId=${order.id}'),
        ),
      );
    }

    return actions;
  }
}

class _AfterSalesNoteBox extends StatelessWidget {
  const _AfterSalesNoteBox({
    required this.icon,
    required this.tone,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onActionTap,
  });

  final IconData icon;
  final StatusBadgeTone tone;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onActionTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final palette = StatusBadge.resolveToneColors(colors, tone);

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: palette.background,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: palette.foreground.withValues(alpha: 0.28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, size: 18, color: palette.foreground),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (actionLabel != null && onActionTap != null) ...[
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              label: actionLabel!,
              icon: PhosphorIconsRegular.arrowRight,
              onPressed: onActionTap,
            ),
          ],
        ],
      ),
    );
  }
}
