import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';

/// Compact `Pesanan Jasa` (`05B`) card following `prompt.md` §5.2.
///
/// - Tap card to open detail (no redundant "Lihat detail" / "Lacak" button).
/// - Renders an action button strictly when the customer has a valid action.
/// - Footer button tap is isolated from card tap.
class ServiceOrderCard extends StatelessWidget {
  const ServiceOrderCard({
    super.key,
    required this.order,
    this.onTap,
    this.onQuickAction,
    this.quickActionLabel,
    this.quickActionIcon,
  });

  final ServiceOrderModel order;
  final VoidCallback? onTap;
  final VoidCallback? onQuickAction;
  final String? quickActionLabel;
  final IconData? quickActionIcon;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final view = CustomerStatusMapper.serviceOrder(order);
    final priceInfo = _resolvePriceInfo();
    final action = _resolveAllowedAction(context, view);
    final isCompletedReviewed =
        order.mainStatus == ServiceOrderMainStatus.completed &&
        order.isReviewed;

    final effectiveActionLabel = quickActionLabel ?? action?.label;
    final effectiveAction = onQuickAction ?? action?.onTap;
    final secondaryActionLabel = isCompletedReviewed
        ? 'Lihat Penilaian'
        : null;
    final secondaryAction = isCompletedReviewed
        ? () => Navigator.of(context).pushNamed(RouteNames.orderReview(order.id))
        : null;

    final scheduleText = _formatScheduleCompact();
    final modeText = CustomerFormatters.serviceModeLabel(order.serviceMode);
    final complaint = order.issueDetails.trim();
    final summary1 = (complaint.isNotEmpty && complaint != '-')
        ? complaint
        : order.brand;

    final thumbUrl = order.serviceThumbnailLabel?.trim() ?? '';
    final Widget thumbnail = thumbUrl.isNotEmpty
        ? ServioPhotoPreviewArt(
            label: thumbUrl,
            kind: ServioPhotoArtKind.work,
            height: 68,
            fallbackIcon: PhosphorIconsRegular.wrench,
          )
        : Container(
            color: c.surfaceSky,
            alignment: Alignment.center,
            child: Icon(
              PhosphorIconsRegular.wrench,
              size: 26,
              color: c.brandDeepBlue,
            ),
          );

    return CustomerOrderCard(
      headerLeading: order.providerName,
      statusView: view,
      title: order.serviceTitle,
      thumbnail: thumbnail,
      summaryLine1: summary1,
      summaryLine2: modeText,
      summaryLine2Trailing: scheduleText,
      footerLabel: priceInfo.label,
      footerValue: priceInfo.valueText,
      footerValueHighlight:
          !order.isPaymentExpired &&
          effectiveActionLabel != null &&
          (order.mainStatus == ServiceOrderMainStatus.pendingPayment ||
              order.subStatus == ServiceOrderSubStatus.waitingCustomerConsent),
      primaryActionLabel: effectiveActionLabel,
      onPrimaryAction: effectiveAction,
      secondaryActionLabel: secondaryActionLabel,
      onSecondaryAction: secondaryAction,
      onTap:
          onTap ??
          () =>
              Navigator.of(context).pushNamed(RouteNames.orderDetail(order.id)),
    );
  }

  String? _formatScheduleCompact() {
    final date = order.scheduledDateLabel.trim();
    final time = order.scheduledTimeLabel.trim();
    if (date.isEmpty || date == '-') return null;
    if (time.isEmpty || time == '-') return date;
    return '$date, $time';
  }

  ({String label, String valueText}) _resolvePriceInfo() {
    if (order.subStatus == ServiceOrderSubStatus.executionPending ||
        (order.subStatus == ServiceOrderSubStatus.paymentOverdue &&
            order.diagnosis != null &&
            !order.isExecutionPaid) ||
        (order.subStatus == ServiceOrderSubStatus.workFinished &&
            !order.isExecutionPaid &&
            order.remainingExecutionPayable > 0)) {
      return (
        label: 'Sisa pembayaran',
        valueText: CustomerFormatters.rupiah(order.remainingExecutionPayable),
      );
    }
    if (order.diagnosis != null) {
      final label = order.isExecutionPaid
          ? 'Total dibayar'
          : order.subStatus == ServiceOrderSubStatus.waitingCustomerConsent
          ? 'Usulan biaya'
          : 'Biaya disetujui';
      return (
        label: label,
        valueText: CustomerFormatters.rupiah(order.grandTotal),
      );
    }
    if (order.subStatus == ServiceOrderSubStatus.diagnosisPending) {
      return (
        label: 'Biaya survei',
        valueText: order.surveyFee > 0
            ? CustomerFormatters.rupiah(order.surveyFee)
            : 'Gratis',
      );
    }
    if (order.surveyFee > 0) {
      return (
        label: order.isSurveyPaid ? 'Survei dibayar' : 'Biaya survei',
        valueText: CustomerFormatters.rupiah(order.surveyFee),
      );
    }
    return (label: 'Biaya survei', valueText: 'Gratis');
  }

  ({String label, VoidCallback onTap})? _resolveAllowedAction(
    BuildContext context,
    CustomerStatusView view,
  ) {
    final isCompleted = order.mainStatus == ServiceOrderMainStatus.completed;
    final navigator = Navigator.of(context);
    if (isCompleted && order.isReviewed) {
      final targetServiceId = order.serviceId.trim();
      return (
        label: 'Beli Lagi',
        onTap: () => navigator.pushNamed(
          targetServiceId.isNotEmpty
              ? RouteNames.serviceDetail(targetServiceId)
              : RouteNames.services,
        ),
      );
    }
    final label = view.cardActionLabel;
    if (label == null || order.isPaymentExpired) return null;

    if (order.subStatus == ServiceOrderSubStatus.diagnosisPending ||
        order.subStatus == ServiceOrderSubStatus.executionPending ||
        (order.subStatus == ServiceOrderSubStatus.workFinished &&
            !order.isExecutionPaid &&
            order.remainingExecutionPayable > 0)) {
      return (
        label: label,
        onTap: () => navigator.pushNamed(RouteNames.servicePayment(order.id)),
      );
    }
    if (order.subStatus == ServiceOrderSubStatus.waitingCustomerConsent) {
      return (
        label: label,
        onTap: () => navigator.pushNamed(RouteNames.quotationDetail(order.id)),
      );
    }
    if (order.subStatus == ServiceOrderSubStatus.rescheduleProposed) {
      return (
        label: label,
        onTap: () => navigator.pushNamed(RouteNames.orderDetail(order.id)),
      );
    }
    if (order.subStatus == ServiceOrderSubStatus.visitClosed ||
        order.subStatus == ServiceOrderSubStatus.awaitingCustomerConfirmation) {
      return (
        label: label,
        onTap: () =>
            navigator.pushNamed(RouteNames.serviceCompletion(order.id)),
      );
    }
    if (order.mainStatus == ServiceOrderMainStatus.completed &&
        !order.isReviewed) {
      return (
        label: label,
        onTap: () => navigator.pushNamed(RouteNames.orderReview(order.id)),
      );
    }
    return null;
  }
}
