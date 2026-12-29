import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/navigation/payment_deep_link_handler.dart';
import '../../../core/router/route_guards.dart';
import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_theme.dart';
import '../widgets/splash_footer_badge.dart';
import '../widgets/splash_logo_animator.dart';

/// Initial launch screen that animates Servio branding and routes based on session state.
class SplashScreen extends StatefulWidget {
  const SplashScreen({
    super.key,
    required this.session,
    this.minimumDisplayDuration = const Duration(milliseconds: 1800),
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

class _SplashScreenState extends State<SplashScreen> {
  Timer? _minimumTimer;
  bool _timerCompleted = false;
  bool _sessionLoaded = false;
  bool _hasNavigated = false;

  @override
  void initState() {
    super.initState();
    _startInitialization();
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
    if (initialUri != null &&
        initialPath.isNotEmpty &&
        initialPath != '/' &&
        initialPath != RouteNames.splash &&
        initialPath != RouteNames.onboarding) {
      Navigator.of(context).pushReplacementNamed(initialUri.toString());
      return;
    }

    final targetRoute = RouteGuards.resolveInitialRoute(widget.session);
    Navigator.of(context).pushReplacementNamed(targetRoute);
  }

  @override
  void dispose() {
    _minimumTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;

    return Scaffold(
      backgroundColor: colors.pageCanvas(isDark),
      body: const Stack(
        fit: StackFit.expand,
        children: [
          _SplashRibbonBackdrop(),
          SafeArea(
            child: Column(
              children: [
                Spacer(),
                Center(child: SplashLogoAnimator()),
                Spacer(),
                SplashFooterBadge(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Multi-stage sweeping dual-tone brand ribbon animation inspired by Servio's kinetic launch spec.
class _SplashRibbonBackdrop extends StatefulWidget {
  const _SplashRibbonBackdrop();

  @override
  State<_SplashRibbonBackdrop> createState() => _SplashRibbonBackdropState();
}

class _SplashRibbonBackdropState extends State<_SplashRibbonBackdrop>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (AppMotion.shouldReduceMotion(context)) {
      _controller.value = 1.0;
    } else if (!_controller.isAnimating && _controller.value == 0.0) {
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final primaryRibbon = isDark ? colors.primaryBright : colors.primary;

    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          return CustomPaint(
            painter: _SplashRibbonPainter(
              progress: Curves.easeOutCubic.transform(_controller.value),
              primaryColor: primaryRibbon,
              accentColor: colors.secondaryDark,
              skyColor: colors.sky,
              isDark: isDark,
            ),
            child: const SizedBox.expand(),
          );
        },
      ),
    );
  }
}

class _SplashRibbonPainter extends CustomPainter {
  const _SplashRibbonPainter({
    required this.progress,
    required this.primaryColor,
    required this.accentColor,
    required this.skyColor,
    required this.isDark,
  });

  final double progress;
  final Color primaryColor;
  final Color accentColor;
  final Color skyColor;
  final bool isDark;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty || progress <= 0.0) return;

    final sweepX = size.width * progress.clamp(0.0, 1.0);
    canvas.save();
    canvas.clipRect(Rect.fromLTWH(0, 0, sweepX, size.height));

    // Soft sky halo sweep behind top-left curve
    final topSoftPaint = Paint()
      ..color = (isDark ? primaryColor : skyColor).withValues(
        alpha: isDark ? 0.09 : 0.72,
      )
      ..style = PaintingStyle.stroke
      ..strokeWidth = 34
      ..strokeCap = StrokeCap.round;

    final topSoftPath = Path()
      ..moveTo(-size.width * 0.08, size.height * 0.24)
      ..cubicTo(
        size.width * 0.25,
        size.height * 0.12,
        size.width * 0.62,
        size.height * 0.34,
        size.width * 1.08,
        size.height * 0.19,
      );
    canvas.drawPath(topSoftPath, topSoftPaint);

    // Sweeping primary deep-blue curve
    final primaryStroke = Paint()
      ..color = primaryColor.withValues(alpha: isDark ? 0.28 : 0.16)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 6.5
      ..strokeCap = StrokeCap.round;

    final primaryPath = Path()
      ..moveTo(-size.width * 0.08, size.height * 0.26)
      ..cubicTo(
        size.width * 0.28,
        size.height * 0.13,
        size.width * 0.65,
        size.height * 0.36,
        size.width * 1.08,
        size.height * 0.20,
      );
    canvas.drawPath(primaryPath, primaryStroke);

    // Lower coral-red accent sweep (SERVIO dual-brand ribbon)
    final accentStroke = Paint()
      ..color = accentColor.withValues(alpha: isDark ? 0.32 : 0.20)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4.5
      ..strokeCap = StrokeCap.round;

    final accentPath = Path()
      ..moveTo(-size.width * 0.06, size.height * 0.76)
      ..cubicTo(
        size.width * 0.30,
        size.height * 0.85,
        size.width * 0.68,
        size.height * 0.66,
        size.width * 1.06,
        size.height * 0.75,
      );
    canvas.drawPath(accentPath, accentStroke);

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _SplashRibbonPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.primaryColor != primaryColor ||
        oldDelegate.accentColor != accentColor ||
        oldDelegate.isDark != isDark;
  }
}
