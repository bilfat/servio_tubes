import 'package:flutter/material.dart';

import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Descriptor for a single tab inside [CustomerUnderlineTabs].
@immutable
class CustomerUnderlineTabItem {
  const CustomerUnderlineTabItem({
    required this.label,
    this.count,
    this.tabKey,
  });

  final String label;
  final int? count;
  final Key? tabKey;
}

/// Clean underline tab strip (`prompt.md` §6.1: avoid tall pill capsules for tab titles).
///
/// Supports animated underline indicator respecting `MediaQuery.disableAnimationsOf`,
/// optional non-overlapping count suffix, horizontal scrolling when dense, and 48 dp touch targets.
class CustomerUnderlineTabs extends StatelessWidget {
  const CustomerUnderlineTabs({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.onChanged,
    this.scrollable = false,
    this.horizontalPadding = 0,
  });

  final List<CustomerUnderlineTabItem> items;
  final int selectedIndex;
  final ValueChanged<int> onChanged;
  final bool scrollable;
  final double horizontalPadding;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;
    final duration = CustomerMotion.resolve(
      context,
      const Duration(milliseconds: 170),
    );

    Widget buildTab(int i) {
      final item = items[i];
      final selected = i == selectedIndex;
      final labelColor = selected ? activeColor : c.textSecondary;
      final display = item.count != null
          ? '${item.label} (${item.count})'
          : item.label;

      return Semantics(
        button: true,
        selected: selected,
        label: display,
        excludeSemantics: true,
        child: InkWell(
          key: item.tabKey,
          onTap: () => onChanged(i),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: CustomerSizes.touchMin,
              minWidth: CustomerSizes.touchMin,
            ),
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: scrollable ? CustomerSpace.s3 : CustomerSpace.s1,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  const Spacer(),
                  Text(
                    display,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: CustomerTypeTokens.bodyMedium.copyWith(
                      color: labelColor,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    ),
                  ),
                  const Spacer(),
                  AnimatedContainer(
                    duration: duration,
                    height: 2.5,
                    width: selected ? 32 : 0,
                    decoration: BoxDecoration(
                      color: selected ? activeColor : Colors.transparent,
                      borderRadius: CustomerRadius.fullAll,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        border: Border(bottom: BorderSide(color: c.lineSubtle)),
      ),
      child: SizedBox(
        height: CustomerSizes.touchMin,
        child: scrollable
            ? SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
                child: Row(
                  children: [
                    for (var i = 0; i < items.length; i++) buildTab(i),
                  ],
                ),
              )
            : Padding(
                padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
                child: Row(
                  children: [
                    for (var i = 0; i < items.length; i++)
                      Expanded(child: buildTab(i)),
                  ],
                ),
              ),
      ),
    );
  }
}
