import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';

/// Animated Servio brand emblem, orbital ring reveal, wordmark, and tagline for [SplashScreen].
class SplashLogoAnimator extends StatelessWidget {
  const SplashLogoAnimator({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final reduceMotion = AppMotion.shouldReduceMotion(context);
    final logoDuration = AppMotion.resolveDuration(context, AppMotion.heroMin);
    final textDuration = AppMotion.resolveDuration(context, AppMotion.hero);
    final textDelay = reduceMotion
        ? Duration.zero
        : const Duration(milliseconds: 220);
    final primaryAccent = isDark ? colors.primaryBright : colors.primary;

    Widget logoCore = SizedBox(
      width: 148,
      height: 148,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Container(
            width: 142,
            height: 142,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: primaryAccent.withValues(alpha: isDark ? 0.25 : 0.14),
                width: 1.5,
              ),
            ),
          ),
          Container(
            width: 120,
            height: 120,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: isDark
                  ? colors.surfaceElevated
                  : colors.skyLight.withValues(alpha: 0.9),
              border: Border.all(color: colors.border),
            ),
          ),
          Container(
            width: 96,
            height: 96,
            padding: AppSpacing.cardPadding,
            decoration: BoxDecoration(
              color: colors.surfaceCard,
              borderRadius: AppRadius.heroAll,
              border: Border.all(color: colors.border),
            ),
            child: Image.asset(
              'assets/images/logo_servio.png',
              fit: BoxFit.contain,
              semanticLabel: 'Logo Servio',
            ),
          ),
          Positioned(
            top: 8,
            right: 26,
            child: Container(
              width: 12,
              height: 12,
              decoration: BoxDecoration(
                color: colors.secondaryDark,
                shape: BoxShape.circle,
                border: Border.all(color: colors.surfaceCard, width: 2),
              ),
            ),
          ),
        ],
      ),
    );

    if (!reduceMotion) {
      logoCore = logoCore
          .animate()
          .fadeIn(duration: logoDuration, curve: AppMotion.easeFast)
          .scale(
            begin: const Offset(0.76, 0.76),
            end: const Offset(1.0, 1.0),
            duration: AppMotion.heroMax,
            curve: Curves.easeOutBack,
          )
          .moveY(
            begin: 14,
            end: 0,
            duration: AppMotion.heroMax,
            curve: AppMotion.easeDefault,
          );
    }

    Widget wordmarkAndTagline = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              AppConstants.brandName,
              style: context.servioText.displayHero.copyWith(
                color: primaryAccent,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            Container(
              width: 8,
              height: 8,
              margin: const EdgeInsets.only(bottom: AppSpacing.xs + 2),
              decoration: BoxDecoration(
                color: colors.secondaryDark,
                borderRadius: AppRadius.pillAll,
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          AppConstants.brandTagline,
          textAlign: TextAlign.center,
          style: context.servioText.bodyPrimary.copyWith(
            color: colors.textSecondary,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );

    if (!reduceMotion) {
      wordmarkAndTagline = wordmarkAndTagline
          .animate(delay: textDelay)
          .fadeIn(duration: textDuration, curve: AppMotion.easeFast)
          .slideY(
            begin: 0.16,
            end: 0,
            duration: textDuration,
            curve: AppMotion.easeDefault,
          );
    }

    return Padding(
      padding: AppSpacing.screenHorizontal,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          logoCore,
          const SizedBox(height: AppSpacing.xl),
          wordmarkAndTagline,
        ],
      ),
    );
  }
}
