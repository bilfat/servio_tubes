import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/utils/form_validators.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../models/saved_address.dart';
import '../services/address_geocoding_service.dart';
import '../services/emsifa_region_service.dart';
import 'address_form_detail_fields.dart';
import 'address_map_pin_preview.dart';
import 'region_cascade_dropdowns.dart';

/// Live draft coordinates & address fields emitted while filling [AddressCascadingForm].
class AddressCascadingDraft {
  const AddressCascadingDraft({
    required this.province,
    required this.city,
    required this.cityCode,
    required this.district,
    required this.village,
    required this.street,
    required this.notes,
    required this.latitude,
    required this.longitude,
  });

  final String province;
  final String city;
  final String cityCode;
  final String district;
  final String village;
  final String street;
  final String notes;
  final double latitude;
  final double longitude;
}

/// Cascading `Provinsi -> Kota/Kabupaten -> Kecamatan -> Kelurahan` address form (`CUST-02`, `CUST-27`).
class AddressCascadingForm extends StatefulWidget {
  const AddressCascadingForm({
    super.key,
    required this.isCustomer,
    required this.onSubmit,
    this.initialAddress,
    this.requireRecipientFields = false,
    this.submitLabel = 'Simpan & Gunakan Alamat',
    this.showSubmitButton = true,
    this.defaultRecipientName,
    this.defaultPhone,
    this.onDraftChanged,
    this.regionService,
    this.geocodingService,
  });

  final bool isCustomer;
  final FutureOr<void> Function(SavedAddress) onSubmit;
  final SavedAddress? initialAddress;
  final bool requireRecipientFields;
  final String submitLabel;
  final bool showSubmitButton;
  final String? defaultRecipientName;
  final String? defaultPhone;
  final ValueChanged<AddressCascadingDraft>? onDraftChanged;
  final EmsifaRegionService? regionService;
  final AddressGeocodingService? geocodingService;

  @visibleForTesting
  static Future<
    ({
      double latitude,
      double longitude,
      String? province,
      String? city,
      String? district,
      String? village,
      String? postalCode,
      String? street,
    })?
  >
  Function()? debugGpsOverride;

  @override
  State<AddressCascadingForm> createState() => AddressCascadingFormState();
}

class AddressCascadingFormState extends State<AddressCascadingForm> {
  final _formKey = GlobalKey<FormState>();
  final _customLabelController = TextEditingController();
  final _recipientController = TextEditingController();
  final _phoneController = TextEditingController();
  final _streetController = TextEditingController();
  final _blockDetailController = TextEditingController();
  final _rtRwController = TextEditingController();
  final _postalCodeController = TextEditingController();
  final _landmarkController = TextEditingController();

  late final EmsifaRegionService _regionService;
  late final bool _ownsRegionService;
  late final AddressGeocodingService _geocodingService;
  late final bool _ownsGeocodingService;

  String _selectedLabel = 'Rumah';
  String? _selectedProvince;
  String? _selectedCity;
  String? _selectedDistrict;
  String? _selectedVillage;
  bool _isDefault = false;
  double _latitude = -6.2615;
  double _longitude = 106.8106;
  bool _isSubmitting = false;
  bool _isGeocodingMap = false;
  bool _isPinLocked = false;
  bool _manuallyAdjustedPin = false;
  String? _coordSourceLabel;
  Timer? _geocodeDebounce;
  int _geocodeReqId = 0;
  Future<void>? _activeGeocodeFuture;

  List<EmsifaRegionItem> _provinces = const [];
  List<EmsifaRegionItem> _regencies = const [];
  List<EmsifaRegionItem> _districts = const [];
  List<EmsifaRegionItem> _villages = const [];

  bool _loadingProvinces = false;
  bool _loadingRegencies = false;
  bool _loadingDistricts = false;
  bool _loadingVillages = false;
  String? _apiError;
  int _provincesReqId = 0;
  int _regenciesReqId = 0;
  int _districtsReqId = 0;
  int _villagesReqId = 0;
  bool _hasManualRegionSelection = false;

