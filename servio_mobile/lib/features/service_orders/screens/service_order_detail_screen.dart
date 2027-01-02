import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
import '../../../core/utils/doku_launcher.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../controllers/service_order_controller.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';
import '../widgets/complete_summary_sheet.dart';
import '../widgets/confirm_completion_sheet.dart';
import '../widgets/diagnosis_review_sheet.dart';
import '../widgets/follow_up_booking_sheet.dart';
import '../widgets/order_action_sheets.dart';
import '../widgets/order_status_hero_config.dart';
import '../widgets/reschedule_proposal_sheet.dart';
import '../widgets/service_legacy_sheets.dart';
import '../widgets/service_order_info_cards.dart';
import '../widgets/service_order_sticky_bar.dart';
import '../widgets/service_order_timeline_address_section.dart';
import '../widgets/service_selected_detail_card.dart';
import '../widgets/sparepart_source_sheet.dart';

/// Callback signature for interactive order detail modals.
typedef OrderModalCallback =
    void Function(BuildContext context, ServiceOrderModel order);

/// Clean `05B` Service Order Detail screen (`L20`, `/orders/:orderId`).
///
/// Implements `prompt.md` §§4.1, 4.3, 5.3, A01, A02, A03, A10:
/// - Single current status & instruction header (no `9/14` or `64%`).
/// - One adaptive 5-phase `CustomerPhaseTimeline` (no duplicate timelines).
/// - Distinguishes unassigned technician vs data not yet loaded (A02).
/// - Single contact access per party (no repeated chat buttons, A10).
/// - Re-syncs order status before running risky payment/consent actions (A03).
/// - Collapsible customer history & full documents sheet (no A–I jargon on main view).
class ServiceOrderDetailScreen extends StatefulWidget {
  const ServiceOrderDetailScreen({
    super.key,
    required this.orderId,
    this.serviceOrderController,
    this.afterSalesController,
    this.onOpenDiagnosisModal,
    this.onOpenSparepartModal,
    this.onOpenConfirmCompletionModal,
    this.onOpenCompleteSummaryModal,
    this.onOpenActivityHistoryModal,
    this.onOpenFollowUpModal,
    this.onOpenCancelModal,
    this.onOpenPaymentModal,
    this.onOpenWarrantyModal,
    this.onOpenReviewModal,
  });

  final String orderId;
  final ServiceOrderController? serviceOrderController;
  final AfterSalesController? afterSalesController;
  final OrderModalCallback? onOpenDiagnosisModal;
  final OrderModalCallback? onOpenSparepartModal;
  final OrderModalCallback? onOpenConfirmCompletionModal;
  final OrderModalCallback? onOpenCompleteSummaryModal;
  final OrderModalCallback? onOpenActivityHistoryModal;
  final OrderModalCallback? onOpenFollowUpModal;
  final OrderModalCallback? onOpenCancelModal;
  final OrderModalCallback? onOpenPaymentModal;
  final OrderModalCallback? onOpenWarrantyModal;
  final OrderModalCallback? onOpenReviewModal;

  @override
  State<ServiceOrderDetailScreen> createState() =>
      _ServiceOrderDetailScreenState();
}

