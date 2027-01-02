import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:latlong2/latlong.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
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
import '../../../shared/widgets/servio_route_map_card.dart';
import '../../../shared/widgets/servio_split_tracking_shell.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/service_order_controller.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';
import '../widgets/service_timeline_card.dart';
import '../widgets/tracking_status_sections.dart';

/// Focused Live Tracking & Timeline Pelacakan Teknisi screen (`CUST-14`, `/tracking/service/:orderId`).
///
/// Displays live OSM + OSRM route map, 15s backend telemetry polling, delay banner,
/// journey stage progression, worker info, and chronological timeline.
class LiveServiceTrackingScreen extends StatefulWidget {
  const LiveServiceTrackingScreen({
    super.key,
    required this.orderId,
    this.serviceOrderController,
  });

  final String orderId;
  final ServiceOrderController? serviceOrderController;

  @override
  State<LiveServiceTrackingScreen> createState() =>
      _LiveServiceTrackingScreenState();
}

class _LiveServiceTrackingScreenState extends State<LiveServiceTrackingScreen> {
  static const Duration _pollingInterval = Duration(seconds: 5);

  ServiceOrderController? _ownedController;
  Timer? _autoRefreshTimer;
  bool _autoRefreshEnabled = false;

  ServiceOrderController get _controller =>
      widget.serviceOrderController ??
      (_ownedController ??= ServiceOrderController());

  bool _isTrackableOrder(ServiceOrderModel? order) {
    if (order == null || order.subStatus.isTerminal || !order.trackingActive) {
      return false;
    }
    return order.subStatus == ServiceOrderSubStatus.workerOtw ||
        order.subStatus == ServiceOrderSubStatus.workerArrived;
  }

