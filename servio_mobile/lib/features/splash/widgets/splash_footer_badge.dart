import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/status_badge.dart';

/// Bottom trust badge and dual-tone loading bar shown on [SplashScreen].
class SplashFooterBadge extends StatelessWidget {
  const SplashFooterBadge({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final reduceMotion = AppMotion.shouldReduceMotion(context);
    final fadeDuration = AppMotion.resolveDuration(context, AppMotion.comfort);
    final primaryAccent = isDark ? colors.primaryBright : colors.primary;

    Widget progressTrack = SizedBox(
      width: 96,
      height: 4,
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: primaryAccent,
                borderRadius: AppRadius.pillAll,
              ),
              child: const SizedBox.expand(),
            ),
          ),
          const SizedBox(width: 4),
          Expanded(
            flex: 1,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: colors.secondaryDark,
                borderRadius: AppRadius.pillAll,
              ),
              child: const SizedBox.expand(),
            ),
          ),
        ],
      ),
    );

    if (!reduceMotion) {
      progressTrack = progressTrack
          .animate()
          .fadeIn(duration: fadeDuration)
          .scaleX(
            begin: 0.25,
            end: 1.0,
            duration: const Duration(milliseconds: 950),
            curve: AppMotion.easeDefault,
          );
    }

    Widget footerContent = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        progressTrack,
        const SizedBox(height: AppSpacing.md),
        Text(
          'Menyiapkan layanan di sekitarmu...',
          textAlign: TextAlign.center,
          style: context.servioText.caption.copyWith(color: colors.textMuted),
        ),
        const SizedBox(height: AppSpacing.sm),
        const StatusBadge(
          label: 'Dilindungi Garansi Resmi',
          tone: StatusBadgeTone.primary,
          icon: PhosphorIconsFill.shieldCheck,
          compact: true,
        ),
      ],
    );

    if (!reduceMotion) {
      footerContent = footerContent
          .animate(delay: const Duration(milliseconds: 280))
          .fadeIn(duration: fadeDuration, curve: AppMotion.easeFast);
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.sm,
        AppSpacing.lg,
        AppSpacing.xl,
      ),
      child: footerContent,
    );
  }
}
