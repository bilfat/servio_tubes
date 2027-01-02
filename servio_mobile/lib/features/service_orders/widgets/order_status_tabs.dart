import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/customer_ui.dart';
import '../models/order_hub_filters.dart';

export '../models/order_hub_filters.dart';

/// Clean underline tabs (`Semua · Jasa · Produk`) + single status filter row
/// opening a radio bottom sheet (`L19`, PNG 43 & 46, `prompt.md` §§3.2 & A08).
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

  Future<void> _openFilterSheet(BuildContext context) async {
    final chosen = await showModalBottomSheet<UnifiedOrderStatusFilter>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _OrderStatusFilterSheet(initial: statusFilter),
    );
    if (chosen != null) {
      onStatusFilterChanged(chosen);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final domains = OrderHubDomain.values;
    final selectedDomainIndex = domains
        .indexOf(domain)
        .clamp(0, domains.length - 1);
    final isFiltered = statusFilter != UnifiedOrderStatusFilter.all;
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;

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
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: CustomerSpace.listMargin,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 44),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        statusFilter.labelId,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: isFiltered ? activeColor : c.textSecondary,
                          fontWeight: isFiltered
                              ? FontWeight.w700
                              : FontWeight.w500,
                        ),
                      ),
                    ),
                    TextButton.icon(
                      key: const ValueKey('orders_status_filter_btn'),
                      onPressed: () => _openFilterSheet(context),
                      style: TextButton.styleFrom(
                        foregroundColor: isFiltered
                            ? activeColor
                            : c.textPrimary,
                        padding: const EdgeInsets.symmetric(
                          horizontal: CustomerSpace.s2,
                        ),
                        minimumSize: const Size(48, 44),
                      ),
                      icon: Icon(
                        PhosphorIconsRegular.slidersHorizontal,
                        size: 16,
                        color: isFiltered ? activeColor : c.textPrimary,
                      ),
                      label: Text(
                        'Filter',
                        style: CustomerTypeTokens.caption.copyWith(
                          color: isFiltered ? activeColor : c.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderStatusFilterSheet extends StatefulWidget {
  const _OrderStatusFilterSheet({required this.initial});

  final UnifiedOrderStatusFilter initial;

  @override
  State<_OrderStatusFilterSheet> createState() =>
      _OrderStatusFilterSheetState();
}

class _OrderStatusFilterSheetState extends State<_OrderStatusFilterSheet> {
  late UnifiedOrderStatusFilter _selected;

  @override
  void initState() {
    super.initState();
    _selected = widget.initial;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final activeColor = context.isCustomerDark ? c.textLink : c.brandDeepBlue;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          CustomerSpace.formMargin,
          0,
          CustomerSpace.formMargin,
          CustomerSpace.s4,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Status pesanan',
                    style: CustomerTypeTokens.heading3.copyWith(
                      color: c.textPrimary,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  tooltip: 'Tutup',
                  constraints: const BoxConstraints(
                    minWidth: CustomerSizes.touchMin,
                    minHeight: CustomerSizes.touchMin,
                  ),
                  icon: Icon(PhosphorIconsRegular.x, color: c.textSecondary),
                ),
              ],
            ),
            const SizedBox(height: CustomerSpace.s1),
            for (var i = 0; i < UnifiedOrderStatusFilter.values.length; i++) ...[
              Builder(
                builder: (_) {
                  final item = UnifiedOrderStatusFilter.values[i];
                  final selected = item == _selected;
                  return Semantics(
                    button: true,
                    selected: selected,
                    label: item.labelId,
                    excludeSemantics: true,
                    child: InkWell(
                      onTap: () => setState(() => _selected = item),
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 52),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                item.labelId,
                                style: CustomerTypeTokens.bodyLarge.copyWith(
                                  color: c.textPrimary,
                                  fontWeight: selected
                                      ? FontWeight.w600
                                      : FontWeight.w400,
                                ),
                              ),
                            ),
                            Icon(
                              selected
                                  ? PhosphorIconsFill.radioButton
                                  : PhosphorIconsRegular.circle,
                              size: 22,
                              color: selected ? activeColor : c.lineControl,
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
              if (i < UnifiedOrderStatusFilter.values.length - 1)
                Divider(height: 1, color: c.lineSubtle),
            ],
            const SizedBox(height: CustomerSpace.s4),
            CustomerPrimaryButton(
              label: 'Terapkan',
              onPressed: () => Navigator.of(context).pop(_selected),
            ),
          ],
        ),
      ),
    );
  }
}
