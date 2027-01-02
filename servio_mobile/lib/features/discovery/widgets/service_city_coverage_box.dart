import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/constants/servio_city_coverage.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/distance_calculator.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/status_badge.dart';
import '../models/service_model.dart';

/// Displays the provider's real coverage rules (`RADIUS_ONLY`, `CITY_ONLY`, `HYBRID`),
/// covered cities, distance in km, live status for the customer's location, and a
/// collapsible city checker for ordering in another city (`CUST-05`).
class ServiceCityCoverageBox extends StatefulWidget {
  const ServiceCityCoverageBox({
    super.key,
    required this.service,
    required this.selectedCityCode,
    required this.onCityChanged,
    this.onApplyToActiveLocation,
    this.onRequestGps,
    this.activeLocationLabel,
    this.activeDistanceKm,
    this.isGpsActive = false,
    this.embeddedInUnifiedCard = false,
    this.isCoveredOverride,
  });

  final ServiceItemModel service;
  final String selectedCityCode;
  final ValueChanged<OfficialCity> onCityChanged;
  final ValueChanged<OfficialCity>? onApplyToActiveLocation;
  final VoidCallback? onRequestGps;
  final String? activeLocationLabel;
  final double? activeDistanceKm;
  final bool isGpsActive;
  final bool embeddedInUnifiedCard;
  final bool? isCoveredOverride;

  @override
  State<ServiceCityCoverageBox> createState() => _ServiceCityCoverageBoxState();
}

class _ServiceCityCoverageBoxState extends State<ServiceCityCoverageBox> {
  bool _showAllCities = false;
  bool _showOtherCityChecker = false;

  OfficialCity _resolveSelectedCity() {
    return ServioCityCoverage.findCityByCode(widget.selectedCityCode) ??
        AppConstants.officialCities.first;
  }

  List<String> _displayCityLabels() {
    if (widget.service.supportedCityLabels.isNotEmpty) {
      return widget.service.supportedCityLabels;
    }
    return widget.service.supportedCities
        .map((code) => ServioCityCoverage.findCityByCode(code)?.label ?? code)
        .toList(growable: false);
  }

  double _resolveEffectiveRadius() {
    final r = widget.service.coverageRadiusKm;
    return (r != null && r > 0) ? r : 25.0;
  }

  String _resolveMode() {
    return (widget.service.coverageMode ?? 'HYBRID').toUpperCase().trim();
  }

  double _resolveDistanceKm(OfficialCity selectedCity) {
    if (widget.activeDistanceKm != null) return widget.activeDistanceKm!;
    return DistanceCalculator.calculateKm(
      selectedCity.latitude,
      selectedCity.longitude,
      widget.service.latitude,
      widget.service.longitude,
    );
  }

  bool _resolveCoverage(OfficialCity selectedCity, double distanceKm) {
    if (widget.isCoveredOverride != null) return widget.isCoveredOverride!;
    return widget.service.evaluatesCoverage(
      distanceKm: distanceKm,
      cityCodeOrLabel: selectedCity.label,
      fallbackRadiusKm: _resolveEffectiveRadius(),
    );
  }

