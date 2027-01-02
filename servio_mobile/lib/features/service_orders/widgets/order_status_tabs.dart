import 'package:flutter/material.dart';

import '../../../customer_ui/customer_ui.dart';
import '../models/order_hub_filters.dart';

export '../models/order_hub_filters.dart';

/// Clean underline tabs (`Semua · Jasa · Produk`) + inline scrollable status
/// filter chips displayed directly below without needing a modal sheet.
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
    final isDark = context.isCustomerDark;
    final domains = OrderHubDomain.values;
    final selectedDomainIndex = domains
        .indexOf(domain)
        .clamp(0, domains.length - 1);
    final activeBg = isDark ? c.textLink : c.brandDeepBlue;
    final activeFg = isDark ? c.surfacePage : c.textInverse;

    return ColoredBox(
      color: c.surfaceDefault,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showDomainSwitcher)
            CustomerUnderlineTabs(
              scrollable: MediaQuery.textScalerOf(context).scale(14) >= 18,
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
          DecoratedBox(
            decoration: BoxDecoration(
              color: c.surfacePage,
              border: Border(bottom: BorderSide(color: c.lineSubtle)),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(
                horizontal: CustomerSpace.listMargin,
                vertical: CustomerSpace.s2,
              ),
              child: Row(
                children: [
                  for (var i = 0; i < UnifiedOrderStatusFilter.values.length; i++) ...[
                    if (i > 0) const SizedBox(width: CustomerSpace.s2),
                    Builder(
                      builder: (_) {
                        final item = UnifiedOrderStatusFilter.values[i];
                        final selected = item == statusFilter;
                        return Semantics(
                          button: true,
                          selected: selected,
                          label: item.labelId,
                          excludeSemantics: true,
                          child: Material(
                            color: selected ? activeBg : c.surfaceDefault,
                            shape: StadiumBorder(
                              side: BorderSide(
                                color: selected ? activeBg : c.lineSubtle,
                              ),
                            ),
                            child: InkWell(
                              key: ValueKey('orders_status_chip_${item.name}'),
                              onTap: () => onStatusFilterChanged(item),
                              customBorder: const StadiumBorder(),
                              child: ConstrainedBox(
                                constraints: const BoxConstraints(
                                  minHeight: 38,
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: CustomerSpace.s3 + 2,
                                    vertical: CustomerSpace.s2 - 2,
                                  ),
                                  child: Center(
                                    child: Text(
                                      item.labelId,
                                      maxLines: 1,
                                      softWrap: false,
                                      style: CustomerTypeTokens.caption.copyWith(
                                        color: selected
                                            ? activeFg
                                            : c.textSecondary,
                                        fontWeight: selected
                                            ? FontWeight.w700
                                            : FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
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
