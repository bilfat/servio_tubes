import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/formatters/customer_formatters.dart';
import '../../../shared/widgets/shopee_order_detail_cards.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';
import 'order_status_hero_config.dart';

/// Status-driven sticky bottom CTA bar for `05B` Service Order Detail (`L20`).
///
/// Avoids repeated chat buttons (A10) and renders only valid contract actions (A03).
class ServiceOrderStickyBar extends StatelessWidget {
  const ServiceOrderStickyBar({
    super.key,
    required this.order,
    required this.onAction,
    this.onChatProvider,
    this.onOpenWarrantyCenter,
  });

  final ServiceOrderModel order;
  final ValueChanged<OrderStatusActionType> onAction;
  final VoidCallback? onChatProvider;
  final VoidCallback? onOpenWarrantyCenter;

  @override
  Widget build(BuildContext context) {
    final spec = _resolveActions(order);
    if (spec == null) return const SizedBox.shrink();

    return StickyBottomActionBar(
      primaryLabel: spec.primaryLabel,
      primaryIcon: spec.primaryIcon,
      onPrimaryPressed: spec.onPrimary,
      useBrandGradient: spec.useBrandGradient,
      secondaryLabel: spec.secondaryLabel,
      secondaryIcon: spec.secondaryIcon,
      onSecondaryPressed: spec.onSecondary,
      totalLabel: spec.totalLabel,
      totalValue: spec.totalValue,
    );
  }

