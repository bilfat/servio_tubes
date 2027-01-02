import 'dart:collection';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:servio_mobile/core/constants/servio_city_coverage.dart';
import 'package:servio_mobile/core/network/api_exception.dart';
import 'package:servio_mobile/features/location/models/saved_address.dart';
import 'package:servio_mobile/features/location/services/address_api_service.dart';

/// Result of an async address book mutation on [LocationController].
class LocationActionResult {
  const LocationActionResult({
    required this.isSuccess,
    this.address,
    this.message,
  });

  const LocationActionResult.success(this.address, {this.message})
    : isSuccess = true;

  const LocationActionResult.failure(this.message)
    : isSuccess = false,
      address = null;

  final bool isSuccess;
  final SavedAddress? address;
  final String? message;
}

/// Currently active customer location state used for distance & coverage checks.
class ActiveLocation {
  const ActiveLocation({
    required this.label,
    required this.cityCode,
    required this.latitude,
    required this.longitude,
    this.isGpsActive = false,
    this.selectedAddressId,
  });

  final String label;
  final String cityCode;
  final double latitude;
  final double longitude;
  final bool isGpsActive;
  final String? selectedAddressId;

  ActiveLocation copyWith({
    String? label,
    String? cityCode,
    double? latitude,
    double? longitude,
    bool? isGpsActive,
    String? selectedAddressId,
  }) {
    return ActiveLocation(
      label: label ?? this.label,
      cityCode: cityCode ?? this.cityCode,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      isGpsActive: isGpsActive ?? this.isGpsActive,
      selectedAddressId: selectedAddressId ?? this.selectedAddressId,
    );
  }
}

/// Manages active service/delivery location, real GPS detection, and saved address book.
class LocationController extends ChangeNotifier {
  LocationController({
    AddressApiService? addressService,
    bool Function()? canUseRemote,
    List<SavedAddress>? initialSavedAddresses,
    Future<({double latitude, double longitude})> Function()? gpsPositionProvider,
    http.Client? httpClient,
  }) : _addressService = addressService,
       _canUseRemote = canUseRemote,
       _gpsPositionProvider = gpsPositionProvider,
       _httpClient = httpClient ?? http.Client(),
       _ownsHttpClient = httpClient == null,
       _initialSavedAddresses = initialSavedAddresses ?? const <SavedAddress>[] {
    _resetAddressesToEmptyOrInitial();
  }

  final AddressApiService? _addressService;
  final bool Function()? _canUseRemote;
  final Future<({double latitude, double longitude})> Function()?
  _gpsPositionProvider;
  final http.Client _httpClient;
  final bool _ownsHttpClient;
  final List<SavedAddress> _initialSavedAddresses;

  static const ActiveLocation _defaultCityLocation = ActiveLocation(
    label: 'Jakarta Selatan',
    cityCode: 'JKT-SELATAN',
    latitude: -6.2615,
    longitude: 106.8106,
    isGpsActive: false,
  );

  final List<SavedAddress> _savedAddresses = <SavedAddress>[];
  late ActiveLocation _activeLocation;
  bool _isSyncingAddresses = false;
  bool _isDetectingGps = false;
  bool _hasAttemptedAutoGps = false;
  bool _userManuallyPickedLocation = false;
  bool _disposed = false;
  String? _addressError;

  ActiveLocation get activeLocation => _activeLocation;
  List<SavedAddress> get savedAddresses => UnmodifiableListView(_savedAddresses);
  bool get isGpsActive => _activeLocation.isGpsActive;
  bool get isDetectingGps => _isDetectingGps;
  bool get hasAttemptedAutoGps => _hasAttemptedAutoGps;
  bool get userManuallyPickedLocation => _userManuallyPickedLocation;
  bool get isSyncingAddresses => _isSyncingAddresses;
  String? get addressError => _addressError;
  bool get isRemoteEnabled =>
      _addressService != null && (_canUseRemote?.call() ?? true);

  /// Allows fresh auto-GPS detection after logging into a customer session
  /// unless the user already has an active GPS fix or manually picked a location.
  void prepareAutoGpsOnLogin() {
    if (_activeLocation.isGpsActive ||
        _userManuallyPickedLocation ||
        _isDetectingGps) {
      return;
    }
    _hasAttemptedAutoGps = false;
  }

