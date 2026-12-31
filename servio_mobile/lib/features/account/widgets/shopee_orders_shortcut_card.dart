import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_count_badge.dart';
import '../../../shared/widgets/servio_icon_well.dart';

/// 2-column `Pesanan Saya` shortcut block (`Pesanan Jasa` | `Pesanan Barang`) with live badges.
class ShopeeOrdersShortcutCard extends StatelessWidget {
  const ShopeeOrdersShortcutCard({
    super.key,
    this.unpaidCount = 0,
    this.processingCount = 0,
    this.activeDeliveryCount = 0,
    this.reviewCount = 0,
    this.warrantyCount = 0,
    this.productOrderCount,
    this.serviceOrderCount,
    required this.onViewAll,
    this.onProductOrdersTap,
    this.onServiceOrdersTap,
    this.onWarrantyTap,
  });

  final int unpaidCount;
  final int processingCount;
  final int activeDeliveryCount;
  final int reviewCount;
  final int warrantyCount;
  final int? productOrderCount;
  final int? serviceOrderCount;
  final VoidCallback onViewAll;
  final VoidCallback? onProductOrdersTap;
  final VoidCallback? onServiceOrdersTap;
  final VoidCallback? onWarrantyTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    final resolvedProductCount =
        productOrderCount ?? (processingCount + activeDeliveryCount);
    final resolvedServiceCount =
        serviceOrderCount ?? (unpaidCount + reviewCount);

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      child: ClipRRect(
        borderRadius: AppRadius.cardAll,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              color: colors.surfaceSubtle,
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: AppSpacing.xs,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      'Pesanan Saya',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  TextButton.icon(
                    onPressed: onViewAll,
                    iconAlignment: IconAlignment.end,
                    icon: const Icon(PhosphorIconsRegular.caretRight, size: 15),
                    label: const Text(
                      'Lihat Semua',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.sm,
                        vertical: AppSpacing.xs,
                      ),
                      minimumSize: const Size(48, 36),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                  ),
                ],
              ),
            ),
            Divider(height: 1, thickness: 1, color: colors.border),
            Padding(
              padding: AppSpacing.cardPadding,
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _OrderDomainTile(
                        cardKey: const Key('profile_orders_service_card'),
                        icon: PhosphorIconsDuotone.wrench,
                        domainKey: 'ac',
                        title: 'Pesanan Jasa',
                        subtitle: resolvedServiceCount > 0
                            ? '$resolvedServiceCount aktif'
                            : 'Servis & teknisi',
                        count: resolvedServiceCount,
                        onTap: onServiceOrdersTap ?? onViewAll,
                      ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: _OrderDomainTile(
                        cardKey: const Key('profile_orders_product_card'),
                        icon: PhosphorIconsDuotone.package,
                        domainKey: 'automotive',
                        title: 'Pesanan Produk',
                        subtitle: resolvedProductCount > 0
                            ? '$resolvedProductCount aktif'
                            : 'Belanja & suku cadang',
                        count: resolvedProductCount,
                        onTap: onProductOrdersTap ?? onViewAll,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 2-column `Garansi` shortcut block (`Garansi Jasa` | `Garansi Barang`) matching web mobile view.
class WarrantyShortcutCard extends StatelessWidget {
  const WarrantyShortcutCard({
    super.key,
    required this.onServiceWarrantyTap,
    required this.onProductWarrantyTap,
    this.serviceWarrantyCount = 0,
    this.productWarrantyCount = 0,
  });

  final VoidCallback onServiceWarrantyTap;
  final VoidCallback onProductWarrantyTap;
  final int serviceWarrantyCount;
  final int productWarrantyCount;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      child: ClipRRect(
        borderRadius: AppRadius.cardAll,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              color: colors.surfaceSubtle,
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: AppSpacing.sm + 2,
              ),
              child: Text(
                'Garansi',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
            ),
            Divider(height: 1, thickness: 1, color: colors.border),
            Padding(
              padding: AppSpacing.cardPadding,
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _OrderDomainTile(
                        cardKey: const Key('profile_warranty_service_card'),
                        icon: PhosphorIconsDuotone.shieldCheck,
                        domainKey: 'cleaning',
                        title: 'Garansi Jasa',
                        subtitle: serviceWarrantyCount > 0
                            ? '$serviceWarrantyCount aktif'
                            : 'Klaim servis',
                        count: serviceWarrantyCount,
                        onTap: onServiceWarrantyTap,
                      ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: _OrderDomainTile(
                        cardKey: const Key('profile_warranty_product_card'),
                        icon: PhosphorIconsDuotone.package,
                        domainKey: 'home',
                        title: 'Garansi Produk',
                        subtitle: productWarrantyCount > 0
                            ? '$productWarrantyCount aktif'
                            : 'Retur & klaim',
                        count: productWarrantyCount,
                        onTap: onProductWarrantyTap,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OrderDomainTile extends StatelessWidget {
  const _OrderDomainTile({
    required this.cardKey,
    required this.icon,
    required this.domainKey,
    required this.title,
    required this.subtitle,
    required this.count,
    required this.onTap,
  });

  final Key cardKey;
  final IconData icon;
  final String domainKey;
  final String title;
  final String subtitle;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final palette = ServioDomainPalette.resolve(colors, domainKey);

    return Material(
      color: palette.background,
      borderRadius: AppRadius.inputAll,
      child: InkWell(
        key: cardKey,
        onTap: onTap,
        borderRadius: AppRadius.inputAll,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: palette.border),
          ),
          padding: const EdgeInsets.all(AppSpacing.sm + 2),
          child: Row(
            children: [
              ServioIconWell.tinted(
                icon: icon,
                tint: palette.foreground,
                ink: ServioColorTokens.onPrimary,
                size: 36,
                iconSize: 18,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.caption.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        if (count > 0) ...[
                          const SizedBox(width: 4),
                          ServioCountBadge(count: count),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
