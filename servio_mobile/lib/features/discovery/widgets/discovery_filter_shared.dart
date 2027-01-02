import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/constants/servio_city_coverage.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../models/category_domain_model.dart';
import 'catalog_hero_visual.dart';
import 'discovery_filter_pill.dart';

/// Mutable-on-apply draft state representing an address, GPS, map pin, or city pick inside filter sheets.
class FilterLocationDraft {
  const FilterLocationDraft({
    this.useGps = false,
    this.isMapSelected = false,
    this.addressId,
    this.cityCode,
    this.cityLabel,
    this.latitude,
    this.longitude,
  });

  factory FilterLocationDraft.fromController(LocationController controller) {
    final active = controller.activeLocation;
    return FilterLocationDraft(
      useGps: active.isGpsActive,
      isMapSelected: false,
      addressId: active.selectedAddressId,
      cityCode: active.cityCode,
      cityLabel: active.label,
      latitude: active.latitude,
      longitude: active.longitude,
    );
  }

  final bool useGps;
  final bool isMapSelected;
  final String? addressId;
  final String? cityCode;
  final String? cityLabel;
  final double? latitude;
  final double? longitude;

  /// Commits this draft onto [controller] when the user confirms `Terapkan`.
  Future<void> applyTo(LocationController controller) async {
    if (useGps && latitude != null && longitude != null) {
      controller.selectCoordinates(
        latitude: latitude!,
        longitude: longitude!,
        label: cityLabel ?? 'Lokasi GPS Aktif',
        cityCode: cityCode,
        isGpsActive: true,
      );
      return;
    }
    if (useGps) {
      await controller.detectGps();
      return;
    }
    if (isMapSelected && latitude != null && longitude != null) {
      controller.selectCoordinates(
        latitude: latitude!,
        longitude: longitude!,
        label: cityLabel ?? 'Titik Peta Terpilih',
        cityCode: cityCode,
        isGpsActive: false,
      );
      return;
    }
    if (addressId != null) {
      for (final addr in controller.savedAddresses) {
        if (addr.id == addressId) {
          controller.selectAddress(addr);
          return;
        }
      }
    }
    if (cityCode != null && cityLabel != null) {
      controller.selectCityCode(cityCode!, cityLabel!);
    }
  }
}

class _MapSearchCandidate {
  const _MapSearchCandidate({
    required this.displayName,
    required this.shortLabel,
    required this.latitude,
    required this.longitude,
    required this.cityCode,
  });

  final String displayName;
  final String shortLabel;
  final double latitude;
  final double longitude;
  final String cityCode;
}

/// Address, real GPS, city pills, and interactive Map Search (by city/street) for Catalog Filter sheets.
class DiscoveryFilterLocationSection extends StatefulWidget {
  const DiscoveryFilterLocationSection({
    super.key,
    required this.locationController,
    required this.draft,
    required this.onChanged,
  });

  /// Optional test override for map tiles so widget tests run with zero HTTP calls.
  @visibleForTesting
  static TileProvider? debugTileProvider;

  final LocationController locationController;
  final FilterLocationDraft draft;
  final ValueChanged<FilterLocationDraft> onChanged;

  @override
  State<DiscoveryFilterLocationSection> createState() =>
      _DiscoveryFilterLocationSectionState();
}

