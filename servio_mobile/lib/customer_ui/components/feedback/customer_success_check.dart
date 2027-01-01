import 'package:flutter/material.dart';

import '../../theme/customer_theme.dart';

/// One-shot confirmed success checkmark (`prompt.md` §6.3, 400–650 ms total).
///
/// Plays ONCE per confirmation [eventKey] (never replays on rebuild or
/// return). Honors `MediaQuery.disableAnimationsOf` by jumping straight to the
/// completed checkmark state.
class CustomerSuccessCheck extends StatefulWidget {
  const CustomerSuccessCheck({
    super.key,
    required this.eventKey,
    this.size = 56,
    this.color,
  });

  final Object eventKey;
  final double size;
  final Color? color;

  @override
  State<CustomerSuccessCheck> createState() => _CustomerSuccessCheckState();
}

class _CustomerSuccessCheckState extends State<CustomerSuccessCheck>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  bool _hasPlayedForKey = false;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 520),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_hasPlayedForKey) {
      _hasPlayedForKey = true;
      if (MediaQuery.disableAnimationsOf(context)) {
        _controller.value = 1.0;
      } else {
        _controller.forward(from: 0.0);
      }
    }
  }

  @override
  void didUpdateWidget(covariant CustomerSuccessCheck oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.eventKey != widget.eventKey) {
      if (MediaQuery.disableAnimationsOf(context)) {
        _controller.value = 1.0;
      } else {
        _controller.forward(from: 0.0);
      }
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final tint = widget.color ?? c.statusSuccess.accent;

    return Semantics(
      label: 'Berhasil',
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          final v = _controller.value;
          final circleT = (v / 0.45).clamp(0.0, 1.0);
          final checkT = ((v - 0.35) / 0.45).clamp(0.0, 1.0);
          final pulse = v > 0.78
              ? 1.0 + 0.08 * (1.0 - ((v - 0.78) / 0.22).clamp(0.0, 1.0))
              : 1.0;

          return Transform.scale(
            scale:
                (0.75 + 0.25 * Curves.easeOutBack.transform(circleT)) * pulse,
            child: CustomPaint(
              size: Size.square(widget.size),
              painter: _SuccessCheckPainter(
                color: tint,
                circleProgress: circleT,
                checkProgress: checkT,
                strokeColor: c.textInverse,
              ),
            ),
          );
        },
      ),
    );
  }
}

class _SuccessCheckPainter extends CustomPainter {
  const _SuccessCheckPainter({
    required this.color,
    required this.circleProgress,
    required this.checkProgress,
    required this.strokeColor,
  });

  final Color color;
  final double circleProgress;
  final double checkProgress;
  final Color strokeColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2;

    final fillPaint = Paint()
      ..color = color.withValues(alpha: circleProgress.clamp(0.0, 1.0))
      ..style = PaintingStyle.fill;
    canvas.drawCircle(center, radius, fillPaint);

    if (checkProgress <= 0) return;
    final path = Path()
      ..moveTo(size.width * 0.29, size.height * 0.52)
      ..lineTo(size.width * 0.44, size.height * 0.67)
      ..lineTo(size.width * 0.72, size.height * 0.36);

    final metrics = path.computeMetrics().toList();
    if (metrics.isEmpty) return;
    final metric = metrics.first;
    final drawPath = metric.extractPath(0, metric.length * checkProgress);

    final checkPaint = Paint()
      ..color = strokeColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = (size.width * 0.085).clamp(2.5, 6.0)
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(drawPath, checkPaint);
  }

  @override
  bool shouldRepaint(covariant _SuccessCheckPainter oldDelegate) {
    return oldDelegate.circleProgress != circleProgress ||
        oldDelegate.checkProgress != checkProgress ||
        oldDelegate.color != color;
  }
}
