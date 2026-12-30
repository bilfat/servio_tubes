import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';

/// Animated technician hero illustration for [LoginScreen], modeled after
/// the web dashboard's `HeroTechnicianIllustration` reference:
/// rotating dashed orbit rings, bobbing technician holding diagnostic tablet
/// and wrench, floating trust pills, and ambient snowflake/bolt tiles.
class LoginHeroAnimator extends StatefulWidget {
  const LoginHeroAnimator({super.key, this.height = 198});

  final double height;

  @override
  State<LoginHeroAnimator> createState() => _LoginHeroAnimatorState();
}

class _LoginHeroAnimatorState extends State<LoginHeroAnimator>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  bool _initialized = false;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 9),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_initialized) return;
    _initialized = true;
    if (AppMotion.shouldReduceMotion(context)) {
      _controller.value = 0.25;
    } else {
      _controller.repeat();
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

    return Semantics(
      image: true,
      label: 'Ilustrasi teknisi Servio terverifikasi dengan diagnosa transparan',
      child: ClipRRect(
        borderRadius: AppRadius.onboardingStageAll,
        child: Container(
          key: const ValueKey('login_hero_animator'),
          height: widget.height,
          width: double.infinity,
          decoration: BoxDecoration(
            gradient: ServioColorTokens.heroGradientFor(isDark),
            borderRadius: AppRadius.onboardingStageAll,
            border: isDark ? Border.all(color: colors.border) : null,
          ),
          child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final angle = _controller.value * math.pi * 2;
            final bobA = math.sin(angle * 2) * 3.5;
            final bobB = math.sin(angle * 2 + 1.8) * 3.0;
            final bobC = math.cos(angle * 2 + 0.9) * 3.0;
            final techBob = math.sin(angle * 2 + 0.6) * 2.5;

            return Stack(
              fit: StackFit.expand,
              children: [
                // Dashed concentric orbit rings + orbiting dots
                CustomPaint(
                  painter: _HeroOrbitPainter(
                    phase: angle,
                    ringColor: ServioColorTokens.onPrimary.withValues(
                      alpha: 0.24,
                    ),
                    dotAmber: colors.warning,
                    dotGreen: colors.success,
                    dotRose: colors.secondaryLight,
                    dotSky: colors.sky,
                  ),
                ),
                // Ambient mini icon tile (bottom-left snowflake)
                Positioned(
                  left: 16,
                  bottom: 24 + bobC * 0.6,
                  child: _MiniAmbientTile(
                    icon: PhosphorIconsRegular.snowflake,
                    iconColor: ServioColorTokens.onPrimary.withValues(
                      alpha: 0.86,
                    ),
                  ),
                ),
                // Ambient mini icon tile (mid-right bolt)
                Positioned(
                  right: 16,
                  top: 76 + bobA * 0.7,
                  child: _MiniAmbientTile(
                    icon: PhosphorIconsFill.lightning,
                    iconColor: colors.warning,
                  ),
                ),
                // Center illustrated technician character (pure CustomPaint)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 8 + techBob,
                  child: Center(
                    child: SizedBox(
                      width: 148,
                      height: 142,
                      child: CustomPaint(
                        painter: _TechnicianCharacterPainter(
                          primary: colors.primary,
                          primaryLight: colors.primaryLight,
                          secondaryDark: colors.secondaryDark,
                          success: colors.success,
                          warning: colors.warning,
                          ivory: colors.ivory,
                          textPrimary: ServioColorTokens.light.textPrimary,
                          surfaceCard: ServioColorTokens.light.surfaceCard,
                          border: ServioColorTokens.light.border,
                        ),
                      ),
                    ),
                  ),
                ),
                // Floating Pill 1: Diagnosa Transparan (top-left)
                Positioned(
                  left: 10,
                  top: 18 + bobA,
                  child: _FloatingHeroPill(
                    icon: PhosphorIconsBold.wrench,
                    iconTint: colors.skyLight,
                    iconInk: colors.primary,
                    title: 'Diagnosa Transparan',
                    subtitle: 'Biaya disetujui dulu',
                    subtitleInk: colors.successInk,
                  ),
                ),
                // Floating Pill 2: Escrow 100% Aman (top-right)
                Positioned(
                  right: 10,
                  top: 14 + bobB,
                  child: _FloatingHeroPill(
                    icon: PhosphorIconsFill.shieldCheck,
                    iconTint: colors.successSubtle,
                    iconInk: colors.successInk,
                    title: 'Escrow 100% Aman',
                    subtitle: 'Cair setelah selesai',
                    subtitleInk: ServioColorTokens.light.textSecondary,
                  ),
                ),
                // Floating Pill 3: Teknisi Terkurasi (bottom-right)
                Positioned(
                  right: 10,
                  bottom: 12 + bobC,
                  child: _FloatingHeroPill(
                    icon: PhosphorIconsFill.certificate,
                    iconTint: colors.warningSubtle,
                    iconInk: colors.warningInk,
                    title: 'Teknisi Terkurasi',
                    subtitle: 'KTP, SKCK & Garansi',
                    subtitleInk: ServioColorTokens.light.textSecondary,
                    showVerifiedCheck: true,
                    verifiedInk: colors.primary,
                  ),
                ),
              ],
            );
          },
        ),
        ),
      ),
    );
  }
}