class _DiscoveryFilterLocationSectionState
    extends State<DiscoveryFilterLocationSection> {
  final TextEditingController _mapSearchController = TextEditingController();
  final MapController _mapController = MapController();

  bool _showMapSearch = false;
  bool _isDetectingGps = false;
  String? _gpsErrorMessage;
  bool _gpsServiceDisabled = false;
  bool _gpsDeniedForever = false;

  bool _isSearchingMap = false;
  String? _mapSearchError;
  List<_MapSearchCandidate> _candidates = const [];

  @override
  void dispose() {
    _mapSearchController.dispose();
    super.dispose();
  }

  Future<void> _handleDetectGps() async {
    if (_isDetectingGps) return;
    setState(() {
      _isDetectingGps = true;
      _gpsErrorMessage = null;
      _gpsServiceDisabled = false;
      _gpsDeniedForever = false;
    });

    final res = await widget.locationController.detectGps();
    if (!mounted) return;
    setState(() {
      _isDetectingGps = false;
    });

    if (!res.success) {
      setState(() {
        _gpsErrorMessage = res.message ?? 'GPS tidak dapat mendeteksi lokasi.';
        _gpsServiceDisabled = res.serviceDisabled;
        _gpsDeniedForever = res.permissionDeniedForever;
      });
      return;
    }

    final active = widget.locationController.activeLocation;
    widget.onChanged(
      FilterLocationDraft(
        useGps: true,
        cityCode: active.cityCode,
        cityLabel: active.label,
        latitude: active.latitude,
        longitude: active.longitude,
      ),
    );
    if (_showMapSearch) {
      _mapController.move(LatLng(active.latitude, active.longitude), 14.5);
    }
  }

  Future<void> _openGpsSettings() async {
    if (_gpsDeniedForever) {
      await Geolocator.openAppSettings();
    } else {
      await Geolocator.openLocationSettings();
    }
  }

  Future<void> _searchByAddress() async {
    final raw = _mapSearchController.text.trim();
    if (raw.length < 3) {
      setState(() {
        _mapSearchError = 'Masukkan minimal 3 karakter nama kota atau jalan.';
        _candidates = const [];
      });
      return;
    }

    setState(() {
      _isSearchingMap = true;
      _mapSearchError = null;
    });

    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/search', {
        'q': '$raw, Indonesia',
        'format': 'jsonv2',
        'addressdetails': '1',
        'limit': '5',
        'countrycodes': 'id',
        'accept-language': 'id',
      });
      final res = await http
          .get(uri, headers: const {'User-Agent': 'servio-mobile/1.0'})
          .timeout(const Duration(seconds: 6));

      if (!mounted) return;
      if (res.statusCode != 200) {
        setState(() {
          _isSearchingMap = false;
          _mapSearchError = 'Layanan peta sedang sibuk. Coba lagi sebentar.';
        });
        return;
      }

      final decoded = jsonDecode(res.body);
      if (decoded is! List || decoded.isEmpty) {
        setState(() {
          _isSearchingMap = false;
          _candidates = const [];
          _mapSearchError = 'Lokasi "$raw" tidak ditemukan. Coba tambah nama kota.';
        });
        return;
      }

      final list = <_MapSearchCandidate>[];
      for (final entry in decoded) {
        if (entry is! Map) continue;
        final lat = double.tryParse('${entry['lat']}');
        final lon = double.tryParse('${entry['lon']}');
        if (lat == null || lon == null) continue;
        final display = (entry['display_name'] ?? raw).toString();
        final addr = entry['address'] is Map
            ? Map<String, dynamic>.from(entry['address'] as Map)
            : const <String, dynamic>{};
        final cityName = [
          addr['city'],
          addr['town'],
          addr['municipality'],
          addr['county'],
          addr['city_district'],
        ].whereType<String>().firstWhere((s) => s.trim().isNotEmpty, orElse: () => '');
        final road = [
          addr['road'],
          addr['suburb'],
          addr['village'],
        ].whereType<String>().firstWhere((s) => s.trim().isNotEmpty, orElse: () => '');

        final matchedCity = cityName.isNotEmpty
            ? ServioCityCoverage.findCityByName(cityName) ??
                ServioCityCoverage.nearestCity(lat, lon)
            : ServioCityCoverage.nearestCity(lat, lon);
        final shortLabel = road.isNotEmpty
            ? '$road, ${matchedCity.label}'
            : matchedCity.label;

        list.add(
          _MapSearchCandidate(
            displayName: display,
            shortLabel: shortLabel,
            latitude: lat,
            longitude: lon,
            cityCode: matchedCity.code,
          ),
        );
      }

      setState(() {
        _isSearchingMap = false;
        _candidates = list;
        if (list.isEmpty) {
          _mapSearchError = 'Lokasi "$raw" tidak ditemukan.';
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isSearchingMap = false;
        _mapSearchError = 'Gagal mencari lokasi di peta. Periksa koneksi internet.';
      });
    }
  }

  void _selectCandidate(_MapSearchCandidate c) {
    setState(() {
      _candidates = const [];
      _gpsErrorMessage = null;
      _mapSearchError = null;
    });
    widget.onChanged(
      FilterLocationDraft(
        useGps: false,
        isMapSelected: true,
        cityCode: c.cityCode,
        cityLabel: c.shortLabel,
        latitude: c.latitude,
        longitude: c.longitude,
      ),
    );
    _mapController.move(LatLng(c.latitude, c.longitude), 15.0);
  }

  void _handleMapTap(LatLng pt) {
    final nearest = ServioCityCoverage.nearestCity(pt.latitude, pt.longitude);
    setState(() {
      _gpsErrorMessage = null;
    });
    widget.onChanged(
      FilterLocationDraft(
        useGps: false,
        isMapSelected: true,
        cityCode: nearest.code,
        cityLabel: '${nearest.label} (Pin Peta)',
        latitude: pt.latitude,
        longitude: pt.longitude,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final saved = widget.locationController.savedAddresses;
    final draft = widget.draft;
    final activeLat = draft.latitude ?? widget.locationController.activeLocation.latitude;
    final activeLng = draft.longitude ?? widget.locationController.activeLocation.longitude;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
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
              child: Text(
                'Alamat & Kota Pencarian',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
            ),
            if (draft.cityLabel != null)
              Flexible(
                child: Text(
                  draft.cityLabel!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.caption.copyWith(
                    color: colors.primaryBright,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: AppSpacing.xs),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              DiscoveryFilterPill(
                key: const ValueKey('filter_loc_gps'),
                label: _isDetectingGps ? 'Mendeteksi GPS...' : 'GPS Saat Ini',
                icon: PhosphorIconsRegular.crosshair,
                selected: draft.useGps,
                onTap: _handleDetectGps,
              ),
              const SizedBox(width: AppSpacing.xs),
              DiscoveryFilterPill(
                key: const ValueKey('filter_loc_map_toggle'),
                label: _showMapSearch ? 'Tutup Peta' : 'Cari di Peta',
                icon: PhosphorIconsRegular.mapTrifold,
                selected: _showMapSearch || draft.isMapSelected,
                onTap: () => setState(() => _showMapSearch = !_showMapSearch),
              ),
              for (final addr in saved) ...[
                const SizedBox(width: AppSpacing.xs),
                DiscoveryFilterPill(
                  key: ValueKey('filter_loc_addr_${addr.id}'),
                  label: '${addr.label} · ${addr.city}',
                  icon: PhosphorIconsRegular.house,
                  selected: !draft.useGps &&
                      !draft.isMapSelected &&
                      draft.addressId == addr.id,
                  onTap: () {
                    setState(() => _gpsErrorMessage = null);
                    widget.onChanged(
                      FilterLocationDraft(
                        addressId: addr.id,
                        cityCode: addr.resolvedCityCode,
                        cityLabel: addr.shortLabel,
                        latitude: addr.latitude,
                        longitude: addr.longitude,
                      ),
                    );
                  },
                ),
              ],
            ],
          ),
        ),
        if (_gpsErrorMessage != null) ...[
          const SizedBox(height: AppSpacing.xs),
          Container(
            key: const ValueKey('filter_loc_gps_error'),
            padding: const EdgeInsets.all(AppSpacing.sm),
            decoration: BoxDecoration(
              color: colors.errorSubtle,
              borderRadius: AppRadius.inputAll,
            ),
            child: Row(
              children: [
                Icon(
                  PhosphorIconsFill.warningCircle,
                  size: 16,
                  color: colors.errorInk,
                ),
                const SizedBox(width: AppSpacing.xs),
                Expanded(
                  child: Text(
                    _gpsErrorMessage!,
                    style: textTheme.microLabel.copyWith(
                      color: colors.errorInk,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (_gpsServiceDisabled || _gpsDeniedForever)
                  TextButton(
                    onPressed: _openGpsSettings,
                    child: Text(
                      _gpsDeniedForever ? 'Pengaturan' : 'Aktifkan GPS',
                      style: textTheme.microLabel.copyWith(
                        color: colors.errorInk,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
        if (_showMapSearch) ...[
          const SizedBox(height: AppSpacing.sm),
          Container(
            key: const ValueKey('filter_loc_map_panel'),
            padding: const EdgeInsets.all(AppSpacing.sm),
            decoration: BoxDecoration(
              color: colors.surfaceSubtle,
              borderRadius: AppRadius.cardAll,
              border: Border.all(color: colors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        key: const ValueKey('filter_loc_map_search_input'),
                        controller: _mapSearchController,
                        textInputAction: TextInputAction.search,
                        onSubmitted: (_) => _searchByAddress(),
                        decoration: InputDecoration(
                          isDense: true,
                          hintText: 'Cari nama kota atau jalan...',
                          prefixIcon: const Icon(
                            PhosphorIconsRegular.magnifyingGlass,
                            size: 16,
                          ),
                          filled: true,
                          fillColor: colors.surfaceCard,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 10,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: AppRadius.inputAll,
                            borderSide: BorderSide(color: colors.border),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: AppRadius.inputAll,
                            borderSide: BorderSide(color: colors.border),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    SizedBox(
                      height: 40,
                      child: ElevatedButton(
                        key: const ValueKey('filter_loc_map_search_btn'),
                        onPressed: _isSearchingMap ? null : _searchByAddress,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: colors.primaryBright,
                          foregroundColor: colors.surfaceCard,
                          shape: RoundedRectangleBorder(
                            borderRadius: AppRadius.inputAll,
                          ),
                        ),
                        child: _isSearchingMap
                            ? SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: colors.surfaceCard,
                                ),
                              )
                            : const Text('Cari'),
                      ),
                    ),
                  ],
                ),
                if (_mapSearchError != null) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    _mapSearchError!,
                    style: textTheme.microLabel.copyWith(color: colors.errorInk),
                  ),
                ],
                if (_candidates.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Container(
                    constraints: const BoxConstraints(maxHeight: 150),
                    decoration: BoxDecoration(
                      color: colors.surfaceCard,
                      borderRadius: AppRadius.inputAll,
                      border: Border.all(color: colors.border),
                    ),
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: _candidates.length,
                      separatorBuilder: (_, _) =>
                          Divider(height: 1, color: colors.border),
                      itemBuilder: (context, idx) {
                        final c = _candidates[idx];
                        return ListTile(
                          dense: true,
                          leading: Icon(
                            PhosphorIconsFill.mapPin,
                            size: 16,
                            color: colors.primaryBright,
                          ),
                          title: Text(
                            c.shortLabel,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.caption.copyWith(
                              fontWeight: FontWeight.w700,
                              color: colors.textPrimary,
                            ),
                          ),
                          subtitle: Text(
                            c.displayName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.microLabel.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                          onTap: () => _selectCandidate(c),
                        );
                      },
                    ),
                  ),
                ],
                const SizedBox(height: AppSpacing.sm),
                ClipRRect(
                  borderRadius: AppRadius.inputAll,
                  child: SizedBox(
                    height: 156,
                    child: FlutterMap(
                      mapController: _mapController,
                      options: MapOptions(
                        initialCenter: LatLng(activeLat, activeLng),
                        initialZoom: 14.0,
                        onTap: (_, pt) => _handleMapTap(pt),
                      ),
                      children: [
                        TileLayer(
                          urlTemplate:
                              'https://tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
                          userAgentPackageName: 'id.servio.mobile',
                          tileProvider:
                              DiscoveryFilterLocationSection.debugTileProvider,
                        ),
                        MarkerLayer(
                          markers: [
                            Marker(
                              point: LatLng(activeLat, activeLng),
                              width: 36,
                              height: 36,
                              child: Icon(
                                PhosphorIconsFill.mapPin,
                                size: 32,
                                color: colors.primaryBright,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Ketuk peta untuk menggeser titik · Lat ${activeLat.toStringAsFixed(5)}, Lng ${activeLng.toStringAsFixed(5)}',
                  style: AppTypography.tabularStyle(
                    textTheme.microLabel.copyWith(color: colors.textSecondary),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: AppSpacing.xs),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final city in ServioCityCoverage.officialCities) ...[
                DiscoveryFilterPill(
                  key: ValueKey('filter_loc_city_${city.code}'),
                  label: city.label,
                  selected: !draft.useGps &&
                      !draft.isMapSelected &&
                      draft.addressId == null &&
                      draft.cityCode == city.code,
                  onTap: () {
                    setState(() => _gpsErrorMessage = null);
                    widget.onChanged(
                      FilterLocationDraft(
                        cityCode: city.code,
                        cityLabel: city.label,
                        latitude: city.latitude,
                        longitude: city.longitude,
                      ),
                    );
                  },
                ),
                const SizedBox(width: AppSpacing.xs),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

/// Web-parity 2-pane Master–Detail picker for Category & Subcategory multi-selection.
class DiscoveryTwoPaneCategoryPicker extends StatefulWidget {
  const DiscoveryTwoPaneCategoryPicker({
    super.key,
    required this.categories,
    required this.selectedCategoryIds,
    required this.selectedSubcategoryIds,
    required this.subKeyPrefix,
    required this.onToggleCategory,
    required this.onToggleSubcategory,
    required this.onToggleAllSubcategories,
    required this.onClearAll,
  });

  final List<ServiceCategoryModel> categories;
  final Set<String> selectedCategoryIds;
  final Set<String> selectedSubcategoryIds;
  final String subKeyPrefix;
  final ValueChanged<String> onToggleCategory;
  final void Function(String categoryId, String subcategoryId)
      onToggleSubcategory;
  final void Function(
    String categoryId,
    List<String> subcategoryIds,
    bool selectAll,
  ) onToggleAllSubcategories;
  final VoidCallback onClearAll;

  @override
  State<DiscoveryTwoPaneCategoryPicker> createState() =>
      _DiscoveryTwoPaneCategoryPickerState();
}

class _DiscoveryTwoPaneCategoryPickerState
    extends State<DiscoveryTwoPaneCategoryPicker> {
  String? _previewCategoryId;

  @override
  void initState() {
    super.initState();
    _syncPreview();
  }

  @override
  void didUpdateWidget(covariant DiscoveryTwoPaneCategoryPicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_previewCategoryId == null ||
        !widget.categories.any((c) => c.id == _previewCategoryId)) {
      _syncPreview();
    }
  }

  void _syncPreview() {
    if (widget.categories.isEmpty) {
      _previewCategoryId = null;
      return;
    }
    if (widget.selectedCategoryIds.isNotEmpty) {
      final firstSelected = widget.categories.where(
        (c) => widget.selectedCategoryIds.contains(c.id),
      );
      if (firstSelected.isNotEmpty) {
        _previewCategoryId = firstSelected.first.id;
        return;
      }
    }
    _previewCategoryId = widget.categories.first.id;
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    if (widget.categories.isEmpty) return const SizedBox.shrink();

    final previewCat = widget.categories.firstWhere(
      (c) => c.id == _previewCategoryId,
      orElse: () => widget.categories.first,
    );
    final subs = previewCat.subcategories;
    final allSubsSelected = subs.isNotEmpty &&
        subs.every((s) => widget.selectedSubcategoryIds.contains(s.id));
    final hasAnySelection = widget.selectedCategoryIds.isNotEmpty ||
        widget.selectedSubcategoryIds.isNotEmpty;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Kategori & Subkategori',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
            ),
            if (hasAnySelection)
              TextButton(
                onPressed: widget.onClearAll,
                style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                child: Text(
                  'Reset Kategori',
                  style: textTheme.caption.copyWith(
                    color: colors.errorInk,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: AppSpacing.xs),
        Container(
          height: 244,
          decoration: BoxDecoration(
            color: colors.surfaceSubtle,
            borderRadius: AppRadius.cardAll,
            border: Border.all(color: colors.border),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Left Pane: Categories
              Expanded(
                flex: 44,
                child: Container(
                  decoration: BoxDecoration(
                    color: colors.surfaceCard,
                    borderRadius: const BorderRadius.horizontal(
                      left: Radius.circular(AppRadius.card - 1),
                    ),
                    border: Border(right: BorderSide(color: colors.border)),
                  ),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        _CategoryPaneTile(
                          label: 'Semua Kategori',
                          icon: PhosphorIconsRegular.squaresFour,
                          isSelected: !hasAnySelection,
                          isPreviewed: false,
                          onTap: widget.onClearAll,
                        ),
                        for (final cat in widget.categories)
                          _CategoryPaneTile(
                            key: ValueKey('filter_cat_${cat.id}'),
                            checkKey: ValueKey('filter_cat_check_${cat.id}'),
                            label: cat.name,
                            icon: CatalogHeroVisual.resolveIcon(cat.iconKey),
                            isSelected:
                                widget.selectedCategoryIds.contains(cat.id),
                            isPreviewed: previewCat.id == cat.id,
                            onTap: () {
                              final alreadySelected =
                                  widget.selectedCategoryIds.contains(cat.id);
                              final alreadyPreviewed = previewCat.id == cat.id;
                              setState(() => _previewCategoryId = cat.id);
                              // If switching back to an already-selected category, preview it without wiping its subcategories.
                              if (alreadySelected && !alreadyPreviewed) return;
                              widget.onToggleCategory(cat.id);
                            },
                            onCheckboxTap: () {
                              setState(() => _previewCategoryId = cat.id);
                              widget.onToggleCategory(cat.id);
                            },
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              // Right Pane: Subcategories for active preview category
              Expanded(
                flex: 56,
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Sub: ${previewCat.name}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.caption.copyWith(
                                color: colors.textPrimary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          if (subs.isNotEmpty)
                            ConstrainedBox(
                              constraints: const BoxConstraints(
                                minWidth: 48,
                                minHeight: 48,
                              ),
                              child: InkWell(
                                onTap: () => widget.onToggleAllSubcategories(
                                  previewCat.id,
                                  subs
                                      .map((s) => s.id)
                                      .toList(growable: false),
                                  !allSubsSelected,
                                ),
                                borderRadius: AppRadius.xsAll,
                                child: Center(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 6,
                                    ),
                                    child: Text(
                                      allSubsSelected
                                          ? 'Batal Semua'
                                          : 'Pilih Semua',
                                      style: AppTypography.tabularStyle(
                                        textTheme.microLabel.copyWith(
                                          color: colors.primaryBright,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                      const Divider(height: 12),
                      Expanded(
                        child: subs.isEmpty
                            ? Center(
                                child: Text(
                                  'Tidak ada subkategori',
                                  style: textTheme.caption.copyWith(
                                    color: colors.textSecondary,
                                  ),
                                ),
                              )
                            : SingleChildScrollView(
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    for (var i = 0; i < subs.length; i++) ...[
                                      if (i > 0) const SizedBox(height: 6),
                                      _SubcategoryCheckTile(
                                        key: ValueKey(
                                          '${widget.subKeyPrefix}_${subs[i].id}',
                                        ),
                                        label: subs[i].name,
                                        checked: widget.selectedSubcategoryIds
                                            .contains(subs[i].id),
                                        onTap: () => widget.onToggleSubcategory(
                                          previewCat.id,
                                          subs[i].id,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _CategoryPaneTile extends StatelessWidget {
  const _CategoryPaneTile({
    super.key,
    this.checkKey,
    required this.label,
    required this.icon,
    required this.isSelected,
    required this.isPreviewed,
    required this.onTap,
    this.onCheckboxTap,
  });

  final Key? checkKey;
  final String label;
  final IconData icon;
  final bool isSelected;
  final bool isPreviewed;
  final VoidCallback onTap;
  final VoidCallback? onCheckboxTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final active = isSelected || isPreviewed;

    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Material(
        type: MaterialType.transparency,
        borderRadius: AppRadius.inputAll,
        child: InkWell(
          onTap: onTap,
          borderRadius: AppRadius.inputAll,
          child: Container(
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
            decoration: BoxDecoration(
              color: isSelected
                  ? colors.skyLight
                  : (isPreviewed ? colors.surfaceSubtle : Colors.transparent),
              borderRadius: AppRadius.inputAll,
              border: Border.all(
                color: isSelected
                    ? colors.primaryBright.withValues(alpha: 0.45)
                    : Colors.transparent,
              ),
            ),
            child: Row(
              children: [
                Icon(
                  icon,
                  size: 16,
                  color: active ? colors.primaryBright : colors.textSecondary,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    label,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.caption.copyWith(
                      color: active ? colors.primaryBright : colors.textPrimary,
                      fontWeight: isSelected ? FontWeight.w700 : FontWeight.w600,
                    ),
                  ),
                ),
                if (onCheckboxTap != null)
                  GestureDetector(
                    key: checkKey,
                    behavior: HitTestBehavior.opaque,
                    onTap: onCheckboxTap,
                    child: Padding(
                      padding: const EdgeInsets.only(left: 4),
                      child: Icon(
                        isSelected
                            ? PhosphorIconsFill.checkSquare
                            : (isPreviewed
                                  ? PhosphorIconsBold.caretRight
                                  : PhosphorIconsRegular.square),
                        size: isSelected ? 15 : 13,
                        color: isSelected
                            ? colors.primaryBright
                            : colors.textMuted,
                      ),
                    ),
                  )
                else if (isSelected)
                  Icon(
                    PhosphorIconsBold.check,
                    size: 12,
                    color: colors.primaryBright,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SubcategoryCheckTile extends StatelessWidget {
  const _SubcategoryCheckTile({
    super.key,
    required this.label,
    required this.checked,
    required this.onTap,
  });

  final String label;
  final bool checked;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Material(
      type: MaterialType.transparency,
      borderRadius: AppRadius.inputAll,
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.inputAll,
        child: Container(
          constraints: const BoxConstraints(minHeight: 48),
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
          decoration: BoxDecoration(
            color: checked ? colors.skyLight : colors.surfaceCard,
            borderRadius: AppRadius.inputAll,
            border: Border.all(
              color: checked ? colors.primaryBright : colors.border,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 16,
                height: 16,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: checked ? colors.primaryBright : colors.surfaceCard,
                  borderRadius: AppRadius.xsAll,
                  border: Border.all(
                    color: checked ? colors.primaryBright : colors.textMuted,
                  ),
                ),
                child: checked
                    ? Icon(
                        PhosphorIconsBold.check,
                        size: 11,
                        color: colors.surfaceCard,
                      )
                    : null,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.caption.copyWith(
                    color: checked ? colors.primaryBright : colors.textPrimary,
                    fontWeight: checked ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
