import 'dart:convert';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;

import '../../../core/constants/servio_city_coverage.dart';

/// Geocoded coordinate result returned by [AddressGeocodingService].
class GeocodedPoint {
  const GeocodedPoint({
    required this.latitude,
    required this.longitude,
    required this.sourceLabel,
  });

  final double latitude;
  final double longitude;
  final String sourceLabel;
}

/// Reverse-geocoded GPS location payload returned by [AddressGeocodingService].
class GpsAutofillResult {
  const GpsAutofillResult({
    required this.latitude,
    required this.longitude,
    required this.province,
    required this.city,
    this.district,
    this.village,
    this.postalCode,
    this.street,
  });

  final double latitude;
  final double longitude;
  final String province;
  final String city;
  final String? district;
  final String? village;
  final String? postalCode;
  final String? street;
}

/// Forward/reverse geocoding helper for Indonesian addresses (Nominatim + Photon fallback).
class AddressGeocodingService {
  AddressGeocodingService({
    http.Client? httpClient,
    Duration timeout = const Duration(seconds: 4),
  }) : _httpClient = httpClient ?? http.Client(),
       _ownsClient = httpClient == null,
       _timeout = timeout;

  final http.Client _httpClient;
  final bool _ownsClient;
  final Duration _timeout;

  /// Closes the owned HTTP client.
  void close() {
    if (_ownsClient) {
      _httpClient.close();
    }
  }