class _FloatingHeroPill extends StatelessWidget {
  const _FloatingHeroPill({
    required this.icon,
    required this.iconTint,
    required this.iconInk,
    required this.title,
    required this.subtitle,
    required this.subtitleInk,
    this.showVerifiedCheck = false,
    this.verifiedInk,
  });

  final IconData icon;
  final Color iconTint;
  final Color iconInk;
  final String title;
  final String subtitle;
  final Color subtitleInk;
  final bool showVerifiedCheck;
  final Color? verifiedInk;

  @override
  Widget build(BuildContext context) {
    final lightColors = ServioColorTokens.light;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: lightColors.surfaceCard,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: lightColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 24,
            height: 24,
            decoration: BoxDecoration(
              color: iconTint,
              borderRadius: AppRadius.xsAll,
            ),
            child: Icon(icon, size: 13, color: iconInk),
          ),
          const SizedBox(width: 6),
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    style: context.servioText.microLabel.copyWith(
                      color: lightColors.textPrimary,
                      fontWeight: FontWeight.w700,
                      height: 1.15,
                    ),
                  ),
                  if (showVerifiedCheck) ...[
                    const SizedBox(width: 3),
                    Icon(
                      PhosphorIconsFill.sealCheck,
                      size: 11,
                      color: verifiedInk ?? iconInk,
                    ),
                  ],
                ],
              ),
              Text(
                subtitle,
                maxLines: 1,
                style: context.servioText.microLabel.copyWith(
                  color: subtitleInk,
                  fontWeight: FontWeight.w500,
                  height: 1.15,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _MiniAmbientTile extends StatelessWidget {
  const _MiniAmbientTile({required this.icon, required this.iconColor});

  final IconData icon;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 28,
      height: 28,
      decoration: BoxDecoration(
        color: ServioColorTokens.onPrimary.withValues(alpha: 0.14),
        borderRadius: AppRadius.xsAll,
        border: Border.all(
          color: ServioColorTokens.onPrimary.withValues(alpha: 0.22),
        ),
      ),
      child: Icon(icon, size: 15, color: iconColor),
    );
  }
}

class _HeroOrbitPainter extends CustomPainter {
  const _HeroOrbitPainter({
    required this.phase,
    required this.ringColor,
    required this.dotAmber,
    required this.dotGreen,
    required this.dotRose,
    required this.dotSky,
  });

  final double phase;
  final Color ringColor;
  final Color dotAmber;
  final Color dotGreen;
  final Color dotRose;
  final Color dotSky;

  void _drawDashedCircle(Canvas canvas, Offset center, double radius, Paint p) {
    const dashCount = 36;
    const sweep = (math.pi * 2) / dashCount;
    for (int i = 0; i < dashCount; i++) {
      final start = phase + i * sweep;
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        start,
        sweep * 0.48,
        false,
        p,
      );
    }
  }

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height * 0.56);
    final ringPaint = Paint()
      ..color = ringColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.1;

    final rInner = size.height * 0.34;
    final rOuter = size.height * 0.48;
    _drawDashedCircle(canvas, center, rInner, ringPaint);
    _drawDashedCircle(canvas, center, rOuter, ringPaint);

    // Subtle radial glow circle behind technician
    canvas.drawCircle(
      center,
      rInner * 0.92,
      Paint()
        ..color = ServioColorTokens.onPrimary.withValues(alpha: 0.08)
        ..style = PaintingStyle.fill,
    );

    // 4 orbiting accent nodes
    final dots = [
      (r: rOuter, angle: phase + 0.2, color: dotRose, size: 3.5),
      (r: rInner, angle: -phase + 1.2, color: dotGreen, size: 3.2),
      (r: rOuter, angle: phase + 2.5, color: dotSky, size: 3.2),
      (r: rInner, angle: phase + 4.3, color: dotAmber, size: 3.5),
    ];
    for (final d in dots) {
      final pos = Offset(
        center.dx + math.cos(d.angle) * d.r,
        center.dy + math.sin(d.angle) * d.r,
      );
      canvas.drawCircle(pos, d.size, Paint()..color = d.color);
    }
  }

  @override
  bool shouldRepaint(covariant _HeroOrbitPainter oldDelegate) {
    return oldDelegate.phase != phase;
  }
}

class _TechnicianCharacterPainter extends CustomPainter {
  const _TechnicianCharacterPainter({
    required this.primary,
    required this.primaryLight,
    required this.secondaryDark,
    required this.success,
    required this.warning,
    required this.ivory,
    required this.textPrimary,
    required this.surfaceCard,
    required this.border,
  });

  final Color primary;
  final Color primaryLight;
  final Color secondaryDark;
  final Color success;
  final Color warning;
  final Color ivory;
  final Color textPrimary;
  final Color surfaceCard;
  final Color border;

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;

