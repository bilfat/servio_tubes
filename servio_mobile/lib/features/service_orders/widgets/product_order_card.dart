import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../models/product_order_summary_model.dart';

/// Compact `Pesanan Barang` (`05A`) card following `prompt.md` §5.2.
///
/// - Tap card to open detail (no redundant "Lihat detail" / "Lacak" / "Chat Toko" buttons).
/// - Multi-item orders display `+n produk lainnya` based on remaining line count
///   (distinct from total unit quantity).
/// - Action button renders strictly when the customer has a valid action.
class ProductOrderCard extends StatelessWidget {
  const ProductOrderCard({
    super.key,
    required this.order,
    this.onTap,
    this.onQuickAction,
    this.quickActionLabel,
    this.quickActionIcon,
  });

  final ProductOrderSummaryModel order;
  final VoidCallback? onTap;
  final VoidCallback? onQuickAction;
  final String? quickActionLabel;
  final IconData? quickActionIcon;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final isExpired = order.isPaymentExpired;
    final view = CustomerStatusMapper.productHubStatus(
      order.status,
      isReviewed: order.isReviewed,
      isPaymentExpired: isExpired,
    );
    final primaryItem = order.items.isNotEmpty ? order.items.first : null;
    final remainingLines = order.items.length > 1 ? order.items.length - 1 : 0;

    final String? summary1;
    final String? summary1Trailing;
    if (primaryItem != null) {
      final variant = primaryItem.variantName.trim();
      summary1 = variant.isNotEmpty ? variant : null;
      summary1Trailing = '×${primaryItem.quantity}';
    } else {
      summary1 = null;
      summary1Trailing = null;
    }

    final String? summary2 = _resolveSummaryLine2(remainingLines);

    final isCompletedReviewed =
        order.isReviewed &&
        (order.status == ProductOrderStatus.selesai ||
            order.status == ProductOrderStatus.penilaian);
    final targetProductId = primaryItem?.productId.trim() ?? '';

    final String? effectiveLabel;
    final VoidCallback? effectiveOnAction;
    final String? secondaryActionLabel;
    final VoidCallback? secondaryAction;

    if (isCompletedReviewed) {
      effectiveLabel = quickActionLabel ?? 'Beli Lagi';
      effectiveOnAction =
          onQuickAction ??
          () => Navigator.of(context).pushNamed(
            targetProductId.isNotEmpty
                ? RouteNames.productDetail(targetProductId)
                : RouteNames.products,
          );
      secondaryActionLabel = 'Lihat Penilaian';
      secondaryAction = () =>
          Navigator.of(context).pushNamed(RouteNames.orderReview(order.id));
    } else {
      effectiveLabel = quickActionLabel ?? view.cardActionLabel;
      effectiveOnAction = (effectiveLabel != null && onQuickAction != null)
          ? onQuickAction
          : null;
      secondaryActionLabel = null;
      secondaryAction = null;
    }

    final thumbUrl = primaryItem?.imageUrl?.trim() ?? '';
    final Widget thumbnail = thumbUrl.isNotEmpty
        ? ServioPhotoPreviewArt(
            label: thumbUrl,
            kind: ServioPhotoArtKind.product,
            height: 68,
            fallbackIcon: PhosphorIconsRegular.package,
          )
        : Container(
            color: c.surfaceSubtle,
            alignment: Alignment.center,
            child: Icon(
              PhosphorIconsRegular.package,
              size: 26,
              color: c.textMuted,
            ),
          );

    final footerLabel =
        (order.status == ProductOrderStatus.belumBayar && !isExpired)
        ? 'Total pembayaran'
        : order.items.length > 1
        ? '${order.items.length} jenis · ${order.totalQuantity} unit'
        : 'Total (${order.totalQuantity} unit)';

    return CustomerOrderCard(
      headerLeading: order.merchantName,
      statusView: view,
      title: primaryItem?.title ?? 'Pesanan Produk SERVIO',
      thumbnail: thumbnail,
      summaryLine1: summary1,
      summaryLine1Trailing: summary1Trailing,
      summaryLine2: summary2,
      footerLabel: footerLabel,
      footerValue: CustomerFormatters.rupiah(order.totalAmount),
      footerValueHighlight:
          order.status == ProductOrderStatus.belumBayar && !isExpired,
      primaryActionLabel: effectiveOnAction != null ? effectiveLabel : null,
      onPrimaryAction: effectiveOnAction,
      secondaryActionLabel: secondaryActionLabel,
      onSecondaryAction: secondaryAction,
      onTap: onTap,
    );
  }

  String? _resolveSummaryLine2(int remainingLines) {
    if (order.status == ProductOrderStatus.belumBayar) {
      if (order.isPaymentExpired) {
        return 'Batas pembayaran sudah berakhir';
      }
      final deadline = order.paymentDeadline;
      if (deadline != null && deadline.isAfter(DateTime.now())) {
        return 'Bayar sebelum ${CustomerFormatters.shortDate(deadline)}, ${CustomerFormatters.timeDot(deadline)} WIB';
      }
    }
    if (remainingLines > 0) {
      return '+$remainingLines produk lainnya';
    }
    if (order.status == ProductOrderStatus.diproses &&
        order.cancellationRequestPending) {
      return 'Pengajuan pembatalan menunggu toko';
    }
    if (order.orderedAtLabel.trim().isNotEmpty &&
        order.orderedAtLabel.trim() != '-') {
      return order.orderedAtLabel;
    }
    return null;
  }
}
