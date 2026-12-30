import 'package:flutter/widgets.dart';

/// Spacing scale (4dp/8dp grid) and floating-bar clearance helpers (`design.md` Section 5.1).
class AppSpacing {
  const AppSpacing._();

  static const double xs = 4.0;
  static const double sm = 8.0;
  static const double md = 12.0;
  static const double lg = 16.0;
  static const double xl = 20.0;
  static const double xxl = 24.0;

  /// Standard height of the docked bottom navigation bar (excluding safe area).
  static const double floatingBarHeight = 68.0;

  /// Vertical protrusion of the elevated center circular FAB above the docked bar.
  static const double dockedFabProtrusion = 20.0;

  /// Base scroll clearance above the docked bottom bar + protruding FAB before safe-area bottom.
  static const double bottomNavBaseClearance = 112.0;

  /// Standard horizontal screen margin.
  static const EdgeInsets screenHorizontal = EdgeInsets.symmetric(
    horizontal: md,
  );

  /// Standard internal card padding (compact mobile rhythm).
  static const EdgeInsets cardPadding = EdgeInsets.all(md);

  /// Hero card / modal / bottom sheet padding.
  static const EdgeInsets heroPadding = EdgeInsets.all(lg);

  /// Bottom scroll padding so the last item never hides beneath the floating bottom bar.
  static double bottomNavClearance(BuildContext context) {
    final safeBottom = MediaQuery.paddingOf(context).bottom;
    return bottomNavBaseClearance + (safeBottom > 10.0 ? safeBottom : 10.0);
  }
}
