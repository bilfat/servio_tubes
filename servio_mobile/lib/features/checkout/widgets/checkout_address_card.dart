import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/constants/servio_city_coverage.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/form_validators.dart';
import '../../../features/location/models/saved_address.dart';
import '../../../features/location/services/address_geocoding_service.dart';
import '../../../features/location/services/emsifa_region_service.dart';
import '../../../features/location/widgets/region_cascade_dropdowns.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/status_badge.dart';

/// Resolved 9-field recipient & address payload returned by [CheckoutAddressCard.showRecipientEditor].
class CheckoutRecipientDetails {
  const CheckoutRecipientDetails({
    required this.recipientName,
    required this.recipientPhone,
    required this.addressStreet,
    this.updatedAddress,
    this.saveToAddressBook = true,
  });

  final String recipientName;
  final String recipientPhone;
  final String addressStreet;
  final SavedAddress? updatedAddress;
  final bool saveToAddressBook;
}

/// Mandatory shipping address card for [ProductCheckoutScreen] (`CUST-17`).
class CheckoutAddressCard extends StatelessWidget {
  const CheckoutAddressCard({
    super.key,
    required this.recipientName,
    required this.recipientPhone,
    required this.addressStreet,
    required this.cityLabel,
    required this.onChangeLocation,
    this.onEditRecipient,
    this.onManageAddresses,
    this.isGpsActive = false,
  });

  final String recipientName;
  final String recipientPhone;
  final String addressStreet;
  final String cityLabel;
  final VoidCallback onChangeLocation;
  final VoidCallback? onEditRecipient;
  final VoidCallback? onManageAddresses;
  final bool isGpsActive;

