import 'package:servio_mobile/core/constants/servio_city_coverage.dart';

/// Customer saved service/delivery address model (`CUST-02`).
class SavedAddress {
  const SavedAddress({
    required this.id,
    required this.label,
    required this.recipientName,
    required this.phone,
    required this.province,
    required this.city,
    required this.district,
    required this.village,
    required this.postalCode,
    required this.streetAddress,
    this.rtRw,
    this.landmark,
    required this.latitude,
    required this.longitude,
    this.isDefault = false,
    this.cityCode,
  });

  final String id;
  final String label;
  final String recipientName;
  final String phone;
  final String province;
  final String city;
  final String district;
  final String village;
  final String postalCode;
  final String streetAddress;
  final String? rtRw;
  final String? landmark;
  final double latitude;
  final double longitude;
  final bool isDefault;
  final String? cityCode;

  /// Resolves the Servio official city code for coverage checks.
  String get resolvedCityCode {
    if (cityCode != null && cityCode!.isNotEmpty) {
      return cityCode!;
    }
    return _matchCityCode(city) ??
        ServioCityCoverage.nearestCity(latitude, longitude).code;
  }

  static String? _matchCityCode(String rawCity) {
    final direct = ServioCityCoverage.findCityByName(rawCity);
    if (direct != null) return direct.code;

    final stripped = rawCity
        .trim()
        .toLowerCase()
        .replaceFirst(RegExp(r'^(kota adm\.|kota|kabupaten|kab\.)\s+'), '');
    final strippedMatch = ServioCityCoverage.findCityByName(stripped);
    if (strippedMatch != null) return strippedMatch.code;

    for (final official in ServioCityCoverage.officialCities) {
      if (stripped.contains(official.label.toLowerCase())) {
        return official.code;
      }
    }
    return null;
  }

  /// Maps an Identity Service `/api/v1/me/addresses` payload to [SavedAddress].
  factory SavedAddress.fromBackendJson(Map<String, dynamic> json) {
    final cityName = _nonEmpty([json['city'], json['cityName']]) ?? 'Jakarta Selatan';
    final officialCity = _resolveOfficialCity(cityName);

    return SavedAddress(
      id: _nonEmpty([json['id']]) ?? '',
      label: _nonEmpty([json['label']]) ?? 'Rumah',
      recipientName:
          _nonEmpty([json['recipientName'], json['recipient_name']]) ??
          'Pelanggan',
      phone: _nonEmpty([json['phone']]) ?? '',
      province: _nonEmpty([json['province'], json['provinceName']]) ?? 'DKI Jakarta',
      city: cityName,
      district: _nonEmpty([json['district'], json['districtName']]) ?? '',
      village: _nonEmpty([json['village'], json['villageName']]) ?? '',
      postalCode:
          _nonEmpty([json['postalCode'], json['postal_code']]) ?? '10000',
      streetAddress:
          _nonEmpty([
            json['addressLine'],
            json['address_line'],
            json['streetAddress'],
            json['street_address'],
          ]) ??
          '',
      rtRw: _nonEmpty([json['rtRw'], json['rt_rw']]),
      landmark: _nonEmpty([json['landmark']]),
      latitude:
          _parseDouble(json['latitude']) ?? officialCity?.latitude ?? -6.2615,
      longitude:
          _parseDouble(json['longitude']) ?? officialCity?.longitude ?? 106.8106,
      isDefault: json['isDefault'] == true || json['is_default'] == true,
      cityCode: _nonEmpty([json['cityCode'], json['city_code']]) ??
          _matchCityCode(cityName),
    );
  }

  /// Serializes this address for Identity Service `POST/PATCH /api/v1/me/addresses`.
  Map<String, dynamic> toBackendJson() {
    return <String, dynamic>{
      'label': label,
      if (recipientName.trim().isNotEmpty)
        'recipientName': recipientName.trim(),
      if (phone.trim().isNotEmpty) 'phone': phone.trim(),
      'addressLine': streetAddress,
      'province': province,
      'city': city,
      'district': district,
      'village': village,
      'postalCode': postalCode,
      if (rtRw != null && rtRw!.trim().isNotEmpty) 'rtRw': rtRw!.trim(),
      if (landmark != null && landmark!.trim().isNotEmpty)
        'landmark': landmark!.trim(),
      'latitude': latitude,
      'longitude': longitude,
      'isDefault': isDefault,
    };
  }

  static OfficialCity? _resolveOfficialCity(String rawCity) {
    final code = _matchCityCode(rawCity);
    if (code == null) return null;
    return ServioCityCoverage.findCityByCode(code);
  }

  static String? _nonEmpty(List<Object?> candidates) {
    for (final item in candidates) {
      if (item is String && item.trim().isNotEmpty) {
        return item.trim();
      }
    }
    return null;
  }

  static double? _parseDouble(Object? raw) {
    if (raw is num) return raw.toDouble();
    if (raw is String && raw.trim().isNotEmpty) {
      return double.tryParse(raw.trim());
    }
    return null;
  }

  /// Compact display string used in header and cards.
  String get shortLabel => '$city, $district';

  /// Multi-part street summary for address book cards.
  String get fullAddress {
    final cleanVillage = village.trim();
    final cleanDistrict = district.trim();
    final cleanCity = city.trim();
    final cleanProvince = province.trim();
    final cleanPostal = postalCode.trim();
    final regionArea = [
      if (cleanVillage.isNotEmpty &&
          cleanVillage.toLowerCase() != cleanDistrict.toLowerCase())
        cleanVillage,
      if (cleanDistrict.isNotEmpty) cleanDistrict,
    ].join(', ');
    final cityLine = [
      if (cleanCity.isNotEmpty) cleanCity,
      [cleanProvince, cleanPostal].where((p) => p.isNotEmpty).join(' '),
    ].where((p) => p.isNotEmpty).join(', ');
    final parts = <String>[
      if (streetAddress.trim().isNotEmpty) streetAddress.trim(),
      if (rtRw != null && rtRw!.trim().isNotEmpty) 'RT/RW ${rtRw!.trim()}',
      if (regionArea.isNotEmpty) regionArea,
      if (cityLine.isNotEmpty) cityLine,
    ];
    return parts.join(', ');
  }

  SavedAddress copyWith({
    String? id,
    String? label,
    String? recipientName,
    String? phone,
    String? province,
    String? city,
    String? district,
    String? village,
    String? postalCode,
    String? streetAddress,
    String? rtRw,
    String? landmark,
    double? latitude,
    double? longitude,
    bool? isDefault,
    String? cityCode,
  }) {
    return SavedAddress(
      id: id ?? this.id,
      label: label ?? this.label,
      recipientName: recipientName ?? this.recipientName,
      phone: phone ?? this.phone,
      province: province ?? this.province,
      city: city ?? this.city,
      district: district ?? this.district,
      village: village ?? this.village,
      postalCode: postalCode ?? this.postalCode,
      streetAddress: streetAddress ?? this.streetAddress,
      rtRw: rtRw ?? this.rtRw,
      landmark: landmark ?? this.landmark,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      isDefault: isDefault ?? this.isDefault,
      cityCode: cityCode ?? this.cityCode,
    );
  }
}
