import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/status_badge.dart';

/// Bottom trust badge shown on [SplashScreen].
class SplashFooterBadge extends StatelessWidget {
  const SplashFooterBadge({super.key, this.onDarkBrandCanvas = false});

  final bool onDarkBrandCanvas;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final primaryInk = onDarkBrandCanvas
        ? ServioColorTokens.onPrimary
        : colors.primaryInk;

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.sm,
        AppSpacing.lg,
        AppSpacing.xl,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: 84,
            height: 3.5,
            child: Row(
              children: [
                Expanded(
                  flex: 3,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: primaryInk.withValues(alpha: 0.90),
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
                      color: onDarkBrandCanvas
                          ? colors.secondaryLight
                          : colors.secondaryDark,
                      borderRadius: AppRadius.pillAll,
                    ),
                    child: const SizedBox.expand(),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            'Menyiapkan layanan di sekitarmu...',
            textAlign: TextAlign.center,
            style: context.servioText.caption.copyWith(
              color: onDarkBrandCanvas
                  ? ServioColorTokens.onPrimary.withValues(alpha: 0.85)
                  : colors.textMuted,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (onDarkBrandCanvas)
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: AppSpacing.xs,
              ),
              decoration: BoxDecoration(
                color: ServioColorTokens.onPrimary.withValues(alpha: 0.14),
                borderRadius: AppRadius.pillAll,
                border: Border.all(
                  color: ServioColorTokens.onPrimary.withValues(alpha: 0.25),
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    PhosphorIconsFill.shieldCheck,
                    size: 13,
                    color: ServioColorTokens.onPrimary,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    'Dilindungi Garansi Resmi',
                    style: context.servioText.microLabel.copyWith(
                      color: ServioColorTokens.onPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            )
          else
            const StatusBadge(
              label: 'Dilindungi Garansi Resmi',
              tone: StatusBadgeTone.primary,
              icon: PhosphorIconsFill.shieldCheck,
              compact: true,
            ),
        ],
      ),
    );
  }
}
