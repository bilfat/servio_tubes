import 'package:flutter/material.dart';

/// Spacing scale (4 lp base unit), radii, sizes, elevations & motion tokens
/// implementing `DESIGN.md` v1.0 Sections 2.6–2.8.
abstract final class CustomerSpace {
  static const double s0 = 0;
  static const double s1 = 4;
  static const double s2 = 8;
  static const double s3 = 12;
  static const double s4 = 16;
  static const double s5 = 20;
  static const double s6 = 24;
  static const double s8 = 32;
  static const double s10 = 40;
  static const double s12 = 48;

  /// Responsive horizontal page margin for catalog/lists (12 dp per `prompt.md` §5.1).
  static double pageMargin(double width) => s3;

  /// Horizontal page margin for catalog & list screens (12 dp).
  static const double listMargin = s3;

  /// Horizontal page margin for forms & checkout (16 dp).
  static const double formMargin = s4;

  /// Internal card padding (12 dp).
  static const double cardPad = s3;

  /// Catalog grid gutter (8 dp).
  static const double gridGutter = s2;

  /// Space reserved beneath scrollable content in tabbed shells so the last
  /// item clears the floating capsule bar, separate AI circle, and safe area.
  static double bottomNavClearance(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final scaler = MediaQuery.textScalerOf(context).scale(1.0);
    final scoped = CustomerNavInsetScope.maybeOf(context);
    if (scoped != null) return scoped + s4;
    final extraForLargeText = scaler > 1.35 ? 64.0 : (scaler > 1.15 ? 20.0 : 0.0);
    return CustomerSizes.navBaseHeight + 22.0 + extraForLargeText + bottomInset;
  }
}

/// Provides the actual floating bottom navigation clearance to descendant scroll views.
class CustomerNavInsetScope extends InheritedWidget {
  const CustomerNavInsetScope({
    super.key,
    required this.bottomInset,
    required super.child,
  });

  final double bottomInset;

  static double? maybeOf(BuildContext context) => context
      .dependOnInheritedWidgetOfExactType<CustomerNavInsetScope>()
      ?.bottomInset;

  @override
  bool updateShouldNotify(CustomerNavInsetScope oldWidget) =>
      oldWidget.bottomInset != bottomInset;
}

abstract final class CustomerRadius {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double full = 999;

  static final BorderRadius xsAll = BorderRadius.circular(xs);
  static final BorderRadius smAll = BorderRadius.circular(sm);
  static final BorderRadius mdAll = BorderRadius.circular(md);
  static final BorderRadius lgAll = BorderRadius.circular(lg);
  static final BorderRadius xlAll = BorderRadius.circular(xl);
  static final BorderRadius fullAll = BorderRadius.circular(full);
  static const BorderRadius sheetTop = BorderRadius.vertical(
    top: Radius.circular(xl),
  );
}

abstract final class CustomerSizes {
  static const double iconInline = 16;
  static const double iconDefault = 20;
  static const double iconAction = 24;
  static const double iconFeature = 28;
  static const double iconIllustrative = 64;

  static const double touchMin = 48;
  static const double controlHeight = 48;
  static const double primaryControlHeight = 52;

  static const double avatarSm = 32;
  static const double avatarMd = 48;
  static const double avatarLg = 64;

  static const double aiNavCircle = 44;
  static const double navBaseHeight = 68;

  static const double serviceThumb = 96;
  static const double cartThumb = 76;

  static const double maxDiscoveryWidth = 840;
  static const double maxFormWidth = 560;
}

abstract final class CustomerElevation {
  static const List<BoxShadow> none = [];

  static const List<BoxShadow> low = [
    BoxShadow(
      color: Color(0x0F172033), // Ink alpha 0.06
      blurRadius: 12,
      offset: Offset(0, 4),
    ),
  ];

  static const List<BoxShadow> overlay = [
    BoxShadow(
      color: Color(0x1F172033), // Ink alpha 0.12
      blurRadius: 20,
      offset: Offset(0, 8),
    ),
  ];
}

abstract final class CustomerMotion {
  static const Duration press = Duration(milliseconds: 120);
  static const Duration stateChange = Duration(milliseconds: 200);
  static const Duration transition = Duration(milliseconds: 260);
  static const Curve enterCurve = Curves.easeOutCubic;
  static const Curve exitCurve = Curves.easeInCubic;

  static Duration resolve(BuildContext context, Duration base) {
    if (MediaQuery.disableAnimationsOf(context)) {
      return Duration.zero;
    }
    return base;
  }
}
