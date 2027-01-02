import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';

/// Real interactive OpenStreetMap pin picker showing auto-geocoded location,
/// manual tap-to-lock pin adjustment, and explicit Latitude & Longitude readouts.
class AddressMapPinPreview extends StatefulWidget {
  const AddressMapPinPreview({
    super.key,
    required this.latitude,
    required this.longitude,
    required this.cityLabel,
    required this.onAdjustPin,
    this.isGeocoding = false,
    this.coordSourceLabel,
    this.onRelocateFromAddress,
  });

  /// Optional test override for map tiles so widget tests run with zero HTTP calls.
  @visibleForTesting
  static TileProvider? debugTileProvider;

  final double latitude;
  final double longitude;
  final String cityLabel;
  final void Function(double nextLat, double nextLng) onAdjustPin;
  final bool isGeocoding;
  final String? coordSourceLabel;
  final VoidCallback? onRelocateFromAddress;

  @override
  State<AddressMapPinPreview> createState() => _AddressMapPinPreviewState();
}

class _AddressMapPinPreviewState extends State<AddressMapPinPreview> {
  final MapController _mapController = MapController();

  @override
  void didUpdateWidget(covariant AddressMapPinPreview oldWidget) {
    super.didUpdateWidget(oldWidget);
    final moved = (oldWidget.latitude - widget.latitude).abs() > 0.00001 ||
        (oldWidget.longitude - widget.longitude).abs() > 0.00001;
    if (moved) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        try {
          _mapController.move(
            LatLng(widget.latitude, widget.longitude),
            _mapController.camera.zoom < 14 ? 16 : _mapController.camera.zoom,
          );
        } catch (_) {
          // Ignore if map isn't attached yet during initial mount.
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final point = LatLng(widget.latitude, widget.longitude);

    return Container(
      key: const ValueKey('address_map_pin_preview'),
      padding: const EdgeInsets.all(AppSpacing.sm),
      decoration: BoxDecoration(
        color: colors.surfaceCard,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(
                PhosphorIconsFill.mapPin,
                size: 16,
                color: colors.primaryBright,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            'Titik Lokasi Peta Akurat',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.caption.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        if (widget.isGeocoding) ...[
                          const SizedBox(width: 6),
                          SizedBox(
                            width: 12,
                            height: 12,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: colors.primaryBright,
                            ),
                          ),
                        ],
                      ],
                    ),
                    Text(
                      widget.coordSourceLabel ??
                          (widget.cityLabel.isEmpty
                              ? 'Otomatis menyesuaikan alamat'
                              : 'Area ${widget.cityLabel}'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.onRelocateFromAddress != null)
                TextButton.icon(
                  key: const ValueKey('address_map_relocate_btn'),
                  onPressed: widget.isGeocoding
                      ? null
                      : widget.onRelocateFromAddress,
                  style: TextButton.styleFrom(
                    minimumSize: const Size(44, 36),
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                  ),
                  icon: Icon(
                    PhosphorIconsRegular.crosshair,
                    size: 14,
                    color: colors.primaryBright,
                  ),
                  label: Text(
                    'Cari Titik',
                    style: textTheme.microLabel.copyWith(
                      color: colors.primaryBright,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          ClipRRect(
            key: const ValueKey('address_map_pin_canvas'),
            borderRadius: AppRadius.inputAll,
            child: SizedBox(
              height: 176,
              child: Stack(
                children: [
                  FlutterMap(
                    mapController: _mapController,
                    options: MapOptions(
                      initialCenter: point,
                      initialZoom: 15.5,
                      onTap: (_, tapped) {
                        widget.onAdjustPin(
                          double.parse(tapped.latitude.toStringAsFixed(6)),
                          double.parse(tapped.longitude.toStringAsFixed(6)),
                        );
                      },
                    ),
                    children: [
                      TileLayer(
                        urlTemplate:
                            'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
                        subdomains: const ['a', 'b', 'c'],
                        fallbackUrl:
                            'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
                        userAgentPackageName: kIsWeb
                            ? 'unknown'
                            : 'id.servio.mobile',
                        tileProvider: AddressMapPinPreview.debugTileProvider,
                      ),
                      MarkerLayer(
                        markers: [
                          Marker(
                            point: point,
                            width: 40,
                            height: 40,
                            alignment: Alignment.topCenter,
                            child: Icon(
                              PhosphorIconsFill.mapPin,
                              size: 36,
                              color: colors.primaryBright,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  Positioned(
                    top: AppSpacing.xs,
                    right: AppSpacing.xs,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _MapZoomIconButton(
                          icon: PhosphorIconsBold.plus,
                          tooltip: 'Perbesar peta',
                          onTap: () {
                            try {
                              final nextZoom =
                                  (_mapController.camera.zoom + 1.0).clamp(
                                    4.0,
                                    18.0,
                                  );
                              _mapController.move(
                                _mapController.camera.center,
                                nextZoom,
                              );
                            } catch (_) {}
                          },
                        ),
                        const SizedBox(height: 4),
                        _MapZoomIconButton(
                          icon: PhosphorIconsBold.minus,
                          tooltip: 'Perkecil peta',
                          onTap: () {
                            try {
                              final nextZoom =
                                  (_mapController.camera.zoom - 1.0).clamp(
                                    4.0,
                                    18.0,
                                  );
                              _mapController.move(
                                _mapController.camera.center,
                                nextZoom,
                              );
                            } catch (_) {}
                          },
                        ),
                      ],
                    ),
                  ),
                  Positioned(
                    right: AppSpacing.xs,
                    bottom: AppSpacing.xs,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.sm,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: colors.surfaceCard.withValues(alpha: 0.92),
                        borderRadius: AppRadius.pillAll,
                        border: Border.all(color: colors.border),
                      ),
                      child: Text(
                        'Ketuk peta untuk geser pin',
                        style: textTheme.microLabel.copyWith(
                          color: colors.textSecondary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.xs + 2,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: colors.surfaceSubtle,
                    borderRadius: AppRadius.xsAll,
                    border: Border.all(color: colors.border),
                  ),
                  child: Row(
                    children: [
                      Text(
                        'Lat',
                        style: textTheme.microLabel.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          widget.latitude.toStringAsFixed(6),
                          textAlign: TextAlign.end,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.tabularStyle(
                            textTheme.microLabel.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: AppSpacing.xs),
              Expanded(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.xs + 2,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: colors.surfaceSubtle,
                    borderRadius: AppRadius.xsAll,
                    border: Border.all(color: colors.border),
                  ),
                  child: Row(
                    children: [
                      Text(
                        'Lng',
                        style: textTheme.microLabel.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          widget.longitude.toStringAsFixed(6),
                          textAlign: TextAlign.end,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.tabularStyle(
                            textTheme.microLabel.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '* Latitude & Longitude tersimpan bersama alamat agar titik lokasi tidak bergeser.',
            style: textTheme.microLabel.copyWith(color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _MapZoomIconButton extends StatelessWidget {
  const _MapZoomIconButton({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return Tooltip(
      message: tooltip,
      child: Material(
        color: colors.surfaceCard.withValues(alpha: 0.94),
        borderRadius: AppRadius.xsAll,
        elevation: 1,
        child: InkWell(
          onTap: onTap,
          borderRadius: AppRadius.xsAll,
          child: Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              borderRadius: AppRadius.xsAll,
              border: Border.all(color: colors.border),
            ),
            alignment: Alignment.center,
            child: Icon(icon, size: 15, color: colors.textPrimary),
          ),
        ),
      ),
    );
  }
}
