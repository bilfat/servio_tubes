import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_motion.dart';
import '../../core/theme/app_radius.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/app_typography.dart';
import '../../features/service_orders/models/service_order_enums.dart';
import '../services/osrm_route_service.dart';
import 'floating_toast.dart';
import 'glass_container.dart';
import 'servio_button.dart';
import 'status_badge.dart';

/// Interactive OpenStreetMap + OSRM route card with Google Maps external navigation handoff.
class ServioRouteMapCard extends StatefulWidget {
  const ServioRouteMapCard({
    super.key,
    required this.origin,
    required this.destination,
    required this.trackingStatus,
    required this.originLabel,
    required this.destinationLabel,
    this.workerName,
    this.originPinTag,
    this.destinationPinTag,
    this.highlightDestinationAsMe = false,
    this.lastUpdatedLabel = 'Baru saja',
    this.isTelemetryStale = false,
    this.backendEtaMinutes,
    this.backendDistanceKm,
    this.compact = false,
    this.fullBleed = false,
    this.overlayBottomInset = 12,
    this.mapHeight = 220,
    this.routeFetcher,
    this.tileProvider,
    this.urlLauncher,
  });

  /// Optional test override for map tiles so widget tests run with zero HTTP calls.
  @visibleForTesting
  static TileProvider? debugTileProvider;

  /// Optional test override for OSRM route fetching.
  @visibleForTesting
  static Future<OsrmRouteResult> Function(LatLng, LatLng)? debugRouteFetcher;

  final LatLng origin;
  final LatLng destination;
  final TrackingStatus trackingStatus;
  final String originLabel;
  final String destinationLabel;
  final String? workerName;
  final String? originPinTag;
  final String? destinationPinTag;
  final bool highlightDestinationAsMe;
  final String lastUpdatedLabel;
  final bool isTelemetryStale;
  final int? backendEtaMinutes;
  final double? backendDistanceKm;
  final bool compact;
  final bool fullBleed;
  final double overlayBottomInset;
  final double mapHeight;
  final Future<OsrmRouteResult> Function(LatLng, LatLng)? routeFetcher;
  final TileProvider? tileProvider;
  final Future<bool> Function(Uri)? urlLauncher;

  @override
  State<ServioRouteMapCard> createState() => _ServioRouteMapCardState();
}

class _ServioRouteMapCardState extends State<ServioRouteMapCard> {
  final MapController _mapController = MapController();
  late OsrmRouteResult _route;
  late LatLng _previousOrigin;
  int _originMoveRevision = 0;
  bool _isLoadingRoute = true;
  LatLngBounds? _lastFittedBounds;

  @override
  void initState() {
    super.initState();
    _previousOrigin = widget.origin;
    _route = OsrmRouteService.fallbackRoute(
      origin: widget.origin,
      destination: widget.destination,
    );
    _lastFittedBounds = _computeSafeBounds();
    unawaited(_loadRoute());
  }

  @override
  void didUpdateWidget(covariant ServioRouteMapCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    final originMoved = _coordsChanged(oldWidget.origin, widget.origin);
    final destMoved = _coordsChanged(oldWidget.destination, widget.destination);
    if (originMoved) {
      _previousOrigin = oldWidget.origin;
      _originMoveRevision++;
    }
    if (originMoved ||
        destMoved ||
        oldWidget.routeFetcher != widget.routeFetcher) {
      _scheduleCameraFit();
      unawaited(_loadRoute());
    }
  }

  @override
  void dispose() {
    _mapController.dispose();
    super.dispose();
  }

  bool _coordsChanged(LatLng a, LatLng b) {
    return (a.latitude - b.latitude).abs() > 1e-5 ||
        (a.longitude - b.longitude).abs() > 1e-5;
  }

