import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_motion.dart';
import '../../core/theme/app_shadows.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/app_typography.dart';
import 'servio_count_badge.dart';
import 'telegram_bottom_bar.dart';

/// Docked solid Customer bottom navigation bar with an elevated center circular FAB.
///
/// Solid `#FFFFFF` in Light Mode (soft upward `#0F4C81 @ 6%` blur `20` shadow) and
/// `#111A2C` in Dark Mode (hairline `#24324D` top border), with NO `BackdropFilter`
/// and NO oval pill highlight behind active side tabs.
class ServioDockedFabBar extends StatelessWidget {
  const ServioDockedFabBar({
    super.key,
    required this.items,
    required this.currentIndex,
    required this.onTap,
    this.fabIndex = 2,
  });

  final List<TelegramNavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;
  final int fabIndex;

  static const double fabDiameter = 56.0;
  static const double fabRingWidth = 4.0;
  static const double fabOuterDiameter = fabDiameter + (fabRingWidth * 2);
  static const double barTopOffset =
      AppSpacing.dockedFabProtrusion + fabRingWidth;

  @override
  Widget build(BuildContext context) {
    assert(items.isNotEmpty, 'ServioDockedFabBar requires at least one item.');
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final effectiveBottomInset = math.max(10.0, bottomInset);
    final clampedIndex = currentIndex.clamp(0, items.length - 1);
    final barColor = colors.surfaceCard;
    final hasValidFab = fabIndex >= 0 && fabIndex < items.length;
    final totalHeight =
        barTopOffset + AppSpacing.floatingBarHeight + effectiveBottomInset;

    return SizedBox(
      height: totalHeight,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.topCenter,
        children: [
          Positioned(
            left: 0,
            right: 0,
            top: barTopOffset,
            bottom: 0,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: barColor,
                border: Border(
                  top: BorderSide(color: colors.border, width: 1.0),
                ),
                boxShadow: AppShadows.dockedBar(isDark),
              ),
              child: Padding(
                padding: EdgeInsets.only(bottom: effectiveBottomInset),
                child: SizedBox(
                  height: AppSpacing.floatingBarHeight,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (int i = 0; i < items.length; i++)
                        Expanded(
                          child: hasValidFab && i == fabIndex
                              ? _DockedFabLabelSlot(
                                  item: items[i],
                                  isActive: i == clampedIndex,
                                  onTap: () {
                                    AppMotion.selectionHaptic();
                                    onTap(i);
                                  },
                                )
                              : _DockedSideTabItem(
                                  item: items[i],
                                  isActive: i == clampedIndex,
                                  onTap: () {
                                    AppMotion.selectionHaptic();
                                    onTap(i);
                                  },
                                ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          if (hasValidFab)
            Positioned(
              top: 0,
              child: _CenterDockedFab(
                item: items[fabIndex],
                isActive: clampedIndex == fabIndex,
                ringColor: barColor,
                onTap: () {
                  AppMotion.selectionHaptic();
                  onTap(fabIndex);
                },
              ),
            ),
        ],
      ),
    );
  }
}

class _DockedSideTabItem extends StatelessWidget {
  const _DockedSideTabItem({
    required this.item,
    required this.isActive,
    required this.onTap,
  });

  final TelegramNavItem item;
  final bool isActive;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final foreground = isActive ? colors.primaryInk : colors.textMuted;

    return Semantics(
      button: true,
      selected: isActive,
      label: item.label,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.xs,
                vertical: AppSpacing.xs + 2,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Icon(
                        isActive ? item.activeIcon : item.icon,
                        size: 22,
                        color: foreground,
                      ),
                      if (item.badgeCount > 0)
                        Positioned(
                          top: -4,
                          right: -10,
                          child: ServioCountBadge(count: item.badgeCount),
                        )
                      else if (item.showDot)
                        Positioned(
                          top: -1,
                          right: -3,
                          child: ServioCountBadge(
                            count: item.badgeCount,
                            showDot: true,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      item.label,
                      maxLines: 1,
                      softWrap: false,
                      style: context.servioText.microLabel.copyWith(
                        color: foreground,
                        fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DockedFabLabelSlot extends StatelessWidget {
  const _DockedFabLabelSlot({
    required this.item,
    required this.isActive,
    required this.onTap,
  });

  final TelegramNavItem item;
  final bool isActive;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final foreground = isActive ? colors.primaryInk : colors.textMuted;

    return ExcludeSemantics(
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Align(
          alignment: Alignment.bottomCenter,
          child: Padding(
            padding: const EdgeInsets.only(bottom: 7, left: 2, right: 2),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 20),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  item.label,
                  maxLines: 1,
                  softWrap: false,
                  style: context.servioText.microLabel.copyWith(
                    color: foreground,
                    fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CenterDockedFab extends StatelessWidget {
  const _CenterDockedFab({
    required this.item,
    required this.isActive,
    required this.ringColor,
    required this.onTap,
  });

  final TelegramNavItem item;
  final bool isActive;
  final Color ringColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDarkMode;
    final duration = AppMotion.resolveDuration(context, AppMotion.fast);

    return Semantics(
      button: true,
      selected: isActive,
      label: item.label,
      child: Container(
        width: ServioDockedFabBar.fabOuterDiameter,
        height: ServioDockedFabBar.fabOuterDiameter,
        padding: const EdgeInsets.all(ServioDockedFabBar.fabRingWidth),
        decoration: BoxDecoration(
          color: ringColor,
          shape: BoxShape.circle,
        ),
        child: AnimatedScale(
          scale: isActive ? 1.05 : 1.0,
          duration: duration,
          curve: AppMotion.easeFast,
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: ServioColorTokens.fabGradient,
              shape: BoxShape.circle,
              border: isActive
                  ? Border.all(
                      color: ServioColorTokens.onPrimary.withValues(alpha: 0.48),
                      width: 1.5,
                    )
                  : null,
              boxShadow: AppShadows.fab(isDark),
            ),
            child: Material(
              color: Colors.transparent,
              shape: const CircleBorder(),
              child: InkWell(
                onTap: onTap,
                customBorder: const CircleBorder(),
                child: Center(
                  child: Icon(
                    isActive ? item.activeIcon : item.icon,
                    size: 26,
                    color: ServioColorTokens.onPrimary,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
