import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../core/theme/app_radius.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/app_typography.dart';
import 'status_badge.dart';

/// Step item inside the 4-stage horizontal dashed tracker of [ServioSplitTrackingShell].
class ServioSplitStepItem {
  const ServioSplitStepItem({
    required this.label,
    required this.completed,
    this.active = false,
  });

  final String label;
  final bool completed;
  final bool active;
}

/// Reusable light Servio split "Location Tracking" shell (Map top + Draggable bottom sheet).
///
/// Used by Worker OTW view (`WorkerJobDetailScreen`) and Customer Live Tracking (`LiveServiceTrackingScreen`).
class ServioSplitTrackingShell extends StatelessWidget {
  const ServioSplitTrackingShell({
    super.key,
    required this.mapView,
    required this.orderNumber,
    required this.statusLabel,
    required this.statusTone,
    required this.steps,
    required this.originTitle,
    required this.originSubtitle,
    required this.destinationTitle,
    required this.destinationSubtitle,
    required this.partnerName,
    required this.partnerRoleLabel,
    required this.headerTitle,
    this.headerActions = const <Widget>[],
    this.topBanner,
    this.metaLeftLabel,
    this.metaLeftValue,
    this.metaRightLabel,
    this.metaRightValue,
    this.metaRightKey,
    this.onCallPartner,
    this.onChatPartner,
    this.bottomSheetChildren = const <Widget>[],
    this.bottomBar,
    this.onBack,
  });

  final Widget mapView;
  final String headerTitle;
  final String orderNumber;
  final String statusLabel;
  final StatusBadgeTone statusTone;
  final List<ServioSplitStepItem> steps;
  final String originTitle;
  final String originSubtitle;
  final String destinationTitle;
  final String destinationSubtitle;
  final String partnerName;
  final String partnerRoleLabel;
  final List<Widget> headerActions;
  final Widget? topBanner;
  final String? metaLeftLabel;
  final String? metaLeftValue;
  final String? metaRightLabel;
  final String? metaRightValue;
  final Key? metaRightKey;
  final VoidCallback? onCallPartner;
  final VoidCallback? onChatPartner;
  final List<Widget> bottomSheetChildren;
  final Widget? bottomBar;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final viewportHeight = MediaQuery.sizeOf(context).height;
    final mapViewportHeight = (viewportHeight * 0.56).clamp(260.0, 520.0);

