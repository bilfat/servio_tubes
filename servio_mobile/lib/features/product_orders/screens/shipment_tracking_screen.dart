import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/state/app_auto_refresh.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/product_order_controller.dart';
import '../models/product_order_enums.dart';
import '../widgets/pod_gallery_card.dart';
import '../widgets/shipment_courier_sections.dart';
import '../widgets/shipment_manifest_timeline.dart';

/// Focused Shipment Tracking screen (`CUST-20`, `/tracking/shipment/:shipmentId`).
class ShipmentTrackingScreen extends StatefulWidget {
  const ShipmentTrackingScreen({
    super.key,
    required this.shipmentId,
    this.productOrderController,
  });

  final String shipmentId;
  final ProductOrderController? productOrderController;

  @override
  State<ShipmentTrackingScreen> createState() => _ShipmentTrackingScreenState();
}

class _ShipmentTrackingScreenState extends State<ShipmentTrackingScreen>
    with
        WidgetsBindingObserver,
        ForegroundAutoRefreshMixin<ShipmentTrackingScreen> {
  ProductOrderController? _ownedController;

  ProductOrderController get _controller =>
      widget.productOrderController ??
      (_ownedController ??= ProductOrderController());

  @override
  Duration get autoRefreshInterval => const Duration(seconds: 8);

  @override
  bool get shouldAutoRefresh {
    if (!_controller.hasRemoteSupport) return false;
    final order = _controller.findOrderByShipmentId(widget.shipmentId);
    if (order == null) return true;
    return order.canonicalStatus != CanonicalOrderStatus.delivered &&
        order.canonicalStatus != CanonicalOrderStatus.completed &&
        order.canonicalStatus != CanonicalOrderStatus.cancelled;
  }

  @override
  Future<void> onAutoRefresh() async {
    final order = _controller.findOrderByShipmentId(widget.shipmentId);
    if (order != null) {
      await _controller.syncOrderDetailRemote(order.id);
    } else {
      await _controller.syncOrdersFromRemote();
    }
  }

  @override
  void initState() {
    super.initState();
    startForegroundAutoRefresh();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_controller.hasRemoteSupport) return;
      final order = _controller.findOrderByShipmentId(widget.shipmentId);
      if (order != null) {
        unawaited(_controller.syncOrderDetailRemote(order.id));
      } else {
        unawaited(_controller.syncOrdersFromRemote());
      }
    });
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    _ownedController?.dispose();
    super.dispose();
  }

  StatusBadgeTone _resolveTone(CanonicalOrderStatus status) => switch (status) {
    CanonicalOrderStatus.created ||
    CanonicalOrderStatus.paymentPending => StatusBadgeTone.warning,
    CanonicalOrderStatus.confirmed ||
    CanonicalOrderStatus.processing ||
    CanonicalOrderStatus.packed => StatusBadgeTone.primary,
    CanonicalOrderStatus.delivering => StatusBadgeTone.info,
    CanonicalOrderStatus.delivered ||
    CanonicalOrderStatus.completed => StatusBadgeTone.success,
    CanonicalOrderStatus.cancelled => StatusBadgeTone.error,
  };

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final order = _controller.findOrderByShipmentId(widget.shipmentId);
        if (order == null) {
          return FocusedPageScaffold(
            title: 'Tracking Pengiriman',
            body: EmptyStateView(
              icon: PhosphorIconsRegular.truck,
              title: 'Pengiriman Tidak Ditemukan',
              message:
                  'Data pengiriman "${widget.shipmentId}" tidak ditemukan atau belum tersedia.',
              actionLabel: 'Kembali',
              onAction: () => Navigator.of(context).maybePop(),
            ),
          );
        }

        return FocusedPageScaffold(
          title: 'Tracking Pengiriman',
          subtitle: '${order.orderNumber} · ${order.merchantName}',
          body: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.lg,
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
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                PhosphorIconsFill.truck,
                                size: 22,
                                color: colors.info,
                              ),
                              const SizedBox(width: AppSpacing.sm),
                              Flexible(
                                child: Text(
                                  order.courier.label,
                                  style: textTheme.h3.copyWith(
                                    color: colors.textPrimary,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          StatusBadge(
                            label: order.canonicalStatus.labelId,
                            tone: _resolveTone(order.canonicalStatus),
                            compact: true,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      '${order.courier.etaLabel} · Jarak ${order.distanceKm.toStringAsFixed(1)} km',
                      style: AppTypography.tabularStyle(
                        textTheme.caption.copyWith(color: colors.textSecondary),
                      ),
                    ),
                    if (order.courierDriverName != null &&
                        order.courierDriverName!.trim().isNotEmpty) ...[
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        order.courierDriverPhone != null &&
                                order.courierDriverPhone!.trim().isNotEmpty
                            ? 'Kurir: ${order.courierDriverName} (${order.courierDriverPhone})'
                            : 'Kurir: ${order.courierDriverName}',
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                        ),
                      ),
                    ],
                    if (order.deliveryNotes != null &&
                        order.deliveryNotes!.trim().isNotEmpty) ...[
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        'Catatan Pengiriman: ${order.deliveryNotes!.trim()}',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ],
                    if (order.trackingCode.trim().isNotEmpty &&
                        order.trackingCode.trim() != '-') ...[
                      Divider(height: AppSpacing.lg, color: colors.border),
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  order.courier == DeliveryCourierOption.gosend
                                      ? 'No. Referensi / Booking GoSend'
                                      : 'Nomor Resi Pengiriman',
                                  style: textTheme.caption.copyWith(
                                    color: colors.textSecondary,
                                  ),
                                ),
                                Text(
                                  order.trackingCode,
                                  style: AppTypography.tabularStyle(
                                    textTheme.h3.copyWith(
                                      color: colors.primaryBright,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () async {
                              AppMotion.selectionHaptic();
                              await Clipboard.setData(
                                ClipboardData(text: order.trackingCode),
                              );
                              if (!context.mounted) return;
                              FloatingToast.show(
                                context,
                                message:
                                    'Nomor resi ${order.trackingCode} disalin',
                                type: ToastType.success,
                              );
                            },
                            constraints: const BoxConstraints(
                              minWidth: 48,
                              minHeight: 48,
                            ),
                            tooltip: 'Salin Nomor Resi',
                            icon: Icon(
                              PhosphorIconsRegular.copy,
                              size: 20,
                              color: colors.primaryBright,
                            ),
                          ),
                        ],
                      ),
                    ] else
                      Divider(height: AppSpacing.lg, color: colors.border),
                    const SizedBox(height: AppSpacing.sm),
                    ShipmentCourierSections(order: order),
                  ],
                ),
              ),
              if (order.failedAttempts.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                DeliveryAttemptsCard(attempts: order.failedAttempts),
              ],
              if (order.pod != null) ...[
                const SizedBox(height: AppSpacing.md),
                PodGalleryCard(
                  pod: order.pod!,
                  title: 'Bukti Penerimaan (POD)',
                ),
              ],
              const SizedBox(height: AppSpacing.md),
              ShipmentManifestTimeline(checkpoints: order.checkpoints),
              if (_controller.hasRemoteSupport) ...[
                const SizedBox(height: AppSpacing.lg),
                ServioButton.primary(
                  label: 'Perbarui Status Pengiriman',
                  icon: PhosphorIconsRegular.arrowsClockwise,
                  onPressed: () async {
                    AppMotion.mediumHaptic();
                    final refreshed = await _controller.syncOrderDetailRemote(
                      order.id,
                    );
                    if (!context.mounted || refreshed == null) return;
                    FloatingToast.show(
                      context,
                      message:
                          'Status pengiriman: ${refreshed.canonicalStatus.labelId}',
                      type: ToastType.info,
                    );
                  },
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}
