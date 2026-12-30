import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'app_colors.dart';

/// Typography tokens for Servio (`Sora` display/headings + `Plus Jakarta Sans` body/labels).
///
/// Mirrors `docs/design.md` Section 4. Falls back to named font families when
/// `GoogleFonts.config.allowRuntimeFetching` is `false` (e.g. offline widget tests
/// without bundled `.ttf` font assets).
class AppTypography {
  const AppTypography._();

  static const String displayFontFamily = 'Sora';
  static const String bodyFontFamily = 'Plus Jakarta Sans';

  /// S-Pay balance & dashboard hero metrics (Sora Bold, 24sp — mobile Shopee scale).
  static TextStyle get displayHero => _sora(
    fontSize: 24.0,
    fontWeight: FontWeight.w700,
    height: 1.22,
    letterSpacing: -0.35,
  );

  /// Onboarding headlines & primary screen titles (Sora Bold, 19sp).
  static TextStyle get h1 => _sora(
    fontSize: 19.0,
    fontWeight: FontWeight.w700,
    height: 1.26,
    letterSpacing: -0.25,
  );

  /// Section titles, bottom sheet & modal titles (Sora SemiBold, 16sp).
  static TextStyle get h2 => _sora(
    fontSize: 16.0,
    fontWeight: FontWeight.w700,
    height: 1.30,
    letterSpacing: -0.15,
  );

  /// Service, product, order, and task card titles (Sora SemiBold, 13.5sp).
  static TextStyle get h3 => _sora(
    fontSize: 13.5,
    fontWeight: FontWeight.w600,
    height: 1.34,
    letterSpacing: -0.05,
  );

  /// Paragraphs, complaint descriptions, chat bubbles, input values (Plus Jakarta Sans, 13sp).
  static TextStyle get bodyPrimary => _plusJakartaSans(
    fontSize: 13.0,
    fontWeight: FontWeight.w400,
    height: 1.45,
    letterSpacing: 0.0,
  );

  /// Card subtitles, address summaries, technician info (Plus Jakarta Sans, 12sp).
  static TextStyle get bodySecondary => _plusJakartaSans(
    fontSize: 12.0,
    fontWeight: FontWeight.w400,
    height: 1.40,
    letterSpacing: 0.0,
  );

  /// Dates, schedule times, form helper captions (Plus Jakarta Sans Medium, 12sp).
  static TextStyle get caption => _plusJakartaSans(
    fontSize: 12.0,
    fontWeight: FontWeight.w500,
    height: 1.36,
    letterSpacing: 0.0,
  );

  /// Bottom bar tab labels and compact status pills (Plus Jakarta Sans SemiBold, 11sp).
  static TextStyle get microLabel => _plusJakartaSans(
    fontSize: 11.0,
    fontWeight: FontWeight.w600,
    height: 1.22,
    letterSpacing: 0.05,
  );

  /// Consistent button label style (Plus Jakarta Sans SemiBold, 13sp — never Sora).
  static TextStyle get buttonLabel => _plusJakartaSans(
    fontSize: 13.0,
    fontWeight: FontWeight.w600,
    height: 1.25,
    letterSpacing: 0.0,
  );

  /// Applies `FontFeature.tabularFigures()` for Rupiah amounts, balances, and countdowns.
  static TextStyle tabularStyle(TextStyle base) {
    return base.copyWith(fontFeatures: const [FontFeature.tabularFigures()]);
  }

  /// Builds a Material [TextTheme] bound to [colors] using Servio font families.
  static TextTheme buildTextTheme(ServioColorTokens colors) {
    final base = GoogleFonts.config.allowRuntimeFetching
        ? GoogleFonts.plusJakartaSansTextTheme()
        : Typography.material2021().englishLike.apply(
            fontFamily: bodyFontFamily,
          );
    final primaryText = colors.textPrimary;
    final secondaryText = colors.textSecondary;

    return base.copyWith(
      displayLarge: displayHero.copyWith(color: primaryText),
      headlineLarge: h1.copyWith(color: primaryText),
      headlineMedium: h2.copyWith(color: primaryText),
      titleLarge: h2.copyWith(color: primaryText),
      titleMedium: h3.copyWith(color: primaryText),
      bodyLarge: bodyPrimary.copyWith(color: primaryText),
      bodyMedium: bodySecondary.copyWith(color: secondaryText),
      bodySmall: caption.copyWith(color: secondaryText),
      labelLarge: buttonLabel.copyWith(color: primaryText),
      labelMedium: caption.copyWith(color: secondaryText),
      labelSmall: microLabel.copyWith(color: secondaryText),
    );
  }

  static TextStyle _sora({
    required double fontSize,
    required FontWeight fontWeight,
    required double height,
    required double letterSpacing,
  }) {
    if (!GoogleFonts.config.allowRuntimeFetching) {
      return TextStyle(
        fontFamily: displayFontFamily,
        fontSize: fontSize,
        fontWeight: fontWeight,
        height: height,
        letterSpacing: letterSpacing,
      );
    }
    return GoogleFonts.sora(
      fontSize: fontSize,
      fontWeight: fontWeight,
      height: height,
      letterSpacing: letterSpacing,
    );
  }

  static TextStyle _plusJakartaSans({
    required double fontSize,
    required FontWeight fontWeight,
    required double height,
    required double letterSpacing,
  }) {
    if (!GoogleFonts.config.allowRuntimeFetching) {
      return TextStyle(
        fontFamily: bodyFontFamily,
        fontSize: fontSize,
        fontWeight: fontWeight,
        height: height,
        letterSpacing: letterSpacing,
      );
    }
    return GoogleFonts.plusJakartaSans(
      fontSize: fontSize,
      fontWeight: fontWeight,
      height: height,
      letterSpacing: letterSpacing,
    );
  }
}

/// Semantic Servio text role shortcuts on [TextTheme] (`context.servioText.h1`, etc.).
extension ServioTextThemeExtension on TextTheme {
  TextStyle get displayHero => displayLarge ?? AppTypography.displayHero;
  TextStyle get h1 => headlineLarge ?? AppTypography.h1;
  TextStyle get h2 => headlineMedium ?? AppTypography.h2;
  TextStyle get h3 => titleMedium ?? AppTypography.h3;
  TextStyle get bodyPrimary => bodyLarge ?? AppTypography.bodyPrimary;
  TextStyle get bodySecondary => bodyMedium ?? AppTypography.bodySecondary;
  TextStyle get caption => bodySmall ?? AppTypography.caption;
  TextStyle get microLabel => labelSmall ?? AppTypography.microLabel;
}
