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

/// Five customer destinations and a separate assistant action.
class ServioCustomerBottomNav extends StatelessWidget {
  const ServioCustomerBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTap,
    this.items,
    this.activeOrdersCount = 0,
    this.unreadNotifCount = 0,
    this.accountDot = false,
    this.onAssistantTap,
  });

  final int currentIndex;
  final ValueChanged<int> onTap;
  final List<CustomerNavTabItem>? items;
  final int activeOrdersCount;
  final int unreadNotifCount;
  final bool accountDot;
  final VoidCallback? onAssistantTap;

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
    final isDark = context.isCustomerDark;
    final resolved =
        items ??
        defaultItems(
          activeOrdersCount: activeOrdersCount,
          unreadNotifCount: unreadNotifCount,
          accountDot: accountDot,
        );
    final scaler = MediaQuery.textScalerOf(context);
    final labelStyle = CustomerTypeTokens.navLabel.copyWith(
      fontWeight: FontWeight.w700,
    );
    return SafeArea(
      top: false,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final compact = constraints.maxWidth < 360;
          final edge = compact ? 6.0 : 10.0;
          final gap = compact ? 5.0 : 7.0;
          final diameter = compact ? CustomerSizes.touchMin : 56.0;
          final inset = compact ? 3.0 : 4.0;
          final width = constraints.maxWidth - 2 * edge;
          final slot = (width - diameter - gap - 2 * inset) / resolved.length;
          final separate =
              onAssistantTap != null &&
              resolved.any((item) {
                final painter = TextPainter(
                  text: TextSpan(text: item.label, style: labelStyle),
                  textDirection: Directionality.of(context),
                  textScaler: scaler,
                )..layout();
                final exceeds = painter.width > slot;
                painter.dispose();
                return exceeds;
              });
          final pillSlot = separate
              ? (width - 2 * inset) / resolved.length
              : slot;
          var labelHeight = 0.0;
          for (final item in resolved) {
            final painter = TextPainter(
              text: TextSpan(text: item.label, style: labelStyle),
              textDirection: Directionality.of(context),
              textScaler: scaler,
            )..layout(maxWidth: pillSlot);
            if (painter.height > labelHeight) labelHeight = painter.height;
            painter.dispose();
          }
          final pillHeight = (34 + labelHeight + 2 * inset).clamp(60.0, 160.0);
          final pill = DecoratedBox(
            decoration: ShapeDecoration(
              color: c.surfaceDefault,
              shape: StadiumBorder(side: BorderSide(color: c.lineSubtle)),
              shadows: [
                BoxShadow(
                  color: isDark
                      ? Colors.black.withValues(alpha: 0.42)
                      : c.brandDeepBlue.withValues(alpha: 0.14),
                  blurRadius: 18,
                  offset: const Offset(0, 6),
                ),
                BoxShadow(
                  color: isDark
                      ? Colors.transparent
                      : c.textPrimary.withValues(alpha: 0.04),
                  blurRadius: 4,
                  offset: const Offset(0, 1),
                ),
              ],
            ),
            child: Material(
              type: MaterialType.transparency,
              shape: const StadiumBorder(),
              clipBehavior: Clip.antiAlias,
              child: SizedBox(
                height: pillHeight,
                child: Padding(
                  padding: EdgeInsets.all(inset),
                  child: LayoutBuilder(
                    builder: (context, box) {
                      final itemWidth = box.maxWidth / resolved.length;
                      return Stack(
                        children: [
                          AnimatedPositionedDirectional(
                            duration: CustomerMotion.resolve(
                              context,
                              const Duration(milliseconds: 180),
                            ),
                            curve: Curves.easeOutCubic,
                            start:
                                itemWidth *
                                currentIndex.clamp(0, resolved.length - 1),
                            top: 0,
                            bottom: 0,
                            width: itemWidth,
                            child: DecoratedBox(
                              decoration: ShapeDecoration(
                                shape: const StadiumBorder(),
                                color: isDark
                                    ? c.textLink.withValues(alpha: 0.18)
                                    : c.brandSoftSky,
                              ),
                            ),
                          ),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              for (var i = 0; i < resolved.length; i++)
                                Expanded(
                                  child: _CustomerNavTabButton(
                                    item: resolved[i],
                                    isActive: i == currentIndex,
                                    onTap: () => onTap(i),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          );
          final assistant = Semantics(
            button: true,
            label: 'Buka Asisten SERVIO',
            child: DecoratedBox(
              key: const ValueKey('customer_bottom_diagnosa_btn'),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: isDark
                      ? [c.surfaceSky, c.surfaceDefault]
                      : [c.brandSoftSky, c.surfaceDefault],
                ),
                border: Border.all(color: c.lineSubtle),
                boxShadow: [
                  BoxShadow(
                    color: isDark
                        ? Colors.black.withValues(alpha: 0.36)
                        : c.brandDeepBlue.withValues(alpha: 0.14),
                    blurRadius: 16,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: Material(
                color: Colors.transparent,
                shape: const CircleBorder(),
                child: IconButton(
                  tooltip: 'Buka Asisten SERVIO',
                  onPressed: onAssistantTap,
                  constraints: BoxConstraints.tight(Size.square(diameter)),
                  icon: Icon(
                    PhosphorIconsFill.sparkle,
                    size: compact ? 22 : 24,
                    color: isDark ? c.textLink : c.brandDeepBlue,
                  ),
                ),
              ),
            ),
          );
          return Padding(
            padding: EdgeInsets.fromLTRB(edge, 0, edge, CustomerSpace.s2 + 2),
            child: separate
                ? Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      assistant,
                      SizedBox(height: gap),
                      pill,
                    ],
                  )
                : Row(
                    children: [
                      Expanded(child: pill),
                      if (onAssistantTap != null) ...[
                        SizedBox(width: gap),
                        assistant,
                      ],
                    ],
                  ),
          );
        },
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
    final color = isActive ? c.textLink : c.textSecondary;
    return Semantics(
      button: true,
      selected: isActive,
      onTap: onTap,
      excludeSemantics: true,
      label: item.badgeCount > 0
          ? '${item.label}, ${item.badgeCount} perlu perhatian'
          : item.label,
      child: InkWell(
        onTap: onTap,
        customBorder: const StadiumBorder(),
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minHeight: CustomerSizes.primaryControlHeight,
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
                    size: CustomerSizes.iconDefault,
                    color: color,
                  ),
                  if (item.badgeCount > 0)
                    Positioned(
                      top: -4,
                      right: -8,
                      child: _NavCountBadge(count: item.badgeCount),
                    )
                  else if (item.showDot)
                    Positioned(
                      right: -3,
                      child: CircleAvatar(
                        radius: 3,
                        backgroundColor: c.actionAttention,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 1),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 2),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    item.label,
                    maxLines: 1,
                    softWrap: false,
                    textAlign: TextAlign.center,
                    style: CustomerTypeTokens.navLabel.copyWith(
                      color: color,
                      fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                    ),
                  ),
                ),
              ),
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
      constraints: const BoxConstraints(minWidth: 15, minHeight: 15),
      padding: const EdgeInsets.symmetric(horizontal: 3.5),
      decoration: BoxDecoration(
        color: c.actionAttention,
        borderRadius: CustomerRadius.fullAll,
        border: Border.all(color: c.surfaceDefault, width: 1.3),
      ),
      alignment: Alignment.center,
      child: Text(
        label,
        style: CustomerTypeTokens.navLabel.copyWith(
          color: c.textInverse,
          fontSize: 9.5,
          fontWeight: FontWeight.w700,
          height: 1.1,
        ),
      ),
    );
  }
}