  @override
  void dispose() {
    _disposed = true;
    if (_ownsHttpClient) {
      _httpClient.close();
    }
    super.dispose();
  }

  void _safeNotify() {
    if (!_disposed) {
      notifyListeners();
    }
  }

  void _resetAddressesToEmptyOrInitial() {
    _savedAddresses
      ..clear()
      ..addAll(_initialSavedAddresses);
    if (_savedAddresses.isNotEmpty) {
      final initial = _savedAddresses.firstWhere(
        (addr) => addr.isDefault,
        orElse: () => _savedAddresses.first,
      );
      _activeLocation = ActiveLocation(
        label: initial.shortLabel,
        cityCode: initial.resolvedCityCode,
        latitude: initial.latitude,
        longitude: initial.longitude,
        isGpsActive: false,
        selectedAddressId: initial.id,
      );
    } else {
      _activeLocation = _defaultCityLocation;
    }
    _addressError = null;
  }

  /// Clears saved addresses and resets active city location on logout.
  void resetToDefault() {
    _hasAttemptedAutoGps = false;
    _userManuallyPickedLocation = false;
    _resetAddressesToEmptyOrInitial();
    _safeNotify();
  }

  /// Automatically tries detecting device GPS once per session on app entry
  /// without overriding a manual address/city pick by the user.
  Future<
    ({
      bool success,
      String? message,
      bool serviceDisabled,
      bool permissionDeniedForever,
    })?
  >
  autoDetectGpsOnLaunch() async {
    if (_hasAttemptedAutoGps ||
        _userManuallyPickedLocation ||
        _activeLocation.isGpsActive ||
        _isDetectingGps) {
      return null;
    }
    _hasAttemptedAutoGps = true;
    final result = await detectGps();
    if (!result.success &&
        !_activeLocation.isGpsActive &&
        !_userManuallyPickedLocation &&
        _savedAddresses.isNotEmpty) {
      final preferred = _savedAddresses.firstWhere(
        (a) => a.isDefault,
        orElse: () => _savedAddresses.first,
      );
      _activeLocation = ActiveLocation(
        label: preferred.shortLabel,
        cityCode: preferred.resolvedCityCode,
        latitude: preferred.latitude,
        longitude: preferred.longitude,
        isGpsActive: false,
        selectedAddressId: preferred.id,
      );
      notifyListeners();
    }
    return result;
  }

  /// Syncs saved addresses from `GET /api/v1/me/addresses` when remote mode is active.
  Future<bool> syncAddressesFromBackend() async {
    if (!isRemoteEnabled) return true;
    _isSyncingAddresses = true;
    _addressError = null;
    notifyListeners();

    try {
      final remote = await _addressService!.listAddresses();
      _savedAddresses
        ..clear()
        ..addAll(remote);
      if (!_activeLocation.isGpsActive &&
          !_userManuallyPickedLocation &&
          !_isDetectingGps) {
        if (_savedAddresses.isNotEmpty) {
          final preferred = _savedAddresses.firstWhere(
            (a) => a.isDefault,
            orElse: () => _savedAddresses.first,
          );
          _activeLocation = ActiveLocation(
            label: preferred.shortLabel,
            cityCode: preferred.resolvedCityCode,
            latitude: preferred.latitude,
            longitude: preferred.longitude,
            isGpsActive: false,
            selectedAddressId: preferred.id,
          );
        } else {
          _activeLocation = const ActiveLocation(
            label: 'Jakarta Selatan',
            cityCode: 'JKT-SELATAN',
            latitude: -6.2615,
            longitude: 106.8106,
            isGpsActive: false,
          );
        }
      }
      return true;
    } on ApiException catch (e) {
      _addressError = e.message;
      return false;
    } catch (_) {
      _addressError = 'Gagal memuat buku alamat dari server.';
      return false;
    } finally {
      _isSyncingAddresses = false;
      notifyListeners();
    }
  }

