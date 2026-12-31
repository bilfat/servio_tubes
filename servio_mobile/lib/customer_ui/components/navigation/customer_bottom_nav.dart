import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Descriptor for one root tab inside [ServioCustomerBottomNav].
@immutable
class CustomerNavTabItem {
  const CustomerNavTabItem({
    required this.label,
    required this.icon,
    required this.activeIcon,
    this.badgeCount = 0,
    this.showDot = false,
  });

  final String label;
  final IconData icon;
  final IconData activeIcon;
  final int badgeCount;
  final bool showDot;
}

/// Customer root bottom navigation implementing `DESIGN.md` v1.0 Section 3.3.
///
/// Locked 5 tabs: **Beranda | Jasa | Analisis AI | Produk | Profil**.
/// White background, hairline top divider, non-overlapping 44 lp AI circle,
/// always-visible 12 sp labels, and min height 68 lp + safe bottom inset.
class ServioCustomerBottomNav extends StatelessWidget {
  const ServioCustomerBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTap,
    this.items,
    this.aiIndex = 2,
    this.unreadNotifCount = 0,
    this.accountDot = false,
  });

  final int currentIndex;
  final ValueChanged<int> onTap;
  final List<CustomerNavTabItem>? items;
  final int aiIndex;
  final int unreadNotifCount;
  final bool accountDot;

  static List<CustomerNavTabItem> defaultItems({
    int unreadNotifCount = 0,
    bool accountDot = false,
  }) => [
    const CustomerNavTabItem(
      label: 'Beranda',
      icon: PhosphorIconsRegular.house,
      activeIcon: PhosphorIconsFill.house,
    ),
    const CustomerNavTabItem(
      label: 'Jasa',
      icon: PhosphorIconsRegular.wrench,
      activeIcon: PhosphorIconsFill.wrench,
    ),
    const CustomerNavTabItem(
      label: 'Analisis AI',
      icon: PhosphorIconsRegular.sparkle,
      activeIcon: PhosphorIconsFill.sparkle,
    ),
    const CustomerNavTabItem(
      label: 'Produk',
      icon: PhosphorIconsRegular.shoppingBag,
      activeIcon: PhosphorIconsFill.shoppingBag,
    ),
    CustomerNavTabItem(
      label: 'Profil',
      icon: PhosphorIconsRegular.user,
      activeIcon: PhosphorIconsFill.user,
      showDot: accountDot || unreadNotifCount > 0,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final resolved =
        items ??
        defaultItems(
          unreadNotifCount: unreadNotifCount,
          accountDot: accountDot,
        );
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final safeBottom = math.max(bottomInset, 4.0);
    final clampedIndex = currentIndex.clamp(0, resolved.length - 1);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        border: Border(top: BorderSide(color: c.lineSubtle)),
      ),
      child: Padding(
        padding: EdgeInsets.only(bottom: safeBottom),
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minHeight: CustomerSizes.navBaseHeight,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              for (var i = 0; i < resolved.length; i++)
                Expanded(
                  child: i == aiIndex
                      ? _AiCenterTabButton(
                          item: resolved[i],
                          isActive: i == clampedIndex,
                          onTap: () => onTap(i),
                        )
                      : _RegularTabButton(
                          item: resolved[i],
                          isActive: i == clampedIndex,
                          onTap: () => onTap(i),
                        ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RegularTabButton extends StatelessWidget {
  const _RegularTabButton({
    required this.item,
    required this.isActive,
    required this.onTap,
  });

  final CustomerNavTabItem item;
  final bool isActive;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final color = isActive
        ? (context.isCustomerDark ? c.textLink : c.brandDeepBlue)
        : c.textSecondary;

    return Semantics(
      button: true,
      selected: isActive,
      label: item.label,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minWidth: CustomerSizes.touchMin,
            minHeight: CustomerSizes.navBaseHeight,
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: CustomerSpace.s1,
              vertical: CustomerSpace.s2,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Icon(
                      isActive ? item.activeIcon : item.icon,
                      size: CustomerSizes.iconAction,
                      color: color,
                    ),
                    if (item.badgeCount > 0)
                      Positioned(
                        top: -5,
                        right: -9,
                        child: _NavCountBadge(count: item.badgeCount),
                      )
                    else if (item.showDot)
                      Positioned(
                        top: -1,
                        right: -3,
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: c.actionAttention,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: c.surfaceDefault,
                              width: 1.5,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: CustomerTypeTokens.navLabel.copyWith(
                    color: color,
                    fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _AiCenterTabButton extends StatelessWidget {
  const _AiCenterTabButton({
    required this.item,
    required this.isActive,
    required this.onTap,
  });

  final CustomerNavTabItem item;
  final bool isActive;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final labelColor = isActive
        ? (context.isCustomerDark ? c.textLink : c.brandDeepBlue)
        : c.textSecondary;

    return Semantics(
      button: true,
      selected: isActive,
      label: item.label,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minWidth: CustomerSizes.touchMin,
            minHeight: CustomerSizes.navBaseHeight,
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: 2,
              vertical: CustomerSpace.s1 + 2,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                AnimatedContainer(
                  duration: CustomerMotion.resolve(
                    context,
                    CustomerMotion.stateChange,
                  ),
                  width: CustomerSizes.aiNavCircle,
                  height: CustomerSizes.aiNavCircle,
                  decoration: BoxDecoration(
                    color: isActive ? c.brandDeepBlue : c.surfaceSky,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: isActive
                          ? c.brandDeepBlue
                          : c.brandDeepBlue.withValues(alpha: 0.25),
                    ),
                  ),
                  child: Icon(
                    isActive ? item.activeIcon : item.icon,
                    size: 22,
                    color: isActive ? c.textInverse : c.brandDeepBlue,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: CustomerTypeTokens.navLabel.copyWith(
                    color: labelColor,
                    fontWeight: isActive ? FontWeight.w700 : FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _NavCountBadge extends StatelessWidget {
  const _NavCountBadge({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final label = count > 99 ? '99+' : '$count';
    return Semantics(
      label: '$count belum dibaca',
      child: Container(
        constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(
          color: c.actionAttention,
          borderRadius: CustomerRadius.fullAll,
          border: Border.all(color: c.surfaceDefault, width: 1.5),
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: CustomerTypeTokens.navLabel.copyWith(
            color: c.textInverse,
            fontSize: 10,
            fontWeight: FontWeight.w700,
            height: 1.1,
          ),
        ),
      ),
    );
  }
}
