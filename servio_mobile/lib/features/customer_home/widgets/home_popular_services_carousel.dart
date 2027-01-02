import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/customer_ui.dart';
import '../../discovery/models/service_model.dart';
import '../../discovery/widgets/catalog_hero_visual.dart';

/// Horizontally scrolling row of top-rated services on Beranda (`L04`).
class HomePopularServicesCarousel extends StatelessWidget {
  const HomePopularServicesCarousel({
    super.key,
    required this.services,
    required this.onServiceTap,
    required this.onViewAllTap,
    this.isLoading = false,
  });

  final List<ServiceItemModel> services;
  final ValueChanged<ServiceItemModel> onServiceTap;
  final VoidCallback onViewAllTap;
  final bool isLoading;

  static const int _maxItems = 8;

  List<ServiceItemModel> get _ranked {
    final sorted = [...services]
      ..sort((a, b) {
        final byRating = b.rating.compareTo(a.rating);
        if (byRating != 0) return byRating;
        return b.completedJobs.compareTo(a.completedJobs);
      });
    return sorted.take(_maxItems).toList(growable: false);
  }

  @override
  Widget build(BuildContext context) {
    final items = _ranked;
    if (isLoading || items.isEmpty) return const SizedBox.shrink();
    final scale = MediaQuery.textScalerOf(context).scale(1.0).clamp(1.0, 2.0);
    final cardHeight = 224.0 + ((scale - 1.0) * 92.0);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CustomerSectionHeader(
          title: 'Jasa pilihan',
          actionLabel: 'Lihat semua',
          onAction: onViewAllTap,
        ),
        const SizedBox(height: CustomerSpace.s2),
        SizedBox(
          height: cardHeight,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            clipBehavior: Clip.none,
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(width: CustomerSpace.s2),
            itemBuilder: (context, index) {
              final service = items[index];
              return SizedBox(
                width: 158,
                child: _PopularServiceTile(
                  service: service,
                  onTap: () => onServiceTap(service),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _PopularServiceTile extends StatelessWidget {
  const _PopularServiceTile({required this.service, required this.onTap});

  final ServiceItemModel service;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final hasRating = service.rating > 0;

    return Material(
      color: c.surfaceDefault,
      borderRadius: CustomerRadius.mdAll,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: CustomerRadius.mdAll,
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.s2),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CatalogHeroVisual(
                  domainId: service.domainId,
                  iconKey: service.imageIconKey,
                  fallbackIconKey: 'wrench',
                  outerPadding: CustomerSpace.s2,
                  showDomainBadge: false,
                ),
                const SizedBox(height: CustomerSpace.s2),
                Text(
                  service.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: CustomerTypeTokens.bodyMedium.copyWith(
                    color: c.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const Spacer(),
                Text(
                  'Mulai ${CustomerFormatters.rupiah(service.minPrice)}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: CustomerTypeTokens.priceCard.copyWith(
                    color: context.isCustomerDark
                        ? c.textLink
                        : c.brandDeepBlue,
                  ),
                ),
                const SizedBox(height: 2),
                Row(
                  children: [
                    Icon(
                      PhosphorIconsFill.star,
                      size: 12,
                      color: hasRating ? c.statusWarning.accent : c.textMuted,
                    ),
                    const SizedBox(width: 3),
                    Flexible(
                      child: Text(
                        hasRating
                            ? service.rating.toStringAsFixed(1)
                            : 'Belum ada ulasan',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.tabular(
                          CustomerTypeTokens.caption.copyWith(
                            color: c.textSecondary,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
