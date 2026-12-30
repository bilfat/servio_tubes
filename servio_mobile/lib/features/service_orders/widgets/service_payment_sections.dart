import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/network/api_config.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/countdown_timer_pill.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/qr_matrix_preview.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';

/// Header amount + 30-minute countdown banner for [ServicePaymentScreen].
class ServicePaymentHeaderCard extends StatelessWidget {
  const ServicePaymentHeaderCard({
    super.key,
    required this.order,
    required this.isSurvey,
    required this.payableAmount,
    required this.remainingSeconds,
    required this.isPayable,
    required this.isCancelled,
  });

  final ServiceOrderModel order;
  final bool isSurvey;
  final int payableAmount;
  final int remainingSeconds;
  final bool isPayable;
  final bool isCancelled;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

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
                StatusBadge(
                  label: isCancelled
                      ? order.subStatus.labelId
                      : isPayable
                      ? 'Menunggu Bayar'
                      : 'Lunas',
                  tone: isCancelled
                      ? StatusBadgeTone.error
                      : isPayable
                      ? StatusBadgeTone.warning
                      : StatusBadgeTone.success,
                ),
                if (isPayable && !isCancelled)
                  CountdownTimerPill(
                    remainingSeconds: remainingSeconds,
                    prefixLabel: 'Batas',
                  ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            isSurvey ? 'Tagihan Biaya Survei' : 'Total Pelunasan Pengerjaan',
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            CurrencyFormatter.formatIdr(payableAmount),
            style: AppTypography.tabularStyle(
              textTheme.displayHero.copyWith(color: colors.primaryBright),
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            order.serviceTitle,
            style: textTheme.bodySecondary.copyWith(color: colors.textPrimary),
          ),
        ],
      ),
    );
  }
}

/// 48dp+ tall payment method selector (`QRIS`, `BCA VA`, `Mandiri VA`, `GoPay`).
class PaymentChannelSelectorCard extends StatelessWidget {
  const PaymentChannelSelectorCard({
    super.key,
    required this.methods,
    required this.selected,
    required this.onSelect,
  });

