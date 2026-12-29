import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';

/// Pure white (`#FFFFFF` Light / `#090E1A` Dark) onboarding canvas with a
/// continuous dual-tone SERVIO curved ribbon that flows smoothly with [pageOffset].
class OnboardingBackdrop extends StatelessWidget {
  const OnboardingBackdrop({
    super.key,
    required this.pageOffset,
    required this.slideCount,
  });

  final double pageOffset;
  final int slideCount;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final normalized = slideCount <= 1
        ? 0.0
        : (pageOffset / (slideCount - 1)).clamp(0.0, 1.0);

    return ColoredBox(
      color: colors.pageCanvas(isDark),
      child: IgnorePointer(
        child: CustomPaint(
          painter: _ContinuousRibbonPainter(
            normalizedOffset: normalized,
            primaryColor: isDark ? colors.primaryBright : colors.primary,
            accentColor: colors.secondaryDark,
            skyColor: colors.sky,
            isDark: isDark,
          ),
          child: const SizedBox.expand(),
        ),
      ),
    );
  }
}

class _ContinuousRibbonPainter extends CustomPainter {
  const _ContinuousRibbonPainter({
    required this.normalizedOffset,
    required this.primaryColor,
    required this.accentColor,
    required this.skyColor,
    required this.isDark,
  });

  final double normalizedOffset;
  final Color primaryColor;
  final Color accentColor;
  final Color skyColor;
  final bool isDark;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;

    final phase = normalizedOffset * math.pi;
    final baseY = size.height * 0.34;
    final amp = size.height * 0.095;

    final p0 = Offset(-size.width * 0.08, baseY + math.sin(phase) * amp);
    final c1 = Offset(
      size.width * 0.28,
      baseY - amp * (0.95 + 0.35 * math.cos(phase)),
    );
    final c2 = Offset(
      size.width * 0.72,
      baseY + amp * (0.95 + 0.35 * math.sin(phase + 0.9)),
    );
    final p1 = Offset(
      size.width * 1.08,
      baseY + math.cos(phase + 0.6) * amp * 0.85,
    );

    final mainRibbon = Path()
      ..moveTo(p0.dx, p0.dy)
      ..cubicTo(c1.dx, c1.dy, c2.dx, c2.dy, p1.dx, p1.dy);

    final haloPaint = Paint()
      ..color = (isDark ? primaryColor : skyColor).withValues(
        alpha: isDark ? 0.08 : 0.65,
      )
      ..style = PaintingStyle.stroke
      ..strokeWidth = 36
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(mainRibbon, haloPaint);

    final primaryStroke = Paint()
      ..color = primaryColor.withValues(alpha: isDark ? 0.28 : 0.16)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5.5
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(mainRibbon, primaryStroke);

    final coralRibbon = Path()
      ..moveTo(p0.dx, p0.dy + 26)
      ..cubicTo(
        c1.dx + 14,
        c1.dy + 24,
        c2.dx - 14,
        c2.dy + 20,
        p1.dx,
        p1.dy + 22,
      );

    final coralStroke = Paint()
      ..color = accentColor.withValues(alpha: isDark ? 0.30 : 0.18)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(coralRibbon, coralStroke);
  }

  @override
  bool shouldRepaint(covariant _ContinuousRibbonPainter oldDelegate) {
    return oldDelegate.normalizedOffset != normalizedOffset ||
        oldDelegate.primaryColor != primaryColor ||
        oldDelegate.accentColor != accentColor ||
        oldDelegate.isDark != isDark;
  }
}
