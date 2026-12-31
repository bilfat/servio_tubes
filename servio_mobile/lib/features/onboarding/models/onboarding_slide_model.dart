/// Immutable data model describing one Onboarding slide (`3-slide` kinetic flow).
class OnboardingSlideModel {
  const OnboardingSlideModel({
    required this.index,
    required this.headline,
    required this.description,
    required this.imageAsset,
    required this.scene,
    required this.accent,
  });

  final int index;
  final String headline;
  final String description;

  /// Path to the illustration asset for this slide.
  final String imageAsset;

  /// Fallback vector scene identifier (`OnboardingScene`).
  final OnboardingScene scene;

  /// Accent family used by the scene highlights.
  final OnboardingAccent accent;

  /// Focused 3-slide onboarding flow inspired by Servio's kinetic launch spec.
  static const List<OnboardingSlideModel> slides = [
    OnboardingSlideModel(
      index: 0,
      headline: 'Pesan jasa rumah tangga jadi mudah',
      description:
          'Servis AC, listrik, hingga perbaikan rumah — pilih layanan dan mitra jasa di lokasimu dengan harga awal yang jelas.',
      imageAsset: 'assets/images/onboarding_1.jpg',
      scene: OnboardingScene.repair,
      accent: OnboardingAccent.primary,
    ),
    OnboardingSlideModel(
      index: 1,
      headline: 'Temukan solusi awal lewat Analisis AI',
      description:
          'Ceritakan masalah di rumahmu untuk mendapatkan kemungkinan penyebab dan rekomendasi jasa atau produk yang sesuai.',
      imageAsset: 'assets/images/onboarding_2.jpg',
      scene: OnboardingScene.worker,
      accent: OnboardingAccent.sky,
    ),
    OnboardingSlideModel(
      index: 2,
      headline: 'Belanja produk dan jaga garansimu',
      description:
          'Beli produk atau suku cadang dari toko, tinjau penawaran sebelum pengerjaan, dan pantau garansi dalam satu aplikasi.',
      imageAsset: 'assets/images/onboarding_3.jpg',
      scene: OnboardingScene.parts,
      accent: OnboardingAccent.ivory,
    ),
  ];

  /// Total number of slides.
  static int get slideCount => slides.length;
}

/// Vector scenes drawn by `OnboardingScenePainter` (fallback when asset fails to decode).
enum OnboardingScene { repair, worker, parts }

/// Accent families that tint scene highlights.
enum OnboardingAccent { primary, sky, ivory, violet, success }
