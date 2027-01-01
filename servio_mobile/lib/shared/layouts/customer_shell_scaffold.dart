import 'package:flutter/material.dart';

import '../../customer_ui/components/navigation/customer_bottom_nav.dart';
import '../../customer_ui/theme/customer_theme.dart';
import '../widgets/telegram_bottom_bar.dart';

/// Persistent shell scaffold for the 5-tab Customer experience (`DESIGN.md` v1.0 §3.3).
///
/// Locked tabs: **Beranda | Jasa | Analisis AI | Produk | Profil**.
/// Uses a non-overlapping docked bottom bar with hairline top divider.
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

    return Scaffold(
      backgroundColor: c.surfacePage,
      extendBody: showBottomBar,
      floatingActionButton: floatingActionButton,
      body: Column(
        children: [
          if (topHeader != null) topHeader!,
          Expanded(child: body),
        ],
      ),
      bottomNavigationBar: showBottomBar
          ? ServioCustomerBottomNav(
              currentIndex: currentIndex,
              items: resolvedItems,
              activeOrdersCount: activeOrdersCount,
              onAssistantTap: onAssistantTap,
              onTap: onTabTap,
            )
          : null,
    );
  }
}