class _ServiceOrderDetailScreenState extends State<ServiceOrderDetailScreen>
    with
        WidgetsBindingObserver,
        ForegroundAutoRefreshMixin<ServiceOrderDetailScreen> {
  ServiceOrderController? _ownedController;
  bool _isLaunchingDoku = false;
  bool _historyExpanded = false;

  ServiceOrderController get _controller =>
      widget.serviceOrderController ??
      (_ownedController ??= ServiceOrderController());

  @override
  Duration get autoRefreshInterval => const Duration(seconds: 8);

  @override
  bool get shouldAutoRefresh {
    if (!_controller.hasRemoteSupport) return false;
    final order = _controller.findOrderById(widget.orderId);
    if (order == null) return true;
    return !order.subStatus.isTerminal;
  }

  @override
  Future<void> onAutoRefresh() async {
    await _controller.syncOrderDetailRemote(widget.orderId);
  }

  @override
  void initState() {
    super.initState();
    startForegroundAutoRefresh();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (_controller.hasRemoteSupport) {
        unawaited(_controller.syncOrderDetailRemote(widget.orderId));
      }
      final afterSales = widget.afterSalesController;
      if (afterSales != null && afterSales.hasRemoteSupport) {
        unawaited(
          afterSales.syncFromRemote().then((_) {
            if (mounted) _controller.applyRemoteReviews(afterSales.reviews);
          }),
        );
      } else if (afterSales != null && afterSales.reviews.isNotEmpty) {
        _controller.applyRemoteReviews(afterSales.reviews);
      }
    });
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    _ownedController?.dispose();
    super.dispose();
  }

  bool get _isLegacyPrefix {
    final normalized = widget.orderId.trim().toUpperCase();
    return normalized.startsWith('SRV-') ||
        normalized.startsWith('SC-') ||
        normalized.startsWith('#SRV-') ||
        normalized.startsWith('#SC-');
  }

  ServiceOrderModel? _resolveOrder() {
    final direct = _controller.findOrderById(widget.orderId);
    if (direct != null) return direct;
    final trimmed = widget.orderId.trim().toUpperCase();
    for (final order in _controller.orders) {
      final cleanNumber = order.orderNumber.replaceFirst('#', '').toUpperCase();
      if (cleanNumber == trimmed || order.id.toUpperCase() == trimmed) {
        return order;
      }
    }
    return null;
  }

  void _openChat(
    BuildContext context, {
    required String targetLabel,
    required bool isTechnician,
  }) {
    final order = _resolveOrder();
    final String partnerId;
    final String partnerRole;
    if (isTechnician) {
      partnerId = order?.workerId?.trim() ?? '';
      partnerRole = 'technician';
    } else {
      final ownerId = order?.providerOwnerUserId?.trim() ?? '';
      final fallbackProviderId = order?.providerId.trim() ?? '';
      partnerId = ownerId.isNotEmpty ? ownerId : fallbackProviderId;
      partnerRole = 'provider';
    }
    Navigator.of(context).pushNamed(
      RouteNames.chatWith(
        orderId: widget.orderId,
        target: targetLabel,
        partnerId: partnerId.isNotEmpty ? partnerId : null,
        partnerName: targetLabel,
        partnerRole: partnerRole,
        organizationId: order?.providerId,
      ),
    );
  }

  Future<void> _openDirectDokuCheckout(
    BuildContext context,
    ServiceOrderModel order,
  ) async {
    if (_isLaunchingDoku) return;
    _isLaunchingDoku = true;
    try {
      // A03: Always re-verify latest server status before launching payment.
      await _controller.syncOrderDetailRemote(order.id);
      if (!mounted) return;
      final refreshed = _resolveOrder() ?? order;
      final stillPayable =
          refreshed.subStatus == ServiceOrderSubStatus.diagnosisPending ||
          refreshed.subStatus == ServiceOrderSubStatus.executionPending ||
          refreshed.subStatus == ServiceOrderSubStatus.paymentOverdue ||
          (refreshed.subStatus == ServiceOrderSubStatus.workFinished &&
              !refreshed.isExecutionPaid &&
              refreshed.remainingExecutionPayable > 0);
      if (!stillPayable) {
        if (!context.mounted) return;
        FloatingToast.show(
          context,
          message:
              'Status tagihan sudah berubah. Silakan periksa detail terbaru.',
          type: ToastType.info,
        );
        return;
      }

      var meta = await _controller.syncPaymentDetailsRemote(
        refreshed.id,
        switchToMethodCode: 'HOSTED_CHECKOUT',
      );
      var url = meta?.paymentUrl?.trim() ?? '';
      if (!context.mounted) return;
      if (url.isNotEmpty) {
        final launched = await launchDokuCheckoutUrl(url);
        if (launched) return;
      }
      if (!context.mounted) return;
      showServicePaymentSheet(
        context,
        controller: _controller,
        orderId: refreshed.id,
      );
    } finally {
      _isLaunchingDoku = false;
    }
  }

  void _handleAction(
    BuildContext context,
    ServiceOrderModel order,
    OrderStatusActionType action,
  ) {
    void invokeOrDefault(
      OrderModalCallback? override,
      VoidCallback defaultModal,
    ) {
      if (override != null) {
        override(context, order);
      } else {
        defaultModal();
      }
    }

    switch (action) {
      case OrderStatusActionType.payNow:
        if (widget.onOpenPaymentModal != null) {
          widget.onOpenPaymentModal!(context, order);
        } else if (_controller.hasRemoteSupport) {
          unawaited(_openDirectDokuCheckout(context, order));
        } else {
          showServicePaymentSheet(
            context,
            controller: _controller,
            orderId: order.id,
          );
        }
      case OrderStatusActionType.trackTechnician:
        Navigator.of(context).pushNamed(RouteNames.trackingService(order.id));
      case OrderStatusActionType.reviewDiagnosis:
        invokeOrDefault(
          widget.onOpenDiagnosisModal,
          () => showDiagnosisReviewSheet(
            context,
            controller: _controller,
            orderId: order.id,
          ),
        );
      case OrderStatusActionType.changeSparepartSource:
        invokeOrDefault(
          widget.onOpenSparepartModal,
          () => showSparepartSourceSheet(
            context,
            controller: _controller,
            orderId: order.id,
          ),
        );
      case OrderStatusActionType.confirmCompletion:
        invokeOrDefault(
          widget.onOpenConfirmCompletionModal,
          () => showConfirmCompletionSheet(
            context,
            controller: _controller,
            orderId: order.id,
          ),
        );
      case OrderStatusActionType.viewProof:
        Navigator.of(context).pushNamed(RouteNames.proofReview(order.id));
      case OrderStatusActionType.rebookSurveyFree:
        invokeOrDefault(
          widget.onOpenFollowUpModal,
          () => showFollowUpBookingSheet(
            context,
            controller: _controller,
            sourceOrder: order,
          ),
        );
      case OrderStatusActionType.claimWarranty:
        invokeOrDefault(
          widget.onOpenWarrantyModal,
          () => showWarrantyClaimQuickSheet(
            context,
            order: order,
            afterSalesController: widget.afterSalesController,
          ),
        );
      case OrderStatusActionType.giveReview:
        invokeOrDefault(
          widget.onOpenReviewModal,
          () => showOrderReviewSheet(
            context,
            controller: _controller,
            orderId: order.id,
            afterSalesController: widget.afterSalesController,
          ),
        );
      case OrderStatusActionType.cancelOrder:
        invokeOrDefault(
          widget.onOpenCancelModal,
          () => showCancelOrderSheet(
            context,
            controller: _controller,
            orderId: order.id,
          ),
        );
      case OrderStatusActionType.viewSpayRefund:
        Navigator.of(context).pushNamed(RouteNames.spay);
      case OrderStatusActionType.openSummary:
        invokeOrDefault(
          widget.onOpenCompleteSummaryModal,
          () => showCompleteSummarySheet(context, order: order),
        );
      case OrderStatusActionType.openHistory:
        invokeOrDefault(
          widget.onOpenActivityHistoryModal,
          () => showOrderActivityHistorySheet(context, order: order),
        );
      case OrderStatusActionType.respondReschedule:
        showRescheduleProposalSheet(
          context,
          controller: _controller,
          order: order,
        );
    }
  }

  void _openDocumentsSheet(BuildContext context, ServiceOrderModel order) {
    ServioBottomSheet.show<void>(
      context,
      title: 'Dokumen & rincian pesanan',
      subtitle: order.orderNumber,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(PhosphorIconsRegular.fileText),
            title: const Text('Ringkasan pesanan'),
            trailing: const Icon(PhosphorIconsRegular.caretRight, size: 18),
            onTap: () {
              Navigator.of(context).pop();
              _handleAction(context, order, OrderStatusActionType.openSummary);
            },
          ),
          if (order.proof != null)
            ListTile(
              leading: const Icon(PhosphorIconsRegular.images),
              title: const Text('Bukti pengerjaan'),
              trailing: const Icon(PhosphorIconsRegular.caretRight, size: 18),
              onTap: () {
                Navigator.of(context).pop();
                _handleAction(context, order, OrderStatusActionType.viewProof);
              },
            ),
          if (order.warrantyDays > 0 &&
              order.mainStatus == ServiceOrderMainStatus.completed)
            ListTile(
              leading: const Icon(PhosphorIconsRegular.shieldCheck),
              title: const Text('Garansi & klaim'),
              trailing: const Icon(PhosphorIconsRegular.caretRight, size: 18),
              onTap: () {
                Navigator.of(context).pop();
                Navigator.of(context).pushNamed(RouteNames.warranties);
              },
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final order = _resolveOrder();

        if (order == null) {
          return FocusedPageScaffold(
            title: 'Detail Pesanan',
            body: EmptyStateView(
              title: 'Pesanan tidak ditemukan',
              message: _isLegacyPrefix
                  ? 'Nomor pesanan ini tidak terhubung dengan pesanan aktif.'
                  : 'Pesanan tidak ditemukan atau sudah tidak tersedia.',
              icon: PhosphorIconsRegular.magnifyingGlass,
              actionLabel: 'Kembali',
              onAction: () => Navigator.of(context).maybePop(),
            ),
          );
        }

        final statusView = CustomerStatusMapper.serviceOrder(order);
        final workerState = CustomerStatusMapper.workerDisplayState(order);
        final allowReviewActions =
            order.subStatus == ServiceOrderSubStatus.waitingCustomerConsent;
        final heroConfig = OrderStatusHeroConfig.fromOrder(order);
        final isCancelled = statusView.isCancelledOrFailed;
        final isCompleted =
            order.mainStatus == ServiceOrderMainStatus.completed;

        return FocusedPageScaffold(
          title: 'Detail Pesanan',
          subtitle: order.orderNumber,
          actions: [
            IconButton(
              onPressed: () => _openDocumentsSheet(context, order),
              tooltip: 'Dokumen & rincian',
              constraints: const BoxConstraints(
                minWidth: CustomerSizes.touchMin,
                minHeight: CustomerSizes.touchMin,
              ),
              icon: const Icon(PhosphorIconsRegular.fileText, size: 21),
            ),
          ],
          bottomBar: ServiceOrderStickyBar(
            order: order,
            onAction: (action) => _handleAction(context, order, action),
            onOpenWarrantyCenter: () =>
                Navigator.of(context).pushNamed(RouteNames.warranties),
          ),
          body: ColoredBox(
            color: c.surfacePage,
            child: RefreshIndicator(
              onRefresh: _controller.hasRemoteSupport
                  ? () => _controller.syncOrderDetailRemote(widget.orderId)
                  : () async {},
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  CustomerSpace.listMargin,
                  CustomerSpace.s3,
                  CustomerSpace.listMargin,
                  CustomerSpace.s8,
                ),
                children: [
                  if (_isLegacyPrefix) ...[
                    LegacyOrderCompatibilityBanner(
                      rawOrderId: widget.orderId,
                      onOpenPriceAdjustment: () =>
                          showLegacyPriceAdjustmentSheet(
                            context,
                            controller: _controller,
                            order: order,
                          ),
                      onOpenSparepartRecommendation: () =>
                          showPartnerSparepartRecommendationSheet(
                            context,
                            controller: _controller,
                            order: order,
                          ),
                      onOpenInvoice: () =>
                          showOfficialInvoiceSheet(context, order: order),
                      onOpenDispute: () => showStructuredDisputeSheet(
                        context,
                        controller: _controller,
                        order: order,
                      ),
                      onRebook: () =>
                          triggerLegacyCustomerRebook(context, order: order),
                    ),
                    const SizedBox(height: CustomerSpace.s3),
                  ],
                  // 1. Single status header & instruction
                  _ServiceStatusHeaderCard(
                    order: order,
                    statusView: statusView,
                    extraWidget:
                        ServiceOrderStatusExtras.hasExtras(order, heroConfig)
                        ? ServiceOrderStatusExtras(
                            order: order,
                            config: heroConfig,
                            onAction: (action) =>
                                _handleAction(context, order, action),
                          )
                        : null,
                  ),
                  const SizedBox(height: CustomerSpace.s3),
                  // 2. One single 5-phase adaptive timeline (A01)
                  Container(
                    padding: const EdgeInsets.all(CustomerSpace.cardPad),
                    decoration: BoxDecoration(
                      color: c.surfaceDefault,
                      borderRadius: CustomerRadius.mdAll,
                      border: Border.all(color: c.lineSubtle),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Progres pesanan',
                          style: CustomerTypeTokens.title.copyWith(
                            color: c.textPrimary,
                          ),
                        ),
                        const SizedBox(height: CustomerSpace.s3),
                        if (order.subStatus == ServiceOrderSubStatus.workerOtw ||
                            order.subStatus ==
                                ServiceOrderSubStatus.workerArrived) ...[
                          Container(
                            key: const Key('timeline_live_tracking_card'),
                            padding: const EdgeInsets.all(CustomerSpace.s3),
                            decoration: BoxDecoration(
                              color: c.surfaceSky,
                              borderRadius: CustomerRadius.smAll,
                              border: Border.all(
                                color: c.actionPrimary.withValues(alpha: 0.28),
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 36,
                                  height: 36,
                                  decoration: BoxDecoration(
                                    color: c.actionPrimary.withValues(
                                      alpha: 0.12,
                                    ),
                                    shape: BoxShape.circle,
                                  ),
                                  alignment: Alignment.center,
                                  child: Icon(
                                    PhosphorIconsFill.navigationArrow,
                                    size: 18,
                                    color: c.actionPrimary,
                                  ),
                                ),
                                const SizedBox(width: CustomerSpace.s3),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        order.subStatus ==
                                                ServiceOrderSubStatus
                                                    .workerArrived
                                            ? 'Teknisi sudah tiba di lokasi'
                                            : 'Teknisi sedang menuju lokasi Anda',
                                        style: CustomerTypeTokens.caption
                                            .copyWith(
                                              color: c.textPrimary,
                                              fontWeight: FontWeight.w700,
                                            ),
                                      ),
                                      if (order.trackingEtaMinutes > 0 ||
                                          order.trackingDistanceKm > 0)
                                        Text(
                                          '${order.trackingEtaMinutes > 0 ? 'Estimasi ~${order.trackingEtaMinutes} mnt' : ''}'
                                          '${order.trackingEtaMinutes > 0 && order.trackingDistanceKm > 0 ? ' · ' : ''}'
                                          '${order.trackingDistanceKm > 0 ? '${order.trackingDistanceKm.toStringAsFixed(1)} km' : ''}',
                                          style: CustomerTypeTokens.caption
                                              .copyWith(
                                                color: c.textSecondary,
                                              ),
                                        ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: CustomerSpace.s2),
                                FilledButton.icon(
                                  key: const Key('timeline_live_tracking_btn'),
                                  onPressed: () => _handleAction(
                                    context,
                                    order,
                                    OrderStatusActionType.trackTechnician,
                                  ),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: c.actionPrimary,
                                    foregroundColor: Colors.white,
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: CustomerSpace.s3,
                                      vertical: CustomerSpace.s2,
                                    ),
                                    minimumSize: const Size(0, 38),
                                    shape: const StadiumBorder(),
                                  ),
                                  icon: const Icon(
                                    PhosphorIconsFill.mapPin,
                                    size: 14,
                                  ),
                                  label: const Text(
                                    'Lacak Live',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: CustomerSpace.s3),
                        ],
                        CustomerPhaseTimeline(
                          phases: CustomerStatusMapper.servicePhases,
                          activePhaseIndex: statusView.phaseIndex,
                          isCancelledOrFailed: isCancelled,
                          terminalBranchLabel: statusView.label,
                          terminalBranchReason: order.cancelReason,
                          isCompleted: isCompleted,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: CustomerSpace.s3),
                  // 3. Technician identity card (A02: distinguishes loading vs unassigned)
                  _WorkerAssignmentCard(
                    order: order,
                    workerState: workerState,
                    onChatWorker: () => _openChat(
                      context,
                      targetLabel: order.workerName ?? 'Teknisi',
                      isTechnician: true,
                    ),
                    onCallWorker: () => FloatingToast.show(
                      context,
                      message:
                          'Nomor telepon teknisi: ${order.workerPhone ?? 'belum tersedia'}',
                      type: ToastType.info,
                    ),
                    onChatProvider: () => _openChat(
                      context,
                      targetLabel: order.providerName,
                      isTechnician: false,
                    ),
                  ),
                  const SizedBox(height: CustomerSpace.s3),
                  // 4. Service details, complaint, location & schedule
                  ServiceSelectedDetailCard(
                    order: order,
                    onOpenSummary: () => _handleAction(
                      context,
                      order,
                      OrderStatusActionType.openSummary,
                    ),
                    onOpenFullReview: isCompleted
                        ? () => Navigator.of(
                            context,
                          ).pushNamed(RouteNames.orderReview(order.id))
                        : null,
                  ),
                  if (order.diagnosis != null) ...[
                    const SizedBox(height: CustomerSpace.s3),
                    DiagnosisSummaryCard(
                      diagnosis: order.diagnosis!,
                      showReviewActions: allowReviewActions,
                      onReviewDiagnosis: () => _handleAction(
                        context,
                        order,
                        OrderStatusActionType.reviewDiagnosis,
                      ),
                      onChangeSparepartSource: () => _handleAction(
                        context,
                        order,
                        OrderStatusActionType.changeSparepartSource,
                      ),
                    ),
                  ],
                  if (order.proof != null) ...[
                    const SizedBox(height: CustomerSpace.s3),
                    WorkProofCard(
                      proof: order.proof!,
                      onViewProofScreen: () => _handleAction(
                        context,
                        order,
                        OrderStatusActionType.viewProof,
                      ),
                    ),
                  ],
                  const SizedBox(height: CustomerSpace.s3),
                  PaymentBreakdownCard(order: order),
                  if (order.timeline.isNotEmpty) ...[
                    const SizedBox(height: CustomerSpace.s3),
                    _CollapsibleCustomerHistoryCard(
                      events: order.timeline,
                      expanded: _historyExpanded,
                      onToggle: () =>
                          setState(() => _historyExpanded = !_historyExpanded),
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _ServiceStatusHeaderCard extends StatelessWidget {
  const _ServiceStatusHeaderCard({
    required this.order,
    required this.statusView,
    this.extraWidget,
  });

  final ServiceOrderModel order;
  final CustomerStatusView statusView;
  final Widget? extraWidget;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final palette = statusView.palette(c);

    return Container(
      padding: const EdgeInsets.all(CustomerSpace.cardPad),
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: palette.background,
                  borderRadius: CustomerRadius.smAll,
                ),
                child: Icon(
                  statusView.icon,
                  size: 20,
                  color: palette.foreground,
                ),
              ),
              const SizedBox(width: CustomerSpace.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      statusView.label,
                      style: CustomerTypeTokens.heading3.copyWith(
                        color: c.textPrimary,
                      ),
                    ),
                    if (statusView.instruction.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        statusView.instruction,
                        style: CustomerTypeTokens.body.copyWith(
                          color: c.textSecondary,
                        ),
                      ),
                    ],
                    if (statusView.nextActor != 'Tidak ada') ...[
                      const SizedBox(height: CustomerSpace.s1),
                      Text(
                        statusView.nextActor == 'Kamu'
                            ? 'Menunggu tindakanmu'
                            : 'Ditangani oleh ${statusView.nextActor}',
                        style: CustomerTypeTokens.caption.copyWith(
                          color: palette.foreground,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (extraWidget != null) ...[
            const SizedBox(height: CustomerSpace.s3),
            extraWidget!,
          ],
          const SizedBox(height: CustomerSpace.s3),
          Divider(height: 1, color: c.lineSubtle),
          const SizedBox(height: CustomerSpace.s3),
          ServiceOrderAddressSection(order: order),
        ],
      ),
    );
  }
}

class _WorkerAssignmentCard extends StatelessWidget {
  const _WorkerAssignmentCard({
    required this.order,
    required this.workerState,
    required this.onChatWorker,
    required this.onCallWorker,
    required this.onChatProvider,
  });

  final ServiceOrderModel order;
  final WorkerAssignmentDisplayState workerState;
  final VoidCallback onChatWorker;
  final VoidCallback onCallWorker;
  final VoidCallback onChatProvider;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return Container(
      padding: const EdgeInsets.all(CustomerSpace.cardPad),
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      order.providerName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: CustomerTypeTokens.title.copyWith(
                        color: c.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      switch (workerState) {
                        WorkerAssignmentDisplayState.assigned =>
                          'Teknisi: ${order.workerName!.trim()}',
                        WorkerAssignmentDisplayState.loadingOrUnavailable =>
                          'Data teknisi sedang dimuat',
                        WorkerAssignmentDisplayState.unassigned =>
                          'Teknisi belum ditugaskan',
                      },
                      style: CustomerTypeTokens.caption.copyWith(
                        color: c.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              TextButton.icon(
                onPressed: workerState == WorkerAssignmentDisplayState.assigned
                    ? onChatWorker
                    : onChatProvider,
                icon: const Icon(PhosphorIconsRegular.chatCircleText, size: 18),
                label: Text(
                  workerState == WorkerAssignmentDisplayState.assigned
                      ? 'Chat teknisi'
                      : 'Chat mitra',
                ),
              ),
            ],
          ),
          if (workerState == WorkerAssignmentDisplayState.assigned &&
              order.workerPhone != null &&
              order.workerPhone!.trim().isNotEmpty) ...[
            const SizedBox(height: CustomerSpace.s1),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: onCallWorker,
                icon: const Icon(PhosphorIconsRegular.phone, size: 16),
                label: Text(order.workerPhone!.trim()),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _CollapsibleCustomerHistoryCard extends StatelessWidget {
  const _CollapsibleCustomerHistoryCard({
    required this.events,
    required this.expanded,
    required this.onToggle,
  });

  final List<ServiceOrderTimelineEvent> events;
  final bool expanded;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Container(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onToggle,
            borderRadius: CustomerRadius.mdAll,
            child: Padding(
              padding: const EdgeInsets.all(CustomerSpace.cardPad),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      'Riwayat aktivitas (${events.length})',
                      style: CustomerTypeTokens.bodyMedium.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  Icon(
                    expanded
                        ? PhosphorIconsRegular.caretUp
                        : PhosphorIconsRegular.caretDown,
                    size: 18,
                    color: c.textSecondary,
                  ),
                ],
              ),
            ),
          ),
          if (expanded) ...[
            Divider(height: 1, color: c.lineSubtle),
            Padding(
              padding: const EdgeInsets.all(CustomerSpace.cardPad),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var i = 0; i < events.length; i++) ...[
                    if (i > 0) const SizedBox(height: CustomerSpace.s3),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                events[i].title,
                                style: CustomerTypeTokens.bodyMedium.copyWith(
                                  color: c.textPrimary,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              if (events[i].description.trim().isNotEmpty &&
                                  events[i].description != events[i].title)
                                Text(
                                  events[i].description,
                                  style: CustomerTypeTokens.caption.copyWith(
                                    color: c.textSecondary,
                                  ),
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(width: CustomerSpace.s2),
                        Text(
                          events[i].timestampLabel,
                          style: CustomerTypeTokens.caption.copyWith(
                            color: c.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
