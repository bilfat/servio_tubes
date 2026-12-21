import 'package:flutter/widgets.dart';

import 'app_colors.dart';

/// Soft blue-tinted shadows for Light Mode and border-led depth for Dark Mode (`design.md` 5.3).
class AppShadows {
  const AppShadows._();

  /// Soft card elevation shadow (`Offset(0, 4)`, blur `12`, `#0F4C81` at 5%).
  static List<BoxShadow> sm(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.05),
        offset: const Offset(0, 4),
        blurRadius: 12.0,
      ),
    ];
  }

  /// Medium elevated card shadow (`Offset(0, 8)`, blur `18`, `#0F4C81` at 8%).
  static List<BoxShadow> md(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.08),
        offset: const Offset(0, 8),
        blurRadius: 18.0,
      ),
    ];
  }

  /// Large floating bar / modal shadow (`Offset(0, 14)`, blur `28`, `#0F4C81` at 12%).
  static List<BoxShadow> lg(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.12),
        offset: const Offset(0, 14),
        blurRadius: 28.0,
      ),
    ];
  }

  /// Docked bottom navigation bar upward shadow (`#0F4C81` at 6%, blur `20`).
  static List<BoxShadow> dockedBar(bool isDark) {
    if (isDark) return const <BoxShadow>[];
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(alpha: 0.06),
        offset: const Offset(0, -4),
        blurRadius: 20.0,
      ),
    ];
  }

  /// Center circular FAB shadow (`#0F4C81` at 28%, blur `16`).
  static List<BoxShadow> fab(bool isDark) {
    return [
      BoxShadow(
        color: ServioColorTokens.shadowTint.withValues(
          alpha: isDark ? 0.36 : 0.28,
        ),
        offset: const Offset(0, 6),
        blurRadius: 16.0,
      ),
    ];
  }

  /// Standard card shadow (`sm` in Light Mode, empty in Dark Mode).
  static List<BoxShadow> card(bool isDark) => sm(isDark);

  /// Floating bottom bar / overlay shadow (`lg` in Light Mode, empty in Dark Mode).
  static List<BoxShadow> floatingBar(bool isDark) => lg(isDark);
}
