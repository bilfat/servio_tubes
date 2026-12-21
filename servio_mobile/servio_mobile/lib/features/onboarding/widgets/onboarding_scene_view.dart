import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_shadows.dart';
import '../../../core/theme/app_theme.dart';
import '../models/onboarding_slide_model.dart';
import 'onboarding_scene_painter.dart';
import 'onboarding_scene_palette.dart';

/// Animated Nano Banana illustration for one onboarding slide.
///
/// Displays the high-resolution square illustration asset inside a softly
/// rounded card frame matching the slide's pastel wash. Each time [playKey]
/// changes (slide entered or was tapped), the reveal animation replays. Falls
/// back to `OnboardingScenePainter` only if the asset fails to decode.
class OnboardingSceneView extends StatefulWidget {
  const OnboardingSceneView({
    super.key,
    required this.slide,
    required this.playKey,
    this.height = 260,
  });

  final OnboardingSlideModel slide;

  /// Change this value to replay the entry animation.
  final Object playKey;

  final double height;

  @override
  State<OnboardingSceneView> createState() => _OnboardingSceneViewState();
}

class _OnboardingSceneViewState extends State<OnboardingSceneView> {
  Timer? _pulseTimer;

  void _pulse() {
    if (_pulseTimer != null) return;
    AppMotion.lightHaptic();
    setState(() => _pulseTimer = Timer(const Duration(milliseconds: 620), () {
      if (!mounted) return;
      setState(() => _pulseTimer = null);
    }));
  }

  @override
  void dispose() {
    _pulseTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final reduceMotion = AppMotion.shouldReduceMotion(context);
    final palette = OnboardingScenePalette.resolve(
      accent: widget.slide.accent,
      colors: colors,
      isDark: isDark,
    );

    final borderRadius = AppRadius.onboardingStageAll;
    final isPulsing = _pulseTimer != null;

    return Semantics(
      image: true,
      label: 'Ilustrasi ${widget.slide.eyebrow}',
      child: GestureDetector(
        onTap: _pulse,
        child: SizedBox(
          height: widget.height,
          width: double.infinity,
          child: Center(
            child: AspectRatio(
              aspectRatio: 1,
              child: AnimatedScale(
                scale: isPulsing ? 1.03 : 1.0,
                duration: AppMotion.resolveDuration(context, AppMotion.fast),
                curve: Curves.easeOutBack,
                child: Container(
                  decoration: BoxDecoration(
                    borderRadius: borderRadius,
                    border: isDark
                        ? Border.all(color: colors.border, width: 1)
                        : null,
                    boxShadow: AppShadows.md(isDark),
                  ),
                  child: ClipRRect(
                    borderRadius: borderRadius,
                    child: Image.asset(
                      widget.slide.imageAsset,
                      fit: BoxFit.cover,
                      gaplessPlayback: true,
                      filterQuality: FilterQuality.medium,
                      semanticLabel: 'Ilustrasi ${widget.slide.headline}',
                      errorBuilder: (_, __, ___) => CustomPaint(
                        painter: OnboardingScenePainter(
                          scene: widget.slide.scene,
                          palette: palette,
                          progress: 1.0,
                          pulse: isPulsing ? 1.0 : 0.0,
                        ),
                        child: const SizedBox.expand(),
                      ),
                    ),
                  ),
                ),
              ),
            )
                .animate(key: ValueKey(widget.playKey))
                .fadeIn(
                  duration: reduceMotion
                      ? Duration.zero
                      : const Duration(milliseconds: 380),
                  curve: Curves.easeOut,
                )
                .scale(
                  begin: const Offset(0.95, 0.95),
                  end: const Offset(1, 1),
                  duration: reduceMotion ? Duration.zero : AppMotion.heroMax,
                  curve: Curves.easeOutBack,
                ),
          ),
        ),
      ),
    );
  }
}
