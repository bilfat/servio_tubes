import 'package:flutter/material.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../models/onboarding_slide_model.dart';
import 'onboarding_scene_view.dart';

/// Clean white-canvas onboarding slide: floating illustration over continuous ribbon,
/// centered Sora headline, and concise two-line description (no eyebrow kicker).
class OnboardingSlideCard extends StatelessWidget {
  const OnboardingSlideCard({
    super.key,
    required this.slide,
    required this.pageOffset,
    required this.isActive,
  });

  final OnboardingSlideModel slide;
  final double pageOffset;
  final bool isActive;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final distance = (pageOffset - slide.index).abs().clamp(0.0, 1.0);
    final opacity = (1 - distance * 0.85).clamp(0.0, 1.0);

    return LayoutBuilder(
      builder: (context, constraints) {
        final sceneHeight = (constraints.maxHeight * 0.56).clamp(170.0, 320.0);

        return SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xl),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                OnboardingSceneView(
                  slide: slide,
                  playKey: isActive ? 'active-${slide.index}' : 'idle',
                  height: sceneHeight,
                ),
                const SizedBox(height: AppSpacing.xl),
                Opacity(
                  opacity: opacity,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Text(
                        slide.headline,
                        textAlign: TextAlign.center,
                        style: context.servioText.h1.copyWith(
                          color: colors.textPrimary,
                          height: 1.24,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      Text(
                        slide.description,
                        textAlign: TextAlign.center,
                        style: context.servioText.bodyPrimary.copyWith(
                          color: colors.textSecondary,
                          height: 1.5,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
