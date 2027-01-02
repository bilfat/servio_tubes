import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/constants/servio_city_coverage.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/form_validators.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../models/saved_address.dart';
import '../services/emsifa_region_service.dart';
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
  final _rtRwController = TextEditingController();
  final _postalCodeController = TextEditingController();
  final _landmarkController = TextEditingController();

  late final EmsifaRegionService _regionService;
  late final bool _ownsRegionService;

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
      if (widget.defaultRecipientName != null &&
          widget.defaultRecipientName!.trim().isNotEmpty) {
        _recipientController.text = widget.defaultRecipientName!.trim();
      }
      if (widget.defaultPhone != null &&
          widget.defaultPhone!.trim().isNotEmpty) {
        _phoneController.text = widget.defaultPhone!.trim();
      }
    }

    _streetController.addListener(_onStreetAddressChanged);
    _landmarkController.addListener(_emitDraftChanged);
    Future.microtask(_loadProvinces);
  }

  @override
  void dispose() {
    _geocodeDebounce?.cancel();
    _streetController.removeListener(_onStreetAddressChanged);
    _landmarkController.removeListener(_emitDraftChanged);
    _customLabelController.dispose();
    _recipientController.dispose();
    _phoneController.dispose();
    _streetController.dispose();
    _rtRwController.dispose();
    _postalCodeController.dispose();
    _landmarkController.dispose();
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
      if (!_hasManualRegionSelection) {
        await _tryMatchInitialProvince(list, reqId);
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

  Future<void> _tryMatchInitialProvince(
    List<EmsifaRegionItem> list,
    int provincesReqId,
  ) async {
    if (_hasManualRegionSelection || provincesReqId != _provincesReqId) return;
    final target = _selectedProvince;
    if (target == null || target.trim().isEmpty) return;
    final matched = _findBestMatch(list, target);
    if (matched == null) return;
    setState(() => _selectedProvince = matched.name);
    await _loadRegencies(matched.id, preserveInitial: true);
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
    if (value == null) return;
    final matched = _provinces.where((p) => p.name == value).firstOrNull;
    if (matched != null) {
      _loadRegencies(matched.id);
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
        final official = _resolveOfficialCity(value);
        if (official != null) {
          _latitude = official.latitude;
          _longitude = official.longitude;
        }
      }
    });
    _emitDraftChanged();
    if (value == null) return;
    final matched = _regencies.where((r) => r.name == value).firstOrNull;
    if (matched != null) {
      _loadDistricts(matched.id);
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
    if (value == null) return;
    final matched = _districts.where((d) => d.name == value).firstOrNull;
    if (matched != null) {
      _loadVillages(matched.id);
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

  static String _cleanRegionNameForGeocode(String raw) {
    var clean = raw.trim();
    if (clean.isEmpty) return '';
    clean = clean.replaceFirst(
      RegExp(
        r'^(KOTA\s+ADM\.?|KOTA|KABUPATEN|KAB\.?|KECAMATAN|KEC\.?|KELURAHAN|KEL\.?|DESA)\s+',
        caseSensitive: false,
      ),
      '',
    );
    return clean.trim();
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

  bool _isValidIndonesiaCoord(double lat, double lng) {
    return lat >= -11.5 && lat <= 6.2 && lng >= 94.5 && lng <= 141.5;
  }

  Future<void> _geocodeCurrentAddress() async {
    final street = _streetController.text.trim();
    final village = _cleanRegionNameForGeocode(_selectedVillage ?? '');
    final district = _cleanRegionNameForGeocode(_selectedDistrict ?? '');
    final city = _cleanRegionNameForGeocode(_selectedCity ?? '');
    final province = _cleanRegionNameForGeocode(_selectedProvince ?? '');
    if (street.isEmpty && village.isEmpty && district.isEmpty && city.isEmpty) {
      return;
    }

    final reqId = ++_geocodeReqId;
    if (mounted) {
      setState(() => _isGeocodingMap = true);
    }

    final queries = <String>[
      if (street.isNotEmpty)
        [street, village, district, city, province, 'Indonesia']
            .where((s) => s.isNotEmpty)
            .join(', '),
      if (street.isNotEmpty && district.isNotEmpty)
        [street, district, city, province, 'Indonesia']
            .where((s) => s.isNotEmpty)
            .join(', '),
      if (village.isNotEmpty && district.isNotEmpty)
        [village, district, city, province, 'Indonesia']
            .where((s) => s.isNotEmpty)
            .join(', '),
      if (district.isNotEmpty && city.isNotEmpty)
        [district, city, province, 'Indonesia']
            .where((s) => s.isNotEmpty)
            .join(', '),
      if (city.isNotEmpty)
        [city, province, 'Indonesia'].where((s) => s.isNotEmpty).join(', '),
    ];

    final headers = kIsWeb
        ? const <String, String>{}
        : const <String, String>{'User-Agent': 'servio-mobile/1.0'};

    double? foundLat;
    double? foundLng;
    for (final q in queries) {
      try {
        final uri = Uri.https('nominatim.openstreetmap.org', '/search', {
          'q': q,
          'format': 'jsonv2',
          'limit': '1',
          'countrycodes': 'id',
          'accept-language': 'id',
        });
        final res = await http
            .get(uri, headers: headers)
            .timeout(const Duration(seconds: 4));
        if (res.statusCode == 200) {
          final decoded = jsonDecode(res.body);
          if (decoded is List && decoded.isNotEmpty && decoded.first is Map) {
            final lat = double.tryParse('${decoded.first['lat']}');
            final lon = double.tryParse('${decoded.first['lon']}');
            if (lat != null &&
                lon != null &&
                _isValidIndonesiaCoord(lat, lon)) {
              foundLat = double.parse(lat.toStringAsFixed(6));
              foundLng = double.parse(lon.toStringAsFixed(6));
              break;
            }
          }
        }
      } catch (_) {
        // Try Photon fallback or next less-specific query.
      }
    }

    if (foundLat == null || foundLng == null) {
      for (final q in queries.take(3)) {
        try {
          final photonUri = Uri.https('photon.komoot.io', '/api/', {
            'q': q,
            'limit': '1',
          });
          final res = await http
              .get(photonUri, headers: headers)
              .timeout(const Duration(seconds: 4));
          if (res.statusCode == 200) {
            final decoded = jsonDecode(res.body);
            final features = decoded is Map ? decoded['features'] : null;
            if (features is List && features.isNotEmpty) {
              final geom = features.first is Map
                  ? (features.first as Map)['geometry']
                  : null;
              final coords = geom is Map ? geom['coordinates'] : null;
              if (coords is List && coords.length >= 2) {
                final lon = (coords[0] as num?)?.toDouble();
                final lat = (coords[1] as num?)?.toDouble();
                if (lat != null &&
                    lon != null &&
                    _isValidIndonesiaCoord(lat, lon)) {
                  foundLat = double.parse(lat.toStringAsFixed(6));
                  foundLng = double.parse(lon.toStringAsFixed(6));
                  break;
                }
              }
            }
          }
        } catch (_) {}
      }
    }

    if (foundLat == null || foundLng == null) {
      final official = city.isNotEmpty ? _resolveOfficialCity(city) : null;
      if (official != null) {
        foundLat = official.latitude;
        foundLng = official.longitude;
      }
    }

    if (!mounted || reqId != _geocodeReqId) return;
    setState(() {
      _isGeocodingMap = false;
      if (foundLat != null && foundLng != null) {
        _latitude = foundLat;
        _longitude = foundLng;
        _coordSourceLabel = 'Otomatis dari alamat';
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
        await _runGeocode();
      }
    } else if (_activeGeocodeFuture != null) {
      await _activeGeocodeFuture;
    } else if (!_manuallyAdjustedPin &&
        (_coordSourceLabel == null ||
            _coordSourceLabel == 'Dari GPS perangkat')) {
      await _runGeocode();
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
      final prov = _provinces.where((p) => p.name == _selectedProvince).firstOrNull;
      if (prov != null) {
        _loadRegencies(prov.id, preserveInitial: preserveInitial);
      }
      return;
    }
    if (_selectedCity != null && _districts.isEmpty) {
      final city = _regencies.where((r) => r.name == _selectedCity).firstOrNull;
      if (city != null) {
        _loadDistricts(city.id, preserveInitial: preserveInitial);
      }
      return;
    }
    if (_selectedDistrict != null && _villages.isEmpty) {
      final dist = _districts.where((d) => d.name == _selectedDistrict).firstOrNull;
      if (dist != null) {
        _loadVillages(dist.id, preserveInitial: preserveInitial);
      }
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
        });
        _emitDraftChanged();
        FloatingToast.show(
          context,
          message: 'Lokasi GPS ${data.city ?? ''} terdeteksi & diisi otomatis.',
          type: ToastType.info,
        );
        return;
      }

      final enabled = await Geolocator.isLocationServiceEnabled();
      if (!enabled) {
        if (!mounted) return;
        FloatingToast.show(
          context,
          message: 'Layanan GPS perangkat tidak aktif.',
          type: ToastType.error,
        );
        return;
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        if (!mounted) return;
        FloatingToast.show(
          context,
          message: 'Izin lokasi ditolak. Aktifkan izin lokasi pada perangkat.',
          type: ToastType.error,
        );
        return;
      }

      Position? rawPos;
      try {
        rawPos = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.high,
            timeLimit: Duration(seconds: 15),
          ),
        );
      } catch (_) {
        rawPos = await Geolocator.getLastKnownPosition();
        if (rawPos == null) rethrow;
      }
      final pos = rawPos;

      final nearest = ServioCityCoverage.nearestCity(pos.latitude, pos.longitude);
      var province = nearest.province;
      var city = nearest.label;
      String? district;
      String? village;
      String? postalCode;
      String? street;

      try {
        final uri = Uri.https('nominatim.openstreetmap.org', '/reverse', {
          'format': 'jsonv2',
          'lat': pos.latitude.toString(),
          'lon': pos.longitude.toString(),
          'accept-language': 'id',
        });
        final reverseHeaders = kIsWeb
            ? const <String, String>{}
            : const <String, String>{'User-Agent': 'servio-mobile/1.0'};
        final response = await http
            .get(uri, headers: reverseHeaders)
            .timeout(const Duration(seconds: 4));
        if (response.statusCode == 200) {
          final decoded = jsonDecode(response.body);
          if (decoded is Map<String, dynamic>) {
            final addr = decoded['address'];
            if (addr is Map<String, dynamic>) {
              final rawProv = addr['state']?.toString().trim();
              if (rawProv != null && rawProv.isNotEmpty) province = rawProv;
              final rawCity = [
                addr['city'],
                addr['town'],
                addr['municipality'],
                addr['county'],
              ].whereType<String>().firstWhere((s) => s.trim().isNotEmpty, orElse: () => '');
              if (rawCity.isNotEmpty) {
                city = ServioCityCoverage.findCityByName(rawCity)?.label ?? rawCity.trim();
              }
              district = [
                addr['city_district'],
                addr['suburb'],
              ].whereType<String>().firstWhere((s) => s.trim().isNotEmpty, orElse: () => '');
              village = [
                addr['village'],
                addr['neighbourhood'],
              ].whereType<String>().firstWhere((s) => s.trim().isNotEmpty, orElse: () => '');
              postalCode = addr['postcode']?.toString().trim();
              street = addr['road']?.toString().trim();
            }
          }
        }
      } catch (_) {
        // Fallback to nearest city centroid metadata if reverse geocoding fails.
      }

      if (!mounted) return;
      _hasManualRegionSelection = false;
      setState(() {
        _loadingProvinces = false;
        _loadingRegencies = false;
        _loadingDistricts = false;
        _loadingVillages = false;
        _apiError = null;
        _selectedProvince = province;
        _selectedCity = city;
        if (district != null && district.isNotEmpty) _selectedDistrict = district;
        if (village != null && village.isNotEmpty) _selectedVillage = village;
        if (postalCode != null && postalCode.isNotEmpty) {
          _postalCodeController.text = postalCode;
        }
        if (_streetController.text.trim().isEmpty &&
            street != null &&
            street.isNotEmpty) {
          _streetController.text = street;
        }
        _latitude = pos.latitude;
        _longitude = pos.longitude;
        _isPinLocked = false;
        _manuallyAdjustedPin = false;
        _coordSourceLabel = 'Dari GPS perangkat';
      });
      _emitDraftChanged();
      await _loadProvinces();
      if (!mounted) return;
      FloatingToast.show(
        context,
        message: 'Lokasi GPS $city terdeteksi & diisi otomatis.',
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

  OfficialCity? _resolveOfficialCity(String cityName) {
    final direct = ServioCityCoverage.findCityByName(cityName);
    if (direct != null) return direct;
    final stripped = cityName
        .trim()
        .toLowerCase()
        .replaceFirst(RegExp(r'^(kota adm\.|kota|kabupaten|kab\.)\s+'), '');
    return ServioCityCoverage.findCityByName(stripped);
  }

  void _emitDraftChanged() {
    final cb = widget.onDraftChanged;
    if (cb == null || !mounted) return;
    final cityName = (_selectedCity ?? '').trim();
    final official = cityName.isNotEmpty ? _resolveOfficialCity(cityName) : null;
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
        street: _streetController.text.trim(),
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
    final officialCity = _resolveOfficialCity(cityName);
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
      village: _selectedVillage ?? _selectedDistrict!,
      postalCode: postal,
      streetAddress: _streetController.text.trim(),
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
    final newAddress = validateAndBuildAddress();
    if (newAddress == null) return;

    setState(() => _isSubmitting = true);
    try {
      await widget.onSubmit(newAddress);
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
        children: [
          ServioButton.outline(
            key: const ValueKey('address_gps_autofill_btn'),
            label: 'Gunakan GPS Saat Ini (Isi Wilayah Otomatis)',
            icon: PhosphorIconsRegular.crosshair,
            onPressed: _applyGpsAutofill,
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            'Label Alamat',
            style: textTheme.bodySecondary.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: _labelOptions
                .map((label) {
                  final selected = _selectedLabel == label;
                  return ChoiceChip(
                    label: Text(label),
                    selected: selected,
                    onSelected: (_) => setState(() => _selectedLabel = label),
                    selectedColor: colors.sky,
                    backgroundColor: colors.surfaceSoft,
                    labelStyle: textTheme.caption.copyWith(
                      color: selected
                          ? colors.primaryBright
                          : colors.textPrimary,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    ),
                    side: BorderSide(
                      color: selected ? colors.primaryBright : colors.border,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: AppRadius.pillAll,
                    ),
                  );
                })
                .toList(growable: false),
          ),
          if (_selectedLabel == 'Lainnya') ...[
            const SizedBox(height: AppSpacing.md),
            ServioTextField(
              key: const ValueKey('address_custom_label_field'),
              controller: _customLabelController,
              label: 'Nama Label Kustom *',
              hint: 'Contoh: Rumah Orang Tua / Gudang',
              prefixIcon: PhosphorIconsRegular.tag,
              validator: (value) =>
                  FormValidators.validateRequired(value, 'Label alamat'),
            ),
          ],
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
            label: 'Alamat Jalan / Detail Lokasi',
            hint: 'Contoh: Jl. Dharmawangsa Raya No. 18',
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
          Row(
            children: [
              Expanded(
                child: ServioTextField(
                  key: const ValueKey('address_rtrw_field'),
                  controller: _rtRwController,
                  label: 'RT / RW (Opsional)',
                  hint: '004/002',
                  prefixIcon: PhosphorIconsRegular.signpost,
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: ServioTextField(
                  key: const ValueKey('address_postal_field'),
                  controller: _postalCodeController,
                  label: 'Kode Pos',
                  hint: '12160',
                  prefixIcon: PhosphorIconsRegular.envelopeSimple,
                  keyboardType: TextInputType.number,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            key: const ValueKey('address_recipient_field'),
            controller: _recipientController,
            label: widget.requireRecipientFields
                ? 'Nama Penerima *'
                : 'Nama Penerima (Opsional)',
            hint: 'Nama lengkap penerima atau kontak lokasi',
            prefixIcon: PhosphorIconsRegular.user,
            validator: widget.requireRecipientFields
                ? (v) => FormValidators.validateRequired(v, 'Nama penerima')
                : null,
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            key: const ValueKey('address_phone_field'),
            controller: _phoneController,
            label: widget.requireRecipientFields
                ? 'Nomor Telepon *'
                : 'Nomor Telepon (Opsional)',
            hint: '0812xxxxxxxx',
            prefixIcon: PhosphorIconsRegular.phone,
            keyboardType: TextInputType.phone,
            validator: (value) {
              if (widget.requireRecipientFields) {
                final req = FormValidators.validateRequired(
                  value,
                  'Nomor telepon',
                );
                if (req != null) return req;
                return FormValidators.validatePhone(value);
              }
              if (value == null || value.trim().isEmpty) return null;
              return FormValidators.validatePhone(value);
            },
          ),
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            controller: _landmarkController,
            label: 'Patokan Lokasi (Opsional)',
            hint: 'Contoh: Depan apotek atau gerbang biru',
            prefixIcon: PhosphorIconsRegular.navigationArrow,
          ),
          const SizedBox(height: AppSpacing.sm),
          InkWell(
            key: const ValueKey('address_is_default_checkbox'),
            onTap: () => setState(() => _isDefault = !_isDefault),
            borderRadius: AppRadius.inputAll,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
              child: Row(
                children: [
                  Checkbox(
                    value: _isDefault,
                    onChanged: (val) =>
                        setState(() => _isDefault = val ?? false),
                  ),
                  Expanded(
                    child: Text(
                      'Jadikan sebagai alamat utama',
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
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