  static const List<String> _labelOptions = [
    'Rumah',
    'Kantor',
    'Apartemen',
    'Lainnya',
  ];

  @override
  void initState() {
    super.initState();
    _ownsRegionService = widget.regionService == null;
    _regionService = widget.regionService ?? EmsifaRegionService();
    _ownsGeocodingService = widget.geocodingService == null;
    _geocodingService = widget.geocodingService ?? AddressGeocodingService();

    final initial = widget.initialAddress;
    if (initial != null) {
      if (const ['Rumah', 'Kantor', 'Apartemen'].contains(initial.label)) {
        _selectedLabel = initial.label;
      } else if (initial.label.trim().isNotEmpty) {
        _selectedLabel = 'Lainnya';
        _customLabelController.text = initial.label;
      }

      _recipientController.text = initial.recipientName;
      _phoneController.text = initial.phone;
      _streetController.text = initial.streetAddress;
      _rtRwController.text = initial.rtRw ?? '';
      _postalCodeController.text = initial.postalCode;
      _landmarkController.text = initial.landmark ?? '';
      _isDefault = initial.isDefault;
      _latitude = initial.latitude;
      _longitude = initial.longitude;
      _isPinLocked = true;
      _coordSourceLabel = 'Koordinat tersimpan';

      if (initial.province.trim().isNotEmpty) {
        _selectedProvince = initial.province;
      }
      if (initial.city.trim().isNotEmpty) {
        _selectedCity = initial.city;
      }
      if (initial.district.trim().isNotEmpty) {
        _selectedDistrict = initial.district;
      }
      if (initial.village.trim().isNotEmpty) {
        _selectedVillage = initial.village;
      }
    } else {
      if (widget.defaultRecipientName?.trim().isNotEmpty == true) {
        _recipientController.text = widget.defaultRecipientName!.trim();
      }
      if (widget.defaultPhone?.trim().isNotEmpty == true) {
        _phoneController.text = widget.defaultPhone!.trim();
      }
    }

    _streetController.addListener(_onStreetAddressChanged);
    _blockDetailController.addListener(_emitDraftChanged);
    _landmarkController.addListener(_emitDraftChanged);
    Future.microtask(_loadProvinces);
  }