  String _ruleSummaryText(String mode, double radiusKm, int cityCount) {
    final radiusLabel = radiusKm.round() == radiusKm
        ? '${radiusKm.round()} km'
        : '${radiusKm.toStringAsFixed(1)} km';
    if (mode == 'RADIUS_ONLY') {
      return 'Radius maks. $radiusLabel dari ${widget.service.providerCity}';
    }
    if (mode == 'CITY_ONLY') {
      return cityCount > 0
          ? 'Melayani $cityCount kota/kabupaten pilihan'
          : 'Berdasarkan kota pilihan mitra';
    }
    return cityCount > 0
        ? 'Radius maks. $radiusLabel · atau $cityCount kota pilihan'
        : 'Radius maks. $radiusLabel dari ${widget.service.providerCity}';
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final service = widget.service;
    final selectedCity = _resolveSelectedCity();
    final mode = _resolveMode();
    final radiusKm = _resolveEffectiveRadius();
    final distanceKm = _resolveDistanceKm(selectedCity);
    final isCovered = _resolveCoverage(selectedCity, distanceKm);
    final cityLabels = _displayCityLabels();
    final showCityChips =
        (mode == 'CITY_ONLY' || mode == 'HYBRID') && cityLabels.isNotEmpty;
    final visibleChips = _showAllCities
        ? cityLabels
        : cityLabels.take(4).toList(growable: false);
    final remainingCount = cityLabels.length - visibleChips.length;

    final distanceLabel = distanceKm < 1
        ? '${(distanceKm * 1000).round()} m'
        : '${distanceKm.toStringAsFixed(1)} km';
    final locationName =
        widget.activeLocationLabel?.trim().isNotEmpty == true
        ? widget.activeLocationLabel!.trim()
        : selectedCity.label;

    final statusBg = isCovered ? colors.successSubtle : colors.warningSubtle;
    final statusFg = isCovered ? colors.success : colors.warning;
    final statusBorder = statusFg.withValues(alpha: 0.35);

    String statusSubtitle() {
      if (isCovered) {
        if (mode == 'CITY_ONLY') {
          return 'Wilayah $locationName termasuk cakupan layanan ${service.providerName}.';
        }
        return 'Jarak dari provider $distanceLabel (batas maks. ${radiusKm.round()} km) — masuk jangkauan.';
      }
      if (mode == 'CITY_ONLY') {
        return 'Wilayah $locationName belum termasuk daftar kota layanan mitra.';
      }
      return 'Jarak $distanceLabel melebihi batas ${radiusKm.round()} km dari ${service.providerCity}.';
    }

    final body = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        // Header + provider rule summary
        Row(
          children: [
            Icon(
              PhosphorIconsFill.mapPinArea,
              size: 18,
              color: colors.primaryBright,
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: Text(
                'Cek Cakupan Layanan',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
            ),
            StatusBadge(
              label: mode == 'RADIUS_ONLY'
                  ? 'Radius ${radiusKm.round()} km'
                  : mode == 'CITY_ONLY'
                  ? 'Per Kota'
                  : 'Jarak & Kota',
              tone: StatusBadgeTone.info,
              compact: true,
            ),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          _ruleSummaryText(mode, radiusKm, cityLabels.length),
          style: textTheme.caption.copyWith(color: colors.textSecondary),
        ),

        // Covered city chips from provider settings
        if (showCityChips) ...[
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final label in visibleChips)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: colors.surfaceSubtle,
                    borderRadius: AppRadius.pillAll,
                    border: Border.all(color: colors.border),
                  ),
                  child: Text(
                    label,
                    style: textTheme.microLabel.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              if (remainingCount > 0)
                InkWell(
                  borderRadius: AppRadius.pillAll,
                  onTap: () => setState(() => _showAllCities = true),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.sm,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: colors.skyLight,
                      borderRadius: AppRadius.pillAll,
                      border: Border.all(
                        color: colors.primaryBright.withValues(alpha: 0.35),
                      ),
                    ),
                    child: Text(
                      '+$remainingCount kota lainnya',
                      style: textTheme.microLabel.copyWith(
                        color: colors.primaryBright,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],

        // Live status card for active / selected location
        const SizedBox(height: AppSpacing.md),
        Container(
          key: const ValueKey('service_coverage_status_banner'),
          padding: const EdgeInsets.all(AppSpacing.md),
          decoration: BoxDecoration(
            color: statusBg,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: statusBorder),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                isCovered
                    ? PhosphorIconsFill.checkCircle
                    : PhosphorIconsFill.warningCircle,
                size: 18,
                color: statusFg,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isCovered
                          ? 'Tersedia di $locationName'
                          : 'Di luar jangkauan $locationName',
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      statusSubtitle(),
                      style: AppTypography.tabularStyle(
                        textTheme.caption.copyWith(color: colors.textSecondary),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.xs),
              StatusBadge(
                label: isCovered ? 'Tersedia' : 'Di Luar Area',
                tone: isCovered
                    ? StatusBadgeTone.success
                    : StatusBadgeTone.warning,
                compact: true,
              ),
            ],
          ),
        ),

        // Action strip: GPS check + Check other city toggle
        const SizedBox(height: AppSpacing.xs),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: 0,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            if (widget.onRequestGps != null && !widget.isGpsActive)
              TextButton.icon(
                key: const ValueKey('service_coverage_use_gps_btn'),
                onPressed: widget.onRequestGps,
                style: TextButton.styleFrom(minimumSize: const Size(48, 44)),
                icon: Icon(
                  PhosphorIconsRegular.crosshair,
                  size: 16,
                  color: colors.primaryBright,
                ),
                label: Text(
                  'Cek dengan GPS',
                  style: textTheme.caption.copyWith(
                    color: colors.primaryBright,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            TextButton.icon(
              key: const ValueKey('service_coverage_toggle_checker_btn'),
              onPressed: () =>
                  setState(() => _showOtherCityChecker = !_showOtherCityChecker),
              style: TextButton.styleFrom(minimumSize: const Size(48, 44)),
              icon: Icon(
                _showOtherCityChecker
                    ? PhosphorIconsRegular.caretUp
                    : PhosphorIconsRegular.caretDown,
                size: 15,
                color: colors.textSecondary,
              ),
              label: Text(
                _showOtherCityChecker ? 'Tutup cek kota' : 'Cek kota lain',
                style: textTheme.caption.copyWith(
                  color: colors.textSecondary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),

        // Optional collapsible city selector (e.g. ordering for someone else)
        if (_showOtherCityChecker) ...[
          const SizedBox(height: AppSpacing.xs),
          KeyedSubtree(
            key: const ValueKey('city_coverage_dropdown'),
            child: DropdownButtonFormField<String>(
              key: ValueKey(selectedCity.code),
              initialValue: selectedCity.code,
              isExpanded: true,
              icon: Icon(
                PhosphorIconsRegular.caretDown,
                size: 18,
                color: colors.textSecondary,
              ),
              decoration: InputDecoration(
                labelText: 'Pilih Kota Layanan',
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.md,
                ),
                border: OutlineInputBorder(
                  borderRadius: AppRadius.inputAll,
                  borderSide: BorderSide(color: colors.border),
                ),
              ),
              items: AppConstants.officialCities
                  .map(
                    (city) => DropdownMenuItem<String>(
                      value: city.code,
                      child: Text(
                        city.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.bodyPrimary.copyWith(
                          color: colors.textPrimary,
                        ),
                      ),
                    ),
                  )
                  .toList(growable: false),
              onChanged: (code) {
                if (code == null) return;
                final next = ServioCityCoverage.findCityByCode(code);
                if (next != null) {
                  widget.onCityChanged(next);
                }
              },
            ),
          ),
          if (widget.onApplyToActiveLocation != null) ...[
            const SizedBox(height: AppSpacing.xs),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton.icon(
                onPressed: () => widget.onApplyToActiveLocation!(selectedCity),
                style: TextButton.styleFrom(minimumSize: const Size(48, 44)),
                icon: Icon(
                  PhosphorIconsRegular.mapPin,
                  size: 15,
                  color: colors.primaryBright,
                ),
                label: Text(
                  'Jadikan ${selectedCity.label} lokasi aktif',
                  style: textTheme.caption.copyWith(
                    color: colors.primaryBright,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
          ],
        ],
      ],
    );

    if (widget.embeddedInUnifiedCard) {
      return Padding(padding: AppSpacing.cardPadding, child: body);
    }

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: body,
    );
  }
}