  /// Creates an address on the backend (`POST /me/addresses`) or locally in demo mode.
  Future<LocationActionResult> createAddressRemote(
    SavedAddress address, {
    bool selectImmediately = true,
  }) async {
    if (!isRemoteEnabled) {
      addAddress(address, selectImmediately: selectImmediately);
      return LocationActionResult.success(
        address,
        message: 'Alamat baru ditambahkan.',
      );
    }

    try {
      final created = await _addressService!.createAddress(address);
      addAddress(created, selectImmediately: selectImmediately);
      return LocationActionResult.success(
        created,
        message: 'Alamat baru ditambahkan.',
      );
    } on ApiException catch (e) {
      return LocationActionResult.failure(e.message);
    } catch (_) {
      return const LocationActionResult.failure(
        'Gagal menyimpan alamat baru. Silakan coba lagi.',
      );
    }
  }

  /// Updates an address on the backend (`PATCH /me/addresses/{id}`) or locally in demo mode.
  Future<LocationActionResult> updateAddressRemote(
    SavedAddress address, {
    bool selectImmediately = true,
  }) async {
    if (!isRemoteEnabled) {
      addAddress(address, selectImmediately: selectImmediately);
      return LocationActionResult.success(
        address,
        message: 'Alamat ${address.label} diperbarui.',
      );
    }

    try {
      final updated = await _addressService!.updateAddress(address);
      addAddress(updated, selectImmediately: selectImmediately);
      return LocationActionResult.success(
        updated,
        message: 'Alamat ${updated.label} diperbarui.',
      );
    } on ApiException catch (e) {
      return LocationActionResult.failure(e.message);
    } catch (_) {
      return const LocationActionResult.failure(
        'Gagal memperbarui alamat. Silakan coba lagi.',
      );
    }
  }

  /// Marks [addressId] as default via `PATCH /me/addresses/{id}` or locally in demo mode.
  Future<LocationActionResult> setDefaultAddressRemote(String addressId) async {
    final idx = _savedAddresses.indexWhere((a) => a.id == addressId);
    if (idx < 0) {
      return const LocationActionResult.failure('Alamat tidak ditemukan.');
    }
    final target = _savedAddresses[idx];

    if (!isRemoteEnabled) {
      setDefaultAddress(addressId);
      return LocationActionResult.success(
        _savedAddresses[idx],
        message: '"${target.label}" ditetapkan sebagai Alamat Utama.',
      );
    }

    try {
      final updated = await _addressService!.updateAddress(
        target.copyWith(isDefault: true),
      );
      addAddress(updated);
      return LocationActionResult.success(
        updated,
        message: '"${updated.label}" ditetapkan sebagai Alamat Utama.',
      );
    } on ApiException catch (e) {
      return LocationActionResult.failure(e.message);
    } catch (_) {
      return const LocationActionResult.failure(
        'Gagal menetapkan alamat utama. Silakan coba lagi.',
      );
    }
  }

  /// Deletes [addressId] via `DELETE /me/addresses/{id}` or locally in demo mode.
  Future<LocationActionResult> deleteAddressRemote(String addressId) async {
    if (!isRemoteEnabled) {
      final removed = removeAddress(addressId);
      if (!removed) {
        return const LocationActionResult.failure(
          'Minimal satu alamat tersimpan harus dipertahankan.',
        );
      }
      return const LocationActionResult.success(
        null,
        message: 'Alamat berhasil dihapus.',
      );
    }

    try {
      await _addressService!.deleteAddress(addressId);
      _removeAddressUnchecked(addressId);
      return const LocationActionResult.success(
        null,
        message: 'Alamat berhasil dihapus.',
      );
    } on ApiException catch (e) {
      return LocationActionResult.failure(e.message);
    } catch (_) {
      return const LocationActionResult.failure(
        'Gagal menghapus alamat. Silakan coba lagi.',
      );
    }
  }

  void _removeAddressUnchecked(String addressId) {
    final idx = _savedAddresses.indexWhere((a) => a.id == addressId);
    if (idx < 0) return;

    final removed = _savedAddresses.removeAt(idx);
    if (_savedAddresses.isEmpty) {
      _activeLocation = const ActiveLocation(
        label: 'Jakarta Selatan',
        cityCode: 'JKT-SELATAN',
        latitude: -6.2615,
        longitude: 106.8106,
        isGpsActive: false,
      );
      notifyListeners();
      return;
    }

    if (removed.isDefault && !_savedAddresses.any((a) => a.isDefault)) {
      _savedAddresses[0] = _savedAddresses[0].copyWith(isDefault: true);
    }
    if (_activeLocation.selectedAddressId == removed.id) {
      final fallback = _savedAddresses.firstWhere(
        (a) => a.isDefault,
        orElse: () => _savedAddresses.first,
      );
      selectAddress(fallback);
      return;
    }
    notifyListeners();
  }