  final List<ServicePaymentMethod> methods;
  final ServicePaymentMethod selected;
  final ValueChanged<ServicePaymentMethod> onSelect;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Pilih Kanal Pembayaran',
            style: textTheme.h3.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.md),
          for (final method in methods) ...[
            ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: Material(
                type: MaterialType.transparency,
                borderRadius: AppRadius.inputAll,
                child: Ink(
                  decoration: BoxDecoration(
                    color: selected == method
                        ? colors.skyLight
                        : colors.surfaceSoft,
                    borderRadius: AppRadius.inputAll,
                    border: Border.all(
                      color: selected == method
                          ? colors.primaryBright
                          : colors.border,
                      width: selected == method ? 1.5 : 1.0,
                    ),
                  ),
                  child: InkWell(
                    onTap: () => onSelect(method),
                    borderRadius: AppRadius.inputAll,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: AppSpacing.md,
                      ),
                      child: Row(
                        children: [
                          Icon(
                            selected == method
                                ? PhosphorIconsFill.radioButton
                                : PhosphorIconsRegular.circle,
                            size: 18,
                            color: selected == method
                                ? colors.primaryBright
                                : colors.textMuted,
                          ),
                          const SizedBox(width: AppSpacing.sm),
                          Expanded(
                            child: Text(
                              method.label,
                              style: textTheme.bodySecondary.copyWith(
                                color: colors.textPrimary,
                                fontWeight: selected == method
                                    ? FontWeight.w700
                                    : FontWeight.w500,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            if (method != methods.last) const SizedBox(height: AppSpacing.sm),
          ],
        ],
      ),
    );
  }
}

/// Dynamic VA / Mandiri Bill copy box or simulated QRIS / GoPay instruction card.
class PaymentInstructionCard extends StatelessWidget {
  const PaymentInstructionCard({
    super.key,
    required this.method,
    required this.vaNumber,
    required this.onCopyVa,
    this.onCopyValue,
    this.paymentIdOverride,
    this.qrStringOverride,
    this.qrUrlOverride,
    this.billerCodeOverride,
    this.paymentUrlOverride,
    this.providerReferenceOverride,
    this.onLaunchCheckoutUrl,
    this.onRetrySession,
    this.isLoadingSession = false,
    this.errorMessage,
    this.isRemoteMode = false,
  });

  final ServicePaymentMethod method;
  final String vaNumber;
  final VoidCallback onCopyVa;
  final void Function(String value, String label)? onCopyValue;
  final String? paymentIdOverride;
  final String? qrStringOverride;
  final String? qrUrlOverride;
  final String? billerCodeOverride;
  final String? paymentUrlOverride;
  final String? providerReferenceOverride;
  final VoidCallback? onLaunchCheckoutUrl;
  final VoidCallback? onRetrySession;
  final bool isLoadingSession;
  final String? errorMessage;
  final bool isRemoteMode;

  static const String _mandiriBillerCode = '70012';

  String _resolvedBillerCode() {
    final live = billerCodeOverride?.trim();
    if (live != null && live.isNotEmpty) return live;
    return isRemoteMode ? '' : _mandiriBillerCode;
  }

  String _mandiriBillKey() {
    final cleaned = vaNumber.replaceAll(' ', '').trim();
    if (cleaned.isEmpty) {
      return isRemoteMode ? '' : '0000000000';
    }
    return isRemoteMode ? cleaned : cleaned.padLeft(10, '0');
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final billerCode = _resolvedBillerCode();
    final billKey = _mandiriBillKey();
    final cleanVa = vaNumber.trim();
    final dokuUrl = paymentUrlOverride?.trim() ?? '';
    final invoiceRef = providerReferenceOverride?.trim() ?? '';

    if (dokuUrl.isNotEmpty) {
      return GlassContainer(
        tier: GlassTier.solid,
        borderRadius: AppRadius.cardAll,
        padding: AppSpacing.cardPadding,
        child: Column(
          key: const ValueKey('service_doku_checkout_panel'),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const StatusBadge(
                  label: 'DOKU Checkout Resmi',
                  tone: StatusBadgeTone.success,
                  compact: true,
                ),
                if (invoiceRef.isNotEmpty) ...[
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Text(
                      invoiceRef,
                      textAlign: TextAlign.end,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Klik Bayar Sekarang untuk membuka halaman pembayaran DOKU. Semua metode bayar (QRIS, VA, E-Wallet, dll.) tersedia langsung di DOKU.',
              style: textTheme.bodySecondary.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            ServioButton.primary(
              key: const ValueKey('service_launch_doku_btn'),
              label: 'Bayar Sekarang',
              icon: PhosphorIconsRegular.creditCard,
              useBrandGradient: true,
              onPressed: onLaunchCheckoutUrl,
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Status pesanan otomatis berubah menjadi PAID setelah pembayaran terverifikasi oleh DOKU.',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
        ),
      );
    }

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: method == ServicePaymentMethod.mandiriVa
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Mandiri Bill · SERVIO_MANDIRI_BILL',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  'Biller Code / Kode Perusahaan',
                  style: textTheme.caption.copyWith(color: colors.textSecondary),
                ),
                const SizedBox(height: 2),
                Text(
                  billerCode.isNotEmpty
                      ? billerCode
                      : 'Menunggu kode biller...',
                  style: AppTypography.tabularStyle(
                    textTheme.h2.copyWith(
                      color: billerCode.isNotEmpty
                          ? colors.primaryBright
                          : colors.textMuted,
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                ServioButton.outline(
                  key: const ValueKey('service_copy_biller_code_btn'),
                  label: 'Salin Biller Code',
                  icon: PhosphorIconsRegular.copy,
                  onPressed: billerCode.isEmpty
                      ? null
                      : () {
                          if (onCopyValue != null) {
                            onCopyValue!(billerCode, 'Kode Biller Mandiri');
                          } else {
                            onCopyVa();
                          }
                        },
                ),
                Divider(height: AppSpacing.lg, color: colors.border),
                Text(
                  'Bill Key / Nomor Pembayaran',
                  style: textTheme.caption.copyWith(color: colors.textSecondary),
                ),
                const SizedBox(height: 2),
                Text(
                  billKey.isNotEmpty ? billKey : 'Menunggu Bill Key...',
                  style: AppTypography.tabularStyle(
                    textTheme.h2.copyWith(
                      color: billKey.isNotEmpty
                          ? colors.textPrimary
                          : colors.textMuted,
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                ServioButton.outline(
                  key: const ValueKey('service_copy_bill_key_btn'),
                  label: 'Salin Bill Key',
                  icon: PhosphorIconsRegular.copy,
                  onPressed: billKey.isEmpty
                      ? null
                      : () {
                          if (onCopyValue != null) {
                            onCopyValue!(billKey, 'Bill Key Mandiri');
                          } else {
                            onCopyVa();
                          }
                        },
                ),
                if (isRemoteMode && (billerCode.isEmpty || billKey.isEmpty)) ...[
                  if (errorMessage != null && errorMessage!.trim().isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.sm),
                    Text(
                      errorMessage!.replaceFirst('Exception: ', '').trim(),
                      style: textTheme.caption.copyWith(color: colors.errorInk),
                    ),
                  ],
                  if (onRetrySession != null) ...[
                    const SizedBox(height: AppSpacing.sm),
                    ServioButton.primary(
                      key: const ValueKey('service_retry_doku_btn'),
                      label: isLoadingSession
                          ? 'Menghubungkan ke DOKU...'
                          : 'Buat Sesi DOKU Checkout',
                      icon: PhosphorIconsRegular.arrowsClockwise,
                      onPressed: isLoadingSession ? null : onRetrySession,
                    ),
                  ],
                ],
              ],
            )
          : method.isVirtualAccount
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Nomor Virtual Account (${method.label})',
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  cleanVa.isNotEmpty
                      ? cleanVa
                      : 'Menunggu nomor Virtual Account...',
                  style: AppTypography.tabularStyle(
                    textTheme.h2.copyWith(
                      color: cleanVa.isNotEmpty
                          ? colors.textPrimary
                          : colors.textMuted,
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                ServioButton.outline(
                  label: 'Salin VA',
                  icon: PhosphorIconsRegular.copy,
                  onPressed: cleanVa.isEmpty ? null : onCopyVa,
                ),
                if (isRemoteMode && cleanVa.isEmpty) ...[
                  if (errorMessage != null && errorMessage!.trim().isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.sm),
                    Text(
                      errorMessage!.replaceFirst('Exception: ', '').trim(),
                      style: textTheme.caption.copyWith(color: colors.errorInk),
                    ),
                  ],
                  if (onRetrySession != null) ...[
                    const SizedBox(height: AppSpacing.sm),
                    ServioButton.primary(
                      key: const ValueKey('service_retry_doku_btn'),
                      label: isLoadingSession
                          ? 'Menghubungkan ke DOKU...'
                          : 'Buat Sesi DOKU Checkout',
                      icon: PhosphorIconsRegular.arrowsClockwise,
                      onPressed: isLoadingSession ? null : onRetrySession,
                    ),
                  ],
                ],
              ],
            )
          : method == ServicePaymentMethod.qris
          ? () {
              final rawQrUrl = qrUrlOverride?.trim() ?? '';
              final rawPaymentId = paymentIdOverride?.trim() ?? '';
              final displayQrUrl =
                  (kIsWeb && rawQrUrl.isNotEmpty && rawPaymentId.isNotEmpty)
                  ? ApiConfig.financeQrImageUrl(rawPaymentId)
                  : rawQrUrl;

              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: displayQrUrl.isNotEmpty
                        ? ClipRRect(
                            key: const ValueKey('service_qris_image'),
                            borderRadius: AppRadius.inputAll,
                            child: Container(
                              // Pure white quiet zone required for QR scanner compatibility.
                              color: ServioColorTokens.light.background,
                              padding: const EdgeInsets.all(AppSpacing.xs),
                              child: Image.network(
                                displayQrUrl,
                                width: 180,
                                height: 180,
                                fit: BoxFit.contain,
                                errorBuilder: (_, _, _) => Container(
                                  key: const ValueKey('service_qris_load_error'),
                                  width: 180,
                                  padding: AppSpacing.cardPadding,
                                  decoration: BoxDecoration(
                                    color: colors.errorSubtle,
                                    borderRadius: AppRadius.inputAll,
                                  ),
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(
                                        PhosphorIconsFill.warningCircle,
                                        size: 28,
                                        color: colors.errorInk,
                                      ),
                                      const SizedBox(height: AppSpacing.xs),
                                      Text(
                                        'Gambar QRIS gagal dimuat.',
                                        textAlign: TextAlign.center,
                                        style: textTheme.caption.copyWith(
                                          color: colors.errorInk,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        'Tekan "Salin URL QRIS" untuk membuka QR resmi di browser.',
                                        textAlign: TextAlign.center,
                                        style: textTheme.microLabel.copyWith(
                                          color: colors.textSecondary,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          )
                        : isRemoteMode
                        ? Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                key: const ValueKey('service_qris_pending_notice'),
                                width: 220,
                                padding: AppSpacing.cardPadding,
                                decoration: BoxDecoration(
                                  color: colors.surfaceSoft,
                                  borderRadius: AppRadius.inputAll,
                                ),
                                child: Text(
                                  'Menunggu instruksi pembayaran resmi dari gateway...',
                                  textAlign: TextAlign.center,
                                  style: textTheme.caption.copyWith(
                                    color: colors.textSecondary,
                                  ),
                                ),
                              ),
                              if (errorMessage != null &&
                                  errorMessage!.trim().isNotEmpty) ...[
                                const SizedBox(height: AppSpacing.xs),
                                Text(
                                  errorMessage!
                                      .replaceFirst('Exception: ', '')
                                      .trim(),
                                  textAlign: TextAlign.center,
                                  style: textTheme.caption.copyWith(
                                    color: colors.errorInk,
                                  ),
                                ),
                              ],
                              if (onRetrySession != null) ...[
                                const SizedBox(height: AppSpacing.sm),
                                ServioButton.primary(
                                  key: const ValueKey('service_retry_doku_btn'),
                                  label: isLoadingSession
                                      ? 'Menghubungkan ke DOKU...'
                                      : 'Buat Sesi DOKU Checkout',
                                  icon: PhosphorIconsRegular.arrowsClockwise,
                                  onPressed:
                                      isLoadingSession ? null : onRetrySession,
                                ),
                              ],
                            ],
                          )
                        : QrMatrixPreview(
                            key: const ValueKey('service_qris_matrix_preview'),
                            seed: (qrStringOverride != null &&
                                    qrStringOverride!.trim().isNotEmpty)
                                ? qrStringOverride!.trim()
                                : 'SVC-$vaNumber',
                            size: 112,
                            caption: 'QRIS SERVIO',
                          ),
                  ),
                  if (rawQrUrl.isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.sm),
                    ServioButton.outline(
                      key: const ValueKey('service_copy_qris_url_btn'),
                      label: 'Salin URL QRIS',
                      icon: PhosphorIconsRegular.copy,
                      onPressed: () {
                        if (onCopyValue != null) {
                          onCopyValue!(rawQrUrl, 'URL QRIS');
                        } else {
                          onCopyVa();
                        }
                      },
                    ),
                  ],
                  const SizedBox(height: AppSpacing.sm),
                  Text(
                    'Scan kode QRIS melalui GoPay, OVO, DANA, atau mobile banking, lalu tekan "Cek Status Pembayaran".',
                    textAlign: TextAlign.center,
                    style: textTheme.caption.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ],
              );
            }()
          : Row(
              children: [
                Container(
                  width: 64,
                  height: 64,
                  decoration: BoxDecoration(
                    color: colors.skyLight,
                    borderRadius: AppRadius.inputAll,
                    border: Border.all(color: colors.border),
                  ),
                  alignment: Alignment.center,
                  child: Icon(
                    PhosphorIconsFill.wallet,
                    size: 36,
                    color: colors.primaryBright,
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Pembayaran Instan GoPay',
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        'Tekan "Cek Status Pembayaran" untuk memverifikasi status transaksi instan.',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

/// Informational banner rendered when an order on [ServicePaymentScreen] is cancelled.
class ServicePaymentCancelledNotice extends StatelessWidget {
  const ServicePaymentCancelledNotice({super.key, required this.order});

  final ServiceOrderModel order;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.errorSubtle,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.error.withValues(alpha: 0.4)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            PhosphorIconsFill.xCircle,
            size: 22,
            color: colors.error,
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Tagihan Dibatalkan',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.errorInk,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  order.subStatus.nextStepHint,
                  style: textTheme.caption.copyWith(color: colors.textPrimary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
