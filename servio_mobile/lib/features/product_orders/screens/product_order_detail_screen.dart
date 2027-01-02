import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../controllers/product_order_controller.dart';
import '../models/product_order_enums.dart';
import '../models/product_order_models.dart';
import '../widgets/pod_gallery_card.dart';
import '../widgets/product_order_actions_section.dart';
import '../widgets/product_order_info_sections.dart';
import '../widgets/product_order_sticky_bar.dart';
import '../widgets/product_order_timeline_address_section.dart';
import '../widgets/shipment_manifest_timeline.dart';

/// Clean `05A` Product Order Detail screen (`L22`, `/orders/products/:orderId`).
///
/// Implements `prompt.md` §§4.4, 5.3, A01, A10, U18:
/// - Single current status & instruction header.
/// - One 4-phase `CustomerPhaseTimeline` (Dibayar -> Disiapkan -> Dikirim -> Diterima).
/// - No fake GPS or "Tahap X dari 8" numbering.
/// - Single store chat access (no repeated chat buttons).
class ProductOrderDetailScreen extends StatefulWidget {
  const ProductOrderDetailScreen({
    super.key,
    required this.orderId,
    this.productOrderController,
    this.afterSalesController,
  });

  final String orderId;
  final ProductOrderController? productOrderController;
  final AfterSalesController? afterSalesController;

  @override
  State<ProductOrderDetailScreen> createState() =>
      _ProductOrderDetailScreenState();
}

