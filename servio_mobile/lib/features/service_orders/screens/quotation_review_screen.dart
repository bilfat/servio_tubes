import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/countdown_timer_pill.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/service_order_controller.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';
import '../widgets/quotation_review_sections.dart';

/// Focused Quotation Review screen (`CUST-15`, `/quotations/:quotationId`).
class QuotationReviewScreen extends StatefulWidget {
  const QuotationReviewScreen({
    super.key,
    required this.quotationId,
    this.serviceOrderController,
  });

  final String quotationId;
  final ServiceOrderController? serviceOrderController;

  @override
  State<QuotationReviewScreen> createState() => _QuotationReviewScreenState();
}

class _QuotationReviewScreenState extends State<QuotationReviewScreen> {
  ServiceOrderController? _ownedController;
  Timer? _countdownTimer;
  int _remainingSeconds = 7200;

  ServiceOrderController get _controller =>
      widget.serviceOrderController ??
      (_ownedController ??= ServiceOrderController());

  @override
  void initState() {
    super.initState();
    _syncRemainingSeconds();
    if (_controller.hasRemoteSupport) {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        await _controller.syncOrderDetailRemote(widget.quotationId);
        if (mounted) {
          setState(_syncRemainingSeconds);
        }
      });
    }
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_remainingSeconds <= 0) {
        timer.cancel();
        return;
      }
      setState(() {
        _remainingSeconds--;
        if (_remainingSeconds <= 0) {
          timer.cancel();
        }
      });
    });
  }

  void _syncRemainingSeconds() {
    final qt = _controller.findQuotationById(widget.quotationId);
    if (qt == null) return;
    final diff = qt.validUntil.difference(DateTime.now()).inSeconds;
    _remainingSeconds = diff < 0 ? 0 : diff;
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _ownedController?.dispose();
    super.dispose();
  }

  StatusBadgeTone _toneForStatus(QuotationStatus status) {
    return switch (status) {
      QuotationStatus.pendingCustomer => StatusBadgeTone.warning,
      QuotationStatus.accepted => StatusBadgeTone.success,
      QuotationStatus.negotiating => StatusBadgeTone.info,
      QuotationStatus.rejected ||
      QuotationStatus.expired => StatusBadgeTone.error,
    };
  }

  bool _working = false;

  Future<void> _runDecision(Future<void> Function() action) async {
    if (_working) return;
    setState(() => _working = true);
    try {
      await action();
    } finally {
      if (mounted) setState(() => _working = false);
    }
  }

  Future<bool> _stillCurrent(QuotationModel reviewed) async {
    final order = await _controller.syncOrderDetailRemote(
      reviewed.orderId,
      allowCachedOnError: false,
    );
    if (!mounted) return false;
    final fresh = _controller.findQuotationById(reviewed.orderId);
    if (order == null ||
        order.subStatus != ServiceOrderSubStatus.waitingCustomerConsent ||
        order.diagnosis == null ||
        fresh == null ||
        fresh.diagnosisVersion != reviewed.diagnosisVersion ||
        fresh.surveySummary != reviewed.surveySummary ||
        fresh.laborCost != reviewed.laborCost ||
        fresh.materialCost != reviewed.materialCost ||
        fresh.surveyFeeDeduction != reviewed.surveyFeeDeduction ||
        fresh.surveyFee != reviewed.surveyFee ||
        fresh.items.length != reviewed.items.length ||
        !Iterable<int>.generate(reviewed.items.length).every((i) {
          final a = reviewed.items[i];
          final b = fresh.items[i];
          return a.label == b.label &&
              a.quantity == b.quantity &&
              a.unitPrice == b.unitPrice &&
              a.category == b.category;
        })) {
      FloatingToast.show(
        context,
        message: order == null
            ? 'Rincian terbaru belum bisa dimuat. Coba lagi.'
            : 'Penawaran berubah. Periksa kembali rincian biayanya.',
        type: ToastType.warning,
      );
      return false;
    }
    return true;
  }

  Future<void> _acceptQuotation(QuotationModel quotation) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Setujui biaya perbaikan?'),
        content: Text(
          'Biaya sesuai penawaran ini ${CurrencyFormatter.formatIdr(quotation.finalPayableAmount)}.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const Text('Kembali'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: const Text('Setujui biaya'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    AppMotion.mediumHaptic();
    if (_controller.hasRemoteSupport) {
      if (!await _stillCurrent(quotation) || !mounted) return;
      final updated = await _controller.submitConsentRemote(
        orderId: quotation.orderId,
        decision: 'APPROVED',
      );
      if (!mounted) return;
      if (updated == null) {
        FloatingToast.show(
          context,
          message:
              _controller.syncError ??
              'Penawaran biaya belum bisa disetujui saat ini.',
          type: ToastType.error,
        );
        return;
      }
      final needsExecutionPay =
          updated.subStatus == ServiceOrderSubStatus.executionPending ||
          updated.subStatus == ServiceOrderSubStatus.paymentOverdue;
      FloatingToast.show(
        context,
        message: needsExecutionPay
            ? 'Penawaran disetujui. Lanjut ke pembayaran pengerjaan.'
            : 'Penawaran disetujui. Teknisi segera melanjutkan pengerjaan.',
        type: ToastType.success,
      );
      Navigator.of(context).pushReplacementNamed(
        needsExecutionPay
            ? RouteNames.servicePayment(quotation.orderId)
            : RouteNames.orderDetail(quotation.orderId),
      );
      return;
    }

    final updated = _controller.acceptQuotation(quotation.id);
    if (!mounted) return;
    if (updated == null) {
      FloatingToast.show(
        context,
        message: 'Penawaran biaya belum bisa disetujui pada status ini.',
        type: ToastType.error,
      );
      return;
    }
    final latestOrder = _controller.findOrderById(quotation.orderId);
    final needsPay =
        latestOrder != null &&
        (latestOrder.subStatus == ServiceOrderSubStatus.executionPending ||
            latestOrder.subStatus == ServiceOrderSubStatus.paymentOverdue);
    FloatingToast.show(
      context,
      message: needsPay
          ? 'Penawaran disetujui. Lanjut ke pembayaran pengerjaan.'
          : 'Penawaran disetujui. Teknisi segera melanjutkan pengerjaan.',
      type: ToastType.success,
    );
    Navigator.of(context).pushReplacementNamed(
      needsPay
          ? RouteNames.servicePayment(quotation.orderId)
          : RouteNames.orderDetail(quotation.orderId),
    );
  }

  Future<void> _openNegotiationSheet(QuotationModel quotation) async {
    AppMotion.lightHaptic();
    final note = await ServioBottomSheet.show<String>(
      context,
      title: 'Minta Revisi Penawaran',
      subtitle: 'Sampaikan catatan penyesuaian biaya ke mitra jasa',
      child: const NegotiationNoteSheet(),
    );
    if (!mounted || note == null) return;

    if (_controller.hasRemoteSupport) {
      if (!await _stillCurrent(quotation) || !mounted) return;
      final updated = await _controller.requestDiagnosisRevisionRemote(
        orderId: quotation.orderId,
        notes: note,
      );
      if (!mounted) return;
      FloatingToast.show(
        context,
        message: updated != null
            ? 'Permintaan revisi dikirim ke teknisi untuk diperbarui.'
            : (_controller.syncError ?? 'Catatan revisi gagal dikirim.'),
        type: updated != null ? ToastType.info : ToastType.error,
      );
      return;
    }

    final updated = _controller.negotiateQuotation(
      quotation.id,
      negoNote: note,
    );
    if (!mounted) return;
    if (updated == null) {
      FloatingToast.show(
        context,
        message: 'Perubahan penawaran belum tersedia pada status ini.',
        type: ToastType.error,
      );
      return;
    }
    FloatingToast.show(
      context,
      message: 'Catatan revisi dikirim ke ${quotation.providerName}.',
      type: ToastType.info,
    );
  }

  Future<void> _openRejectSheet(QuotationModel quotation) async {
    AppMotion.lightHaptic();
    final reason = await ServioBottomSheet.show<String>(
      context,
      title: 'Tolak Penawaran Biaya',
      subtitle: 'Berikan alasan penolakan untuk catatan pesanan',
      child: const RejectQuotationSheet(),
    );
    if (!mounted || reason == null) return;

    if (_controller.hasRemoteSupport) {
      if (!await _stillCurrent(quotation) || !mounted) return;
      final updated = await _controller.submitConsentRemote(
        orderId: quotation.orderId,
        decision: 'REJECTED',
        notes: reason,
      );
      if (!mounted) return;
      if (updated == null) {
        FloatingToast.show(
          context,
          message:
              _controller.syncError ?? 'Penawaran belum bisa ditolak saat ini.',
          type: ToastType.error,
        );
        return;
      }
      FloatingToast.show(
        context,
        message: 'Penawaran biaya telah ditolak.',
        type: ToastType.warning,
      );
      return;
    }

    final updated = _controller.rejectQuotation(quotation.id, reason: reason);
    if (!mounted) return;
    if (updated == null) {
      FloatingToast.show(
        context,
        message: 'Penawaran belum bisa ditolak pada status ini.',
        type: ToastType.error,
      );
      return;
    }
    FloatingToast.show(
      context,
      message: 'Penawaran biaya telah ditolak.',
      type: ToastType.warning,
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final quotation = _controller.findQuotationById(widget.quotationId);
        if (quotation == null) {
          return FocusedPageScaffold(
            title: 'Rincian biaya',

            body: EmptyStateView(
              title: 'Penawaran Tidak Ditemukan',
              message: 'Rincian penawaran biaya tidak tersedia.',
              icon: PhosphorIconsRegular.fileText,
              actionLabel: 'Kembali',
              onAction: () => Navigator.of(context).maybePop(),
            ),
          );
        }

        final isPending = quotation.status == QuotationStatus.pendingCustomer;

        return FocusedPageScaffold(
          title: 'Rincian biaya',
          subtitle: '${quotation.orderNumber} · ${quotation.providerName}',
          body: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.md,
              AppSpacing.lg,
              AppSpacing.xxl,
            ),
            children: [
              GlassContainer(
                tier: GlassTier.solid,
                borderRadius: AppRadius.cardAll,
                padding: AppSpacing.cardPadding,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: double.infinity,
                      child: Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.xs,
                        children: [
                          StatusBadge(
                            label: quotation.status.labelId,
                            tone: _toneForStatus(quotation.status),
                          ),
                          if (isPending && !_controller.hasRemoteSupport)
                            CountdownTimerPill(
                              remainingSeconds: _remainingSeconds,
                              prefixLabel: 'Berlaku',
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    Text(
                      quotation.serviceTitle,
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      quotation.surveySummary,
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              if (quotation.negoNote != null &&
                  quotation.negoNote!.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                Container(
                  padding: AppSpacing.cardPadding,
                  decoration: BoxDecoration(
                    color: colors.infoSubtle,
                    borderRadius: AppRadius.cardAll,
                    border: Border.all(
                      color: colors.info.withValues(alpha: 0.35),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Catatan Revisimu',
                        style: textTheme.caption.copyWith(
                          color: colors.infoInk,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        quotation.negoNote!,
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              if (quotation.rejectReason != null &&
                  quotation.rejectReason!.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                Container(
                  padding: AppSpacing.cardPadding,
                  decoration: BoxDecoration(
                    color: colors.errorSubtle,
                    borderRadius: AppRadius.cardAll,
                    border: Border.all(
                      color: colors.error.withValues(alpha: 0.35),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Alasan Penolakan Penawaran',
                        style: textTheme.caption.copyWith(
                          color: colors.errorInk,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        quotation.rejectReason!,
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: AppSpacing.md),
              QuotationBreakdownCard(quotation: quotation),
              const SizedBox(height: AppSpacing.lg),
              if (isPending) ...[
                ServioButton.primary(
                  label: 'Setujui Penawaran',
                  icon: PhosphorIconsRegular.checkCircle,
                  onPressed: !_working
                      ? () => _runDecision(() => _acceptQuotation(quotation))
                      : null,
                ),
                const SizedBox(height: AppSpacing.sm),
                ServioButton.outline(
                  label: 'Minta Revisi',
                  icon: PhosphorIconsRegular.chatTeardropText,
                  onPressed: !_working
                      ? () =>
                            _runDecision(() => _openNegotiationSheet(quotation))
                      : null,
                ),
                const SizedBox(height: AppSpacing.sm),
                ServioButton.secondary(
                  label: 'Tolak Penawaran',
                  icon: PhosphorIconsRegular.xCircle,
                  onPressed: !_working
                      ? () => _runDecision(() => _openRejectSheet(quotation))
                      : null,
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}
