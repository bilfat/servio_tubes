import 'package:flutter/material.dart';

import '../../../customer_ui/customer_ui.dart';
import '../models/order_hub_filters.dart';

export '../models/order_hub_filters.dart';

/// Clean underline tabs (`Semua · Jasa · Produk`) + single status filter strip
/// implementing `prompt.md` §§3.2 & A08 (no stacked heavy capsule bars).
class OrderStatusTabs extends StatelessWidget {
  const OrderStatusTabs({
    super.key,
    required this.domain,
    required this.onDomainChanged,
    required this.statusFilter,
    required this.onStatusFilterChanged,
    this.showDomainSwitcher = true,
  });

  final OrderHubDomain domain;
  final ValueChanged<OrderHubDomain> onDomainChanged;
  final UnifiedOrderStatusFilter statusFilter;
  final ValueChanged<UnifiedOrderStatusFilter> onStatusFilterChanged;
  final bool showDomainSwitcher;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final domains = OrderHubDomain.values;
    final selectedDomainIndex = domains
        .indexOf(domain)
        .clamp(0, domains.length - 1);

    return ColoredBox(
      color: c.surfaceDefault,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showDomainSwitcher)
            CustomerUnderlineTabs(
              selectedIndex: selectedDomainIndex,
              onChanged: (idx) => onDomainChanged(domains[idx]),
              items: const [
                CustomerUnderlineTabItem(
                  label: 'Semua',
                  tabKey: ValueKey('orders_domain_all'),
                ),
                CustomerUnderlineTabItem(
                  label: 'Jasa',
                  tabKey: ValueKey('orders_domain_service'),
                ),
                CustomerUnderlineTabItem(
                  label: 'Produk',
                  tabKey: ValueKey('orders_domain_product'),
                ),
              ],
            ),
          SizedBox(
            height: 48,
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(
                horizontal: CustomerSpace.listMargin,
                vertical: CustomerSpace.s2,
              ),
              child: Row(
                children: [
                  for (var i = 0; i < UnifiedOrderStatusFilter.values.length; i++) ...[
                    _StatusFilterChip(
                      label: UnifiedOrderStatusFilter.values[i].labelId,
                      selected: UnifiedOrderStatusFilter.values[i] == statusFilter,
                      onTap: () => onStatusFilterChanged(
                        UnifiedOrderStatusFilter.values[i],
                      ),
                    ),
                    if (i < UnifiedOrderStatusFilter.values.length - 1)
                      const SizedBox(width: CustomerSpace.s2),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusFilterChip extends StatelessWidget {
  const _StatusFilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      excludeSemantics: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: CustomerRadius.fullAll,
        child: Container(
          constraints: const BoxConstraints(minHeight: 32, minWidth: 48),
          padding: const EdgeInsets.symmetric(horizontal: CustomerSpace.s3),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? c.surfaceSky : c.surfaceDefault,
            borderRadius: CustomerRadius.fullAll,
            border: Border.all(color: selected ? activeColor : c.lineSubtle),
          ),
          child: Text(
            label,
            maxLines: 1,
            style: CustomerTypeTokens.caption.copyWith(
              color: selected ? activeColor : c.textSecondary,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ),
      ),
    );
  }
}