    return Scaffold(
      backgroundColor: colors.background,
      bottomNavigationBar: bottomBar == null
          ? null
          : DecoratedBox(
              decoration: BoxDecoration(
                color: colors.surfaceCard,
                border: Border(top: BorderSide(color: colors.border)),
              ),
              child: SafeArea(top: false, child: bottomBar!),
            ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          // Top Interactive Map Viewport
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: mapViewportHeight,
            child: mapView,
          ),

          // Overlaid Top Navigation Bar + Optional Floating Banner
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.md,
                  AppSpacing.sm,
                  AppSpacing.md,
                  0,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        _FloatingCircleAction(
                          tooltip: 'Kembali',
                          icon: PhosphorIconsBold.arrowLeft,
                          iconColor: colors.textPrimary,
                          onPressed:
                              onBack ??
                              () => Navigator.of(context).maybePop(),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppSpacing.md,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                color: colors.surfaceCard,
                                borderRadius: AppRadius.pillAll,
                                border: Border.all(color: colors.border),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(0xFF0F4C81)
                                        .withValues(alpha: 0.08),
                                    blurRadius: 10,
                                    offset: const Offset(0, 3),
                                  ),
                                ],
                              ),
                              child: Text(
                                headerTitle,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.bodySecondary.copyWith(
                                  color: colors.textPrimary,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        if (headerActions.isNotEmpty)
                          Row(mainAxisSize: MainAxisSize.min, children: headerActions)
                        else
                          const SizedBox(width: 48),
                      ],
                    ),
                    if (topBanner != null) ...[
                      const SizedBox(height: AppSpacing.sm),
                      topBanner!,
                    ],
                  ],
                ),
              ),
            ),
          ),

          // Collapsible / Draggable Light Rounded Bottom Sheet
          DraggableScrollableSheet(
            initialChildSize: 0.50,
            minChildSize: 0.38,
            maxChildSize: 0.90,
            snap: true,
            snapSizes: const <double>[0.50, 0.88],
            builder: (context, scrollController) {
              return Container(
                decoration: BoxDecoration(
                  color: colors.surfaceCard,
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(20),
                  ),
                  border: Border.all(color: colors.border),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF0F4C81).withValues(alpha: 0.08),
                      blurRadius: 16,
                      offset: const Offset(0, -4),
                    ),
                  ],
                ),
                child: Column(
                  children: [
                    const SizedBox(height: 10),
                    Center(
                      child: Container(
                        width: 42,
                        height: 4,
                        decoration: BoxDecoration(
                          color: colors.border,
                          borderRadius: AppRadius.pillAll,
                        ),
                      ),
                    ),
                    Expanded(
                      child: ListView(
                        controller: scrollController,
                        padding: const EdgeInsets.fromLTRB(
                          AppSpacing.lg,
                          AppSpacing.sm,
                          AppSpacing.lg,
                          AppSpacing.xxl,
                        ),
                        children: [
                          // Booking Id + Live Status Row
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Booking Id',
                                      style: textTheme.microLabel.copyWith(
                                        color: colors.textMuted,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      orderNumber,
                                      style: AppTypography.tabularStyle(
                                        textTheme.h2.copyWith(
                                          color: colors.textPrimary,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(
                                    'Status',
                                    style: textTheme.microLabel.copyWith(
                                      color: colors.textMuted,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  StatusBadge(
                                    label: statusLabel,
                                    tone: statusTone,
                                    compact: true,
                                  ),
                                ],
                              ),
                            ],
                          ),
                          const SizedBox(height: AppSpacing.md),

                          // 4-Step Horizontal Dashed Tracker
                          _HorizontalDashedTracker(steps: steps),
                          const SizedBox(height: AppSpacing.md),
                          Divider(height: 1, color: colors.border),
                          const SizedBox(height: AppSpacing.md),

                          // Origin / Destination & Metadata 2-Column Grid
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: _SplitInfoCell(
                                  label: originTitle,
                                  value: originSubtitle,
                                  leadingDotColor: colors.textPrimary,
                                ),
                              ),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(
                                child: _SplitInfoCell(
                                  label: destinationTitle,
                                  value: destinationSubtitle,
                                  leadingDotColor: const Color(0xFFF97316),
                                ),
                              ),
                            ],
                          ),
                          if (metaLeftValue != null || metaRightValue != null) ...[
                            const SizedBox(height: AppSpacing.sm),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: metaLeftValue != null
                                      ? _SplitInfoCell(
                                          label: metaLeftLabel ?? 'Jadwal',
                                          value: metaLeftValue!,
                                        )
                                      : const SizedBox.shrink(),
                                ),
                                const SizedBox(width: AppSpacing.md),
                                Expanded(
                                  child: metaRightValue != null
                                      ? KeyedSubtree(
                                          key: metaRightKey,
                                          child: _SplitInfoCell(
                                            label: metaRightLabel ?? 'Estimasi',
                                            value: metaRightValue!,
                                          ),
                                        )
                                      : const SizedBox.shrink(),
                                ),
                              ],
                            ),
                          ],
                          const SizedBox(height: AppSpacing.md),

                          // Partner / Call / Chat Row
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppSpacing.md,
                              vertical: AppSpacing.sm,
                            ),
                            decoration: BoxDecoration(
                              color: colors.surfaceSoft,
                              borderRadius: AppRadius.cardAll,
                              border: Border.all(color: colors.border),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 40,
                                  height: 40,
                                  decoration: BoxDecoration(
                                    color: colors.sky,
                                    shape: BoxShape.circle,
                                    border: Border.all(color: colors.border),
                                  ),
                                  alignment: Alignment.center,
                                  child: Icon(
                                    PhosphorIconsFill.user,
                                    size: 18,
                                    color: colors.primaryBright,
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.sm),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        partnerName,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: textTheme.bodySecondary.copyWith(
                                          color: colors.textPrimary,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      Text(
                                        partnerRoleLabel,
                                        style: textTheme.microLabel.copyWith(
                                          color: colors.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                if (onCallPartner != null) ...[
                                  _CircularActionButton(
                                    tooltip: 'Telepon',
                                    icon: PhosphorIconsFill.phone,
                                    backgroundColor: const Color(0xFFF97316),
                                    iconColor: Colors.white,
                                    onTap: onCallPartner!,
                                  ),
                                  const SizedBox(width: AppSpacing.xs),
                                ],
                                if (onChatPartner != null)
                                  _CircularActionButton(
                                    tooltip: 'Chat',
                                    icon: PhosphorIconsFill.chatCircleText,
                                    backgroundColor: colors.primaryBright,
                                    iconColor: Colors.white,
                                    onTap: onChatPartner!,
                                  ),
                              ],
                            ),
                          ),
                          if (bottomSheetChildren.isNotEmpty) ...[
                            const SizedBox(height: AppSpacing.md),
                            ...bottomSheetChildren,
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _FloatingCircleAction extends StatelessWidget {
  const _FloatingCircleAction({
    required this.tooltip,
    required this.icon,
    required this.iconColor,
    required this.onPressed,
  });

  final String tooltip;
  final IconData icon;
  final Color iconColor;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return Tooltip(
      message: tooltip,
      child: Material(
        color: colors.surfaceCard,
        shape: CircleBorder(side: BorderSide(color: colors.border)),
        elevation: 2,
        shadowColor: const Color(0xFF0F4C81).withValues(alpha: 0.10),
        child: InkWell(
          onTap: onPressed,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: 44,
            height: 44,
            child: Icon(icon, size: 19, color: iconColor),
          ),
        ),
      ),
    );
  }
}

