import 'package:flutter/widgets.dart';

import 'app_colors.dart';

/// Flat-by-default crisp border surfaces with subtle blue-tinted shadows reserved
/// exclusively for floating bars, toasts, and elevated controls.
class AppShadows {
  const AppShadows._();

  /// Ultra-subtle surface shadow (`Offset(0, 2)`, blur `8`, `#0F4C81` at 4%).
  static List<BoxShadow> sm(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.04),
        offset: const Offset(0, 2),
        blurRadius: 8.0,
      ),
    ];
  }

  /// Elevated overlay card shadow (`Offset(0, 4)`, blur `12`, `#0F4C81` at 6%).
  static List<BoxShadow> md(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.06),
        offset: const Offset(0, 4),
        blurRadius: 12.0,
      ),
    ];
  }

  /// Floating bar / toast shadow (`Offset(0, 8)`, blur `20`, `#0F4C81` at 8%).
  static List<BoxShadow> lg(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.08),
        offset: const Offset(0, 8),
        blurRadius: 20.0,
      ),
    ];
  }

  /// Docked bottom navigation bar hairline lift (`#0F4C81` at 4%, blur `12`).
  static List<BoxShadow> dockedBar(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.04),
        offset: const Offset(0, -2),
        blurRadius: 12.0,
      ),
    ];
  }

  /// Center circular FAB shadow (`#0F4C81` at 22%, blur `14`).
  static List<BoxShadow> fab(bool isDark) {
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(
          alpha: isDark ? 0.30 : 0.22,
        ),
        offset: const Offset(0, 4),
        blurRadius: 14.0,
      ),
    ];
  }

  /// Standard resting cards are flat with `1px` crisp borders (`design.md`).
  static List<BoxShadow> card(bool isDark) => const <BoxShadow>[];

  /// Floating bottom bar / toast shadow (`lg` in Light Mode, empty in Dark Mode).
  static List<BoxShadow> floatingBar(bool isDark) => lg(isDark);
}
