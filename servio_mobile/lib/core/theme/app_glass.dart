import 'package:flutter/widgets.dart';

import 'app_colors.dart';
import 'app_radius.dart';
import 'app_shadows.dart';

/// Flat-surface and subtle overlay decoration presets (pure crisp white, zero blur).
class AppGlass {
  const AppGlass._();

  /// Standard 1dp card outline width.
  static const double borderWidth = 1.0;

  /// Tier 1: Solid 120fps scrolling card surface with 1dp border.
  static BoxDecoration solidSurface(
    ServioColorTokens colors, {
    double radius = AppRadius.card,
  }) {
    return BoxDecoration(
      color: colors.surfaceCard,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: colors.border, width: borderWidth),
    );
  }

  /// Tier 2: Clean elevated overlay decoration (opaque surface + 1dp border, zero blur).
  static BoxDecoration frostedOverlay(
    ServioColorTokens colors, {
    double radius = AppRadius.card,
  }) {
    return BoxDecoration(
      color: colors.surfaceElevated,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: colors.border, width: borderWidth),
    );
  }

  /// Tier 3: Clean full-pill floating capsule decoration (opaque surface + 1dp border).
  static BoxDecoration floatingCapsule(
    ServioColorTokens colors, {
    required bool isDark,
  }) {
    return BoxDecoration(
      color: isDark ? colors.surfaceElevated : colors.surfaceCard,
      borderRadius: AppRadius.pillAll,
      border: Border.all(color: colors.border, width: borderWidth),
      boxShadow: AppShadows.floatingBar(isDark),
    );
  }

  /// Capsule fill color per theme (`design.md` Section 7.1).
  static Color floatingBarFill(bool isDark) {
    return isDark
        ? ServioColorTokens.darkFloatingBarFill
        : ServioColorTokens.lightFloatingBarFill;
  }

  /// Active oval pill highlight behind selected bottom bar tab (`design.md` Section 7.1).
  static Color activePillHighlight(bool isDark) {
    return isDark
        ? ServioColorTokens.darkActivePill
        : ServioColorTokens.lightActivePill;
  }
}