class _CircularActionButton extends StatelessWidget {
  const _CircularActionButton({
    required this.tooltip,
    required this.icon,
    required this.backgroundColor,
    required this.iconColor,
    required this.onTap,
  });

  final String tooltip;
  final IconData icon;
  final Color backgroundColor;
  final Color iconColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: backgroundColor,
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: 40,
            height: 40,
            child: Icon(icon, size: 18, color: iconColor),
          ),
        ),
      ),
    );
  }
}

class _HorizontalDashedTracker extends StatelessWidget {
  const _HorizontalDashedTracker({required this.steps});

  final List<ServioSplitStepItem> steps;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    if (steps.isEmpty) return const SizedBox.shrink();

    return Column(
      children: [
        Row(
          children: [
            for (var i = 0; i < steps.length; i++) ...[
              _StepDot(item: steps[i]),
              if (i < steps.length - 1)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: _DashedConnector(
                      completed: steps[i].completed,
                      activeColor: colors.primaryBright,
                      idleColor: colors.border,
                    ),
                  ),
                ),
            ],
          ],
        ),
        const SizedBox(height: 6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            for (var i = 0; i < steps.length; i++)
              Expanded(
                child: Text(
                  steps[i].label,
                  textAlign: i == 0
                      ? TextAlign.start
                      : i == steps.length - 1
                      ? TextAlign.end
                      : TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(
                    color: (steps[i].completed || steps[i].active)
                        ? colors.textPrimary
                        : colors.textMuted,
                    fontWeight: (steps[i].completed || steps[i].active)
                        ? FontWeight.w700
                        : FontWeight.w500,
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

class _StepDot extends StatelessWidget {
  const _StepDot({required this.item});

  final ServioSplitStepItem item;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    if (item.completed) {
      return Container(
        width: 22,
        height: 22,
        decoration: BoxDecoration(
          color: colors.primaryBright,
          shape: BoxShape.circle,
        ),
        alignment: Alignment.center,
        child: const Icon(
          PhosphorIconsBold.check,
          size: 12,
          color: Colors.white,
        ),
      );
    }
    if (item.active) {
      return Container(
        width: 24,
        height: 24,
        decoration: BoxDecoration(
          color: colors.primaryBright.withValues(alpha: 0.16),
          shape: BoxShape.circle,
        ),
        alignment: Alignment.center,
        child: Container(
          width: 14,
          height: 14,
          decoration: BoxDecoration(
            color: colors.primaryBright,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2),
          ),
        ),
      );
    }
    return Container(
      width: 20,
      height: 20,
      decoration: BoxDecoration(
        color: colors.surfaceSoft,
        shape: BoxShape.circle,
        border: Border.all(color: colors.border, width: 1.5),
      ),
    );
  }
}

class _DashedConnector extends StatelessWidget {
  const _DashedConnector({
    required this.completed,
    required this.activeColor,
    required this.idleColor,
  });

  final bool completed;
  final Color activeColor;
  final Color idleColor;

  @override
  Widget build(BuildContext context) {
    final color = completed ? activeColor : idleColor;
    return LayoutBuilder(
      builder: (_, constraints) {
        final count = (constraints.maxWidth / 7).floor().clamp(3, 18);
        return Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: List.generate(
            count,
            (_) => Container(
              width: 3.5,
              height: 2,
              decoration: BoxDecoration(
                color: color,
                borderRadius: AppRadius.pillAll,
              ),
            ),
          ),
        );
      },
    );
  }
}

class _SplitInfoCell extends StatelessWidget {
  const _SplitInfoCell({
    required this.label,
    required this.value,
    this.leadingDotColor,
  });

  final String label;
  final String value;
  final Color? leadingDotColor;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            if (leadingDotColor != null) ...[
              Container(
                width: 7,
                height: 7,
                decoration: BoxDecoration(
                  color: leadingDotColor,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 5),
            ],
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: textTheme.microLabel.copyWith(
                  color: colors.textMuted,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 2),
        Text(
          value,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: AppTypography.tabularStyle(
            textTheme.caption.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}