  /// Detects device GPS coordinates via Geolocator and reverse-geocodes locality via Nominatim.
  Future<({bool success, String? message, bool serviceDisabled, bool permissionDeniedForever})> detectGps() async {
    if (_isDetectingGps) {
      return (
        success: false,
        message: 'Deteksi GPS sedang berjalan...',
        serviceDisabled: false,
        permissionDeniedForever: false,
      );
    }
    _isDetectingGps = true;
    _safeNotify();

    try {
      double lat;
      double lng;
      if (_gpsPositionProvider != null) {
        final coords = await _gpsPositionProvider();
        lat = coords.latitude;
        lng = coords.longitude;
      } else {
        final serviceEnabled = await Geolocator.isLocationServiceEnabled();
        if (!serviceEnabled) {
          return (
            success: false,
            message:
                'Layanan GPS perangkat tidak aktif. Aktifkan lokasi lalu coba lagi.',
            serviceDisabled: true,
            permissionDeniedForever: false,
          );
        }
        var permission = await Geolocator.checkPermission();
        if (permission == LocationPermission.denied) {
          permission = await Geolocator.requestPermission();
        }
        if (permission == LocationPermission.denied) {
          return (
            success: false,
            message:
                'Izin akses lokasi ditolak. Izinkan akses lokasi agar GPS dapat mendeteksi posisi Anda.',
            serviceDisabled: false,
            permissionDeniedForever: false,
          );
        }
        if (permission == LocationPermission.deniedForever) {
          return (
            success: false,
            message:
                'Izin akses lokasi ditolak permanen. Buka Pengaturan aplikasi untuk mengaktifkan izin lokasi.',
            serviceDisabled: false,
            permissionDeniedForever: true,
          );
        }
        Position? pos;
        try {
          pos = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
              timeLimit: Duration(seconds: 15),
            ),
          );
        } catch (_) {
          // Fallback to last known device fix when indoors / slow satellite lock.
          pos = await Geolocator.getLastKnownPosition();
          if (pos == null) rethrow;
        }
        lat = pos.latitude;
        lng = pos.longitude;
      }

      final nearest = ServioCityCoverage.nearestCity(lat, lng);
      var resolvedCity = nearest;
      String? subLocality;

      try {
        final uri = Uri.https('nominatim.openstreetmap.org', '/reverse', {
          'format': 'jsonv2',
          'lat': lat.toString(),
          'lon': lng.toString(),
          'accept-language': 'id',
        });
        final response = await _httpClient
            .get(uri, headers: const {'User-Agent': 'servio-mobile/1.0'})
            .timeout(const Duration(seconds: 4));
        if (response.statusCode == 200) {
          final decoded = jsonDecode(response.body);
          if (decoded is Map<String, dynamic>) {
            final addr = decoded['address'];
            if (addr is Map<String, dynamic>) {
              final rawCity = [
                addr['city'],
                addr['town'],
                addr['municipality'],
                addr['city_district'],
                addr['county'],
              ].whereType<String>().firstWhere(
                (s) => s.trim().isNotEmpty,
                orElse: () => '',
              );
              if (rawCity.isNotEmpty) {
                resolvedCity =
                    ServioCityCoverage.findCityByName(rawCity) ?? nearest;
              }
              final districtCandidate = [
                addr['suburb'],
                addr['village'],
                addr['neighbourhood'],
                addr['city_district'],
              ].whereType<String>().firstWhere(
                (s) => s.trim().isNotEmpty,
                orElse: () => '',
              );
              if (districtCandidate.isNotEmpty) {
                subLocality = districtCandidate.trim();
              }
            }
          }
        }
      } catch (_) {
        // Keep nearest ServioCityCoverage centroid if reverse geocoding is unreachable.
      }

      final label = (subLocality != null && subLocality.isNotEmpty)
          ? '${resolvedCity.label}, $subLocality (GPS Aktif)'
          : '${resolvedCity.label} (GPS Aktif)';