  Future<void> _loadRoute() async {
    final origin = widget.origin;
    final destination = widget.destination;
    final fetcher =
        widget.routeFetcher ??
        ServioRouteMapCard.debugRouteFetcher ??
        OsrmRouteService.fetchRoute;

    if (mounted) {
      setState(() => _isLoadingRoute = true);
    }

    OsrmRouteResult result;
    try {
      result = await fetcher(origin, destination);
    } catch (_) {
      result = OsrmRouteService.fallbackRoute(
        origin: origin,
        destination: destination,
      );
    }

    if (!mounted) return;
    if (_coordsChanged(widget.origin, origin) ||
        _coordsChanged(widget.destination, destination)) {
      return;
    }

    setState(() {
      _route = result;
      _isLoadingRoute = false;
    });
    _scheduleCameraFit();
  }

  void _scheduleCameraFit() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _fitCameraToRoute();
    });
  }

  void _fitCameraToRoute() {
    if (!mounted) return;
    final bounds = _computeSafeBounds();
    if (_lastFittedBounds != null &&
        !_coordsChanged(_lastFittedBounds!.southWest, bounds.southWest) &&
        !_coordsChanged(_lastFittedBounds!.northEast, bounds.northEast)) {
      return;
    }
    try {
      _mapController.fitCamera(
        CameraFit.bounds(
          bounds: bounds,
          padding: const EdgeInsets.all(36),
          maxZoom: 16.0,
        ),
      );
      _lastFittedBounds = bounds;
    } catch (_) {
      // Ignore if FlutterMap has not completed its initial layout pass.
    }
  }

  StatusBadgeTone _statusTone(TrackingStatus status) => switch (status) {
    TrackingStatus.departed => StatusBadgeTone.primary,
    TrackingStatus.nearby => StatusBadgeTone.warning,
    TrackingStatus.arrived => StatusBadgeTone.success,
    TrackingStatus.inactive => StatusBadgeTone.neutral,
  };

  LatLngBounds _computeSafeBounds() {
    final points = <LatLng>[widget.origin, widget.destination, ..._route.points];
    var minLat = points.first.latitude;
    var maxLat = points.first.latitude;
    var minLng = points.first.longitude;
    var maxLng = points.first.longitude;

    for (final p in points) {
      minLat = math.min(minLat, p.latitude);
      maxLat = math.max(maxLat, p.latitude);
      minLng = math.min(minLng, p.longitude);
      maxLng = math.max(maxLng, p.longitude);
    }

    const minSpan = 0.006;
    if ((maxLat - minLat) < minSpan) {
      final center = (minLat + maxLat) / 2;
      minLat = center - minSpan / 2;
      maxLat = center + minSpan / 2;
    }
    if ((maxLng - minLng) < minSpan) {
      final center = (minLng + maxLng) / 2;
      minLng = center - minSpan / 2;
      maxLng = center + minSpan / 2;
    }

    return LatLngBounds(LatLng(minLat, minLng), LatLng(maxLat, maxLng));
  }

  Future<void> _openGoogleMaps() async {
    AppMotion.lightHaptic();
    final dest = widget.destination;
    final uri = Uri.parse(
      'https://www.google.com/maps/dir/?api=1&destination=${dest.latitude},${dest.longitude}&travelmode=driving',
    );
    var launched = false;
    try {
      final launcher =
          widget.urlLauncher ??
          (Uri u) => launchUrl(u, mode: LaunchMode.externalApplication);
      launched = await launcher(uri);
    } catch (_) {
      launched = false;
    }
    if (!mounted || launched) return;
    FloatingToast.show(
      context,
      message: 'Tidak dapat membuka aplikasi Google Maps di perangkat ini.',
      type: ToastType.warning,
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final effectiveHeight = widget.compact
        ? math.min(widget.mapHeight, 188.0)
        : widget.mapHeight;

    final useBackendDistance =
        widget.backendDistanceKm != null &&
        (widget.backendDistanceKm! > 0 ||
            widget.trackingStatus == TrackingStatus.arrived);
    final useBackendEta =
        widget.backendEtaMinutes != null &&
        (widget.backendEtaMinutes! > 0 ||
            widget.trackingStatus == TrackingStatus.arrived);

    final displayDistanceKm = useBackendDistance
        ? widget.backendDistanceKm!
        : _route.distanceKm;
    final displayEtaMinutes = useBackendEta
        ? widget.backendEtaMinutes!
        : _route.durationMinutes;

    final tileProvider =
        widget.tileProvider ?? ServioRouteMapCard.debugTileProvider;

    Widget buildInteractiveMap({required bool interactiveDrag}) {
      return Stack(
        fit: StackFit.expand,
        children: [
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCameraFit: CameraFit.bounds(
                bounds: _computeSafeBounds(),
                padding: EdgeInsets.fromLTRB(
                  42,
                  56,
                  42,
                  widget.fullBleed ? 48 + widget.overlayBottomInset : 36,
                ),
                maxZoom: 16.0,
              ),
              interactionOptions: InteractionOptions(
                flags: interactiveDrag
                    ? (InteractiveFlag.all & ~InteractiveFlag.rotate)
                    : (InteractiveFlag.pinchZoom | InteractiveFlag.doubleTapZoom),
              ),
            ),
            children: [
              TileLayer(
                urlTemplate:
                    'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
                subdomains: const ['a', 'b', 'c'],
                fallbackUrl:
                    'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
                userAgentPackageName: kIsWeb ? 'unknown' : 'id.servio.mobile',
                tileProvider: tileProvider,
              ),
              PolylineLayer(
                polylines: <Polyline>[
                  Polyline(
                    points: _route.points,
                    strokeWidth: 4.0,
                    color: const Color(0xFF1E293B),
                    borderStrokeWidth: 2.0,
                    borderColor: ServioColorTokens.onPrimary,
                  ),
                ],
              ),
              TweenAnimationBuilder<double>(
                key: ValueKey('origin_anim_$_originMoveRevision'),
                tween: Tween<double>(begin: 0.0, end: 1.0),
                duration: const Duration(milliseconds: 650),
                curve: Curves.easeOutCubic,
                builder: (context, t, _) {
                  final animLat =
                      _previousOrigin.latitude +
                      (widget.origin.latitude - _previousOrigin.latitude) * t;
                  final animLng =
                      _previousOrigin.longitude +
                      (widget.origin.longitude - _previousOrigin.longitude) * t;
                  final originTag = (widget.originPinTag?.trim().isNotEmpty ??
                          false)
                      ? widget.originPinTag!.trim()
                      : ((widget.workerName?.trim().isNotEmpty ?? false)
                            ? widget.workerName!.trim()
                            : 'Teknisi');
                  final destTag = (widget.destinationPinTag?.trim().isNotEmpty ??
                          false)
                      ? widget.destinationPinTag!.trim()
                      : (widget.highlightDestinationAsMe
                            ? 'Titik Saya'
                            : 'Pelanggan');
                  return MarkerLayer(
                    markers: <Marker>[
                      Marker(
                        point: LatLng(animLat, animLng),
                        width: 112,
                        height: 76,
                        child: _TaggedMapPin(
                          tag: originTag,
                          tagBackground: const Color(0xFF0F172A),
                          tagForeground: Colors.white,
                          pin: const _MapPinMarker(
                            icon: PhosphorIconsFill.navigationArrow,
                            fillColor: Color(0xFF0F172A),
                            borderColor: Colors.white,
                            haloColor: Color(0x330F172A),
                          ),
                        ),
                      ),
                      Marker(
                        point: widget.destination,
                        width: 112,
                        height: 76,
                        child: _TaggedMapPin(
                          tag: destTag,
                          tagBackground: widget.highlightDestinationAsMe
                              ? const Color(0xFF0F4C81)
                              : const Color(0xFFEA580C),
                          tagForeground: Colors.white,
                          pin: widget.highlightDestinationAsMe
                              ? const _CustomerMeMarker()
                              : const _DestinationRingMarker(),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ],
          ),
          if (_isLoadingRoute)
            Positioned(
              top: widget.fullBleed ? 98 : AppSpacing.xs,
              right: AppSpacing.xs,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.sm,
                  vertical: AppSpacing.xs,
                ),
                decoration: BoxDecoration(
                  color: colors.surfaceCard.withValues(alpha: 0.94),
                  borderRadius: AppRadius.pillAll,
                  border: Border.all(color: colors.border),
                ),
                child: Text(
                  'Memuat rute...',
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ),
            ),
        ],
      );
    }

    if (widget.fullBleed) {
      return Stack(
        fit: StackFit.expand,
        children: [
          ColoredBox(
            color: colors.surfaceSubtle,
            child: buildInteractiveMap(interactiveDrag: true),
          ),
          Positioned(
            left: AppSpacing.md,
            bottom: widget.overlayBottomInset,
            child: Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: 7,
              ),
              decoration: BoxDecoration(
                color: colors.surfaceCard,
                borderRadius: AppRadius.pillAll,
                border: Border.all(color: colors.border),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF0F4C81).withValues(alpha: 0.08),
                    blurRadius: 10,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    PhosphorIconsFill.mapPin,
                    size: 14,
                    color: Color(0xFFF97316),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    '${displayDistanceKm.toStringAsFixed(1)} km · $displayEtaMinutes menit',
                    style: AppTypography.tabularStyle(
                      textTheme.caption.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          Positioned(
            right: AppSpacing.md,
            bottom: widget.overlayBottomInset,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Tooltip(
                  message: 'Pusatkan Rute',
                  child: Material(
                    color: colors.surfaceCard,
                    shape: CircleBorder(side: BorderSide(color: colors.border)),
                    elevation: 2,
                    shadowColor: const Color(0xFF0F4C81).withValues(alpha: 0.12),
                    child: InkWell(
                      onTap: () {
                        _lastFittedBounds = null;
                        _fitCameraToRoute();
                      },
                      customBorder: const CircleBorder(),
                      child: SizedBox(
                        width: 40,
                        height: 40,
                        child: Icon(
                          PhosphorIconsRegular.crosshair,
                          size: 18,
                          color: colors.primaryBright,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: AppSpacing.xs),
                Material(
                  color: colors.primaryBright,
                  borderRadius: AppRadius.pillAll,
                  elevation: 2,
                  shadowColor: const Color(0xFF0F4C81).withValues(alpha: 0.18),
                  child: InkWell(
                    key: const Key('servio_open_gmaps_btn'),
                    onTap: _openGoogleMaps,
                    borderRadius: AppRadius.pillAll,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: 9,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            PhosphorIconsFill.navigationArrow,
                            size: 14,
                            color: Colors.white,
                          ),
                          const SizedBox(width: 6),
                          Text(
                            'Google Maps',
                            style: textTheme.caption.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      );
    }

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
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
                  label: widget.trackingStatus.labelId,
                  tone: _statusTone(widget.trackingStatus),
                  icon: PhosphorIconsFill.mapTrifold,
                  compact: true,
                ),
                StatusBadge(
                  label: 'Update: ${widget.lastUpdatedLabel}',
                  tone: widget.isTelemetryStale
                      ? StatusBadgeTone.warning
                      : StatusBadgeTone.neutral,
                  icon: PhosphorIconsRegular.clock,
                  compact: true,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          ClipRRect(
            borderRadius: AppRadius.inputAll,
            child: Container(
              height: effectiveHeight,
              decoration: BoxDecoration(
                color: colors.surfaceSubtle,
                border: Border.all(color: colors.border),
                borderRadius: AppRadius.inputAll,
              ),
              child: buildInteractiveMap(interactiveDrag: false),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.sm,
            ),
            decoration: BoxDecoration(
              color: colors.surfaceSoft,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          PhosphorIconsRegular.path,
                          size: 15,
                          color: colors.primaryBright,
                        ),
                        const SizedBox(width: AppSpacing.xs),
                        Flexible(
                          child: Text(
                            'Jarak: ${displayDistanceKm.toStringAsFixed(1)} km · Estimasi: $displayEtaMinutes menit',
                            style: AppTypography.tabularStyle(
                              textTheme.caption.copyWith(
                                color: colors.textPrimary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                if (_route.isFallbackStraightLine) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    'Rute perkiraan (garis lurus)',
                    style: textTheme.microLabel.copyWith(color: colors.warningInk),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          Container(
            padding: const EdgeInsets.all(AppSpacing.sm),
            decoration: BoxDecoration(
              color: colors.surfaceSoft,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.workerName?.trim().isNotEmpty == true
                      ? 'Asal: ${widget.originLabel} (${widget.workerName!.trim()})'
                      : 'Asal: ${widget.originLabel}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Tujuan: ${widget.destinationLabel}',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.caption.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          ServioButton.primary(
            key: const Key('servio_open_gmaps_btn'),
            label: 'Buka Navigasi Google Maps',
            icon: PhosphorIconsRegular.navigationArrow,
            onPressed: _openGoogleMaps,
          ),
        ],
      ),
    );
  }
}

class _MapPinMarker extends StatelessWidget {
  const _MapPinMarker({
    required this.icon,
    required this.fillColor,
    required this.borderColor,
    this.haloColor,
  });

  final IconData icon;
  final Color fillColor;
  final Color borderColor;
  final Color? haloColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: haloColor ?? Colors.transparent,
        shape: BoxShape.circle,
      ),
      padding: const EdgeInsets.all(3),
      child: Container(
        decoration: BoxDecoration(
          color: fillColor,
          shape: BoxShape.circle,
          border: Border.all(color: borderColor, width: 2.5),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.16),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        alignment: Alignment.center,
        child: Icon(icon, size: 15, color: ServioColorTokens.onPrimary),
      ),
    );
  }
}

class _DestinationRingMarker extends StatelessWidget {
  const _DestinationRingMarker();

  @override
  Widget build(BuildContext context) {
    const coral = Color(0xFFF97316);
    return Container(
      decoration: BoxDecoration(
        color: coral.withValues(alpha: 0.28),
        shape: BoxShape.circle,
      ),
      padding: const EdgeInsets.all(5),
      child: Container(
        decoration: BoxDecoration(
          color: coral,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2),
          boxShadow: [
            BoxShadow(
              color: coral.withValues(alpha: 0.35),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        alignment: Alignment.center,
        child: Container(
          width: 7,
          height: 7,
          decoration: const BoxDecoration(
            color: Colors.white,
            shape: BoxShape.circle,
          ),
        ),
      ),
    );
  }
}

class _CustomerMeMarker extends StatelessWidget {
  const _CustomerMeMarker();

  @override
  Widget build(BuildContext context) {
    const brandBlue = Color(0xFF0F4C81);
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF10B981).withValues(alpha: 0.24),
        shape: BoxShape.circle,
      ),
      padding: const EdgeInsets.all(4),
      child: Container(
        decoration: BoxDecoration(
          color: brandBlue,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2.5),
          boxShadow: [
            BoxShadow(
              color: brandBlue.withValues(alpha: 0.35),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        alignment: Alignment.center,
        child: const Icon(
          PhosphorIconsFill.houseLine,
          size: 15,
          color: Colors.white,
        ),
      ),
    );
  }
}

class _TaggedMapPin extends StatelessWidget {
  const _TaggedMapPin({
    required this.tag,
    required this.tagBackground,
    required this.tagForeground,
    required this.pin,
  });

  final String tag;
  final Color tagBackground;
  final Color tagForeground;
  final Widget pin;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      alignment: Alignment.center,
      children: [
        SizedBox(width: 40, height: 40, child: pin),
        Positioned(
          top: 0,
          child: Container(
            constraints: const BoxConstraints(maxWidth: 108),
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
            decoration: BoxDecoration(
              color: tagBackground,
              borderRadius: AppRadius.pillAll,
              border: Border.all(color: Colors.white, width: 1.5),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.16),
                  blurRadius: 5,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Text(
              tag,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: tagForeground,
                fontSize: 10,
                fontWeight: FontWeight.w700,
                height: 1.1,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
