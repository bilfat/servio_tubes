import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/network/api_config.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/qr_matrix_preview.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../product_orders/models/product_order_enums.dart';
import '../../product_orders/models/product_order_models.dart';

/// Payment instruction panel supporting QRIS, Mandiri Bill, and bank Virtual Accounts.
class PaymentInstructionPanel extends StatelessWidget {
  const PaymentInstructionPanel({
    super.key,
    required this.checkout,
    required this.onRegenerateQr,
    this.paymentIdOverride,
    this.qrStringOverride,
    this.qrUrlOverride,
    this.vaNumberOverride,
    this.billerCodeOverride,
    this.paymentUrlOverride,
    this.providerReferenceOverride,
    this.onLaunchCheckoutUrl,
    this.onRetrySession,
    this.isLoadingSession = false,
    this.errorMessage,
    this.isRemoteMode = false,
  });

  final CheckoutGroupModel checkout;
  final VoidCallback onRegenerateQr;
  final String? paymentIdOverride;
  final String? qrStringOverride;
  final String? qrUrlOverride;
  final String? vaNumberOverride;
  final String? billerCodeOverride;
  final String? paymentUrlOverride;
  final String? providerReferenceOverride;
  final VoidCallback? onLaunchCheckoutUrl;
  final VoidCallback? onRetrySession;
  final bool isLoadingSession;
  final String? errorMessage;
  final bool isRemoteMode;

  static const String _mandiriBillerCode = '70012';
  static const String _mandiriBillerName = 'SERVIO_MANDIRI_BILL';

  String _resolvedBillerCode() {
    final live = billerCodeOverride?.trim();
    if (live != null && live.isNotEmpty) {
      return live;
    }
    return isRemoteMode ? '' : _mandiriBillerCode;
  }

  String _numericDigits() {
    final digits = checkout.id.replaceAll(RegExp(r'[^0-9]'), '');
    return digits.padLeft(6, '0');
  }

  String _vaNumberFor(ProductPaymentChannel channel) {
    final liveVa = vaNumberOverride?.trim();
    if (liveVa != null && liveVa.isNotEmpty) {
      return liveVa;
    }
    if (isRemoteMode) {
      return '';
    }
    final digits = _numericDigits();
    final prefix = switch (channel) {
      ProductPaymentChannel.vaBca => '8801',
      ProductPaymentChannel.vaBri => '8881',
      ProductPaymentChannel.vaBni => '8808',
      ProductPaymentChannel.vaPermata => '8965',
      ProductPaymentChannel.vaMandiri => '8902',
      ProductPaymentChannel.qris => '8800',
    };
    return '$prefix 0812 $digits';
  }

  String _mandiriBillKey() {
    final liveVa = vaNumberOverride?.trim();
    if (liveVa != null && liveVa.isNotEmpty) {
      return liveVa;
    }
    if (isRemoteMode) {
      return '';
    }
    return '8902${_numericDigits()}';
  }

  Future<void> _copyToClipboard(
    BuildContext context, {
    required String value,
    required String toastMessage,
  }) async {
    AppMotion.lightHaptic();
    await Clipboard.setData(ClipboardData(text: value));
    if (!context.mounted) return;
    FloatingToast.show(context, message: toastMessage, type: ToastType.info);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final channel = checkout.paymentChannel;
    final dokuUrl = paymentUrlOverride?.trim() ?? '';
    final invoiceRef = providerReferenceOverride?.trim() ?? '';

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                dokuUrl.isNotEmpty
                    ? PhosphorIconsFill.creditCard
                    : channel == ProductPaymentChannel.qris
                    ? PhosphorIconsFill.qrCode
                    : PhosphorIconsFill.bank,
                size: 20,
                color: colors.primaryBright,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  dokuUrl.isNotEmpty
                      ? 'DOKU Checkout · ${channel.label}'
                      : 'Instruksi Pembayaran · ${channel.label}',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          if (dokuUrl.isNotEmpty)
            Container(
              key: const ValueKey('product_doku_checkout_panel'),
              padding: AppSpacing.cardPadding,
              decoration: BoxDecoration(
                color: colors.surfaceSoft,
                borderRadius: AppRadius.cardAll,
                border: Border.all(color: colors.border),
              ),
              child: Column(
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
                    'Lanjutkan pembayaran melalui halaman resmi DOKU Checkout untuk kanal ${channel.label}.',
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  ServioButton.primary(
                    key: const ValueKey('product_launch_doku_btn'),
                    label: 'Bayar via DOKU Checkout',
                    icon: PhosphorIconsRegular.arrowSquareOut,
                    useBrandGradient: true,
                    onPressed: onLaunchCheckoutUrl,
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Text(
                    'Setelah selesai membayar di halaman DOKU, kembali ke Servio dan status transaksi akan disinkronkan otomatis dengan backend.',
                    style: textTheme.caption.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ],
              ),
            )
          else if (channel == ProductPaymentChannel.qris)
            _QrisInstructionBody(
              checkout: checkout,
              paymentIdOverride: paymentIdOverride,
              qrStringOverride: qrStringOverride,
              qrUrlOverride: qrUrlOverride,
              isRemoteMode: isRemoteMode,
              onRegenerateQr: onRegenerateQr,
              onRetrySession: onRetrySession,
              isLoadingSession: isLoadingSession,
              errorMessage: errorMessage,
              onCopyQrUrl: (url) => _copyToClipboard(
                context,
                value: url,
                toastMessage: 'URL QRIS disalin ke clipboard.',
              ),
            )
          else if (channel.isMandiriBill)
            _MandiriBillBody(
              billerCode: _resolvedBillerCode(),
              billerName: _mandiriBillerName,
              billKey: _mandiriBillKey(),
              isRemoteMode: isRemoteMode,
              onRetrySession: onRetrySession,
              isLoadingSession: isLoadingSession,
              errorMessage: errorMessage,
              onCopyBillerCode: _resolvedBillerCode().isEmpty
                  ? null
                  : () => _copyToClipboard(
                      context,
                      value: _resolvedBillerCode(),
                      toastMessage:
                          'Kode Biller Mandiri disalin ke clipboard.',
                    ),
              onCopyBillKey: _mandiriBillKey().isEmpty
                  ? null
                  : () => _copyToClipboard(
                      context,
                      value: _mandiriBillKey(),
                      toastMessage: 'Bill Key Mandiri disalin ke clipboard.',
                    ),
            )
          else
            _VirtualAccountBody(
              channelLabel: channel.label,
              vaNumber: _vaNumberFor(channel),
              isRemoteMode: isRemoteMode,
              onRetrySession: onRetrySession,
              isLoadingSession: isLoadingSession,
              errorMessage: errorMessage,
              onCopyVa: _vaNumberFor(channel).isEmpty
                  ? null
                  : () => _copyToClipboard(
                      context,
                      value: _vaNumberFor(channel).replaceAll(' ', ''),
                      toastMessage:
                          'Nomor VA ${channel.label} disalin ke clipboard.',
                    ),
            ),
        ],
      ),
    );
  }
}

