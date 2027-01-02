import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../product_orders/models/product_order_enums.dart';

/// Clickable payment channel selector summary card inside [ProductCheckoutScreen].
class CheckoutPaymentChannelCard extends StatelessWidget {
  const CheckoutPaymentChannelCard({
    super.key,
    required this.selectedChannel,
    required this.onTap,
    this.gatewayFeeOverride,
  });

  final ProductPaymentChannel selectedChannel;
  final VoidCallback onTap;
  final int? gatewayFeeOverride;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final fee = gatewayFeeOverride ?? selectedChannel.gatewayFee;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      child: Material(
        type: MaterialType.transparency,
        borderRadius: AppRadius.cardAll,
        child: InkWell(
          key: const ValueKey('checkout_payment_channel_selector'),
          onTap: onTap,
          borderRadius: AppRadius.cardAll,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 56),
            child: Padding(
              padding: AppSpacing.cardPadding,
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: colors.skyLight,
                      borderRadius: AppRadius.inputAll,
                      border: Border.all(color: colors.border),
                    ),
                    alignment: Alignment.center,
                    child: Icon(
                      selectedChannel == ProductPaymentChannel.qris
                          ? PhosphorIconsFill.qrCode
                          : PhosphorIconsFill.bank,
                      size: 20,
                      color: colors.primaryBright,
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Metode Pembayaran',
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          selectedChannel.label,
                          style: textTheme.h3.copyWith(
                            color: colors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          fee == 0
                              ? 'Biaya metode: Gratis'
                              : 'Biaya metode: ${CurrencyFormatter.formatIdr(fee)}',
                          style: AppTypography.tabularStyle(
                            textTheme.caption.copyWith(
                              color: fee == 0
                                  ? colors.success
                                  : colors.primaryBright,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Icon(
                    PhosphorIconsRegular.caretRight,
                    size: 18,
                    color: colors.textSecondary,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Per-store summary row rendered inside [CheckoutBreakdownCard] to match web.
class CheckoutStoreBreakdownItem {
  const CheckoutStoreBreakdownItem({
    required this.merchantName,
    required this.itemCount,
    required this.productSubtotalIdr,
    required this.shippingFeeIdr,
    this.isFreeShipping = false,
  });

  final String merchantName;
  final int itemCount;
  final int productSubtotalIdr;
  final int shippingFeeIdr;
  final bool isFreeShipping;
}

/// Live checkout cost breakdown card matching web `Ringkasan Pembayaran`
/// (products per store, shipping per store, CE platform fee policy, payment
/// method fee, PPN, grand total, and optional inline payment selector/CTA).
class CheckoutBreakdownCard extends StatelessWidget {
  const CheckoutBreakdownCard({
    super.key,
    required this.itemsSubtotal,
    required this.shippingTotal,
    required this.serviceFee,
    required this.gatewayFee,
    required this.tax,
    required this.grandTotal,
    this.storeBreakdowns = const <CheckoutStoreBreakdownItem>[],
    this.feePolicyName = 'Biaya Layanan Platform',
    this.feePolicySubtitle = 'Ketentuan Tarif Platform',
    this.hasActiveFeePolicy = true,
    this.paymentMethodLabel,
    this.paymentMethodFeeSubtitle,
    this.isLoadingQuote = false,
    this.isQuoteUnavailable = false,
    this.paymentSelector,
    this.submitSection,
  });

  final int itemsSubtotal;
  final int shippingTotal;
  final int serviceFee;
  final int gatewayFee;
  final int tax;
  final int grandTotal;
  final List<CheckoutStoreBreakdownItem> storeBreakdowns;
  final String feePolicyName;
  final String feePolicySubtitle;
  final bool hasActiveFeePolicy;
  final String? paymentMethodLabel;
  final String? paymentMethodFeeSubtitle;
  final bool isLoadingQuote;
  final bool isQuoteUnavailable;
  final Widget? paymentSelector;
  final Widget? submitSection;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final totalFees = serviceFee + gatewayFee + tax;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: colors.skyLight,
                  borderRadius: AppRadius.inputAll,
                ),
                alignment: Alignment.center,
                child: Icon(
                  PhosphorIconsFill.receipt,
                  size: 18,
                  color: colors.primaryBright,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Ringkasan Pembayaran',
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                    Text(
                      'Rincian terpisah transaksi pesanan',
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              if (storeBreakdowns.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: colors.skyLight,
                    borderRadius: AppRadius.pillAll,
                  ),
                  child: Text(
                    '${storeBreakdowns.length} Toko',
                    style: textTheme.microLabel.copyWith(
                      color: colors.primaryInk,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          // BLOK 1: RINCIAN BELANJA PRODUK
          _SectionHeaderRow(
            icon: PhosphorIconsDuotone.package,
            label: 'Total Belanja Produk',
            amountText: CurrencyFormatter.formatIdr(itemsSubtotal),
          ),
          if (storeBreakdowns.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            _SubBreakdownBox(
              children: [
                for (var i = 0; i < storeBreakdowns.length; i++) ...[
                  if (i > 0) const SizedBox(height: 4),
                  _SubBreakdownRow(
                    label:
                        '${storeBreakdowns[i].merchantName} (${storeBreakdowns[i].itemCount} brg)',
                    valueText: CurrencyFormatter.formatIdr(
                      storeBreakdowns[i].productSubtotalIdr,
                    ),
                  ),
                ],
              ],
            ),
          ],
          Divider(height: AppSpacing.md, color: colors.border),
          // BLOK 2: BIAYA PENGIRIMAN & ONGKIR
          _SectionHeaderRow(
            icon: PhosphorIconsDuotone.truck,
            label: 'Biaya Pengiriman',
            amountText: isLoadingQuote
                ? 'Menghitung...'
                : isQuoteUnavailable
                ? 'Belum tersedia'
                : shippingTotal == 0
                ? 'Gratis Ongkir'
                : CurrencyFormatter.formatIdr(shippingTotal),
            amountColor: isQuoteUnavailable
                ? colors.error
                : (!isLoadingQuote && shippingTotal == 0)
                ? colors.success
                : colors.textPrimary,
          ),
          if (storeBreakdowns.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            _SubBreakdownBox(
              children: [
                for (var i = 0; i < storeBreakdowns.length; i++) ...[
                  if (i > 0) const SizedBox(height: 4),
                  _SubBreakdownRow(
                    label: 'Ongkir ${storeBreakdowns[i].merchantName}',
                    valueText: isLoadingQuote
                        ? '...'
                        : isQuoteUnavailable
                        ? 'Belum tersedia'
                        : storeBreakdowns[i].shippingFeeIdr == 0
                        ? 'Gratis (Rp 0)'
                        : CurrencyFormatter.formatIdr(
                            storeBreakdowns[i].shippingFeeIdr,
                          ),
                    valueColor: isQuoteUnavailable
                        ? colors.error
                        : (!isLoadingQuote &&
                              storeBreakdowns[i].shippingFeeIdr == 0)
                        ? colors.success
                        : colors.textPrimary,
                  ),
                ],
              ],
            ),
          ],
          Divider(height: AppSpacing.md, color: colors.border),
          // BLOK 3: BIAYA TRANSAKSI & LAYANAN (CE PLATFORM FEE POLICY + METODE + PPN)
          _SectionHeaderRow(
            icon: PhosphorIconsDuotone.shieldCheck,
            label: 'Biaya Transaksi & Layanan',
            amountText: totalFees == 0
                ? 'Bebas Biaya'
                : CurrencyFormatter.formatIdr(totalFees),
            amountColor: totalFees == 0 ? colors.success : colors.textPrimary,
          ),
          const SizedBox(height: AppSpacing.xs),
          _SubBreakdownBox(
            children: [
              _SubBreakdownRow(
                label: hasActiveFeePolicy
                    ? 'Potongan kebijakan platform · $feePolicyName'
                    : 'Potongan kebijakan platform',
                subtitle: hasActiveFeePolicy ? feePolicySubtitle : null,
                valueText: !hasActiveFeePolicy
                    ? '-'
                    : serviceFee == 0
                    ? 'Rp0'
                    : CurrencyFormatter.formatIdr(serviceFee),
                valueColor: !hasActiveFeePolicy
                    ? colors.textMuted
                    : serviceFee == 0
                    ? colors.success
                    : colors.textPrimary,
              ),
              if (paymentMethodLabel != null &&
                  paymentMethodLabel!.trim().isNotEmpty) ...[
                Divider(height: AppSpacing.sm, color: colors.border),
                _SubBreakdownRow(
                  label: 'Biaya Metode ($paymentMethodLabel)',
                  subtitle: paymentMethodFeeSubtitle,
                  valueText: gatewayFee == 0
                      ? 'Gratis'
                      : CurrencyFormatter.formatIdr(gatewayFee),
                  valueColor: gatewayFee == 0
                      ? colors.success
                      : colors.textPrimary,
                ),
              ],
              if (tax > 0) ...[
                Divider(height: AppSpacing.sm, color: colors.border),
                _SubBreakdownRow(
                  label: 'Pajak Transaksi (PPN)',
                  valueText: CurrencyFormatter.formatIdr(tax),
                ),
              ],
            ],
          ),
          Divider(height: AppSpacing.md, color: colors.border),
          // TOTAL TAGIHAN
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Total Tagihan',
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      paymentMethodLabel != null
                          ? 'Termasuk ongkir, layanan platform & biaya metode'
                          : 'Termasuk ongkir & biaya layanan platform',
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
                Text(
                  isLoadingQuote
                      ? 'Sedang menghitung...'
                      : isQuoteUnavailable
                      ? 'Belum tersedia'
                      : CurrencyFormatter.formatIdr(grandTotal),
                  style: AppTypography.tabularStyle(
                    textTheme.h2.copyWith(
                      color: isQuoteUnavailable
                          ? colors.error
                          : isLoadingQuote
                          ? colors.textSecondary
                          : colors.primaryInk,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (paymentSelector != null) ...[
            Divider(height: AppSpacing.xl, color: colors.border),
            paymentSelector!,
          ],
          if (submitSection != null) ...[
            const SizedBox(height: AppSpacing.md),
            submitSection!,
          ],
          const SizedBox(height: AppSpacing.sm),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                PhosphorIconsFill.shieldCheck,
                size: 14,
                color: colors.successInk,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  'Dana diamankan oleh Sistem Pembayaran Finance SERVIO',
                  textAlign: TextAlign.center,
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SectionHeaderRow extends StatelessWidget {
  const _SectionHeaderRow({
    required this.icon,
    required this.label,
    required this.amountText,
    this.amountColor,
  });

  final IconData icon;
  final String label;
  final String amountText;
  final Color? amountColor;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    return Row(
      children: [
        Icon(icon, size: 15, color: colors.primaryBright),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            label,
            style: textTheme.bodySecondary.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        Text(
          amountText,
          style: AppTypography.tabularStyle(
            textTheme.bodySecondary.copyWith(
              color: amountColor ?? colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}

class _SubBreakdownBox extends StatelessWidget {
  const _SubBreakdownBox({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.sm + 2),
      decoration: BoxDecoration(
        color: colors.surfaceSubtle,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children,
      ),
    );
  }
}

class _SubBreakdownRow extends StatelessWidget {
  const _SubBreakdownRow({
    required this.label,
    required this.valueText,
    this.subtitle,
    this.valueColor,
  });

  final String label;
  final String? subtitle;
  final String valueText;
  final Color? valueColor;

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
                label,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: textTheme.caption.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              if (subtitle != null && subtitle!.trim().isNotEmpty)
                Text(
                  subtitle!,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                    fontWeight: FontWeight.w500,
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        Text(
          valueText,
          textAlign: TextAlign.end,
          style: AppTypography.tabularStyle(
            textTheme.caption.copyWith(
              color: valueColor ?? colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}

/// Sticky bottom bar for [ProductCheckoutScreen] displaying grand total and pay CTA.
class CheckoutStickyPayBar extends StatelessWidget {
  const CheckoutStickyPayBar({
    super.key,
    required this.grandTotal,
    required this.onPay,
    this.isLoading = false,
    this.isDisabled = false,
    this.isLoadingQuote = false,
    this.isQuoteUnavailable = false,
  });

  final int grandTotal;
  final VoidCallback onPay;
  final bool isLoading;
  final bool isDisabled;
  final bool isLoadingQuote;
  final bool isQuoteUnavailable;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.sm,
        AppSpacing.lg,
        AppSpacing.md,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              children: [
                Text(
                  isLoadingQuote
                      ? 'Sedang menghitung total pesanan...'
                      : isQuoteUnavailable
                      ? 'Ongkos kirim belum dapat dihitung'
                      : 'Total Pembayaran',
                  style: textTheme.bodySecondary.copyWith(
                    color: isQuoteUnavailable
                        ? colors.error
                        : colors.textSecondary,
                  ),
                ),
                Text(
                  (isLoadingQuote || isQuoteUnavailable)
                      ? '—'
                      : CurrencyFormatter.formatIdr(grandTotal),
                  style: AppTypography.tabularStyle(
                    textTheme.h2.copyWith(color: colors.primaryBright),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          ServioButton.primary(
            label: 'Buat Pesanan & Bayar',
            useBrandGradient: !isDisabled && !isLoadingQuote && !isQuoteUnavailable,
            isLoading: isLoading,
            onPressed:
                (isLoading || isDisabled || isLoadingQuote || isQuoteUnavailable)
                    ? null
                    : onPay,
          ),
        ],
      ),
    );
  }
}