class _ProductOrderDetailScreenState extends State<ProductOrderDetailScreen>
    with
        WidgetsBindingObserver,
        ForegroundAutoRefreshMixin<ProductOrderDetailScreen> {
  ProductOrderController? _ownedController;
  bool _historyExpanded = false;

  ProductOrderController get _controller =>
      widget.productOrderController ??
      (_ownedController ??= ProductOrderController());

  @override
  Duration get autoRefreshInterval => const Duration(seconds: 8);

  @override
  bool get shouldAutoRefresh {
    if (!_controller.hasRemoteSupport) return false;
    final order = _controller.findOrderById(widget.orderId);
    if (order == null) return true;
    return order.canonicalStatus != CanonicalOrderStatus.completed &&
        order.canonicalStatus != CanonicalOrderStatus.cancelled;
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
      final afterSales =
          widget.afterSalesController ?? _controller.afterSalesController;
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

  bool _isUnpaidExpired(ProductOrderModel order) {
    if (!order.canonicalStatus.isUnpaid) return false;
    final deadline =
        order.paymentDeadline ?? order.createdAt.add(const Duration(hours: 6));
    return !deadline.isAfter(DateTime.now());
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final order = _controller.findOrderById(widget.orderId);
        if (order == null) {
          return FocusedPageScaffold(
            title: 'Detail Pesanan',
            body: EmptyStateView(
              icon: PhosphorIconsRegular.package,
              title: 'Pesanan tidak ditemukan',
              message:
                  'Data pesanan tidak ditemukan atau sudah tidak tersedia.',
              actionLabel: 'Kembali',
              onAction: () => Navigator.of(context).maybePop(),
            ),
          );
        }

        final checkout = _controller.findCheckoutById(order.checkoutGroupId);
        final resolvedAfterSales =
            widget.afterSalesController ?? _controller.afterSalesController;
        final expired = _isUnpaidExpired(order);
        final statusView = expired
            ? const CustomerStatusView(
                label: 'Batas bayar berakhir',
                kind: CustomerStatusKind.error,
                icon: PhosphorIconsRegular.clockCountdown,
                nextActor: 'Tidak ada',
                instruction: 'Batas waktu pembayaran telah berakhir.',
                isCancelledOrFailed: true,
              )
            : CustomerStatusMapper.canonicalProductStatus(
                order.canonicalStatus,
                isReviewed: order.isReviewed,
              );
        final showPodGallery =
            order.pod != null &&
            (order.canonicalStatus == CanonicalOrderStatus.delivered ||
                order.canonicalStatus == CanonicalOrderStatus.completed);
        final showAfterSalesCard = ProductOrderActionsSection.hasContent(
          order,
          afterSalesController: resolvedAfterSales,
        );

        return FocusedPageScaffold(
          title: 'Detail Pesanan',
          subtitle: order.orderNumber,
          bottomBar: ProductOrderStickyBar(
            controller: _controller,
            order: order,
            isUnpaidExpired: expired,
          ),
          body: ColoredBox(
            color: c.surfacePage,
            child: RefreshIndicator(
              onRefresh: _controller.hasRemoteSupport
                  ? () => _controller.syncOrderDetailRemote(widget.orderId)
                  : () async {},
              child: ListView(
                cacheExtent: 600,
                padding: const EdgeInsets.fromLTRB(
                  CustomerSpace.listMargin,
                  CustomerSpace.s3,
                  CustomerSpace.listMargin,
                  CustomerSpace.s8,
                ),
                children: [
                  _ProductStatusHeaderCard(
                    order: order,
                    statusView: statusView,
                    extraWidget:
                        ProductOrderStatusExtras.hasExtras(order, expired)
                        ? ProductOrderStatusExtras(
                            order: order,
                            isUnpaidExpired: expired,
                            onCountdownExpired: () {
                              if (mounted) setState(() {});
                            },
                          )
                        : null,
                  ),
                  const SizedBox(height: CustomerSpace.s3),
                  // One 4-phase adaptive timeline (Dibayar -> Disiapkan -> Dikirim -> Diterima)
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
                        CustomerPhaseTimeline(
                          phases: CustomerStatusMapper.productPhases,
                          activePhaseIndex: statusView.phaseIndex,
                          isCancelledOrFailed: statusView.isCancelledOrFailed,
                          terminalBranchLabel: statusView.label,
                          terminalBranchReason: order.refundStatus != null
                              ? 'Status pengembalian dana: ${CustomerFormatters.humanizeEventTitle(order.refundStatus)}'
                              : null,
                          isCompleted:
                              order.canonicalStatus ==
                              CanonicalOrderStatus.completed,
                        ),
                        if (order.shipmentId.isNotEmpty) ...[
                          const SizedBox(height: CustomerSpace.s2),
                          Align(
                            alignment: Alignment.centerLeft,
                            child: TextButton.icon(
                              onPressed: () => Navigator.of(context).pushNamed(
                                RouteNames.shipmentTracking(order.shipmentId),
                              ),
                              icon: const Icon(
                                PhosphorIconsRegular.truck,
                                size: 18,
                              ),
                              label: const Text('Riwayat pengiriman'),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (showPodGallery) ...[
                    const SizedBox(height: CustomerSpace.s3),
                    PodGalleryCard(pod: order.pod!),
                  ],
                  const SizedBox(height: CustomerSpace.s3),
                  ProductOrderItemsCard(order: order),
                  const SizedBox(height: CustomerSpace.s3),
                  ProductOrderFeeBreakdownCard(order: order),
                  if (order.checkpoints.isNotEmpty) ...[
                    const SizedBox(height: CustomerSpace.s3),
                    Container(
                      decoration: BoxDecoration(
                        color: c.surfaceDefault,
                        borderRadius: CustomerRadius.mdAll,
                        border: Border.all(color: c.lineSubtle),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          InkWell(
                            onTap: () => setState(
                              () => _historyExpanded = !_historyExpanded,
                            ),
                            borderRadius: CustomerRadius.mdAll,
                            child: Padding(
                              padding: const EdgeInsets.all(
                                CustomerSpace.cardPad,
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      'Riwayat pengiriman (${order.checkpoints.length})',
                                      style: CustomerTypeTokens.bodyMedium
                                          .copyWith(
                                            color: c.textPrimary,
                                            fontWeight: FontWeight.w600,
                                          ),
                                    ),
                                  ),
                                  Icon(
                                    _historyExpanded
                                        ? PhosphorIconsRegular.caretUp
                                        : PhosphorIconsRegular.caretDown,
                                    size: 18,
                                    color: c.textSecondary,
                                  ),
                                ],
                              ),
                            ),
                          ),
                          if (_historyExpanded) ...[
                            Divider(height: 1, color: c.lineSubtle),
                            Padding(
                              padding: const EdgeInsets.all(
                                CustomerSpace.cardPad,
                              ),
                              child: ShipmentManifestTimeline(
                                checkpoints: order.checkpoints,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                  if (showAfterSalesCard) ...[
                    const SizedBox(height: CustomerSpace.s3),
                    ProductOrderActionsSection(
                      controller: _controller,
                      order: order,
                      checkout: checkout,
                      afterSalesController: resolvedAfterSales,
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

class _ProductStatusHeaderCard extends StatelessWidget {
  const _ProductStatusHeaderCard({
    required this.order,
    required this.statusView,
    this.extraWidget,
  });

  final ProductOrderModel order;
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
          ProductOrderAddressSection(order: order),
        ],
      ),
    );
  }
}