    // Platform base oval
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(cx, size.height - 12),
        width: 112,
        height: 18,
      ),
      Paint()..color = ServioColorTokens.onPrimary.withValues(alpha: 0.16),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(cx, size.height - 12),
        width: 84,
        height: 12,
      ),
      Paint()..color = ServioColorTokens.onPrimary.withValues(alpha: 0.22),
    );

    // Torso / vest
    final bodyRect = RRect.fromRectAndRadius(
      Rect.fromCenter(
        center: Offset(cx, size.height - 38),
        width: 62,
        height: 54,
      ),
      const Radius.circular(18),
    );
    canvas.drawRRect(bodyRect, Paint()..color = surfaceCard);

    // Shoulder overalls straps
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(cx - 28, size.height - 60, 12, 46),
        const Radius.circular(4),
      ),
      Paint()..color = primaryLight,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(cx + 16, size.height - 60, 12, 46),
        const Radius.circular(4),
      ),
      Paint()..color = primaryLight,
    );

    // Red lanyard V
    final lanyard = Paint()
      ..color = secondaryDark
      ..strokeWidth = 2.6
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(cx - 12, size.height - 64),
      Offset(cx, size.height - 46),
      lanyard,
    );
    canvas.drawLine(
      Offset(cx + 12, size.height - 64),
      Offset(cx, size.height - 46),
      lanyard,
    );

    // ID badge
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(cx + 4, size.height - 48, 12, 9),
        const Radius.circular(2),
      ),
      Paint()..color = border,
    );

    // Belt + buckle
    canvas.drawRect(
      Rect.fromLTWH(cx - 31, size.height - 20, 62, 6),
      Paint()..color = textPrimary,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(cx, size.height - 17),
          width: 11,
          height: 9,
        ),
        const Radius.circular(2),
      ),
      Paint()..color = warning,
    );

    // Head
    canvas.drawCircle(
      Offset(cx, size.height - 84),
      21,
      Paint()..color = ivory,
    );
    // Eyes
    canvas.drawCircle(
      Offset(cx - 7, size.height - 86),
      2.3,
      Paint()..color = textPrimary,
    );
    canvas.drawCircle(
      Offset(cx + 7, size.height - 86),
      2.3,
      Paint()..color = textPrimary,
    );
    // Smile
    canvas.drawArc(
      Rect.fromCenter(
        center: Offset(cx, size.height - 80),
        width: 14,
        height: 10,
      ),
      0.15,
      math.pi - 0.3,
      false,
      Paint()
        ..color = textPrimary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.round,
    );

    // Hard hat dome + brim + shield emblem
    final hatRect = Rect.fromCenter(
      center: Offset(cx, size.height - 101),
      width: 48,
      height: 28,
    );
    canvas.drawArc(
      hatRect,
      math.pi,
      math.pi,
      true,
      Paint()..color = primary,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(cx, size.height - 100),
          width: 52,
          height: 5.5,
        ),
        const Radius.circular(3),
      ),
      Paint()..color = secondaryDark,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(cx, size.height - 108),
          width: 12,
          height: 12,
        ),
        const Radius.circular(3),
      ),
      Paint()..color = surfaceCard,
    );
    canvas.drawCircle(
      Offset(cx, size.height - 108),
      3.4,
      Paint()..color = secondaryDark,
    );

    // Diagnostic tablet (left side)
    canvas.save();
    canvas.translate(cx - 42, size.height - 46);
    canvas.rotate(-0.18);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: Offset.zero, width: 32, height: 42),
        const Radius.circular(6),
      ),
      Paint()..color = textPrimary,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: Offset.zero, width: 26, height: 34),
        const Radius.circular(4),
      ),
      Paint()..color = surfaceCard,
    );
    // Waveform line
    final wave = Path()
      ..moveTo(-10, -2)
      ..lineTo(-5, -2)
      ..lineTo(-2, -10)
      ..lineTo(2, 6)
      ..lineTo(5, -4)
      ..lineTo(10, -4);
    canvas.drawPath(
      wave,
      Paint()
        ..color = primary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
    // Green check pill on tablet
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: const Offset(0, 10), width: 16, height: 6),
        const Radius.circular(3),
      ),
      Paint()..color = success,
    );
    canvas.restore();

    // Wrench (right side)
    canvas.save();
    canvas.translate(cx + 38, size.height - 48);
    canvas.rotate(0.45);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: const Offset(0, 6), width: 8, height: 34),
        const Radius.circular(3),
      ),
      Paint()..color = border,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: const Offset(0, 16), width: 9, height: 14),
        const Radius.circular(3),
      ),
      Paint()..color = secondaryDark,
    );
    canvas.drawCircle(
      const Offset(0, -14),
      9,
      Paint()..color = border,
    );
    canvas.drawCircle(
      const Offset(0, -18),
      4.5,
      Paint()..color = primary,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _TechnicianCharacterPainter oldDelegate) => false;
}