  @override
  void initState() {
    super.initState();
    final initial = _controller.findOrderById(widget.orderId);
    if (_isTrackableOrder(initial)) {
      _autoRefreshEnabled = true;
      _startPollingTimer();
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (_controller.hasRemoteSupport) {
        unawaited(_syncRemoteInitial());
      }
    });
  }

  Future<void> _syncRemoteInitial() async {
    await _controller.syncOrderTimelineRemote(widget.orderId);
    await _controller.syncOrderTrackingRemote(widget.orderId);
    if (!mounted) return;
    final latest = _controller.findOrderById(widget.orderId);
    if (_isTrackableOrder(latest)) {
      if (!_autoRefreshEnabled || _autoRefreshTimer == null) {
        setState(() => _autoRefreshEnabled = true);
        _startPollingTimer();
      }
    } else {
      _stopPollingTimer();
      if (_autoRefreshEnabled) {
        setState(() => _autoRefreshEnabled = false);
      }
    }
  }

  void _startPollingTimer() {
    _autoRefreshTimer?.cancel();
    _autoRefreshTimer = Timer.periodic(_pollingInterval, (_) {
      unawaited(_onPollTick());
    });
  }

  void _stopPollingTimer() {
    _autoRefreshTimer?.cancel();
    _autoRefreshTimer = null;
  }

  Future<void> _onPollTick() async {
    if (!mounted) return;
    final current = _controller.findOrderById(widget.orderId);
    if (!_isTrackableOrder(current)) {
      _stopPollingTimer();
      if (_autoRefreshEnabled && mounted) {
        setState(() => _autoRefreshEnabled = false);
      }
      return;
    }

    if (_controller.hasRemoteSupport) {
      await _controller.syncOrderTrackingRemote(widget.orderId);
      if (!mounted) return;
      final latest = _controller.findOrderById(widget.orderId);
      if (!_isTrackableOrder(latest)) {
        _stopPollingTimer();
        if (_autoRefreshEnabled) {
          setState(() => _autoRefreshEnabled = false);
        }
      }
    } else {
      _controller.refreshTrackingTelemetry(widget.orderId);
    }
  }

  @override
  void dispose() {
    _stopPollingTimer();
    _ownedController?.dispose();
    super.dispose();
  }

  void _toggleAutoRefresh(bool enabled) {
    AppMotion.selectionHaptic();
    _stopPollingTimer();
    setState(() => _autoRefreshEnabled = enabled);
    if (enabled) {
      _startPollingTimer();
    }
  }

  Future<void> _manualRefresh() async {
    AppMotion.lightHaptic();
    ServiceOrderModel? updated;
    if (_controller.hasRemoteSupport) {
      await _controller.syncOrderTimelineRemote(widget.orderId);
      await _controller.syncOrderTrackingRemote(widget.orderId);
      updated = _controller.findOrderById(widget.orderId);
    } else {
      updated = _controller.refreshTrackingTelemetry(widget.orderId);
    }
    if (!mounted || updated == null) return;
    FloatingToast.show(
      context,
      message:
          'Status pelacakan diperbarui (${updated.trackingLastUpdatedLabel}) · ${updated.trackingStatus.labelId}',
      type: ToastType.info,
    );
  }

  Future<void> _copyTrackingLink(ServiceOrderModel order) async {
    AppMotion.lightHaptic();
    final url = 'https://servio.id${RouteNames.trackingService(order.id)}';
    await Clipboard.setData(ClipboardData(text: url));
    if (!mounted) return;
    FloatingToast.show(
      context,
      message: 'Tautan pelacakan disalin.',
      type: ToastType.info,
    );
  }

  void _openChat(ServiceOrderModel order) {
    AppMotion.lightHaptic();
    final hasWorker = order.workerId?.trim().isNotEmpty ?? false;
    final targetLabel = order.workerName ?? order.providerName;
    Navigator.of(context).pushNamed(
      RouteNames.chatWith(
        orderId: order.id,
        target: targetLabel,
        partnerId: hasWorker ? order.workerId : order.providerId,
        partnerName: targetLabel,
        partnerRole: hasWorker ? 'technician' : 'provider',
        organizationId: order.providerId,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final order = _controller.findOrderById(widget.orderId);
        if (order == null) {
          return FocusedPageScaffold(
            title: 'Status Perjalanan Teknisi',
            subtitle: widget.orderId,
            body: EmptyStateView(
              title: 'Pesanan Tidak Ditemukan',
              message:
                  'Data pelacakan untuk pesanan "${widget.orderId}" tidak tersedia.',
              icon: PhosphorIconsRegular.path,
              actionLabel: 'Kembali',
              onAction: () => Navigator.of(context).maybePop(),
            ),
          );
        }

        final isInactive =
            !order.trackingActive ||
            order.trackingStatus == TrackingStatus.inactive ||
            order.subStatus.isTerminal;
        final routeCoords = _resolveTrackingRouteCoords(order);

        if (!isInactive) {
          final trackingTone = switch (order.trackingStatus) {
            TrackingStatus.arrived => StatusBadgeTone.success,
            TrackingStatus.nearby => StatusBadgeTone.info,
            TrackingStatus.departed => StatusBadgeTone.primary,
            TrackingStatus.inactive => StatusBadgeTone.neutral,
          };
          final isArrived = order.trackingStatus == TrackingStatus.arrived;
          final isNearby = order.trackingStatus == TrackingStatus.nearby;

          return ServioSplitTrackingShell(
            headerTitle: 'Location Tracking',
            orderNumber: order.orderNumber,
            statusLabel: order.trackingStatus.labelId,
            statusTone: trackingTone,
            onBack: () => Navigator.of(context).maybePop(),
            headerActions: [
              Tooltip(
                message: 'Refresh',
                child: Material(
                  color: colors.surfaceCard,
                  shape: CircleBorder(side: BorderSide(color: colors.border)),
                  elevation: 2,
                  shadowColor: const Color(0xFF0F4C81).withValues(alpha: 0.10),
                  child: InkWell(
                    key: const Key('tracking_refresh_button'),
                    onTap: _manualRefresh,
                    customBorder: const CircleBorder(),
                    child: SizedBox(
                      width: 44,
                      height: 44,
                      child: Icon(
                        PhosphorIconsRegular.arrowsClockwise,
                        size: 19,
                        color: colors.primaryBright,
                      ),
                    ),
                  ),
                ),
              ),
            ],
            topBanner: routeCoords.isWaitingGps ? const _WaitingGpsBanner() : null,
            mapView: ServioRouteMapCard(
              fullBleed: true,
              overlayBottomInset: 48,
              origin: routeCoords.origin,
              destination: routeCoords.destination,
              trackingStatus: order.trackingStatus,
              originLabel: order.providerName,
              destinationLabel: order.fullFormattedAddress,
              workerName: order.workerName,
              originPinTag:
                  (order.workerName?.trim().isNotEmpty ?? false)
                      ? order.workerName!.trim()
                      : 'Teknisi',
              destinationPinTag: 'Titik Saya',
              highlightDestinationAsMe: true,
              lastUpdatedLabel: order.trackingLastUpdatedLabel,
              isTelemetryStale: order.isTelemetryStale,
              backendEtaMinutes: order.trackingEtaMinutes,
              backendDistanceKm: order.trackingDistanceKm,
            ),
            steps: <ServioSplitStepItem>[
              const ServioSplitStepItem(label: 'Dikonfirmasi', completed: true),
              ServioSplitStepItem(
                label: 'Menuju Lokasi',
                completed: isNearby || isArrived,
                active: !isNearby && !isArrived,
              ),
              ServioSplitStepItem(
                label: 'Dekat Lokasi',
                completed: isArrived,
                active: isNearby,
              ),
              ServioSplitStepItem(label: 'Tiba', completed: isArrived),
            ],
            originTitle: 'Teknisi Berangkat',
            originSubtitle: order.workerName ?? order.providerName,
            destinationTitle: 'Titik Saya (Lokasi Layanan)',
            destinationSubtitle: order.fullFormattedAddress,
            metaLeftLabel: 'Estimasi & Jarak',
            metaLeftValue: isArrived
                ? 'Sudah Tiba'
                : '${order.trackingEtaMinutes} menit · ${order.trackingDistanceKm.toStringAsFixed(1)} km',
            metaRightLabel: 'Pembaruan Live',
            metaRightValue: 'Update: ${order.trackingLastUpdatedLabel}',
            metaRightKey: const Key('tracking_last_updated_pill'),
            partnerName: order.workerName ?? order.providerName,
            partnerRoleLabel: 'Teknisi Resmi · ${order.providerName}',
            onChatPartner: () => _openChat(order),
            bottomSheetChildren: [
              if (order.delayMinutes != null && order.delayMinutes! > 0) ...[
                _TrackingDelayBanner(
                  delayMinutes: order.delayMinutes!,
                  delayReason: order.delayReason,
                ),
                const SizedBox(height: AppSpacing.md),
              ],
              _TrackingAutoRefreshRow(
                autoRefreshEnabled: _autoRefreshEnabled,
                onToggleAutoRefresh: _toggleAutoRefresh,
                textTheme: textTheme,
              ),
              const SizedBox(height: AppSpacing.md),
              TrackingStageProgressionCard(status: order.trackingStatus),
              const SizedBox(height: AppSpacing.md),
              TrackingWorkerSummaryCard(order: order),
              const SizedBox(height: AppSpacing.md),
              ServiceTimelineCard(order: order),
              const SizedBox(height: AppSpacing.lg),
              Row(
                children: [
                  Expanded(
                    child: ServioButton.outline(
                      label: 'Salin Link Tracking',
                      icon: PhosphorIconsRegular.copy,
                      onPressed: () => _copyTrackingLink(order),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: ServioButton.secondary(
                      label: 'Chat Teknisi',
                      icon: PhosphorIconsRegular.chatCircleText,
                      onPressed: () => _openChat(order),
                    ),
                  ),
                ],
              ),
            ],
          );
        }

        return FocusedPageScaffold(
          title: 'Status Perjalanan Teknisi',
          subtitle: '${order.orderNumber} · ${order.serviceTitle}',
          actions: [
            IconButton(
              key: const Key('tracking_refresh_button'),
              onPressed: _manualRefresh,
              constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
              tooltip: 'Refresh',
              icon: Icon(
                PhosphorIconsRegular.arrowsClockwise,
                size: 20,
                color: colors.primaryBright,
              ),
            ),
          ],
          body: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.md,
              AppSpacing.lg,
              AppSpacing.xxl,
            ),
            children: [
              _TrackingStatusHeaderCard(
                order: order,
                autoRefreshEnabled: _autoRefreshEnabled,
                onToggleAutoRefresh: _toggleAutoRefresh,
                textTheme: textTheme,
              ),
              const SizedBox(height: AppSpacing.md),
              if (order.delayMinutes != null && order.delayMinutes! > 0) ...[
                _TrackingDelayBanner(
                  delayMinutes: order.delayMinutes!,
                  delayReason: order.delayReason,
                ),
                const SizedBox(height: AppSpacing.md),
              ],
              InactiveTelemetryBanner(order: order),
              const SizedBox(height: AppSpacing.md),
              TrackingStageProgressionCard(status: order.trackingStatus),
              const SizedBox(height: AppSpacing.md),
              TrackingWorkerSummaryCard(order: order),
              const SizedBox(height: AppSpacing.md),
              ServiceTimelineCard(order: order),
              const SizedBox(height: AppSpacing.lg),
              Row(
                children: [
                  Expanded(
                    child: ServioButton.outline(
                      label: 'Salin Link Tracking',
                      icon: PhosphorIconsRegular.copy,
                      onPressed: () => _copyTrackingLink(order),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: ServioButton.secondary(
                      label: 'Chat Teknisi',
                      icon: PhosphorIconsRegular.chatCircleText,
                      onPressed: () => _openChat(order),
                    ),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }
}

({LatLng origin, LatLng destination, bool isWaitingGps})
_resolveTrackingRouteCoords(ServiceOrderModel order) {
  final isWaitingGps = order.trackingLat == 0 && order.trackingLng == 0;
  final destLat =
      order.destinationLat ??
      (order.trackingLat != 0 ? order.trackingLat - 0.0135 : -6.2750);
  final destLng =
      order.destinationLng ??
      (order.trackingLng != 0 ? order.trackingLng + 0.0144 : 106.8250);
  var origLat = order.trackingLat != 0 ? order.trackingLat : -6.2615;
  var origLng = order.trackingLng != 0 ? order.trackingLng : 106.8106;
  if ((origLat - destLat).abs() < 0.0001 &&
      (origLng - destLng).abs() < 0.0001) {
    origLat = destLat - 0.012;
    origLng = destLng - 0.012;
  }
  return (
    origin: LatLng(origLat, origLng),
    destination: LatLng(destLat, destLng),
    isWaitingGps: isWaitingGps,
  );
}

class _WaitingGpsBanner extends StatelessWidget {
  const _WaitingGpsBanner();

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    return Container(
      key: const Key('tracking_waiting_gps_banner'),
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.sm,
      ),
      decoration: BoxDecoration(
        color: colors.skyLight,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: colors.primaryBright.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Icon(
            PhosphorIconsRegular.crosshair,
            size: 18,
            color: colors.primaryBright,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              'Menunggu koordinat GPS teknisi untuk pelacakan live.',
              style: textTheme.caption.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TrackingAutoRefreshRow extends StatelessWidget {
  const _TrackingAutoRefreshRow({
    required this.autoRefreshEnabled,
    required this.onToggleAutoRefresh,
    required this.textTheme,
  });

  final bool autoRefreshEnabled;
  final ValueChanged<bool> onToggleAutoRefresh;
  final TextTheme textTheme;

  @override
  Widget build(BuildContext context) {
    final c = context.servioColors;
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: c.surfaceSoft,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          Icon(
            PhosphorIconsRegular.timer,
            size: 18,
            color: c.primaryBright,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Perbarui Otomatis',
                  style: textTheme.bodySecondary.copyWith(
                    color: c.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  autoRefreshEnabled
                      ? 'Aktif · sinkronisasi live tiap 10 detik'
                      : 'Nonaktif · tekan Refresh untuk cek posisi terbaru',
                  style: textTheme.caption.copyWith(color: c.textSecondary),
                ),
              ],
            ),
          ),
          Switch.adaptive(
            key: const Key('tracking_auto_refresh_toggle'),
            value: autoRefreshEnabled,
            onChanged: onToggleAutoRefresh,
          ),
        ],
      ),
    );
  }
}

class _TrackingStatusHeaderCard extends StatelessWidget {
  const _TrackingStatusHeaderCard({
    required this.order,
    required this.autoRefreshEnabled,
    required this.onToggleAutoRefresh,
    required this.textTheme,
  });

  final ServiceOrderModel order;
  final bool autoRefreshEnabled;
  final ValueChanged<bool> onToggleAutoRefresh;
  final TextTheme textTheme;

  StatusBadgeTone _statusTone(TrackingStatus status) => switch (status) {
    TrackingStatus.arrived => StatusBadgeTone.success,
    TrackingStatus.nearby => StatusBadgeTone.info,
    TrackingStatus.departed => StatusBadgeTone.primary,
    TrackingStatus.inactive => StatusBadgeTone.neutral,
  };

  @override
  Widget build(BuildContext context) {
    final c = context.servioColors;
    return GlassContainer(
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
                  label: order.trackingStatus.labelId,
                  tone: _statusTone(order.trackingStatus),
                  icon: PhosphorIconsFill.truck,
                  compact: true,
                ),
                StatusBadge(
                  key: const Key('tracking_last_updated_pill'),
                  label: 'Update: ${order.trackingLastUpdatedLabel}',
                  tone: StatusBadgeTone.neutral,
                  icon: PhosphorIconsRegular.clock,
                  compact: true,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            order.trackingStatus == TrackingStatus.inactive
                ? 'Menunggu status perjalanan teknisi dari penyedia jasa'
                : order.trackingStatus == TrackingStatus.arrived
                ? 'Teknisi telah tiba di lokasi layanan'
                : 'Estimasi tiba ~${order.trackingEtaMinutes} menit · tujuan ${order.cityLabel}',
            style: AppTypography.tabularStyle(
              textTheme.bodySecondary.copyWith(
                color: c.textPrimary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Alamat layanan: ${order.fullFormattedAddress}',
            style: textTheme.caption.copyWith(color: c.textSecondary),
          ),
          Divider(height: AppSpacing.lg, color: c.border),
          Row(
            children: [
              Icon(
                PhosphorIconsRegular.timer,
                size: 18,
                color: c.primaryBright,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Perbarui Otomatis',
                      style: textTheme.bodySecondary.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      autoRefreshEnabled
                          ? 'Aktif · memperbarui status secara berkala'
                          : 'Nonaktif · tekan Perbarui untuk cek status terbaru',
                      style: textTheme.caption.copyWith(color: c.textSecondary),
                    ),
                  ],
                ),
              ),
              Switch.adaptive(
                key: const Key('tracking_auto_refresh_toggle'),
                value: autoRefreshEnabled,
                onChanged: onToggleAutoRefresh,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TrackingDelayBanner extends StatelessWidget {
  const _TrackingDelayBanner({
    required this.delayMinutes,
    this.delayReason,
  });

  final int delayMinutes;
  final String? delayReason;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final reasonText = delayReason?.trim().isNotEmpty == true
        ? delayReason!.trim()
        : 'Kendala perjalanan';

    return Container(
      key: const Key('tracking_delay_banner'),
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.warningSubtle,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.warning.withValues(alpha: 0.45)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            PhosphorIconsFill.clockCountdown,
            size: 20,
            color: colors.warning,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              'Teknisi terlambat +$delayMinutes menit — Alasan: $reasonText',
              style: textTheme.bodySecondary.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
