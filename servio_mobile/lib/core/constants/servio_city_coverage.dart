import 'package:servio_mobile/core/utils/distance_calculator.dart';

/// Official SERVIO service coverage city & centroid metadata aligned with web `LocationContext` & `geoUtils`.
class OfficialCity {
  const OfficialCity({
    required this.code,
    required this.label,
    required this.province,
    required this.latitude,
    required this.longitude,
  });

  final String code;
  final String label;
  final String province;
  final double latitude;
  final double longitude;
}

/// Official SERVIO city coverage directory and GPS centroid matching helpers.
class ServioCityCoverage {
  const ServioCityCoverage._();

  static const List<OfficialCity> officialCities = [
    OfficialCity(
      code: 'JKT-SELATAN',
      label: 'Jakarta Selatan',
      province: 'DKI Jakarta',
      latitude: -6.2442,
      longitude: 106.7988,
    ),
    OfficialCity(
      code: 'JKT-PUSAT',
      label: 'Jakarta Pusat',
      province: 'DKI Jakarta',
      latitude: -6.1862,
      longitude: 106.8341,
    ),
    OfficialCity(
      code: 'JKT-BARAT',
      label: 'Jakarta Barat',
      province: 'DKI Jakarta',
      latitude: -6.1674,
      longitude: 106.7637,
    ),
    OfficialCity(
      code: 'JKT-TIMUR',
      label: 'Jakarta Timur',
      province: 'DKI Jakarta',
      latitude: -6.2250,
      longitude: 106.9004,
    ),
    OfficialCity(
      code: 'JKT-UTARA',
      label: 'Jakarta Utara',
      province: 'DKI Jakarta',
      latitude: -6.1384,
      longitude: 106.8640,
    ),
    OfficialCity(
      code: 'TANGSEL',
      label: 'Tangerang Selatan',
      province: 'Banten',
      latitude: -6.2886,
      longitude: 106.7179,
    ),
    OfficialCity(
      code: 'TANGERANG',
      label: 'Tangerang',
      province: 'Banten',
      latitude: -6.1783,
      longitude: 106.6319,
    ),
    OfficialCity(
      code: 'BEKASI',
      label: 'Bekasi',
      province: 'Jawa Barat',
      latitude: -6.2383,
      longitude: 106.9756,
    ),
    OfficialCity(
      code: 'DEPOK',
      label: 'Depok',
      province: 'Jawa Barat',
      latitude: -6.4025,
      longitude: 106.7942,
    ),
    OfficialCity(
      code: 'BOGOR',
      label: 'Bogor',
      province: 'Jawa Barat',
      latitude: -6.5971,
      longitude: 106.8060,
    ),
    OfficialCity(
      code: 'BANDUNG',
      label: 'Bandung',
      province: 'Jawa Barat',
      latitude: -6.9175,
      longitude: 107.6191,
    ),
    OfficialCity(
      code: 'SURABAYA',
      label: 'Surabaya',
      province: 'Jawa Timur',
      latitude: -7.2575,
      longitude: 112.7521,
    ),
  ];

  static OfficialCity? findCityByCode(String code) {
    final normalized = code.trim().toUpperCase();
    for (final city in officialCities) {
      if (city.code == normalized) return city;
    }
    return null;
  }

  static OfficialCity? findCityByName(String name) {
    final normalized = name.trim().toLowerCase();
    if (normalized.isEmpty) return null;
    for (final city in officialCities) {
      if (city.label.toLowerCase() == normalized) return city;
    }
    final stripped = normalized.replaceFirst(
      RegExp(r'^(kota adm\.|kota|kabupaten|kab\.)\s+'),
      '',
    );
    for (final city in officialCities) {
      if (city.label.toLowerCase() == stripped ||
          stripped.contains(city.label.toLowerCase())) {
        return city;
      }
    }
    return null;
  }

  /// Resolves the closest official SERVIO coverage city for raw GPS coordinates.
  static OfficialCity nearestCity(double latitude, double longitude) {
    OfficialCity closest = officialCities.first;
    var minDistance = double.infinity;
    for (final city in officialCities) {
      final km = DistanceCalculator.calculateKm(
        latitude,
        longitude,
        city.latitude,
        city.longitude,
      );
      if (km < minDistance) {
        minDistance = km;
        closest = city;
      }
    }
    return closest;
  }
}