  _StickyActionSpec? _resolveActions(ServiceOrderModel order) {
    if (order.hasUnknownStatus) {
      return _StickyActionSpec(
        primaryLabel: 'Periksa status',
        primaryIcon: PhosphorIconsRegular.arrowsClockwise,
        onPrimary: () => onAction(OrderStatusActionType.openSummary),
      );
    }
    switch (order.subStatus) {
      case ServiceOrderSubStatus.diagnosisPending:
        return _StickyActionSpec(
          primaryLabel: 'Bayar sekarang',
          primaryIcon: PhosphorIconsRegular.creditCard,
          onPrimary: () => onAction(OrderStatusActionType.payNow),
          secondaryLabel: 'Batalkan',
          secondaryIcon: PhosphorIconsRegular.xCircle,
          onSecondary: () => onAction(OrderStatusActionType.cancelOrder),
          totalLabel: 'Biaya survei',
          totalValue: CustomerFormatters.rupiah(order.surveyFee),
        );
      case ServiceOrderSubStatus.executionPending:
      case ServiceOrderSubStatus.paymentOverdue:
        return _StickyActionSpec(
          primaryLabel: 'Bayar sekarang',
          primaryIcon: PhosphorIconsRegular.creditCard,
          onPrimary: () => onAction(OrderStatusActionType.payNow),
          secondaryLabel: 'Batalkan',
          secondaryIcon: PhosphorIconsRegular.xCircle,
          onSecondary: () => onAction(OrderStatusActionType.cancelOrder),
          totalLabel: 'Sisa pembayaran',
          totalValue: CustomerFormatters.rupiah(
            order.remainingExecutionPayable,
          ),
        );

      case ServiceOrderSubStatus.unassigned:
      case ServiceOrderSubStatus.assignedPending:
      case ServiceOrderSubStatus.workerAccepted:
        return _StickyActionSpec(
          primaryLabel: 'Batalkan pesanan',
          primaryIcon: PhosphorIconsRegular.xCircle,
          onPrimary: () => onAction(OrderStatusActionType.cancelOrder),
        );

      case ServiceOrderSubStatus.rescheduleProposed:
        return _StickyActionSpec(
          primaryLabel: 'Tanggapi jadwal',
          primaryIcon: PhosphorIconsRegular.calendarCheck,
          onPrimary: () => onAction(OrderStatusActionType.respondReschedule),
          secondaryLabel: 'Batalkan',
          secondaryIcon: PhosphorIconsRegular.xCircle,
          onSecondary: () => onAction(OrderStatusActionType.cancelOrder),
        );

      case ServiceOrderSubStatus.workerOtw:
      case ServiceOrderSubStatus.workerArrived:
        return _StickyActionSpec(
          primaryLabel: 'Lacak teknisi',
          primaryIcon: PhosphorIconsRegular.navigationArrow,
          onPrimary: () => onAction(OrderStatusActionType.trackTechnician),
        );

      case ServiceOrderSubStatus.waitingCustomerConsent:
        return _StickyActionSpec(
          primaryLabel: 'Tinjau biaya',
          primaryIcon: PhosphorIconsRegular.clipboardText,
          onPrimary: () => onAction(OrderStatusActionType.reviewDiagnosis),
          secondaryLabel: 'Suku cadang',
          secondaryIcon: PhosphorIconsRegular.package,
          onSecondary: () =>
              onAction(OrderStatusActionType.changeSparepartSource),
        );

      case ServiceOrderSubStatus.inPersonConsentRecorded:
        return null;

      case ServiceOrderSubStatus.workFinished:
        if (!order.isExecutionPaid && order.remainingExecutionPayable > 0) {
          return _StickyActionSpec(
            primaryLabel: 'Bayar sekarang',
            primaryIcon: PhosphorIconsRegular.creditCard,
            onPrimary: () => onAction(OrderStatusActionType.payNow),
            secondaryLabel: 'Lihat bukti',
            secondaryIcon: PhosphorIconsRegular.images,
            onSecondary: () => onAction(OrderStatusActionType.viewProof),
            totalLabel: 'Tagihan pengerjaan',
            totalValue: CustomerFormatters.rupiah(
              order.remainingExecutionPayable,
            ),
          );
        }
        return _StickyActionSpec(
          primaryLabel: 'Lihat bukti',
          primaryIcon: PhosphorIconsRegular.images,
          onPrimary: () => onAction(OrderStatusActionType.viewProof),
        );

      case ServiceOrderSubStatus.waitingWorkerCloseVisit:
        return _StickyActionSpec(
          primaryLabel: 'Lihat bukti',
          primaryIcon: PhosphorIconsRegular.images,
          onPrimary: () => onAction(OrderStatusActionType.viewProof),
        );

      case ServiceOrderSubStatus.visitClosed:
      case ServiceOrderSubStatus.awaitingCustomerConfirmation:
        return _StickyActionSpec(
          primaryLabel: 'Konfirmasi selesai',
          primaryIcon: PhosphorIconsRegular.checkCircle,
          onPrimary: () => onAction(OrderStatusActionType.confirmCompletion),
          secondaryLabel: 'Lihat bukti',
          secondaryIcon: PhosphorIconsRegular.images,
          onSecondary: () => onAction(OrderStatusActionType.viewProof),
        );

      case ServiceOrderSubStatus.completedNormal:
      case ServiceOrderSubStatus.autoCompleted72h:
        final hasWarranty = order.warrantyDays > 0;
        final secondaryLabel = hasWarranty
            ? (order.warrantyClaimId != null ? 'Lihat klaim' : 'Garansi')
            : null;
        final VoidCallback? secondaryAction = hasWarranty
            ? (order.warrantyClaimId != null && onOpenWarrantyCenter != null
                  ? onOpenWarrantyCenter!
                  : () => onAction(OrderStatusActionType.claimWarranty))
            : null;
        return _StickyActionSpec(
          primaryLabel: order.isReviewed ? 'Lihat bukti' : 'Nilai',
          primaryIcon: order.isReviewed
              ? PhosphorIconsRegular.images
              : PhosphorIconsRegular.star,
          onPrimary: () => onAction(
            order.isReviewed
                ? OrderStatusActionType.viewProof
                : OrderStatusActionType.giveReview,
          ),
          secondaryLabel: secondaryLabel,
          secondaryIcon: hasWarranty ? PhosphorIconsRegular.shieldCheck : null,
          onSecondary: secondaryAction,
        );

      case ServiceOrderSubStatus.cancelledSparepartUnavailable:
      case ServiceOrderSubStatus.cancelledBeforeOtw:
      case ServiceOrderSubStatus.cancelledDiagnosisUnpaid:
      case ServiceOrderSubStatus.cancelledPriceRejected:
      case ServiceOrderSubStatus.cancelledRemoteTimeout:
      case ServiceOrderSubStatus.cancelledOperationalFailure:
      case ServiceOrderSubStatus.cancelledProviderRejected:
        final draft = order.followUpDraft;
        final draftStatus = (draft?.status ?? '').toUpperCase();
        if (draft != null && draftStatus == 'DRAFT') {
          return _StickyActionSpec(
            primaryLabel: 'Lanjutkan perbaikan',
            primaryIcon: PhosphorIconsRegular.arrowClockwise,
            onPrimary: () => onAction(OrderStatusActionType.rebookSurveyFree),
            secondaryLabel:
                (order.isSurveyPaid || order.refundAmountIdr != null)
                ? 'Cek S-Pay'
                : null,
            secondaryIcon: (order.isSurveyPaid || order.refundAmountIdr != null)
                ? PhosphorIconsRegular.wallet
                : null,
            onSecondary: (order.isSurveyPaid || order.refundAmountIdr != null)
                ? () => onAction(OrderStatusActionType.viewSpayRefund)
                : null,
          );
        }
        if (order.isSurveyPaid ||
            order.refundAmountIdr != null ||
            order.providerDecisionStatus == 'REJECTED') {
          return _StickyActionSpec(
            primaryLabel: 'Cek saldo S-Pay',
            primaryIcon: PhosphorIconsRegular.wallet,
            onPrimary: () => onAction(OrderStatusActionType.viewSpayRefund),
          );
        }
        return null;

      case ServiceOrderSubStatus.diagnosing:
      case ServiceOrderSubStatus.priceApproved:
      case ServiceOrderSubStatus.executing:
        // Simply waiting: no filler CTA button (`prompt.md` §4.1).
        return null;
    }
  }
}

class _StickyActionSpec {
  const _StickyActionSpec({
    required this.primaryLabel,
    required this.primaryIcon,
    required this.onPrimary,
    this.secondaryLabel,
    this.secondaryIcon,
    this.onSecondary,
    this.totalLabel,
    this.totalValue,
  });

  final String primaryLabel;
  final IconData primaryIcon;
  final VoidCallback onPrimary;
  final bool useBrandGradient = false;
  final String? secondaryLabel;
  final IconData? secondaryIcon;
  final VoidCallback? onSecondary;
  final String? totalLabel;
  final String? totalValue;
}
