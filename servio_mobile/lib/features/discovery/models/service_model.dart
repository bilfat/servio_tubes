import '../../../core/utils/currency_formatter.dart';

/// Survey fee requirement state for a Servio service item.
enum SurveyRequirement {
  gratis,
  required,
  optional;

  /// Human-readable Indonesian badge label for service cards and detail boxes.
  String get badgeLabel => switch (this) {
        SurveyRequirement.gratis => 'Gratis Survei',
        SurveyRequirement.required => 'Wajib Survei',
        SurveyRequirement.optional => 'Survei Opsional',
      };
}

/// Canonical service execution mode constants (`HOME_SERVICE` / `WORKSHOP`).
class ServiceExecutionModes {
  const ServiceExecutionModes._();

  static const String homeService = 'HOME_SERVICE';
  static const String workshop = 'WORKSHOP';

  static String labelOf(String mode) => switch (mode) {
        homeService => 'Panggil ke Rumah',
        workshop => 'Datang ke Bengkel',
        _ => mode,
      };
}

/// Domain model for a Servio technician service listing (`CUST-04`, `CUST-05`).
class ServiceItemModel {
  const ServiceItemModel({
    required this.id,
    required this.categoryId,
    required this.subcategoryId,
    required this.domainId,
    required this.title,
    required this.description,
    required this.providerId,
    required this.providerName,
    required this.providerCity,
    required this.minPrice,
    required this.maxPrice,
    required this.surveyFee,
    required this.surveyRequirement,
    required this.rating,
    required this.completedJobs,
    required this.warrantyDays,
    required this.warrantyName,
    required this.warrantyCoverage,
    required this.warrantyExclusions,
    required this.warrantyTerms,
    required this.sopSteps,
    required this.includedItems,
    required this.excludedItems,
    required this.customerRequirements,
    required this.supportedCities,
    required this.serviceModes,
    required this.latitude,
    required this.longitude,
    required this.imageIconKey,
    this.isActive = true,
    this.isFeatured = false,
    this.coverageRadiusKm,
    this.coverageMode,
    this.withinCoverage = true,
    this.supportedCityLabels = const <String>[],
  });

  final String id;
  final String categoryId;
  final String subcategoryId;
  final String domainId;
  final String title;
  final String description;
  final String providerId;
  final String providerName;
  final String providerCity;
  final int minPrice;
  final int maxPrice;
  final int surveyFee;
  final SurveyRequirement surveyRequirement;
  final double rating;
  final int completedJobs;
  final int warrantyDays;
  final String warrantyName;
  final String warrantyCoverage;
  final String warrantyExclusions;
  final String warrantyTerms;
  final List<String> sopSteps;
  final List<String> includedItems;
  final List<String> excludedItems;
  final List<String> customerRequirements;
  final List<String> supportedCities;
  final List<String> serviceModes;
  final double latitude;
  final double longitude;
  final String imageIconKey;
  final bool isActive;
  final bool isFeatured;
  final double? coverageRadiusKm;
  final String? coverageMode;
  final bool withinCoverage;
  final List<String> supportedCityLabels;

  bool get hasWarranty => warrantyDays > 0;

  /// Whether this service offers a free survey/diagnosis (`fee_model == FREE` or `surveyFee <= 0`).
  bool get isFreeSurvey =>
      surveyRequirement == SurveyRequirement.gratis || surveyFee <= 0;

  /// Display label for catalog cards and detail summary chips:
  /// `'Gratis Survei'` when free, or `'Survei Rp ...'` with the provider's diagnosis fee when paid.
  String get surveyBadgeLabel => isFreeSurvey
      ? 'Gratis Survei'
      : 'Survei ${CurrencyFormatter.formatIdr(surveyFee)}';

  static String _normalizeRegionToken(String raw) {
    var clean = raw.toUpperCase().trim();
    clean = clean.replaceAll(RegExp(r'[-_]+'), ' ');
    clean = clean.replaceFirst(RegExp(r'^(KOTA|KABUPATEN|KAB\.?|ADM\.?)\s+'), '');
    clean = clean
        .replaceAll('JKT ', 'JAKARTA ')
        .replaceAll('TNG ', 'TANGERANG ')
        .replaceAll('BKS ', 'BEKASI ')
        .replaceAll('DPK ', 'DEPOK ')
        .replaceAll('BGR ', 'BOGOR ')
        .replaceAll('BDG ', 'BANDUNG ')
        .replaceAll('SBY ', 'SURABAYA ');
    return clean.replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  bool supportsCity(String cityCodeOrName) {
    final targetCode = cityCodeOrName.trim().toUpperCase();
    final targetNorm = _normalizeRegionToken(cityCodeOrName);
    if (supportedCities.any((c) {
      final norm = c.trim().toUpperCase();
      return norm == targetCode ||
          (targetCode.isNotEmpty &&
              (norm.contains(targetCode) || targetCode.contains(norm)));
    })) {
      return true;
    }
    return supportedCityLabels.any((label) {
      final norm = _normalizeRegionToken(label);
      return norm.isNotEmpty &&
          targetNorm.isNotEmpty &&
          (norm.contains(targetNorm) || targetNorm.contains(norm));
    });
  }

  /// Evaluates whether a point/city falls within this provider's coverage rule.
  bool evaluatesCoverage({
    required double distanceKm,
    String? cityCodeOrLabel,
    double fallbackRadiusKm = 25.0,
  }) {
    final radius = (coverageRadiusKm != null && coverageRadiusKm! > 0)
        ? coverageRadiusKm!
        : fallbackRadiusKm;
    final mode = (coverageMode ?? 'HYBRID').toUpperCase().trim();
    final hasCityList =
        supportedCities.isNotEmpty || supportedCityLabels.isNotEmpty;
    final cityMatched =
        hasCityList &&
        cityCodeOrLabel != null &&
        cityCodeOrLabel.trim().isNotEmpty &&
        supportsCity(cityCodeOrLabel);

    if (mode == 'RADIUS_ONLY') return distanceKm <= radius;
    if (mode == 'CITY_ONLY') {
      return hasCityList ? cityMatched : distanceKm <= radius;
    }
    return cityMatched || distanceKm <= radius;
  }

  bool supportsMode(String mode) => serviceModes.contains(mode);
}
