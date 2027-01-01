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

/// Customer root bottom navigation implementing `prompt.md` §3.1.
///
/// Locked 5 tabs, fixed order: **Beranda | Jasa | Produk | Pesanan | Akun**.
/// Clean white surface, hairline top divider, thin active indicator line,
/// always-visible labels, min touch height 48 dp + safe bottom inset.
class ServioCustomerBottomNav extends StatelessWidget {
  const ServioCustomerBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTap,
    this.items,
    this.activeOrdersCount = 0,
    this.unreadNotifCount = 0,
    this.accountDot = false,
  });

  final int currentIndex;
  final ValueChanged<int> onTap;
  final List<CustomerNavTabItem>? items;
  final int activeOrdersCount;
  final int unreadNotifCount;
  final bool accountDot;

  static List<CustomerNavTabItem> defaultItems({
    int activeOrdersCount = 0,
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
      label: 'Produk',
      icon: PhosphorIconsRegular.shoppingBag,
      activeIcon: PhosphorIconsFill.shoppingBag,
    ),
    CustomerNavTabItem(
      label: 'Pesanan',
      icon: PhosphorIconsRegular.receipt,
      activeIcon: PhosphorIconsFill.receipt,
      badgeCount: activeOrdersCount,
    ),
    CustomerNavTabItem(
      label: 'Akun',
      icon: PhosphorIconsRegular.user,
      activeIcon: PhosphorIconsFill.user,
      showDot: accountDot,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final resolved =
        items ??
        defaultItems(
          activeOrdersCount: activeOrdersCount,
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
          constraints: const BoxConstraints(minHeight: 60),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              for (var i = 0; i < resolved.length; i++)
                Expanded(
                  child: _CustomerNavTabButton(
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

class _CustomerNavTabButton extends StatelessWidget {
  const _CustomerNavTabButton({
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
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;
    final color = isActive ? activeColor : c.textSecondary;
    final duration = CustomerMotion.resolve(
      context,
      const Duration(milliseconds: 170),
    );

    return Semantics(
      button: true,
      selected: isActive,
      label: item.badgeCount > 0
          ? '${item.label}, ${item.badgeCount} perlu perhatian'
          : item.label,
      excludeSemantics: true,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minWidth: CustomerSizes.touchMin,
            minHeight: 60,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              AnimatedContainer(
                duration: duration,
                height: 2.5,
                width: isActive ? 24 : 0,
                decoration: BoxDecoration(
                  color: isActive ? activeColor : Colors.transparent,
                  borderRadius: CustomerRadius.fullAll,
                ),
              ),
              const SizedBox(height: 6),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  Icon(
                    isActive ? item.activeIcon : item.icon,
                    size: 23,
                    color: color,
                  ),
                  if (item.badgeCount > 0)
                    Positioned(
                      top: -5,
                      right: -10,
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
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 2),
                child: Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: CustomerTypeTokens.navLabel.copyWith(
                    color: color,
                    fontSize: 11.5,
                    fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
              const SizedBox(height: 4),
            ],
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
    return Container(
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
    );
  }
}