  /// Strips Indonesian administrative prefixes for cleaner geocoding queries.
  static String cleanRegionName(String raw) {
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

  /// Checks whether [lat]/[lng] lies within Indonesia's bounding box.
  static bool isValidIndonesiaCoord(double lat, double lng) {
    return lat >= -11.5 && lat <= 6.2 && lng >= 94.5 && lng <= 141.5;
  }

  /// Resolves an [OfficialCity] centroid from a possibly prefixed city name.
  static OfficialCity? resolveOfficialCity(String cityName) {
    final direct = ServioCityCoverage.findCityByName(cityName);
    if (direct != null) return direct;
    final stripped = cityName
        .trim()
        .toLowerCase()
        .replaceFirst(RegExp(r'^(kota adm\.|kota|kabupaten|kab\.)\s+'), '');
    return ServioCityCoverage.findCityByName(stripped);
  }

  Map<String, String> get _headers => kIsWeb
      ? const <String, String>{}
      : const <String, String>{'User-Agent': 'servio-mobile/1.0'};

  /// Forward-geocodes an Indonesian address with cascading fallbacks.
  Future<GeocodedPoint?> forwardGeocode({
    required String street,
    String? village,
    String? district,
    String? city,
    String? province,
  }) async {
    final cleanStreet = street.trim();
    final cleanVillage = cleanRegionName(village ?? '');
    final cleanDistrict = cleanRegionName(district ?? '');
    final rawCity = (city ?? '').trim();
    final isExplicitKabupaten = RegExp(
      r'^(KABUPATEN|KAB\.?)\s+',
      caseSensitive: false,
    ).hasMatch(rawCity);
    final cleanCity = cleanRegionName(rawCity);
    final cleanProvince = cleanRegionName(province ?? '');

    if (cleanStreet.isEmpty &&
        cleanVillage.isEmpty &&
        cleanDistrict.isEmpty &&
        cleanCity.isEmpty) {
      return null;
    }

    String buildQuery(List<String> parts) {
      final seen = <String>{};
      final unique = <String>[];
      for (final raw in parts) {
        final trimmed = raw.trim();
        if (trimmed.isEmpty) continue;
        if (seen.add(trimmed.toLowerCase())) {
          unique.add(trimmed);
        }
      }
      return unique.join(', ');
    }

    final cityQueryName = isExplicitKabupaten
        ? rawCity
        : rawCity.toLowerCase().startsWith('kota ')
            ? rawCity
            : (cleanCity.isNotEmpty ? 'Kota $cleanCity' : '');

    final rawQueries = <String>[
      if (cleanStreet.isNotEmpty)
        buildQuery([
          cleanStreet,
          cleanVillage,
          cleanDistrict,
          cleanCity,
          cleanProvince,
          'Indonesia',
        ]),
      if (cleanStreet.isNotEmpty && cleanDistrict.isNotEmpty)
        buildQuery([
          cleanStreet,
          cleanDistrict,
          cleanCity,
          cleanProvince,
          'Indonesia',
        ]),
      if (cleanStreet.isNotEmpty && cleanCity.isNotEmpty)
        buildQuery([cleanStreet, cleanCity, cleanProvince, 'Indonesia']),
      if (cleanVillage.isNotEmpty && cleanDistrict.isNotEmpty)
        buildQuery([
          cleanVillage,
          cleanDistrict,
          cleanCity,
          cleanProvince,
          'Indonesia',
        ]),
      if (cleanVillage.isNotEmpty && cleanCity.isNotEmpty)
        buildQuery([cleanVillage, cleanCity, cleanProvince, 'Indonesia']),
      if (cleanDistrict.isNotEmpty && cleanCity.isNotEmpty)
        buildQuery([cleanDistrict, cleanCity, cleanProvince, 'Indonesia']),
      if (cityQueryName.isNotEmpty)
        buildQuery([cityQueryName, cleanProvince, 'Indonesia']),
      if (cleanCity.isNotEmpty)
        buildQuery([cleanCity, cleanProvince, 'Indonesia']),
    ];
    final queries = <String>[];
    for (final q in rawQueries) {
      if (q.isNotEmpty && !queries.contains(q)) {
        queries.add(q);
      }
    }

    for (final q in queries) {
      final nominatim = await _queryNominatim(
        q,
        avoidKabupatenFallback: !isExplicitKabupaten,
      );
      if (nominatim != null) return nominatim;
    }

    // Photon (photon.komoot.io) does not send Access-Control-Allow-Origin headers
    // for browser clients, so skip it on Flutter Web to avoid CORS failures.
    if (!kIsWeb) {
      for (final q in queries.take(3)) {
        final photon = await _queryPhoton(q);
        if (photon != null) return photon;
      }
    }

    if (cleanCity.isNotEmpty) {
      final official = resolveOfficialCity(cleanCity);
      if (official != null) {
        return GeocodedPoint(
          latitude: official.latitude,
          longitude: official.longitude,
          sourceLabel: 'Area ${official.label}',
        );
      }
    }

    return null;
  }

  Future<GeocodedPoint?> _queryNominatim(
    String query, {
    bool avoidKabupatenFallback = false,
  }) async {
    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/search', {
        'q': query,
        'format': 'jsonv2',
        'limit': '3',
        'countrycodes': 'id',
        'accept-language': 'id',
      });
      final res = await _httpClient.get(uri, headers: _headers).timeout(_timeout);
      if (res.statusCode != 200) return null;
      final decoded = jsonDecode(res.body);
      if (decoded is List && decoded.isNotEmpty) {
        Map<dynamic, dynamic>? chosen;
        if (avoidKabupatenFallback) {
          for (final item in decoded) {
            if (item is Map) {
              final dn = '${item['display_name'] ?? ''}'.toLowerCase();
              if (!dn.startsWith('kabupaten ')) {
                chosen = item;
                break;
              }
            }
          }
        }
        chosen ??= decoded.first is Map ? decoded.first as Map : null;
        if (chosen == null) return null;
        final lat = double.tryParse('${chosen['lat']}');
        final lon = double.tryParse('${chosen['lon']}');
        if (lat != null && lon != null && isValidIndonesiaCoord(lat, lon)) {
          return GeocodedPoint(
            latitude: double.parse(lat.toStringAsFixed(6)),
            longitude: double.parse(lon.toStringAsFixed(6)),
            sourceLabel: 'Otomatis dari alamat',
          );
        }
      }
    } catch (_) {
      // Allow fallback queries / Photon provider to run.
    }
    return null;
  }

  Future<GeocodedPoint?> _queryPhoton(String query) async {
    try {
      final photonUri = Uri.https('photon.komoot.io', '/api/', {
        'q': query,
        'limit': '1',
      });
      final res = await _httpClient
          .get(photonUri, headers: _headers)
          .timeout(_timeout);
      if (res.statusCode != 200) return null;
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
          if (lat != null && lon != null && isValidIndonesiaCoord(lat, lon)) {
            return GeocodedPoint(
              latitude: double.parse(lat.toStringAsFixed(6)),
              longitude: double.parse(lon.toStringAsFixed(6)),
              sourceLabel: 'Otomatis dari alamat',
            );
          }
        }
      }
    } catch (_) {
      // Fallback to city centroid handled by caller.
    }
    return null;
  }

  /// Reads device GPS coordinates and reverse-geocodes Indonesian address fields.
  Future<({GpsAutofillResult? data, String? errorMessage})>
  detectAndReverseGeocode() async {
    final enabled = await Geolocator.isLocationServiceEnabled();
    if (!enabled) {
      return (data: null, errorMessage: 'Layanan GPS perangkat tidak aktif.');
    }
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      return (
        data: null,
        errorMessage: 'Izin lokasi ditolak. Aktifkan izin lokasi pada perangkat.',
      );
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
      if (rawPos == null) {
        return (
          data: null,
          errorMessage: 'Gagal membaca koordinat GPS perangkat.',
        );
      }
    }

    final nearest = ServioCityCoverage.nearestCity(
      rawPos.latitude,
      rawPos.longitude,
    );
    var province = nearest.province;
    var city = nearest.label;
    String? district;
    String? village;
    String? postalCode;
    String? street;

    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/reverse', {
        'format': 'jsonv2',
        'lat': rawPos.latitude.toString(),
        'lon': rawPos.longitude.toString(),
        'accept-language': 'id',
      });
      final response = await _httpClient
          .get(uri, headers: _headers)
          .timeout(_timeout);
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
            ].whereType<String>().firstWhere(
              (s) => s.trim().isNotEmpty,
              orElse: () => '',
            );
            if (rawCity.isNotEmpty) {
              city =
                  ServioCityCoverage.findCityByName(rawCity)?.label ??
                  rawCity.trim();
            }
            final rawDistrict = [
              addr['city_district'],
              addr['suburb'],
            ].whereType<String>().firstWhere(
              (s) => s.trim().isNotEmpty,
              orElse: () => '',
            );
            if (rawDistrict.isNotEmpty) district = rawDistrict.trim();
            final rawVillage = [
              addr['village'],
              addr['neighbourhood'],
            ].whereType<String>().firstWhere(
              (s) => s.trim().isNotEmpty,
              orElse: () => '',
            );
            if (rawVillage.isNotEmpty) village = rawVillage.trim();
            postalCode = addr['postcode']?.toString().trim();
            street = addr['road']?.toString().trim();
          }
        }
      }
    } catch (_) {
      // Fallback to nearest city centroid metadata if reverse geocoding fails.
    }

    return (
      data: GpsAutofillResult(
        latitude: rawPos.latitude,
        longitude: rawPos.longitude,
        province: province,
        city: city,
        district: district,
        village: village,
        postalCode: postalCode,
        street: street,
      ),
      errorMessage: null,
    );
  }
}