  @override
  void dispose() {
    _geocodeDebounce?.cancel();
    _streetController.removeListener(_onStreetAddressChanged);
    _blockDetailController.removeListener(_emitDraftChanged);
    _landmarkController.removeListener(_emitDraftChanged);
    _customLabelController.dispose();
    _recipientController.dispose();
    _phoneController.dispose();
    _streetController.dispose();
    _blockDetailController.dispose();
    _rtRwController.dispose();
    _postalCodeController.dispose();
    _landmarkController.dispose();
    if (_ownsRegionService) {
      _regionService.close();
    }
    if (_ownsGeocodingService) {
      _geocodingService.close();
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
      if (!_hasManualRegionSelection && _selectedProvince?.trim().isNotEmpty == true) {
        final matched = _findBestMatch(list, _selectedProvince!);
        if (matched != null) {
          setState(() => _selectedProvince = matched.name);
          await _loadRegencies(matched.id, preserveInitial: true);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _provincesReqId) return;
      setState(() {
        _provinces = const <EmsifaRegionItem>[];
        _loadingProvinces = false;
        _apiError =
            'Gagal terhubung ke API Wilayah Indonesia. Silakan coba lagi.';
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
      if (preserveInitial && !_hasManualRegionSelection && _selectedCity != null) {
        final matched = _findBestMatch(list, _selectedCity!);
        if (matched != null) {
          setState(() => _selectedCity = matched.name);
          await _loadDistricts(matched.id, preserveInitial: true);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _regenciesReqId) return;
      setState(() {
        _regencies = const <EmsifaRegionItem>[];
        _loadingRegencies = false;
        _apiError = 'Gagal memuat daftar Kota/Kabupaten. Silakan coba lagi.';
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
      if (preserveInitial &&
          !_hasManualRegionSelection &&
          _selectedDistrict != null) {
        final matched = _findBestMatch(list, _selectedDistrict!);
        if (matched != null) {
          setState(() => _selectedDistrict = matched.name);
          await _loadVillages(matched.id, preserveInitial: true);
        }
      }
    } catch (_) {
      if (!mounted || reqId != _districtsReqId) return;
      setState(() {
        _loadingDistricts = false;
        _apiError = 'Gagal memuat daftar Kecamatan. Silakan coba lagi.';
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
        if (preserveInitial &&
            !_hasManualRegionSelection &&
            _selectedVillage != null) {
          final matched = _findBestMatch(list, _selectedVillage!);
          if (matched != null) _selectedVillage = matched.name;
        }
      });
    } catch (_) {
      if (!mounted || reqId != _villagesReqId) return;
      setState(() {
        _loadingVillages = false;
        _apiError = 'Gagal memuat daftar Kelurahan/Desa. Silakan coba lagi.';
      });
    }
  }

  EmsifaRegionItem? _findBestMatch(
    List<EmsifaRegionItem> items,
    String targetName,
  ) {
    final cleanTarget = targetName.trim().toLowerCase();
    if (cleanTarget.isEmpty) return null;
    for (final item in items) {
      if (item.name.toLowerCase() == cleanTarget) return item;
    }
    final strippedTarget = cleanTarget.replaceFirst(
      RegExp(r'^(kota adm\.|kota|kabupaten|kab\.)\s+'),
      '',
    );
    for (final item in items) {
      final cleanItem = item.name.toLowerCase();
      if (cleanItem == strippedTarget ||
          cleanItem.contains(strippedTarget) ||
          strippedTarget.contains(cleanItem)) {
        return item;
      }
    }
    return null;
  }

  void _onProvinceChanged(String? value) {
    _hasManualRegionSelection = true;
    _provincesReqId++;
    _regenciesReqId++;
    _districtsReqId++;
    _villagesReqId++;
    setState(() {
      _selectedProvince = value;
      _selectedCity = null;
      _selectedDistrict = null;
      _selectedVillage = null;
      _regencies = const [];
      _districts = const [];
      _villages = const [];
      _loadingRegencies = false;
      _loadingDistricts = false;
      _loadingVillages = false;
      _postalCodeController.clear();
    });
    if (value != null) {
      final matched = _provinces.where((p) => p.name == value).firstOrNull;
      if (matched != null) _loadRegencies(matched.id);
    }
    _emitDraftChanged();
  }

  void _onCityChanged(String? value) {
    _hasManualRegionSelection = true;
    _regenciesReqId++;
    _districtsReqId++;
    _villagesReqId++;
    setState(() {
      _selectedCity = value;
      _selectedDistrict = null;
      _selectedVillage = null;
      _districts = const [];
      _villages = const [];
      _loadingDistricts = false;
      _loadingVillages = false;
      _postalCodeController.clear();
      if (value != null) {
        final official = AddressGeocodingService.resolveOfficialCity(value);
        if (official != null) {
          _latitude = official.latitude;
          _longitude = official.longitude;
        }
      }
    });
    _emitDraftChanged();
    if (value != null) {
      final matched = _regencies.where((r) => r.name == value).firstOrNull;
      if (matched != null) _loadDistricts(matched.id);
    }
  }

  void _onDistrictChanged(String? value) {
    _hasManualRegionSelection = true;
    _districtsReqId++;
    _villagesReqId++;
    setState(() {
      _selectedDistrict = value;
      _selectedVillage = null;
      _villages = const [];
      _loadingVillages = false;
      final estimated = EmsifaRegionService.estimatePostalCode(value);
      if (estimated != null) {
        _postalCodeController.text = estimated;
      } else {
        _postalCodeController.clear();
      }
    });
    _emitDraftChanged();
    if (value != null) {
      final matched = _districts.where((d) => d.name == value).firstOrNull;
      if (matched != null) _loadVillages(matched.id);
    }
  }

  void _onVillageChanged(String? value) {
    _hasManualRegionSelection = true;
    _villagesReqId++;
    setState(() {
      _selectedVillage = value;
      final match = _villages.where((v) => v.name == value).firstOrNull;
      if (match?.postalCode != null && match!.postalCode!.isNotEmpty) {
        _postalCodeController.text = match.postalCode!;
      }
      if (!_manuallyAdjustedPin) {
        _isPinLocked = false;
      }
    });
    _emitDraftChanged();
    _scheduleGeocode();
  }

  void _onStreetAddressChanged() {
    _emitDraftChanged();
    if (_manuallyAdjustedPin && _isPinLocked) return;
    if (_coordSourceLabel == 'Dari GPS perangkat') {
      _isPinLocked = false;
    }
    if (_streetController.text.trim().length < 4) return;
    _scheduleGeocode();
  }

  void _scheduleGeocode({bool immediate = false}) {
    _geocodeDebounce?.cancel();
    if (immediate) {
      unawaited(_runGeocode());
      return;
    }
    _geocodeDebounce = Timer(
      const Duration(milliseconds: 650),
      () => unawaited(_runGeocode()),
    );
  }

  Future<void> _runGeocode() {
    final fut = _geocodeCurrentAddress();
    _activeGeocodeFuture = fut;
    return fut.whenComplete(() {
      if (identical(_activeGeocodeFuture, fut)) {
        _activeGeocodeFuture = null;
      }
    });
  }

  Future<void> _geocodeCurrentAddress() async {
    final street = _streetController.text.trim();
    if (street.isEmpty &&
        (_selectedVillage ?? '').isEmpty &&
        (_selectedDistrict ?? '').isEmpty &&
        (_selectedCity ?? '').isEmpty) {
      return;
    }

    final reqId = ++_geocodeReqId;
    if (mounted) {
      setState(() => _isGeocodingMap = true);
    }

    final point = await _geocodingService.forwardGeocode(
      street: street,
      village: _selectedVillage,
      district: _selectedDistrict,
      city: _selectedCity,
      province: _selectedProvince,
    );

    if (!mounted || reqId != _geocodeReqId) return;
    setState(() {
      _isGeocodingMap = false;
      if (point != null) {
        _latitude = point.latitude;
        _longitude = point.longitude;
        _coordSourceLabel = point.sourceLabel;
      }
    });
    _emitDraftChanged();
  }

  /// Flushes any pending geocoding before validating and building the [SavedAddress].
  Future<SavedAddress?> validateAndBuildResolvedAddress() async {
    final form = _formKey.currentState;
    if (form == null || !form.validate()) return null;
    if ((_selectedProvince ?? '').trim().isEmpty ||
        (_selectedCity ?? '').trim().isEmpty ||
        (_selectedDistrict ?? '').trim().isEmpty) {
      return null;
    }

    if (_geocodeDebounce?.isActive == true) {
      _geocodeDebounce?.cancel();
      if (!_manuallyAdjustedPin) {
        await _runGeocode().timeout(
          const Duration(seconds: 5),
          onTimeout: () {},
        );
      }
    } else if (_activeGeocodeFuture != null) {
      await _activeGeocodeFuture!.timeout(
        const Duration(seconds: 5),
        onTimeout: () {},
      );
    } else if (!_manuallyAdjustedPin &&
        (_coordSourceLabel == null ||
            _coordSourceLabel == 'Dari GPS perangkat')) {
      await _runGeocode().timeout(
        const Duration(seconds: 5),
        onTimeout: () {},
      );
    }

    if (!mounted) return null;
    return validateAndBuildAddress();
  }

  void _retryFailedLoad() {
    final preserveInitial = !_hasManualRegionSelection;
    if (_provinces.isEmpty) {
      _loadProvinces();
      return;
    }
    if (_selectedProvince != null && _regencies.isEmpty) {
      final prov = _provinces
          .where((p) => p.name == _selectedProvince)
          .firstOrNull;
      if (prov != null) _loadRegencies(prov.id, preserveInitial: preserveInitial);
      return;
    }
    if (_selectedCity != null && _districts.isEmpty) {
      final city = _regencies.where((r) => r.name == _selectedCity).firstOrNull;
      if (city != null) _loadDistricts(city.id, preserveInitial: preserveInitial);
      return;
    }
    if (_selectedDistrict != null && _villages.isEmpty) {
      final dist = _districts
          .where((d) => d.name == _selectedDistrict)
          .firstOrNull;
      if (dist != null) _loadVillages(dist.id, preserveInitial: preserveInitial);
    }
  }

  Future<void> _applyGpsAutofill() async {
    try {
      final debugOverride = AddressCascadingForm.debugGpsOverride;
      if (debugOverride != null) {
        final data = await debugOverride();
        if (data == null || !mounted) return;
        _hasManualRegionSelection = false;
        setState(() {
          _loadingProvinces = false;
          _loadingRegencies = false;
          _loadingDistricts = false;
          _loadingVillages = false;
          _apiError = null;
          if (data.province != null) _selectedProvince = data.province;
          if (data.city != null) _selectedCity = data.city;
          if (data.district != null) _selectedDistrict = data.district;
          if (data.village != null) _selectedVillage = data.village;
          if (data.postalCode != null) {
            _postalCodeController.text = data.postalCode!;
          }
          if (_streetController.text.trim().isEmpty && data.street != null) {
            _streetController.text = data.street!;
          }
          _latitude = data.latitude;
          _longitude = data.longitude;
          _isPinLocked = false;
          _manuallyAdjustedPin = false;
          _coordSourceLabel = 'Dari GPS perangkat';
        });
        _emitDraftChanged();
        FloatingToast.show(
          context,
          message: 'Lokasi GPS ${data.city ?? ''} terdeteksi & diisi otomatis.',
          type: ToastType.info,
        );
        return;
      }

      final result = await _geocodingService.detectAndReverseGeocode();
      if (!mounted) return;
      final data = result.data;
      if (data == null) {
        FloatingToast.show(
          context,
          message: result.errorMessage ?? 'Gagal membaca koordinat GPS perangkat.',
          type: ToastType.error,
        );
        return;
      }

      _hasManualRegionSelection = false;
      setState(() {
        _loadingProvinces = false;
        _loadingRegencies = false;
        _loadingDistricts = false;
        _loadingVillages = false;
        _apiError = null;
        _selectedProvince = data.province;
        _selectedCity = data.city;
        if (data.district != null && data.district!.isNotEmpty) {
          _selectedDistrict = data.district;
        }
        if (data.village != null && data.village!.isNotEmpty) {
          _selectedVillage = data.village;
        }
        if (data.postalCode != null && data.postalCode!.isNotEmpty) {
          _postalCodeController.text = data.postalCode!;
        }
        if (_streetController.text.trim().isEmpty &&
            data.street != null &&
            data.street!.isNotEmpty) {
          _streetController.text = data.street!;
        }
        _latitude = data.latitude;
        _longitude = data.longitude;
        _isPinLocked = false;
        _manuallyAdjustedPin = false;
        _coordSourceLabel = 'Dari GPS perangkat';
      });
      _emitDraftChanged();
      await _loadProvinces();
      if (!mounted) return;
      FloatingToast.show(
        context,
        message: 'Lokasi GPS ${data.city} terdeteksi & diisi otomatis.',
        type: ToastType.info,
      );
    } catch (_) {
      if (!mounted) return;
      FloatingToast.show(
        context,
        message: 'Gagal membaca koordinat GPS perangkat.',
        type: ToastType.error,
      );
    }
  }

  String _composeStreetAddress() {
    final street = _streetController.text.trim();
    final detail = _blockDetailController.text.trim();
    if (detail.isEmpty) return street;
    if (street.toLowerCase().contains(detail.toLowerCase())) return street;
    return '$street, $detail';
  }

  void _emitDraftChanged() {
    final cb = widget.onDraftChanged;
    if (cb == null || !mounted) return;
    final cityName = (_selectedCity ?? '').trim();
    final official = cityName.isNotEmpty
        ? AddressGeocodingService.resolveOfficialCity(cityName)
        : null;
    final isDefaultGps = (_latitude == -6.2615 && _longitude == 106.8106);
    final lat = (isDefaultGps && official != null)
        ? official.latitude
        : _latitude;
    final lng = (isDefaultGps && official != null)
        ? official.longitude
        : _longitude;
    final derivedCode = official?.code ??
        (cityName.isNotEmpty
            ? cityName
                .toUpperCase()
                .replaceAll(RegExp(r'[^A-Z0-9]+'), '-')
                .replaceAll(RegExp(r'^-|-$'), '')
            : '');
    cb(
      AddressCascadingDraft(
        province: (_selectedProvince ?? '').trim(),
        city: official?.label ?? cityName,
        cityCode: derivedCode,
        district: (_selectedDistrict ?? '').trim(),
        village: (_selectedVillage ?? '').trim(),
        street: _composeStreetAddress(),
        notes: _landmarkController.text.trim(),
        latitude: lat,
        longitude: lng,
      ),
    );
  }

  /// Validates the cascading address form and builds a [SavedAddress] draft if valid.
  SavedAddress? validateAndBuildAddress() {
    final form = _formKey.currentState;
    if (form == null || !form.validate()) return null;
    if ((_selectedProvince ?? '').trim().isEmpty ||
        (_selectedCity ?? '').trim().isEmpty ||
        (_selectedDistrict ?? '').trim().isEmpty) {
      return null;
    }

    final resolvedLabel = _selectedLabel == 'Lainnya' &&
            _customLabelController.text.trim().isNotEmpty
        ? _customLabelController.text.trim()
        : _selectedLabel;
    final recipient = _recipientController.text.trim();
    final phone = _phoneController.text.trim();
    final postal = _postalCodeController.text.trim();
    final rtRw = _rtRwController.text.trim();
    final cityName = _selectedCity!;
    final officialCity = AddressGeocodingService.resolveOfficialCity(cityName);
    final isDefaultGps = (_latitude == -6.2615 && _longitude == 106.8106);
    final resolvedLat = (isDefaultGps && officialCity != null)
        ? officialCity.latitude
        : _latitude;
    final resolvedLng = (isDefaultGps && officialCity != null)
        ? officialCity.longitude
        : _longitude;

    return SavedAddress(
      id: widget.initialAddress?.id ??
          'addr-${DateTime.now().microsecondsSinceEpoch}',
      label: resolvedLabel,
      recipientName: recipient,
      phone: phone,
      province: _selectedProvince!,
      city: officialCity?.label ?? cityName,
      district: _selectedDistrict!,
      village: (_selectedVillage ?? '').trim(),
      postalCode: postal,
      streetAddress: _composeStreetAddress(),
      rtRw: rtRw.isNotEmpty ? rtRw : null,
      landmark: _landmarkController.text.trim().isNotEmpty
          ? _landmarkController.text.trim()
          : null,
      latitude: resolvedLat,
      longitude: resolvedLng,
      isDefault: _isDefault,
      cityCode: officialCity?.code,
    );
  }

  Future<void> _handleSubmit() async {
    if (_isSubmitting) return;
    final isValidForm = _formKey.currentState?.validate() ?? false;
    if (!isValidForm ||
        (_selectedProvince ?? '').trim().isEmpty ||
        (_selectedCity ?? '').trim().isEmpty ||
        (_selectedDistrict ?? '').trim().isEmpty) {
      FloatingToast.show(
        context,
        message: 'Lengkapi Provinsi, Kota/Kabupaten, Kecamatan, dan Alamat jalan terlebih dahulu.',
        type: ToastType.warning,
      );
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      final newAddress = await validateAndBuildResolvedAddress();
      if (newAddress == null || !mounted) return;
      await widget.onSubmit(newAddress);
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ServioButton.outline(
            key: const ValueKey('address_gps_autofill_btn'),
            label: 'Gunakan GPS Saat Ini (Isi Wilayah Otomatis)',
            icon: PhosphorIconsRegular.crosshair,
            onPressed: _applyGpsAutofill,
          ),
          const SizedBox(height: AppSpacing.md),
          AddressLabelSelector(
            options: _labelOptions,
            selectedLabel: _selectedLabel,
            customLabelController: _customLabelController,
            onSelectLabel: (label) => setState(() => _selectedLabel = label),
          ),
          const SizedBox(height: AppSpacing.md),
          RegionCascadeDropdowns(
            provinces: _provinces,
            regencies: _regencies,
            districts: _districts,
            villages: _villages,
            selectedProvince: _selectedProvince,
            selectedCity: _selectedCity,
            selectedDistrict: _selectedDistrict,
            selectedVillage: _selectedVillage,
            postalCode: _postalCodeController.text,
            loadingProvinces: _loadingProvinces,
            loadingRegencies: _loadingRegencies,
            loadingDistricts: _loadingDistricts,
            loadingVillages: _loadingVillages,
            apiError: _apiError,
            onRetry: _retryFailedLoad,
            onProvinceChanged: (v) {
              _manuallyAdjustedPin = false;
              _isPinLocked = false;
              _onProvinceChanged(v);
            },
            onCityChanged: (v) {
              _manuallyAdjustedPin = false;
              _isPinLocked = false;
              _onCityChanged(v);
              _scheduleGeocode();
            },
            onDistrictChanged: (v) {
              _manuallyAdjustedPin = false;
              _isPinLocked = false;
              _onDistrictChanged(v);
              _scheduleGeocode();
            },
            onVillageChanged: _onVillageChanged,
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            key: const ValueKey('address_street_field'),
            controller: _streetController,
            label: 'Alamat Jalan / Nama Jalan',
            hint: 'Contoh: Jl. Dharmawangsa Raya',
            prefixIcon: PhosphorIconsRegular.houseLine,
            maxLines: 2,
            validator: (value) {
              final requiredErr = FormValidators.validateRequired(
                value,
                'Alamat jalan',
              );
              if (requiredErr != null) return requiredErr;
              if (value!.trim().length < 5) {
                return 'Alamat jalan minimal 5 karakter';
              }
              return null;
            },
          ),
          const SizedBox(height: AppSpacing.md),
          AddressMapPinPreview(
            latitude: _latitude,
            longitude: _longitude,
            cityLabel: _selectedCity ?? '',
            isGeocoding: _isGeocodingMap,
            coordSourceLabel: _coordSourceLabel,
            onRelocateFromAddress: () {
              setState(() {
                _manuallyAdjustedPin = false;
                _isPinLocked = false;
              });
              _scheduleGeocode(immediate: true);
            },
            onAdjustPin: (nextLat, nextLng) {
              setState(() {
                _latitude = nextLat;
                _longitude = nextLng;
                _isPinLocked = true;
                _manuallyAdjustedPin = true;
                _coordSourceLabel = 'Terkunci manual';
              });
              _emitDraftChanged();
            },
          ),
          const SizedBox(height: AppSpacing.md),
          AddressDetailAndRecipientFields(
            blockDetailController: _blockDetailController,
            rtRwController: _rtRwController,
            postalCodeController: _postalCodeController,
            recipientController: _recipientController,
            phoneController: _phoneController,
            landmarkController: _landmarkController,
            requireRecipientFields: widget.requireRecipientFields,
            isDefault: _isDefault,
            onToggleDefault: (val) => setState(() => _isDefault = val),
          ),
          if (widget.showSubmitButton) ...[
            const SizedBox(height: AppSpacing.lg),
            ServioButton.primary(
              key: const ValueKey('address_submit_btn'),
              label: widget.submitLabel,
              icon: PhosphorIconsRegular.checkCircle,
              isLoading: _isSubmitting,
              onPressed: _isSubmitting ? null : _handleSubmit,
            ),
          ],
        ],
      ),
    );
  }
}
