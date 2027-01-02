import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/state/cart_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../product_orders/controllers/product_checkout_builder.dart';
import '../../product_orders/models/product_order_enums.dart';

/// Per-merchant checkout card displaying items, official merchant delivery shipping quote, and note input.
class CheckoutMerchantCard extends StatelessWidget {
  const CheckoutMerchantCard({
    super.key,
    required this.group,
    required this.selectedCourier,
    required this.customerLatitude,
    required this.customerLongitude,
    required this.onSelectCourier,
    required this.noteController,
    this.serverSubtotalIdr,
    this.serverShippingFeeIdr,
    this.serverDistanceKm,
    this.isFreeShipping = false,
    this.isLoadingQuote = false,
    this.isQuoteUnavailable = false,
    this.showCourierSelector = false,
  });

  final CartStoreGroup group;
  final DeliveryCourierOption selectedCourier;
  final double customerLatitude;
  final double customerLongitude;
  final ValueChanged<DeliveryCourierOption> onSelectCourier;
  final TextEditingController noteController;
  final int? serverSubtotalIdr;
  final int? serverShippingFeeIdr;
  final double? serverDistanceKm;
  final bool isFreeShipping;
  final bool isLoadingQuote;
  final bool isQuoteUnavailable;
  final bool showCourierSelector;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    final quotes = {
      for (final option in DeliveryCourierOption.values)
        option: ProductCheckoutBuilder.computeMerchantShippingQuote(
          merchantId: group.merchantId,
          courier: option,
          customerLatitude: customerLatitude,
          customerLongitude: customerLongitude,
        ),
    };
    final activeQuote = quotes[selectedCourier]!;
    final storeSubtotal = serverSubtotalIdr ?? group.subtotal;
    final storeShippingFee = serverShippingFeeIdr ?? activeQuote.shippingFee;
    final displayDistanceKm = serverDistanceKm ?? activeQuote.distanceKm;
    final merchantTotal =
        (isQuoteUnavailable || isLoadingQuote)
            ? storeSubtotal
            : storeSubtotal + storeShippingFee;
    final freeShipping =
        !isQuoteUnavailable && !isLoadingQuote && (isFreeShipping || storeShippingFee == 0);

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      PhosphorIconsFill.storefront,
                      size: 18,
                      color: colors.primaryBright,
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Flexible(
                      child: Text(
                        group.merchantName,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.h3.copyWith(color: colors.textPrimary),
                      ),
                    ),
                  ],
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: colors.successSubtle,
                    borderRadius: AppRadius.xsAll,
                    border: Border.all(
                      color: colors.success.withValues(alpha: 0.35),
                    ),
                  ),
                  child: Text(
                    'Pengiriman Toko Resmi',
                    style: textTheme.microLabel.copyWith(
                      color: colors.successInk,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Divider(height: 1, color: colors.border),
          const SizedBox(height: AppSpacing.md),
          for (var i = 0; i < group.items.length; i++) ...[
            if (i > 0) const SizedBox(height: AppSpacing.sm),
            _CheckoutItemRow(item: group.items[i]),
          ],
          if (showCourierSelector) ...[
            const SizedBox(height: AppSpacing.md),
            Divider(height: 1, color: colors.border),
            const SizedBox(height: AppSpacing.md),
            Text(
              'Pilih Kurir Pengiriman',
              style: textTheme.bodySecondary.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            for (var i = 0; i < DeliveryCourierOption.values.length; i++) ...[
              if (i > 0) const SizedBox(height: AppSpacing.sm),
              _CourierOptionTile(
                key: ValueKey(
                  'checkout_courier_${group.merchantId}_${DeliveryCourierOption.values[i].code}',
                ),
                option: DeliveryCourierOption.values[i],
                quote: quotes[DeliveryCourierOption.values[i]]!,
                isSelected: DeliveryCourierOption.values[i] == selectedCourier,
                onTap: () => onSelectCourier(DeliveryCourierOption.values[i]),
              ),
            ],
          ],
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            key: ValueKey('checkout_note_${group.merchantId}'),
            controller: noteController,
            label: 'Catatan untuk Toko (opsional)',
            hint: 'Catatan untuk toko (opsional)...',
            prefixIcon: PhosphorIconsRegular.notePencil,
            maxLines: 2,
          ),
          const SizedBox(height: AppSpacing.md),
          Container(
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: colors.surfaceSubtle,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.border),
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Subtotal Barang Toko',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ),
                    Text(
                      CurrencyFormatter.formatIdr(storeSubtotal),
                      style: AppTypography.tabularStyle(
                        textTheme.caption.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.xs),
                Row(
                  children: [
                    Icon(
                      PhosphorIconsRegular.truck,
                      size: 14,
                      color: colors.primaryBright,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        displayDistanceKm > 0
                            ? 'Ongkos Kirim Toko (${displayDistanceKm.toStringAsFixed(1)} km)'
                            : 'Ongkos Kirim Toko',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ),
                    Text(
                      isLoadingQuote
                          ? '...'
                          : isQuoteUnavailable
                          ? 'Belum tersedia'
                          : (freeShipping && storeShippingFee == 0)
                          ? 'Gratis Ongkir (Rp 0)'
                          : CurrencyFormatter.formatIdr(storeShippingFee),
                      style: AppTypography.tabularStyle(
                        textTheme.caption.copyWith(
                          color: isQuoteUnavailable
                              ? colors.error
                              : (freeShipping && storeShippingFee == 0)
                              ? colors.success
                              : colors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                Divider(height: AppSpacing.md, color: colors.border),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Total Pesanan Toko',
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    Text(
                      CurrencyFormatter.formatIdr(merchantTotal),
                      style: AppTypography.tabularStyle(
                        textTheme.bodySecondary.copyWith(
                          color: colors.primaryBright,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CheckoutItemRow extends StatelessWidget {
  const _CheckoutItemRow({required this.item});

  final CartLineItem item;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: textTheme.bodyPrimary.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                '${item.variantName} · ${item.quantity}x ${CurrencyFormatter.formatIdr(item.unitPrice)}',
                style: AppTypography.tabularStyle(
                  textTheme.caption.copyWith(color: colors.textSecondary),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        Text(
          CurrencyFormatter.formatIdr(item.lineTotal),
          style: AppTypography.tabularStyle(
            textTheme.bodySecondary.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}

class _CourierOptionTile extends StatelessWidget {
  const _CourierOptionTile({
    super.key,
    required this.option,
    required this.quote,
    required this.isSelected,
    required this.onTap,
  });

  final DeliveryCourierOption option;
  final MerchantShippingQuote quote;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Material(
      type: MaterialType.transparency,
      borderRadius: AppRadius.inputAll,
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.inputAll,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.sm,
            ),
            decoration: BoxDecoration(
              color: isSelected ? colors.skyLight : colors.surfaceSubtle,
              borderRadius: AppRadius.inputAll,
              border: Border.all(
                color: isSelected ? colors.primaryBright : colors.border,
                width: isSelected ? 1.5 : 1.0,
              ),
            ),
            child: Row(
              children: [
                Icon(
                  isSelected
                      ? PhosphorIconsFill.checkCircle
                      : PhosphorIconsRegular.circle,
                  size: 20,
                  color: isSelected ? colors.primaryBright : colors.textMuted,
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        option.label,
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        '${option.etaLabel} · ${quote.distanceKm.toStringAsFixed(1)} km',
                        style: AppTypography.tabularStyle(
                          textTheme.caption.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: AppSpacing.sm),
                Text(
                  CurrencyFormatter.formatIdr(quote.shippingFee),
                  style: AppTypography.tabularStyle(
                    textTheme.bodySecondary.copyWith(
                      color: isSelected
                          ? colors.primaryBright
                          : colors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