      _activeLocation = ActiveLocation(
        label: label,
        cityCode: resolvedCity.code,
        latitude: lat,
        longitude: lng,
        isGpsActive: true,
      );
      return (
        success: true,
        message: 'Lokasi GPS ${resolvedCity.label} diaktifkan.',
        serviceDisabled: false,
        permissionDeniedForever: false,
      );
    } catch (_) {
      return (
        success: false,
        message: 'Gagal mendapatkan koordinat GPS. Pastikan sinyal GPS aktif di perangkat.',
        serviceDisabled: false,
        permissionDeniedForever: false,
      );
    } finally {
      _isDetectingGps = false;
      _safeNotify();
    }
  }

  /// Selects an explicit coordinate picked from map search or pin tap.
  void selectCoordinates({
    required double latitude,
    required double longitude,
    required String label,
    String? cityCode,
    bool isGpsActive = false,
  }) {
    final resolvedCity = cityCode != null && cityCode.trim().isNotEmpty
        ? ServioCityCoverage.findCityByCode(cityCode) ??
            ServioCityCoverage.nearestCity(latitude, longitude)
        : ServioCityCoverage.nearestCity(latitude, longitude);
    if (!isGpsActive) {
      _userManuallyPickedLocation = true;
    }
    _activeLocation = ActiveLocation(
      label: label.trim().isNotEmpty ? label.trim() : resolvedCity.label,
      cityCode: resolvedCity.code,
      latitude: latitude,
      longitude: longitude,
      isGpsActive: isGpsActive,
    );
    _safeNotify();
  }

  /// Selects a saved customer address and clears the GPS-override flag.
  void selectAddress(SavedAddress address) {
    _userManuallyPickedLocation = true;
    _activeLocation = ActiveLocation(
      label: address.shortLabel,
      cityCode: address.resolvedCityCode,
      latitude: address.latitude,
      longitude: address.longitude,
      isGpsActive: false,
      selectedAddressId: address.id,
    );
    notifyListeners();
  }

  /// Adds or updates a saved address and optionally selects it as active.
  void addAddress(SavedAddress address, {bool selectImmediately = true}) {
    if (address.isDefault) {
      for (var i = 0; i < _savedAddresses.length; i++) {
        if (_savedAddresses[i].isDefault) {
          _savedAddresses[i] = _savedAddresses[i].copyWith(isDefault: false);
        }
      }
    }

    final existingIndex = _savedAddresses.indexWhere((a) => a.id == address.id);
    if (existingIndex >= 0) {
      _savedAddresses[existingIndex] = address;
    } else {
      _savedAddresses.add(address);
    }

    if (selectImmediately) {
      selectAddress(address);
    } else {
      notifyListeners();
    }
  }

  /// Marks [addressId] as the default address (`CUST-27`).
  void setDefaultAddress(String addressId) {
    final idx = _savedAddresses.indexWhere((a) => a.id == addressId);
    if (idx < 0) return;

    for (var i = 0; i < _savedAddresses.length; i++) {
      final isTarget = i == idx;
      if (_savedAddresses[i].isDefault != isTarget) {
        _savedAddresses[i] = _savedAddresses[i].copyWith(isDefault: isTarget);
      }
    }
    selectAddress(_savedAddresses[idx]);
  }

  /// Removes a saved address unless it is the last remaining entry, promoting fallback default.
  bool removeAddress(String addressId) {
    if (_savedAddresses.length <= 1) return false;
    final idx = _savedAddresses.indexWhere((a) => a.id == addressId);
    if (idx < 0) return false;

    final removed = _savedAddresses.removeAt(idx);
    if (removed.isDefault && !_savedAddresses.any((a) => a.isDefault)) {
      _savedAddresses[0] = _savedAddresses[0].copyWith(isDefault: true);
    }
    if (_activeLocation.selectedAddressId == removed.id) {
      final fallback = _savedAddresses.firstWhere(
        (a) => a.isDefault,
        orElse: () => _savedAddresses.first,
      );
      selectAddress(fallback);
      return true;
    }
    notifyListeners();
    return true;
  }

  /// Switches the active location by official city code and display label.
  void selectCityCode(String code, String label) {
    _userManuallyPickedLocation = true;
    final official = ServioCityCoverage.findCityByCode(code);
    _activeLocation = ActiveLocation(
      label: label,
      cityCode: official?.code ?? code,
      latitude: official?.latitude ?? -6.2615,
      longitude: official?.longitude ?? 106.8106,
      isGpsActive: false,
    );
    notifyListeners();
  }
}