class _QrisInstructionBody extends StatelessWidget {
  const _QrisInstructionBody({
    required this.checkout,
    required this.onRegenerateQr,
    required this.onCopyQrUrl,
    this.paymentIdOverride,
    this.qrStringOverride,
    this.qrUrlOverride,
    this.isRemoteMode = false,
    this.onRetrySession,
    this.isLoadingSession = false,
    this.errorMessage,
  });

  final CheckoutGroupModel checkout;
  final VoidCallback onRegenerateQr;
  final ValueChanged<String> onCopyQrUrl;
  final String? paymentIdOverride;
  final String? qrStringOverride;
  final String? qrUrlOverride;
  final bool isRemoteMode;
  final VoidCallback? onRetrySession;
  final bool isLoadingSession;
  final String? errorMessage;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final rawQrUrl = qrUrlOverride?.trim() ?? '';
    final rawPaymentId = paymentIdOverride?.trim() ?? '';
    final displayQrUrl = (kIsWeb && rawQrUrl.isNotEmpty && rawPaymentId.isNotEmpty)
        ? ApiConfig.financeQrImageUrl(rawPaymentId)
        : rawQrUrl;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: AppSpacing.cardPadding,
          decoration: BoxDecoration(
            color: colors.surfaceSubtle,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.border),
          ),
          child: Column(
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
                      'QRIS SERVIO',
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    StatusBadge(
                      label: 'QR v${checkout.qrSeedVersion}',
                      tone: StatusBadgeTone.primary,
                      compact: true,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
              Center(
                child: displayQrUrl.isNotEmpty
                    ? ClipRRect(
                        key: const ValueKey('product_qris_image'),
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
                              key: const ValueKey('product_qris_load_error'),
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
                                    'Tekan "Salin URL QRIS" lalu buka di browser, atau tekan "Buat Ulang QR".',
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
                            key: const ValueKey('product_qris_pending_notice'),
                            width: 240,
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
                              key: const ValueKey('product_retry_doku_btn'),
                              label: isLoadingSession
                                  ? 'Menghubungkan ke DOKU...'
                                  : 'Buat Sesi DOKU Checkout',
                              icon: PhosphorIconsRegular.arrowsClockwise,
                              onPressed: isLoadingSession ? null : onRetrySession,
                            ),
                          ],
                        ],
                      )
                    : QrMatrixPreview(
                        key: const ValueKey('product_qris_matrix_preview'),
                        seed: (qrStringOverride != null &&
                                qrStringOverride!.trim().isNotEmpty)
                            ? qrStringOverride!.trim()
                            : '${checkout.checkoutNumber}-V${checkout.qrSeedVersion}',
                        size: 132,
                        caption: (qrStringOverride != null &&
                                qrStringOverride!.trim().isNotEmpty)
                            ? 'QRIS SERVIO'
                            : '${checkout.checkoutNumber}-V${checkout.qrSeedVersion}',
                      ),
              ),
              if (rawQrUrl.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.sm),
                ServioButton.outline(
                  key: const ValueKey('product_copy_qris_url_btn'),
                  label: 'Salin URL QRIS',
                  icon: PhosphorIconsRegular.copy,
                  onPressed: () => onCopyQrUrl(rawQrUrl),
                ),
              ],
              const SizedBox(height: AppSpacing.sm),
              Text(
                'Scan kode QRIS melalui GoPay, OVO, DANA, ShopeePay, atau aplikasi mobile banking apa pun.',
                textAlign: TextAlign.center,
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.sm),
        ServioButton.outline(
          label: 'Buat Ulang QR',
          icon: PhosphorIconsRegular.arrowsClockwise,
          onPressed: onRegenerateQr,
        ),
      ],
    );
  }
}

