import 'package:flutter/material.dart';

import '../../core/theme/app_glass.dart';
import '../../core/theme/app_radius.dart';
import '../../core/theme/app_shadows.dart';
import '../../core/theme/app_theme.dart';

/// Visual surface tiers for Servio containers (crisp flat cards and elevated overlays).
enum GlassTier {
  /// Tier 1: Flat card surface with 1dp border (`#FFFFFF` + `#E2E8F0` in Light Mode).
  solid,

  /// Tier 2: Elevated opaque overlay card (dialogs, toasts, banners) without blur soup.
  frosted,

  /// Tier 3: Elevated floating pill container.
  liquid,
}

/// Reusable crisp surface container implementing flat bordered cards and subtle overlays.
class GlassContainer extends StatelessWidget {
  const GlassContainer({
    super.key,
    required this.child,
    this.tier = GlassTier.solid,
    this.borderRadius,
    this.padding,
    this.margin,
    this.width,
    this.height,
    this.boxShadow,
  });

  final Widget child;
  final GlassTier tier;
  final BorderRadius? borderRadius;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final double? width;
  final double? height;
  final List<BoxShadow>? boxShadow;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final resolvedRadius =
        borderRadius ??
        (tier == GlassTier.liquid ? AppRadius.pillAll : AppRadius.cardAll);

    if (tier == GlassTier.solid) {
      return Container(
        width: width,
        height: height,
        margin: margin,
        padding: padding,
        decoration: BoxDecoration(
          color: colors.surfaceCard,
          borderRadius: resolvedRadius,
          border: Border.all(
            color: colors.border,
            width: AppGlass.borderWidth,
          ),
          boxShadow: boxShadow ?? AppShadows.card(isDark),
        ),
        child: child,
      );
    }

    final fillColor = isDark ? colors.surfaceElevated : colors.surfaceCard;
    final resolvedShadows =
        boxShadow ??
        (tier == GlassTier.liquid
            ? AppShadows.floatingBar(isDark)
            : AppShadows.sm(isDark));

    return Container(
      width: width,
      height: height,
      margin: margin,
      padding: padding,
      decoration: BoxDecoration(
        color: fillColor,
        borderRadius: resolvedRadius,
        border: Border.all(
          color: colors.border,
          width: AppGlass.borderWidth,
        ),
        boxShadow: resolvedShadows,
      ),
      child: child,
    );
  }
}