  /// Opens a 9-field modal bottom sheet to edit recipient details & address hierarchy.
  static Future<CheckoutRecipientDetails?> showRecipientEditor(
    BuildContext context, {
    required String recipientName,
    required String recipientPhone,
    required String addressStreet,
    SavedAddress? initialAddress,
    EmsifaRegionService? regionService,
  }) {
    final editorKey = GlobalKey<_RecipientEditorFormState>();
    return ServioBottomSheet.show<CheckoutRecipientDetails>(
      context,
      title: 'Detail Penerima',
      subtitle: 'Lengkapi 9 data alamat penerima untuk akurasi kurir & buku alamat',
      stickyFooter: ServioButton.primary(
        label: 'Simpan Detail Penerima',
        onPressed: () => editorKey.currentState?.submit(),
      ),
      child: _RecipientEditorForm(
        key: editorKey,
        initialName: recipientName,
        initialPhone: recipientPhone,
        initialStreet: addressStreet,
        initialAddress: initialAddress,
        regionService: regionService,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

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
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      PhosphorIconsFill.mapPin,
                      size: 20,
                      color: colors.primaryBright,
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Flexible(
                      child: Text(
                        'Alamat Pengiriman',
                        style: textTheme.h3.copyWith(color: colors.textPrimary),
                      ),
                    ),
                  ],
                ),
                TextButton(
                  key: const ValueKey('checkout_change_address_button'),
                  onPressed: onChangeLocation,
                  child: const Text('Ubah'),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          SizedBox(
            width: double.infinity,
            child: Wrap(
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  recipientName,
                  style: textTheme.bodyPrimary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  recipientPhone,
                  style: AppTypography.tabularStyle(
                    textTheme.bodySecondary.copyWith(
                      color: colors.textSecondary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
                if (isGpsActive)
                  const StatusBadge(
                    label: 'GPS Aktif',
                    tone: StatusBadgeTone.success,
                    compact: true,
                  ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            addressStreet,
            style: textTheme.bodySecondary.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            cityLabel,
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
          if (onEditRecipient != null || onManageAddresses != null) ...[
            const SizedBox(height: AppSpacing.sm),
            Wrap(
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              children: [
                if (onEditRecipient != null)
                  ServioButton.outline(
                    label: 'Edit Penerima',
                    icon: PhosphorIconsRegular.pencilSimple,
                    isExpanded: false,
                    onPressed: onEditRecipient,
                  ),
                if (onManageAddresses != null)
                  ServioButton.outline(
                    key: const ValueKey('checkout_manage_addresses_btn'),
                    label: 'Buku Alamat',
                    icon: PhosphorIconsRegular.addressBook,
                    isExpanded: false,
                    onPressed: onManageAddresses,
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _RecipientEditorForm extends StatefulWidget {
  const _RecipientEditorForm({
    super.key,
    required this.initialName,
    required this.initialPhone,
    required this.initialStreet,
    this.initialAddress,
    this.regionService,
  });

  final String initialName;
  final String initialPhone;
  final String initialStreet;
  final SavedAddress? initialAddress;
  final EmsifaRegionService? regionService;

  @override
  State<_RecipientEditorForm> createState() => _RecipientEditorFormState();
}

class _RecipientEditorFormState extends State<_RecipientEditorForm> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController;
  late final TextEditingController _phoneController;
  late final TextEditingController _streetController;
  late final TextEditingController _blockDetailController;
  late final TextEditingController _rtRwController;
  late final TextEditingController _postalController;
  late final TextEditingController _landmarkController;
  late final EmsifaRegionService _regionService;
  late final bool _ownsRegionService;
  late final AddressGeocodingService _geocodingService;
  bool _isSubmitting = false;

  String _label = 'Rumah';
  String? _province;
  String? _city;
  String? _district;
  String? _village;
  bool _saveToAddressBook = true;

  List<EmsifaRegionItem> _provinces = const <EmsifaRegionItem>[];
  List<EmsifaRegionItem> _regencies = const <EmsifaRegionItem>[];
  List<EmsifaRegionItem> _districts = const <EmsifaRegionItem>[];
  List<EmsifaRegionItem> _villages = const <EmsifaRegionItem>[];
  bool _loadingProvinces = false;
  bool _loadingRegencies = false;
  bool _loadingDistricts = false;
  bool _loadingVillages = false;
  String? _apiError;
  bool _hasManualRegionSelection = false;
  int _provincesReqId = 0;
  int _regenciesReqId = 0;
  int _districtsReqId = 0;
  int _villagesReqId = 0;

  @override
  void initState() {
    super.initState();
    _ownsRegionService = widget.regionService == null;
    _regionService = widget.regionService ?? EmsifaRegionService();
    _geocodingService = AddressGeocodingService();

    final initial = widget.initialAddress;
    _nameController = TextEditingController(text: widget.initialName);
    _phoneController = TextEditingController(text: widget.initialPhone);
    _streetController = TextEditingController(
      text: initial?.streetAddress.isNotEmpty == true
          ? initial!.streetAddress
          : widget.initialStreet,
    );
    _blockDetailController = TextEditingController();
    _rtRwController = TextEditingController(text: initial?.rtRw ?? '');
    _postalController = TextEditingController(
      text: initial?.postalCode ?? '',
    );
    _landmarkController = TextEditingController(text: initial?.landmark ?? '');

    if (initial != null) {
      _label = initial.label;
      if (initial.province.trim().isNotEmpty) {
        _province = initial.province;
      }
      if (initial.city.trim().isNotEmpty) {
        _city = initial.city;
      }
      if (initial.district.trim().isNotEmpty) {
        _district = initial.district;
      }
      if (initial.village.trim().isNotEmpty) {
        _village = initial.village;
      }
    }
    _loadProvinces();
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _streetController.dispose();
    _blockDetailController.dispose();
    _rtRwController.dispose();
    _postalController.dispose();
    _landmarkController.dispose();
    _geocodingService.close();
    if (_ownsRegionService) {
      _regionService.close();
    }
    super.dispose();
  }

  Future<void> _loadProvinces() async {
    final reqId = ++_provincesReqId;
    if (!mounted) return;
    setState(() {
      _loadingProvinces = true;
      _apiError = null;
    });
    try {
      final list = await _regionService.getProvinces();
      if (!mounted || reqId != _provincesReqId) return;
      setState(() {
        _provinces = list;
        _loadingProvinces = false;
      });
      if (!_hasManualRegionSelection && _province != null) {
        final matched = _findBestMatch(list, _province!);
        if (matched != null) {
          setState(() => _province = matched.name);
          await _loadRegencies(matched.id, preserveInitial: true);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _provincesReqId) return;
      setState(() {
        _loadingProvinces = false;
        _apiError = 'Gagal memuat daftar provinsi dari API Wilayah.';
      });
    }
  }

  Future<void> _loadRegencies(
    String provinceId, {
    bool preserveInitial = false,
  }) async {
    final reqId = ++_regenciesReqId;
    if (!mounted) return;
    setState(() {
      _loadingRegencies = true;
      _apiError = null;
    });
    try {
      final list = await _regionService.getRegencies(provinceId);
      if (!mounted || reqId != _regenciesReqId) return;
      setState(() {
        _regencies = list;
        _loadingRegencies = false;
      });
      if (preserveInitial && !_hasManualRegionSelection && _city != null) {
        final matched = _findBestMatch(list, _city!);
        if (matched != null) {
          setState(() => _city = matched.name);
          await _loadDistricts(matched.id, preserveInitial: true);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _regenciesReqId) return;
      setState(() {
        _loadingRegencies = false;
        _apiError = 'Gagal memuat daftar kota/kabupaten.';
      });
    }
  }

  Future<void> _loadDistricts(
    String regencyId, {
    bool preserveInitial = false,
  }) async {
    final reqId = ++_districtsReqId;
    if (!mounted) return;
    setState(() {
      _loadingDistricts = true;
      _apiError = null;
    });
    try {
      final list = await _regionService.getDistricts(regencyId);
      if (!mounted || reqId != _districtsReqId) return;
      setState(() {
        _districts = list;
        _loadingDistricts = false;
      });
      if (preserveInitial && !_hasManualRegionSelection && _district != null) {
        final matched = _findBestMatch(list, _district!);
        if (matched != null) {
          setState(() => _district = matched.name);
          await _loadVillages(matched.id, preserveInitial: true);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _districtsReqId) return;
      setState(() {
        _loadingDistricts = false;
        _apiError = 'Gagal memuat daftar kecamatan.';
      });
    }
  }

  Future<void> _loadVillages(
    String districtId, {
    bool preserveInitial = false,
  }) async {
    final reqId = ++_villagesReqId;
    if (!mounted) return;
    setState(() {
      _loadingVillages = true;
      _apiError = null;
    });
    try {
      final list = await _regionService.getVillages(districtId);
      if (!mounted || reqId != _villagesReqId) return;
      setState(() {
        _villages = list;
        _loadingVillages = false;
      });
      if (preserveInitial && !_hasManualRegionSelection && _village != null) {
        final matched = _findBestMatch(list, _village!);
        if (matched != null) {
          setState(() => _village = matched.name);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _villagesReqId) return;
      setState(() {
        _loadingVillages = false;
        _apiError = 'Gagal memuat daftar kelurahan.';
      });
    }
  }

  EmsifaRegionItem? _findBestMatch(List<EmsifaRegionItem> items, String name) {
    final target = name.trim().toLowerCase();
    if (target.isEmpty) return null;
    for (final item in items) {
      if (item.name.toLowerCase() == target) return item;
    }
    final stripped = target.replaceFirst(
      RegExp(r'^(kota adm\.|kota|kabupaten|kab\.)\s+'),
      '',
    );
    for (final item in items) {
      final n = item.name.toLowerCase();
      if (n.contains(stripped) || stripped.contains(n)) return item;
    }
    return null;
  }

  Future<void> submit() async {
    if (_isSubmitting) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _isSubmitting = true);
    try {
      final resolvedProvince =
          (_province ?? widget.initialAddress?.province ?? '').trim();
      final resolvedCity = (_city ?? widget.initialAddress?.city ?? '').trim();
      final resolvedDistrict =
          (_district ?? widget.initialAddress?.district ?? '').trim();
      final resolvedVillage = (_village ?? '').trim();
      final rawStreet = _streetController.text.trim();
      final blockDetail = _blockDetailController.text.trim();
      final composedStreet = blockDetail.isEmpty ||
              rawStreet.toLowerCase().contains(blockDetail.toLowerCase())
          ? rawStreet
          : '$rawStreet, $blockDetail';
      final officialCity = ServioCityCoverage.findCityByName(resolvedCity) ??
          AddressGeocodingService.resolveOfficialCity(resolvedCity);
      final rawPostal = _postalController.text.trim();
      final resolvedPostal = rawPostal.isNotEmpty
          ? rawPostal
          : (widget.initialAddress?.postalCode ?? '').trim();

      final initial = widget.initialAddress;
      final hasInitialValidCoords = initial != null &&
          AddressGeocodingService.isValidIndonesiaCoord(
            initial.latitude,
            initial.longitude,
          );
      final locationChanged = initial == null ||
          rawStreet.toLowerCase() != initial.streetAddress.trim().toLowerCase() ||
          resolvedCity.toLowerCase() != initial.city.trim().toLowerCase() ||
          resolvedDistrict.toLowerCase() != initial.district.trim().toLowerCase() ||
          resolvedVillage.toLowerCase() != initial.village.trim().toLowerCase();

      double resolvedLat = hasInitialValidCoords
          ? initial.latitude
          : (officialCity?.latitude ?? -6.2615);
      double resolvedLng = hasInitialValidCoords
          ? initial.longitude
          : (officialCity?.longitude ?? 106.8106);

      if (locationChanged || !hasInitialValidCoords) {
        final geocoded = await _geocodingService
            .forwardGeocode(
              street: rawStreet,
              village: resolvedVillage,
              district: resolvedDistrict,
              city: resolvedCity,
              province: resolvedProvince,
            )
            .timeout(const Duration(seconds: 4), onTimeout: () => null);
        if (geocoded != null) {
          resolvedLat = geocoded.latitude;
          resolvedLng = geocoded.longitude;
        } else if (officialCity != null) {
          resolvedLat = officialCity.latitude;
          resolvedLng = officialCity.longitude;
        }
      }

      if (!mounted) return;
      final resolvedAddress = SavedAddress(
        id: initial?.id ??
            'addr-chk-${DateTime.now().microsecondsSinceEpoch}',
        label: _label.trim().isEmpty ? 'Rumah' : _label.trim(),
        recipientName: _nameController.text.trim(),
        phone: _phoneController.text.trim(),
        province: resolvedProvince,
        city: resolvedCity,
        district: resolvedDistrict,
        village: resolvedVillage,
        postalCode: resolvedPostal,
        streetAddress: composedStreet,
        rtRw: _rtRwController.text.trim().isEmpty
            ? null
            : _rtRwController.text.trim(),
        landmark: _landmarkController.text.trim().isNotEmpty
            ? _landmarkController.text.trim()
            : null,
        latitude: resolvedLat,
        longitude: resolvedLng,
        isDefault: initial?.isDefault ?? false,
        cityCode: officialCity?.code ?? initial?.cityCode,
      );
      Navigator.of(context).pop(
        CheckoutRecipientDetails(
          recipientName: _nameController.text.trim(),
          recipientPhone: _phoneController.text.trim(),
          addressStreet: resolvedAddress.fullAddress,
          updatedAddress: resolvedAddress,
          saveToAddressBook: _saveToAddressBook,
        ),
      );
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          ServioTextField(
            controller: _nameController,
            label: 'Nama Penerima',
            hint: 'Masukkan nama lengkap penerima',
            prefixIcon: PhosphorIconsRegular.user,
            validator: (v) =>
                FormValidators.validateRequired(v, 'Nama penerima'),
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            controller: _phoneController,
            label: 'Nomor Telepon',
            hint: '08xxxxxxxxxx',
            prefixIcon: PhosphorIconsRegular.phone,
            keyboardType: TextInputType.phone,
            validator: FormValidators.validatePhone,
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            controller: _streetController,
            label: 'Alamat Jalan & Patokan',
            hint: 'Nama jalan, nomor rumah, blok',
            prefixIcon: PhosphorIconsRegular.house,
            maxLines: 2,
            validator: (v) =>
                FormValidators.validateRequired(v, 'Alamat jalan'),
          ),
          const SizedBox(height: AppSpacing.md),
          Wrap(
            spacing: AppSpacing.xs,
            runSpacing: AppSpacing.xs,
            children: ['Rumah', 'Kantor', 'Apartemen']
                .map(
                  (opt) => ChoiceChip(
                    label: Text(opt),
                    selected: _label == opt,
                    onSelected: (_) => setState(() => _label = opt),
                  ),
                )
                .toList(growable: false),
          ),
          const SizedBox(height: AppSpacing.md),
          RegionCascadeDropdowns(
            provinces: _provinces,
            regencies: _regencies,
            districts: _districts,
            villages: _villages,
            selectedProvince: _province,
            selectedCity: _city,
            selectedDistrict: _district,
            selectedVillage: _village,
            postalCode: _postalController.text,
            loadingProvinces: _loadingProvinces,
            loadingRegencies: _loadingRegencies,
            loadingDistricts: _loadingDistricts,
            loadingVillages: _loadingVillages,
            apiError: _apiError,
            onRetry: _loadProvinces,
            onProvinceChanged: (value) {
              _hasManualRegionSelection = true;
              setState(() {
                _province = value;
                _city = null;
                _district = null;
                _village = null;
                _regencies = const [];
                _districts = const [];
                _villages = const [];
              });
              final prov = _provinces.where((p) => p.name == value).firstOrNull;
              if (prov != null) _loadRegencies(prov.id);
            },
            onCityChanged: (value) {
              _hasManualRegionSelection = true;
              setState(() {
                _city = value;
                _district = null;
                _village = null;
                _districts = const [];
                _villages = const [];
              });
              final reg = _regencies.where((r) => r.name == value).firstOrNull;
              if (reg != null) _loadDistricts(reg.id);
            },
            onDistrictChanged: (value) {
              _hasManualRegionSelection = true;
              setState(() {
                _district = value;
                _village = null;
                _villages = const [];
              });
              final dist = _districts.where((d) => d.name == value).firstOrNull;
              if (dist != null) _loadVillages(dist.id);
            },
            onVillageChanged: (value) {
              _hasManualRegionSelection = true;
              setState(() {
                _village = value;
                final match = _villages.where((v) => v.name == value).firstOrNull;
                if (match?.postalCode != null && match!.postalCode!.isNotEmpty) {
                  _postalController.text = match.postalCode!;
                }
              });
            },
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            key: const ValueKey('checkout_block_detail_field'),
            controller: _blockDetailController,
            label: 'Detail Alamat / Blok, No., Lantai (Opsional)',
            hint: 'Contoh: Blok A No. 12, Lt. 2',
            prefixIcon: PhosphorIconsRegular.buildings,
          ),
          const SizedBox(height: AppSpacing.md),
          Row(
            children: [
              Expanded(
                child: ServioTextField(
                  key: const ValueKey('checkout_rtrw_field'),
                  controller: _rtRwController,
                  label: 'RT / RW',
                  hint: '004/002',
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: ServioTextField(
                  key: const ValueKey('checkout_postal_field'),
                  controller: _postalController,
                  label: 'Kode Pos',
                  keyboardType: TextInputType.number,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            controller: _landmarkController,
            label: 'Patokan Lokasi (Opsional)',
            hint: 'Contoh: Sebelah apotek atau gerbang biru',
          ),
          const SizedBox(height: AppSpacing.sm),
          InkWell(
            key: const ValueKey('checkout_save_to_book_checkbox'),
            onTap: () =>
                setState(() => _saveToAddressBook = !_saveToAddressBook),
            borderRadius: AppRadius.inputAll,
            child: Row(
              children: [
                Checkbox(
                  value: _saveToAddressBook,
                  onChanged: (val) =>
                      setState(() => _saveToAddressBook = val ?? true),
                ),
                Expanded(
                  child: Text(
                    'Sinkronkan ke Buku Alamat saya',
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
