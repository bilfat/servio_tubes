import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Unified single phase timeline for Service (5 phases), Product (4 phases),
/// and Claim (4 phases) (`prompt.md` §§4.3, 4.4, 4.6, 6.3).
///
/// - Never displays fake percentages or `9/14` ratios.
/// - Never places success checkmarks on cancelled/rejected/expired branches.
/// - Animates line/check progression ONCE when [activePhaseIndex] genuinely
///   advances; respects `MediaQuery.disableAnimationsOf`.
class CustomerPhaseTimeline extends StatefulWidget {
  const CustomerPhaseTimeline({
    super.key,
    required this.phases,
    required this.activePhaseIndex,
    this.isCancelledOrFailed = false,
    this.terminalBranchLabel,
    this.terminalBranchReason,
    this.isCompleted = false,
    this.vertical = true,
  });

  final List<String> phases;

  /// Zero-based index of the current reached phase, or `null` when before
  /// phase 0 (e.g. unpaid) or unknown/cancelled.
  final int? activePhaseIndex;

  /// When true, renders a neutral/error stop state with NO success checkmarks.
  final bool isCancelledOrFailed;
  final String? terminalBranchLabel;
  final String? terminalBranchReason;
  final bool isCompleted;
  final bool vertical;

  @override
  State<CustomerPhaseTimeline> createState() => _CustomerPhaseTimelineState();
}

class _CustomerPhaseTimelineState extends State<CustomerPhaseTimeline>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animController;
  int? _previousPhase;

  @override
  void initState() {
    super.initState();
    _previousPhase = widget.activePhaseIndex;
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 340),
      value: 1.0,
    );
  }

  @override
  void didUpdateWidget(covariant CustomerPhaseTimeline oldWidget) {
    super.didUpdateWidget(oldWidget);
    final changed =
        oldWidget.activePhaseIndex != widget.activePhaseIndex ||
        oldWidget.isCompleted != widget.isCompleted;
    if (changed && !widget.isCancelledOrFailed) {
      _previousPhase = oldWidget.activePhaseIndex;
      if (MediaQuery.disableAnimationsOf(context)) {
        _animController.value = 1.0;
      } else {
        _animController.forward(from: 0.0);
      }
    }
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;

    if (widget.isCancelledOrFailed) {
      return Container(
        padding: const EdgeInsets.all(CustomerSpace.s3),
        decoration: BoxDecoration(
          color: c.statusNeutral.background,
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              PhosphorIconsRegular.xCircle,
              size: 20,
              color: c.statusNeutral.foreground,
            ),
            const SizedBox(width: CustomerSpace.s2),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.terminalBranchLabel ?? 'Proses dihentikan',
                    style: CustomerTypeTokens.bodyMedium.copyWith(
                      color: c.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (widget.terminalBranchReason != null &&
                      widget.terminalBranchReason!.trim().isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      widget.terminalBranchReason!.trim(),
                      style: CustomerTypeTokens.caption.copyWith(
                        color: c.textSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      );
    }

    final current = widget.activePhaseIndex;
    final count = widget.phases.length;

    return AnimatedBuilder(
      animation: _animController,
      builder: (context, _) {
        final t = CurvedAnimation(
          parent: _animController,
          curve: Curves.easeOutCubic,
        ).value;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var i = 0; i < count; i++)
              _PhaseRow(
                index: i,
                title: widget.phases[i],
                isLast: i == count - 1,
                isDone:
                    current != null &&
                    (widget.isCompleted ? i <= current : i < current),
                isActive:
                    !widget.isCompleted && current != null && i == current,
                isNewlyReached:
                    current != null &&
                    i == current &&
                    (_previousPhase == null || current > _previousPhase!),
                progressT: t,
                activeColor: activeColor,
              ),
          ],
        );
      },
    );
  }
}

class _PhaseRow extends StatelessWidget {
  const _PhaseRow({
    required this.index,
    required this.title,
    required this.isLast,
    required this.isDone,
    required this.isActive,
    required this.isNewlyReached,
    required this.progressT,
    required this.activeColor,
  });

  final int index;
  final String title;
  final bool isLast;
  final bool isDone;
  final bool isActive;
  final bool isNewlyReached;
  final double progressT;
  final Color activeColor;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final successColor = c.statusSuccess.accent;

    final Color nodeFill;
    final Color nodeBorder;
    if (isDone) {
      nodeFill = successColor;
      nodeBorder = successColor;
    } else if (isActive) {
      nodeFill = activeColor;
      nodeBorder = activeColor;
    } else {
      nodeFill = c.surfaceDefault;
      nodeBorder = c.lineSubtle;
    }

    final double scale = isNewlyReached ? (0.85 + 0.15 * progressT) : 1.0;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 24,
            child: Column(
              children: [
                Transform.scale(
                  scale: scale,
                  child: Container(
                    width: 20,
                    height: 20,
                    decoration: BoxDecoration(
                      color: nodeFill,
                      shape: BoxShape.circle,
                      border: Border.all(color: nodeBorder, width: 1.5),
                    ),
                    alignment: Alignment.center,
                    child: isDone
                        ? Icon(
                            PhosphorIconsBold.check,
                            size: 11,
                            color: c.textInverse,
                          )
                        : isActive
                        ? Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(
                              color: c.textInverse,
                              shape: BoxShape.circle,
                            ),
                          )
                        : null,
                  ),
                ),
                if (!isLast)
                  Expanded(
                    child: Container(
                      width: 2,
                      margin: const EdgeInsets.symmetric(vertical: 2),
                      color: isDone
                          ? successColor.withValues(alpha: 0.7)
                          : c.lineSubtle,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: CustomerSpace.s3),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : CustomerSpace.s3),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  title,
                  style: CustomerTypeTokens.bodyMedium.copyWith(
                    color: (isDone || isActive) ? c.textPrimary : c.textMuted,
                    fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
            ),
          ),
          if (isActive)
            Padding(
              padding: EdgeInsets.only(
                left: CustomerSpace.s2,
                bottom: isLast ? 0 : CustomerSpace.s3,
              ),
              child: Align(
                alignment: Alignment.centerRight,
                child: Text(
                  'Saat ini',
                  style: CustomerTypeTokens.caption.copyWith(
                    color: activeColor,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
