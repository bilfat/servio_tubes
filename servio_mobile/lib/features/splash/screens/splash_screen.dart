import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/navigation/payment_deep_link_handler.dart';
import '../../../core/router/route_guards.dart';
import '../../../core/router/route_names.dart';
import '../../../core/router/url_strategy.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../widgets/splash_footer_badge.dart';

/// Bold kinetic launch screen matching the Servio aperture reveal reference:
/// brand-blue canvas -> logo pop -> shift left + wordmark reveal -> retract ->
/// giant aperture expansion into pure white canvas -> seamless route handoff.
class SplashScreen extends StatefulWidget {
  const SplashScreen({
    super.key,
    required this.session,
    this.minimumDisplayDuration = const Duration(milliseconds: 1950),
    this.initialRouteUri,
    this.onDokuWebReturn,
  });

  final AppSessionController session;
  final Duration minimumDisplayDuration;
  final Uri? initialRouteUri;
  final Future<void> Function(DokuCallbackPayload payload)? onDokuWebReturn;

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _timeline;
  Timer? _minimumTimer;
  bool _timerCompleted = false;
  bool _sessionLoaded = false;
  bool _hasNavigated = false;
  bool _timelineStarted = false;

  @override
  void initState() {
    super.initState();
    final totalMs = widget.minimumDisplayDuration.inMilliseconds <= 0
        ? 1
        : widget.minimumDisplayDuration.inMilliseconds.clamp(900, 2800);
    _timeline = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: totalMs),
    );
    _startInitialization();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_timelineStarted) return;
    _timelineStarted = true;
    if (AppMotion.shouldReduceMotion(context) ||
        widget.minimumDisplayDuration == Duration.zero) {
      _timeline.value = 0.50;
    } else {
      _timeline.forward();
    }
  }

  void _startInitialization() {
    _minimumTimer = Timer(widget.minimumDisplayDuration, () {
      _timerCompleted = true;
      _tryNavigate();
    });

    widget.session.loadInitialState().whenComplete(() {
      if (!mounted) return;
      _sessionLoaded = true;
      _tryNavigate();
    });
  }

  void _tryNavigate() {
    if (!mounted || _hasNavigated || !_timerCompleted || !_sessionLoaded) {
      return;
    }
    _hasNavigated = true;

    final dokuPayload = parseDokuWebReturnUri(widget.initialRouteUri);
    if (dokuPayload != null && widget.onDokuWebReturn != null) {
      unawaited(widget.onDokuWebReturn!(dokuPayload));
      return;
    }

    final initialUri = widget.initialRouteUri;
    final initialPath = initialUri != null
        ? RouteNames.extractPath(initialUri.toString())
        : '';
    final isCustomInitialRoute =
        initialUri != null &&
        initialPath.isNotEmpty &&
        initialPath != '/' &&
        initialPath != RouteNames.splash &&
        initialPath != RouteNames.onboarding;

    if (isCustomInitialRoute) {
      // Do not turn a stale protected URL (e.g. last order page after logout)
      // into a login returnUrl; fresh login should always land on the dashboard.
      if (widget.session.isGuest &&
          RouteGuards.isCustomerProtectedRoute(initialPath)) {
        final fallback = RouteGuards.resolveInitialRoute(widget.session);
        replaceBrowserPath(fallback);
        Navigator.of(context).pushReplacementNamed(fallback);
        return;
      }
      if (widget.session.isGuest && RouteGuards.isWorkerRoute(initialPath)) {
        final fallback = RouteGuards.resolveInitialRoute(widget.session);
        replaceBrowserPath(fallback);
        Navigator.of(context).pushReplacementNamed(fallback);
        return;
      }
      Navigator.of(context).pushReplacementNamed(initialUri.toString());
      return;
    }

    final targetRoute = RouteGuards.resolveInitialRoute(widget.session);
    replaceBrowserPath(targetRoute);
    Navigator.of(context).pushReplacementNamed(targetRoute);
  }

  @override
  void dispose() {
    _minimumTimer?.cancel();
    _timeline.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final revealColor = colors.pageCanvas(isDark);

    return Scaffold(
      backgroundColor: colors.primary,
      body: AnimatedBuilder(
        animation: _timeline,
        builder: (context, _) {
          final t = _timeline.value;

          // Stage 1 (0.00 -> 0.22): Emblem pops into center
          final popT = Curves.easeOutBack.transform(
            ((t - 0.0) / 0.22).clamp(0.0, 1.0),
          );
          final logoOpacity = ((t - 0.0) / 0.12).clamp(0.0, 1.0);

          // Stage 2 (0.22 -> 0.42): Shift left & wordmark slides out
          final spreadIn = Curves.easeOutCubic.transform(
            ((t - 0.22) / 0.20).clamp(0.0, 1.0),
          );
          // Stage 3 (0.58 -> 0.72): Wordmark retracts & logo recenters
          final spreadOut = Curves.easeInCubic.transform(
            ((t - 0.58) / 0.14).clamp(0.0, 1.0),
          );
          final spread = (spreadIn - spreadOut).clamp(0.0, 1.0);

          // Stage 4 (0.72 -> 1.00): Bold zoom-out aperture reveals white canvas
          final zoomT = Curves.easeInOutCubic.transform(
            ((t - 0.72) / 0.28).clamp(0.0, 1.0),
          );
          final emblemScale = (0.35 + 0.65 * popT) * (1.0 + 18.0 * zoomT);
          final apertureRadiusFactor = math.pow(zoomT, 1.35).toDouble();

          final size = MediaQuery.sizeOf(context);
          final maxRadius =
              math.sqrt(size.width * size.width + size.height * size.height) *
              0.72;

          return Stack(
            fit: StackFit.expand,
            children: [
              // Subtle concentric brand halos while on blue stage
              IgnorePointer(
                child: CustomPaint(
                  painter: _SplashOrbitBackdropPainter(
                    progress: t,
                    ringColor: ServioColorTokens.onPrimary.withValues(
                      alpha: 0.10 * (1.0 - zoomT),
                    ),
                    accentColor: colors.secondaryLight.withValues(
                      alpha: 0.22 * (1.0 - zoomT),
                    ),
                  ),
                ),
              ),
              // Center animated lockup (emblem + wordmark)
              Center(
                child: Opacity(
                  opacity: (logoOpacity * (1.0 - zoomT * 0.9)).clamp(0.0, 1.0),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Transform.scale(
                            scale: emblemScale.clamp(0.1, 20.0),
                            child: Container(
                              width: 72,
                              height: 72,
                              padding: const EdgeInsets.all(AppSpacing.md),
                              decoration: BoxDecoration(
                                color: ServioColorTokens.onPrimary,
                                borderRadius: AppRadius.onboardingStageAll,
                              ),
                              child: Image.asset(
                                'assets/images/logo_servio.png',
                                fit: BoxFit.contain,
                                semanticLabel: 'Logo Servio',
                              ),
                            ),
                          ),
                          ClipRect(
                            child: Align(
                              alignment: Alignment.centerLeft,
                              widthFactor: spread,
                              child: Padding(
                                padding: const EdgeInsets.only(
                                  left: AppSpacing.md,
                                ),
                                child: Opacity(
                                  opacity: spread,
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text(
                                        AppConstants.brandName,
                                        style: context.servioText.displayHero
                                            .copyWith(
                                              color:
                                                  ServioColorTokens.onPrimary,
                                              fontWeight: FontWeight.w800,
                                              letterSpacing: -0.5,
                                            ),
                                      ),
                                      const SizedBox(width: AppSpacing.xs),
                                      Container(
                                        width: 7,
                                        height: 7,
                                        margin: const EdgeInsets.only(
                                          bottom: 5,
                                        ),
                                        decoration: BoxDecoration(
                                          color: colors.secondaryLight,
                                          borderRadius: AppRadius.pillAll,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.md),
                      Opacity(
                        opacity: (0.92 * (1.0 - zoomT * 2.0)).clamp(0.0, 1.0),
                        child: Text(
                          'Jasa, produk, dan bantuan AI untuk rumahmu',
                          textAlign: TextAlign.center,
                          style: context.servioText.bodySecondary.copyWith(
                            color: ServioColorTokens.onPrimary.withValues(
                              alpha: 0.90,
                            ),
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              // Expanding circular white reveal (aperture handoff)
              if (zoomT > 0.01)
                IgnorePointer(
                  child: Center(
                    child: Container(
                      width: (maxRadius * 2) * apertureRadiusFactor,
                      height: (maxRadius * 2) * apertureRadiusFactor,
                      decoration: BoxDecoration(
                        color: revealColor,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ),
              // Bottom trust badge (fades cleanly before white aperture covers screen)
              SafeArea(
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: Opacity(
                    opacity: (1.0 - zoomT * 2.2).clamp(0.0, 1.0),
                    child: const SplashFooterBadge(onDarkBrandCanvas: true),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _SplashOrbitBackdropPainter extends CustomPainter {
  const _SplashOrbitBackdropPainter({
    required this.progress,
    required this.ringColor,
    required this.accentColor,
  });

  final double progress;
  final Color ringColor;
  final Color accentColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final ringPaint = Paint()
      ..color = ringColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;

    final r1 = (size.shortestSide * 0.30) + progress * 24;
    final r2 = (size.shortestSide * 0.44) + progress * 38;
    canvas.drawCircle(center, r1, ringPaint);
    canvas.drawCircle(center, r2, ringPaint);

    // Subtle orbiting dot on inner ring
    final angle = progress * math.pi * 2 * 0.65 - math.pi / 4;
    final dotCenter = Offset(
      center.dx + math.cos(angle) * r1,
      center.dy + math.sin(angle) * r1,
    );
    canvas.drawCircle(dotCenter, 5, Paint()..color = accentColor);
  }

  @override
  bool shouldRepaint(covariant _SplashOrbitBackdropPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.ringColor != ringColor ||
        oldDelegate.accentColor != accentColor;
  }
}
