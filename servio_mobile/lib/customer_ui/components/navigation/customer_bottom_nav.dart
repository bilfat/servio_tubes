import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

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

/// Floating frosted-glass Customer bottom navigation requested by the user:
/// - Rounded frosted glass pill holding 5 tabs (`Beranda | Jasa | Produk | Pesanan | Akun`)
///   with a smooth sliding active capsule (`AnimatedPositioned`).
/// - Optional separate circular frosted glass Diagnosa / Asisten AI button on the right.
/// Respects `MediaQuery.disableAnimationsOf` and keeps Light + Dark contrast crisp.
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

  static const double _barHeight = 60.0;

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
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final safeBottom = math.max(bottomInset, 10.0);
    final screenWidth = MediaQuery.sizeOf(context).width;
    final clampedIndex = currentIndex.clamp(0, resolved.length - 1);
    final horizontalPad = screenWidth < 360 ? 8.0 : 12.0;
    final fabSize = screenWidth < 360 ? 54.0 : _barHeight;
    final gapWidth = screenWidth < 360 ? 8.0 : 10.0;
    final barHeight = screenWidth < 360 ? 56.0 : _barHeight;
    final duration = CustomerMotion.resolve(
      context,
      const Duration(milliseconds: 280),
    );

    final glassFill = isDark
        ? c.surfaceDefault.withValues(alpha: 0.72)
        : Colors.white.withValues(alpha: 0.76);
    final glassBorder = isDark
        ? Colors.white.withValues(alpha: 0.16)
        : Colors.white.withValues(alpha: 0.90);
    final outerShadow = [
      BoxShadow(
        color: isDark
            ? Colors.black.withValues(alpha: 0.40)
            : c.brandDeepBlue.withValues(alpha: 0.10),
        blurRadius: 22,
        offset: const Offset(0, 8),
      ),
      BoxShadow(
        color: isDark
            ? Colors.transparent
            : c.textPrimary.withValues(alpha: 0.04),
        blurRadius: 4,
        offset: const Offset(0, 1),
      ),
    ];

    final activePillColor = isDark
        ? c.brandDeepBlue.withValues(alpha: 0.48)
        : c.brandSoftSky.withValues(alpha: 0.92);
    final activePillBorder = isDark
        ? c.textLink.withValues(alpha: 0.25)
        : c.brandDeepBlue.withValues(alpha: 0.12);

    return Padding(
      padding: EdgeInsets.fromLTRB(horizontalPad, 0, horizontalPad, safeBottom),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                boxShadow: outerShadow,
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
                  child: Container(
                    height: barHeight,
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: glassFill,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: glassBorder, width: 1.0),
                    ),
                    child: LayoutBuilder(
                      builder: (context, constraints) {
                        final count = resolved.length;
                        final slotWidth = constraints.maxWidth / count;
                        final activeLeft = slotWidth * clampedIndex;
                        return Stack(
                          children: [
                            // Sliding frosted glass active highlight capsule
                            AnimatedPositioned(
                              duration: duration,
                              curve: Curves.easeOutCubic,
                              left: activeLeft,
                              top: 0,
                              bottom: 0,
                              width: slotWidth,
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  color: activePillColor,
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(
                                    color: activePillBorder,
                                    width: 0.8,
                                  ),
                                ),
                              ),
                            ),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                for (var i = 0; i < count; i++)
                                  Expanded(
                                    child: _CustomerNavTabButton(
                                      item: resolved[i],
                                      isActive: i == clampedIndex,
                                      compact: screenWidth < 360,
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
            ),
          ),
          if (onAssistantTap != null) ...[
            SizedBox(width: gapWidth),
            _DiagnosaGlassButton(
              size: fabSize,
              glassFill: glassFill,
              glassBorder: glassBorder,
              shadow: outerShadow,
              onTap: onAssistantTap!,
            ),
          ],
        ],
      ),
    );
  }
}

class _CustomerNavTabButton extends StatelessWidget {
  const _CustomerNavTabButton({
    required this.item,
    required this.isActive,
    required this.compact,
    required this.onTap,
  });

  final CustomerNavTabItem item;
  final bool isActive;
  final bool compact;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;
    final color = isActive ? activeColor : c.textSecondary;
    final duration = CustomerMotion.resolve(
      context,
      const Duration(milliseconds: 200),
    );
    final labelSize = compact ? 9.5 : 10.5;

    return Semantics(
      button: true,
      selected: isActive,
      label: item.badgeCount > 0
          ? '${item.label}, ${item.badgeCount} perlu perhatian'
          : item.label,
      excludeSemantics: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(999),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                AnimatedScale(
                  scale: isActive ? 1.06 : 1.0,
                  duration: duration,
                  curve: Curves.easeOutCubic,
                  child: Icon(
                    isActive ? item.activeIcon : item.icon,
                    size: compact ? 19 : 21,
                    color: color,
                  ),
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
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(
                        color: c.actionAttention,
                        shape: BoxShape.circle,
                        border: Border.all(color: c.surfaceDefault, width: 1.3),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 2),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 1),
              child: Text(
                item.label,
                maxLines: 1,
                softWrap: false,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: CustomerTypeTokens.navLabel.copyWith(
                  color: color,
                  fontSize: labelSize,
                  fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DiagnosaGlassButton extends StatefulWidget {
  const _DiagnosaGlassButton({
    required this.size,
    required this.glassFill,
    required this.glassBorder,
    required this.shadow,
    required this.onTap,
  });

  final double size;
  final Color glassFill;
  final Color glassBorder;
  final List<BoxShadow> shadow;
  final VoidCallback onTap;

  @override
  State<_DiagnosaGlassButton> createState() => _DiagnosaGlassButtonState();
}

class _DiagnosaGlassButtonState extends State<_DiagnosaGlassButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final isDark = context.isCustomerDark;
    final duration = CustomerMotion.resolve(
      context,
      const Duration(milliseconds: 140),
    );

    return Semantics(
      button: true,
      label: 'Diagnosa AI — Asisten SERVIO',
      excludeSemantics: true,
      child: Tooltip(
        message: 'Diagnosa AI',
        child: GestureDetector(
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) => setState(() => _pressed = false),
          onTapCancel: () => setState(() => _pressed = false),
          child: AnimatedScale(
            scale: _pressed ? 0.92 : 1.0,
            duration: duration,
            curve: Curves.easeOutCubic,
            child: DecoratedBox(
              key: const ValueKey('customer_bottom_diagnosa_btn'),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: widget.shadow,
              ),
              child: ClipOval(
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      onTap: widget.onTap,
                      customBorder: const CircleBorder(),
                      child: Container(
                        width: widget.size,
                        height: widget.size,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: isDark
                                ? [
                                    c.brandDeepBlue.withValues(alpha: 0.78),
                                    c.surfaceDefault.withValues(alpha: 0.80),
                                  ]
                                : [
                                    c.brandSoftSky.withValues(alpha: 0.92),
                                    Colors.white.withValues(alpha: 0.84),
                                  ],
                          ),
                          border: Border.all(
                            color: isDark
                                ? c.textLink.withValues(alpha: 0.40)
                                : c.brandDeepBlue.withValues(alpha: 0.22),
                            width: 1.2,
                          ),
                        ),
                        alignment: Alignment.center,
                        child: Icon(
                          PhosphorIconsFill.sparkle,
                          size: widget.size < 58 ? 22 : 24,
                          color: isDark ? c.textLink : c.brandDeepBlue,
                        ),
                      ),
                    ),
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
