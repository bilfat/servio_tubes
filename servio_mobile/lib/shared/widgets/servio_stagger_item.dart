import 'package:flutter/material.dart';

import '../../core/theme/app_motion.dart';

/// Smooth fade + gentle upward entrance wrapper for dashboard sections and catalog cards.
///
/// Caps stagger delay at 6 items so long lists stay responsive, and collapses
/// to an instant static child when OS reduced-motion is enabled.
class ServioStaggerItem extends StatefulWidget {
  const ServioStaggerItem({
    super.key,
    required this.child,
    this.index = 0,
    this.stepDelay = const Duration(milliseconds: 40),
    this.duration = const Duration(milliseconds: 300),
    this.offsetY = 12.0,
  });

  final Widget child;
  final int index;
  final Duration stepDelay;
  final Duration duration;
  final double offsetY;

  @override
  State<ServioStaggerItem> createState() => _ServioStaggerItemState();
}

class _ServioStaggerItemState extends State<ServioStaggerItem>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _opacity;
  late final Animation<Offset> _slide;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: widget.duration);
    final curved = CurvedAnimation(
      parent: _controller,
      curve: AppMotion.easeDefault,
    );
    _opacity = Tween<double>(begin: 0.0, end: 1.0).animate(curved);
    _slide = Tween<Offset>(
      begin: Offset(0, widget.offsetY / 100.0),
      end: Offset.zero,
    ).animate(curved);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (AppMotion.shouldReduceMotion(context)) {
      _controller.value = 1.0;
      return;
    }
    final cappedIndex = widget.index.clamp(0, 6);
    final delay = Duration(
      milliseconds: widget.stepDelay.inMilliseconds * cappedIndex,
    );
    if (delay == Duration.zero) {
      _controller.forward();
    } else {
      Future<void>.delayed(delay, () {
        if (mounted) _controller.forward();
      });
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _opacity,
      child: SlideTransition(
        position: _slide,
        child: widget.child,
      ),
    );
  }
}

/// Crisp route-level entrance transition used for full pages when mounted.
class ServioPageEntrance extends StatelessWidget {
  const ServioPageEntrance({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return ServioStaggerItem(
      index: 0,
      duration: AppMotion.comfortMin,
      offsetY: 8.0,
      child: child,
    );
  }
}
