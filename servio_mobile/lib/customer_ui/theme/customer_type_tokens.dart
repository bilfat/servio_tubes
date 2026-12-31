import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'customer_color_tokens.dart';

/// Plus Jakarta Sans typography tokens implementing `DESIGN.md` v1.0 Section 2.5.
///
/// Uses proportional line height multipliers and falls back safely to system
/// sans-serif when `GoogleFonts.config.allowRuntimeFetching` is disabled.
abstract final class CustomerTypeTokens {
  static const String fontFamily = 'Plus Jakarta Sans';

  static TextStyle _base({
    required double fontSize,
    required FontWeight fontWeight,
    required double lineHeightPx,
    double letterSpacing = 0,
  }) {
    final height = lineHeightPx / fontSize;
    if (!GoogleFonts.config.allowRuntimeFetching) {
      return TextStyle(
        fontFamily: fontFamily,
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

  static TextStyle get display => _base(
    fontSize: 32,
    fontWeight: FontWeight.w700,
    lineHeightPx: 40,
    letterSpacing: -0.4,
  );

  static TextStyle get heading1 => _base(
    fontSize: 24,
    fontWeight: FontWeight.w700,
    lineHeightPx: 32,
    letterSpacing: -0.3,
  );

  static TextStyle get heading2 => _base(
    fontSize: 20,
    fontWeight: FontWeight.w600,
    lineHeightPx: 28,
    letterSpacing: -0.2,
  );

  static TextStyle get heading3 => _base(
    fontSize: 18,
    fontWeight: FontWeight.w600,
    lineHeightPx: 26,
    letterSpacing: -0.1,
  );

  static TextStyle get title => _base(
    fontSize: 16,
    fontWeight: FontWeight.w600,
    lineHeightPx: 24,
  );

  static TextStyle get bodyLarge => _base(
    fontSize: 16,
    fontWeight: FontWeight.w400,
    lineHeightPx: 24,
  );

  static TextStyle get body => _base(
    fontSize: 14,
    fontWeight: FontWeight.w400,
    lineHeightPx: 21,
  );

  static TextStyle get bodyMedium => _base(
    fontSize: 14,
    fontWeight: FontWeight.w500,
    lineHeightPx: 21,
  );

  static TextStyle get caption => _base(
    fontSize: 12,
    fontWeight: FontWeight.w400,
    lineHeightPx: 18,
  );

  static TextStyle get button => _base(
    fontSize: 15,
    fontWeight: FontWeight.w600,
    lineHeightPx: 22,
  );

  static TextStyle get priceDetail => _base(
    fontSize: 28,
    fontWeight: FontWeight.w700,
    lineHeightPx: 36,
    letterSpacing: -0.3,
  ).copyWith(fontFeatures: const [FontFeature.tabularFigures()]);

  static TextStyle get priceCard => _base(
    fontSize: 16,
    fontWeight: FontWeight.w700,
    lineHeightPx: 24,
  ).copyWith(fontFeatures: const [FontFeature.tabularFigures()]);

  static TextStyle get navLabel => _base(
    fontSize: 12,
    fontWeight: FontWeight.w500,
    lineHeightPx: 16,
  );

  /// Applies tabular numerals to Rupiah totals, balances & countdowns.
  static TextStyle tabular(TextStyle style) =>
      style.copyWith(fontFeatures: const [FontFeature.tabularFigures()]);

  /// Builds a Material [TextTheme] synchronized with `DESIGN.md` v1.0 roles.
  static TextTheme buildTextTheme(CustomerColorTokens colors) {
    return TextTheme(
      displayLarge: display.copyWith(color: colors.textPrimary),
      headlineLarge: heading1.copyWith(color: colors.textPrimary),
      headlineMedium: heading2.copyWith(color: colors.textPrimary),
      headlineSmall: heading3.copyWith(color: colors.textPrimary),
      titleLarge: heading2.copyWith(color: colors.textPrimary),
      titleMedium: title.copyWith(color: colors.textPrimary),
      titleSmall: bodyMedium.copyWith(
        color: colors.textPrimary,
        fontWeight: FontWeight.w600,
      ),
      bodyLarge: bodyLarge.copyWith(color: colors.textPrimary),
      bodyMedium: body.copyWith(color: colors.textSecondary),
      bodySmall: caption.copyWith(color: colors.textSecondary),
      labelLarge: button.copyWith(color: colors.textPrimary),
      labelMedium: bodyMedium.copyWith(color: colors.textSecondary),
      labelSmall: navLabel.copyWith(color: colors.textSecondary),
    );
  }
}
