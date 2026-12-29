import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';

/// Bottom navigation for 3-slide onboarding: progress dots above an animated
/// circular progress ring wrapping a rounded-square arrow button (Slide 1 & 2)
/// that expands cleanly into a primary `Mulai` pill CTA on the final slide.
class OnboardingBottomActions extends StatelessWidget {
  const OnboardingBottomActions({
    super.key,
    required this.slideCount,
    required this.currentIndex,
    required this.onSelectSlide,
    required this.onNextSlide,
  });

  final int slideCount;
  final int currentIndex;
  final ValueChanged<int> onSelectSlide;
  final VoidCallback onNextSlide;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final accent = isDark ? colors.primaryBright : colors.primary;
    final isLast = currentIndex >= slideCount - 1;
    final dotDuration = AppMotion.resolveDuration(context, AppMotion.fast);
    final ringDuration = AppMotion.resolveDuration(context, AppMotion.comfort);
    final targetProgress = slideCount <= 0
        ? 1.0
        : ((currentIndex + 1) / slideCount).clamp(0.0, 1.0);

    return Padding(
      padding: EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.sm,
        AppSpacing.lg,
        AppSpacing.lg + MediaQuery.paddingOf(context).bottom * 0.4,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Semantics(
            label: 'Slide ${currentIndex + 1} dari $slideCount',
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (int i = 0; i < slideCount; i++)
                  ConstrainedBox(
                    constraints: const BoxConstraints(
                      minWidth: 48,
                      minHeight: 48,
                    ),
                    child: InkWell(
                      onTap: () => onSelectSlide(i),
                      borderRadius: AppRadius.pillAll,
                      child: Center(
                        widthFactor: 1.0,
                        heightFactor: 1.0,
                        child: AnimatedContainer(
                          duration: dotDuration,
                          curve: AppMotion.easeFast,
                          width: i == currentIndex ? 22 : 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: i == currentIndex ? accent : colors.border,
                            borderRadius: AppRadius.pillAll,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          SizedBox(
            height: 76,
            width: double.infinity,
            child: Center(
              child: AnimatedSwitcher(
                duration: dotDuration,
                switchInCurve: AppMotion.easeFast,
                switchOutCurve: AppMotion.easeFast,
                child: isLast
                    ? SizedBox(
                        key: const ValueKey('onboarding_start_btn'),
                        height: 54,
                        width: double.infinity,
                        child: Material(
                          color: accent,
                          borderRadius: AppRadius.pillAll,
                          child: InkWell(
                            onTap: onNextSlide,
                            borderRadius: AppRadius.pillAll,
                            child: Center(
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'Mulai',
                                    style: context.servioText.h3.copyWith(
                                      color: ServioColorTokens.onPrimary,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(width: AppSpacing.sm),
                                  const Icon(
                                    PhosphorIconsBold.check,
                                    size: 18,
                                    color: ServioColorTokens.onPrimary,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      )
                    : TweenAnimationBuilder<double>(
                        key: const ValueKey('onboarding_progress_ring_btn'),
                        tween: Tween<double>(end: targetProgress),
                        duration: ringDuration,
                        curve: Curves.easeOutCubic,
                        builder: (context, progress, child) {
                          return SizedBox(
                            width: 76,
                            height: 76,
                            child: CustomPaint(
                              painter: _CircularProgressRingPainter(
                                progress: progress,
                                trackColor: colors.border,
                                primaryColor: accent,
                                accentColor: colors.secondaryDark,
                              ),
                              child: Center(child: child),
                            ),
                          );
                        },
                        child: Tooltip(
                          message: 'Lanjut',
                          child: Semantics(
                            button: true,
                            label: 'Lanjut',
                            child: SizedBox(
                              key: const ValueKey('onboarding_next_btn'),
                              width: 54,
                              height: 54,
                              child: Material(
                                color: accent,
                                borderRadius: AppRadius.heroAll,
                                child: InkWell(
                                  onTap: onNextSlide,
                                  borderRadius: AppRadius.heroAll,
                                  child: const Center(
                                    child: Icon(
                                      PhosphorIconsBold.arrowRight,
                                      size: 22,
                                      color: ServioColorTokens.onPrimary,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CircularProgressRingPainter extends CustomPainter {
  const _CircularProgressRingPainter({
    required this.progress,
    required this.trackColor,
    required this.primaryColor,
    required this.accentColor,
  });

  final double progress;
  final Color trackColor;
  final Color primaryColor;
  final Color accentColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (math.min(size.width, size.height) - 4) / 2;

    final trackPaint = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.0;
    canvas.drawCircle(center, radius, trackPaint);

    final sweepAngle = 2 * math.pi * progress.clamp(0.0, 1.0);
    if (sweepAngle <= 0.01) return;

    final arcPaint = Paint()
      ..shader = SweepGradient(
        startAngle: -math.pi / 2,
        endAngle: 1.5 * math.pi,
        colors: [primaryColor, accentColor, primaryColor],
        stops: const [0.0, 0.72, 1.0],
      ).createShader(Rect.fromCircle(center: center, radius: radius))
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5
      ..strokeCap = StrokeCap.round;

    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      sweepAngle,
      false,
      arcPaint,
    );
  }

  @override
  bool shouldRepaint(covariant _CircularProgressRingPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.trackColor != trackColor ||
        oldDelegate.primaryColor != primaryColor ||
        oldDelegate.accentColor != accentColor;
  }
}