class _MandiriBillBody extends StatelessWidget {
  const _MandiriBillBody({
    required this.billerCode,
    required this.billerName,
    required this.billKey,
    required this.onCopyBillerCode,
    required this.onCopyBillKey,
    this.isRemoteMode = false,
    this.onRetrySession,
    this.isLoadingSession = false,
    this.errorMessage,
  });

  final String billerCode;
  final String billerName;
  final String billKey;
  final VoidCallback? onCopyBillerCode;
  final VoidCallback? onCopyBillKey;
  final bool isRemoteMode;
  final VoidCallback? onRetrySession;
  final bool isLoadingSession;
  final String? errorMessage;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: AppSpacing.cardPadding,
          decoration: BoxDecoration(
            color: colors.surfaceSubtle,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Penyedia Jasa / Biller',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: 2),
              Text(
                billerName,
                style: textTheme.bodyPrimary.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Divider(height: AppSpacing.lg, color: colors.border),
              Text(
                'Kode Biller',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: AppSpacing.xs),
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
              const SizedBox(height: AppSpacing.sm),
              ServioButton.outline(
                label: 'Salin Kode',
                icon: PhosphorIconsRegular.copy,
                onPressed: onCopyBillerCode,
              ),
              Divider(height: AppSpacing.xl, color: colors.border),
              Text(
                'Bill Key',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: AppSpacing.xs),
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
              const SizedBox(height: AppSpacing.sm),
              ServioButton.outline(
                label: 'Salin Bill Key',
                icon: PhosphorIconsRegular.copy,
                onPressed: onCopyBillKey,
              ),
              if (isRemoteMode &&
                  (billerCode.isEmpty || billKey.isEmpty)) ...[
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
                    key: const ValueKey('product_retry_doku_btn'),
                    label: isLoadingSession
                        ? 'Menghubungkan ke DOKU...'
                        : 'Buat Sesi DOKU Checkout',
                    icon: PhosphorIconsRegular.arrowsClockwise,
                    onPressed: isLoadingSession ? null : onRetrySession,
                  ),
                ],
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          billerCode.isNotEmpty
              ? 'Buka Livin\' by Mandiri -> Bayar -> Multipayment -> pilih $billerName ($billerCode) dan masukkan Bill Key di atas.'
              : 'Buka Livin\' by Mandiri -> Bayar -> Multipayment -> pilih $billerName dan masukkan Bill Key di atas.',
          style: textTheme.caption.copyWith(color: colors.textSecondary),
        ),
      ],
    );
  }
}

class _VirtualAccountBody extends StatelessWidget {
  const _VirtualAccountBody({
    required this.channelLabel,
    required this.vaNumber,
    required this.onCopyVa,
    this.isRemoteMode = false,
    this.onRetrySession,
    this.isLoadingSession = false,
    this.errorMessage,
  });

  final String channelLabel;
  final String vaNumber;
  final VoidCallback? onCopyVa;
  final bool isRemoteMode;
  final VoidCallback? onRetrySession;
  final bool isLoadingSession;
  final String? errorMessage;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: AppSpacing.cardPadding,
          decoration: BoxDecoration(
            color: colors.surfaceSubtle,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Nomor Virtual Account ($channelLabel)',
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                vaNumber.isNotEmpty
                    ? vaNumber
                    : 'Menunggu nomor Virtual Account...',
                style: AppTypography.tabularStyle(
                  textTheme.h2.copyWith(
                    color: vaNumber.isNotEmpty
                        ? colors.primaryBright
                        : colors.textMuted,
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              ServioButton.outline(
                label: 'Salin VA',
                icon: PhosphorIconsRegular.copy,
                onPressed: onCopyVa,
              ),
              if (isRemoteMode && vaNumber.isEmpty) ...[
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
                    key: const ValueKey('product_retry_doku_btn'),
                    label: isLoadingSession
                        ? 'Menghubungkan ke DOKU...'
                        : 'Buat Sesi DOKU Checkout',
                    icon: PhosphorIconsRegular.arrowsClockwise,
                    onPressed: isLoadingSession ? null : onRetrySession,
                  ),
                ],
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Transfer sesuai nominal Grand Total ke nomor Virtual Account di atas untuk verifikasi otomatis.',
          style: textTheme.caption.copyWith(color: colors.textSecondary),
        ),
      ],
    );
  }
}
