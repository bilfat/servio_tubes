import 'package:flutter/material.dart';

import '../../customer_ui/components/navigation/customer_bottom_nav.dart';
import '../../customer_ui/theme/customer_dimensions.dart';
import '../../customer_ui/theme/customer_theme.dart';
import '../widgets/telegram_bottom_bar.dart';

/// Customer shell with a floating five-destination bar and separate AI circle.
class CustomerShellScaffold extends StatelessWidget {
  const CustomerShellScaffold({
    super.key,
    required this.body,
    required this.currentIndex,
    required this.onTabTap,
    this.topHeader,
    this.navItems,
    this.showBottomBar = true,
    this.floatingActionButton,
    this.activeOrdersCount = 0,
    this.onAssistantTap,
  });

  final Widget body;
  final int currentIndex;
  final ValueChanged<int> onTabTap;
  final Widget? topHeader;
  final List<TelegramNavItem>? navItems;
  final bool showBottomBar;
  final Widget? floatingActionButton;
  final int activeOrdersCount;
  final VoidCallback? onAssistantTap;

  /// Converts optional legacy [TelegramNavItem] overrides into [CustomerNavTabItem].
  static List<TelegramNavItem> defaultNavItems({
    int activeOrdersCount = 0,
    int unreadNotifCount = 0,
    bool accountActionDot = false,
  }) {
    return ServioCustomerBottomNav.defaultItems(
          activeOrdersCount: activeOrdersCount,
          unreadNotifCount: unreadNotifCount,
          accountDot: accountActionDot,
        )
        .map(
          (item) => TelegramNavItem(
            label: item.label,
            icon: item.icon,
            activeIcon: item.activeIcon,
            badgeCount: item.badgeCount,
            showDot: item.showDot,
          ),
        )
        .toList(growable: false);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final resolvedItems = navItems != null
        ? navItems!
              .map(
                (item) => CustomerNavTabItem(
                  label: item.label,
                  icon: item.icon,
                  activeIcon: item.activeIcon,
                  badgeCount: item.badgeCount,
                  showDot: item.showDot,
                ),
              )
              .toList(growable: false)
        : ServioCustomerBottomNav.defaultItems(
            activeOrdersCount: activeOrdersCount,
          );
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final textScale = MediaQuery.textScalerOf(context).scale(1.0);
    final estimatedBarClearance = !showBottomBar
        ? bottomInset
        : (textScale > 1.35 ? 148.0 : (textScale > 1.15 ? 96.0 : 80.0)) +
              bottomInset;

    return Scaffold(
      backgroundColor: c.surfacePage,
      extendBody: showBottomBar,
      floatingActionButton: floatingActionButton,
      body: CustomerNavInsetScope(
        bottomInset: estimatedBarClearance,
        child: Column(
          children: [
            if (topHeader != null) topHeader!,
            Expanded(child: body),
          ],
        ),
      ),
      bottomNavigationBar: showBottomBar
          ? Stack(
              alignment: Alignment.bottomCenter,
              clipBehavior: Clip.none,
              children: [
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 36 + bottomInset,
                  child: IgnorePointer(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            c.surfacePage.withValues(alpha: 0),
                            c.surfacePage.withValues(alpha: 0.9),
                            c.surfacePage,
                          ],
                          stops: const [0.0, 0.55, 1.0],
                        ),
                      ),
                    ),
                  ),
                ),
                ServioCustomerBottomNav(
                  currentIndex: currentIndex,
                  items: resolvedItems,
                  activeOrdersCount: activeOrdersCount,
                  onAssistantTap: onAssistantTap,
                  onTap: onTabTap,
                ),
              ],
            )
          : null,
    );
  }
}
