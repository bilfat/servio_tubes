import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_radius.dart';
import '../../core/theme/app_theme.dart';

/// Borderless pastel rounded-square icon well matching the Servio refresh language.
///
/// Uses [ServioDomainPalette] for semantic domain hues or explicit subtle tint/ink
/// colors while avoiding harsh nested borders.
class ServioIconWell extends StatelessWidget {
  const ServioIconWell({
    super.key,
    required this.icon,
    required this.backgroundColor,
    required this.iconColor,
    this.size = 40.0,
    this.iconSize,
    this.borderRadius,
  });

  /// Creates a domain-colored pastel icon well derived from [ServioDomainPalette].
  factory ServioIconWell.domain({
    Key? key,
    required BuildContext context,
    required IconData icon,
    required String domainKey,
    double size = 40.0,
    double? iconSize,
    BorderRadius? borderRadius,
  }) {
    final palette = ServioDomainPalette.resolve(context.servioColors, domainKey);
    return ServioIconWell(
      key: key,
      icon: icon,
      backgroundColor: palette.background,
      iconColor: palette.foreground,
      size: size,
      iconSize: iconSize,
      borderRadius: borderRadius,
    );
  }

  /// Creates a semantic tinted pastel icon well using soft surface + AA ink.
  factory ServioIconWell.tinted({
    Key? key,
    required IconData icon,
    required Color tint,
    required Color ink,
    double size = 40.0,
    double? iconSize,
    BorderRadius? borderRadius,
  }) {
    return ServioIconWell(
      key: key,
      icon: icon,
      backgroundColor: tint,
      iconColor: ink,
      size: size,
      iconSize: iconSize,
      borderRadius: borderRadius,
    );
  }

  final IconData icon;
  final Color backgroundColor;
  final Color iconColor;
  final double size;
  final double? iconSize;
  final BorderRadius? borderRadius;

  @override
  Widget build(BuildContext context) {
    final resolvedIconSize = iconSize ?? (size * 0.5).clamp(16.0, 24.0);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: borderRadius ?? AppRadius.iconWellAll,
      ),
      alignment: Alignment.center,
      child: Icon(icon, size: resolvedIconSize, color: iconColor),
    );
  }
}
