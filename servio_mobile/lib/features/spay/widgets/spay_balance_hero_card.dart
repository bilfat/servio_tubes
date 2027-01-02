import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_shadows.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/spay_wallet_controller.dart';

/// Hero card, `REFUND_ONLY` Sky disclaimer, balance mask toggle, and 3 KPI cards (`CUST-21`).
class SPayBalanceHeroCard extends StatelessWidget {
  const SPayBalanceHeroCard({
    super.key,
    required this.availableBalance,
    required this.pendingRefundTotal,
    required this.withdrawalLocked,
    required this.hasVerifiedBank,
    required this.isBalanceHidden,
    required this.onToggleHidden,
    required this.onWithdrawTap,
  });

  final int availableBalance;
  final int pendingRefundTotal;
  final int withdrawalLocked;
  final bool hasVerifiedBank;
  final bool isBalanceHidden;
  final VoidCallback onToggleHidden;
  final VoidCallback onWithdrawTap;

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDarkMode;
    final textTheme = context.servioText;
    final canWithdraw =
        availableBalance >= SPayWalletController.minWithdrawalAmount;

    final String? blockedNotice;
    if (!canWithdraw) {
      blockedNotice =
          'Minimal penarikan ${CurrencyFormatter.formatIdr(SPayWalletController.minWithdrawalAmount)}. '
          'Saldo refund akan terakumulasi otomatis.';
    } else if (!hasVerifiedBank) {
      blockedNotice =
          'Belum ada rekening terverifikasi. Tambahkan langsung saat tarik dana.';
    } else {
      blockedNotice = null;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _RefundOnlyDisclaimerBanner(),
        const SizedBox(height: AppSpacing.md),
        Container(
          key: const ValueKey('spay_hero_gradient_card'),
          decoration: BoxDecoration(
            gradient: ServioColorTokens.spayGradient,
            borderRadius: AppRadius.heroAll,
            border: isDark
                ? Border.all(
                    color: ServioColorTokens.onPrimary.withValues(alpha: 0.14),
                  )
                : null,
          ),
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                width: double.infinity,
                child: Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          padding: const EdgeInsets.all(AppSpacing.xs),
                          decoration: BoxDecoration(
                            color: ServioColorTokens.onPrimary.withValues(
                              alpha: 0.18,
                            ),
                            borderRadius: AppRadius.inputAll,
                            border: Border.all(
                              color: ServioColorTokens.onPrimary.withValues(
                                alpha: 0.26,
                              ),
                            ),
                          ),
                          child: Image.asset(
                            'assets/images/logo_spay.png',
                            fit: BoxFit.contain,
                            semanticLabel: 'Logo S-Pay',
                          ),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Flexible(
                          child: Text(
                            'S-Pay Refund',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.h3.copyWith(
                              color: ServioColorTokens.onPrimary,
                            ),
                          ),
                        ),
                      ],
                    ),
                    Wrap(
                      spacing: AppSpacing.xs,
                      runSpacing: AppSpacing.xs,
                      children: [
                        const _HeroFrostedPill(label: 'Khusus Refund'),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              Container(
                padding: AppSpacing.cardPadding,
                decoration: BoxDecoration(
                  color: ServioColorTokens.onPrimary.withValues(alpha: 0.14),
                  borderRadius: AppRadius.cardAll,
                  border: Border.all(
                    color: ServioColorTokens.onPrimary.withValues(alpha: 0.24),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Saldo Tersedia untuk Penarikan',
                      style: textTheme.caption.copyWith(
                        color: ServioColorTokens.onPrimary.withValues(
                          alpha: 0.88,
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: Alignment.centerLeft,
                            child: Text(
                              isBalanceHidden
                                  ? 'Rp ••••••'
                                  : CurrencyFormatter.formatIdr(
                                      availableBalance,
                                    ),
                              style: AppTypography.tabularStyle(
                                textTheme.h1.copyWith(
                                  color: ServioColorTokens.onPrimary,
                                ),
                              ),
                            ),
                          ),
                        ),
                        IconButton(
                          onPressed: onToggleHidden,
                          tooltip: isBalanceHidden
                              ? 'Tampilkan saldo'
                              : 'Sembunyikan saldo',
                          constraints: const BoxConstraints(
                            minWidth: 48,
                            minHeight: 48,
                          ),
                          icon: Icon(
                            isBalanceHidden
                                ? PhosphorIconsRegular.eyeSlash
                                : PhosphorIconsRegular.eye,
                            size: 22,
                            color: ServioColorTokens.onPrimary,
                          ),
                        ),
                      ],
                    ),
                    if (withdrawalLocked > 0) ...[
                      const SizedBox(height: AppSpacing.xs),
                      Row(
                        children: [
                          const Icon(
                            PhosphorIconsRegular.lockKey,
                            size: 16,
                            color: ServioColorTokens.onPrimary,
                          ),
                          const SizedBox(width: AppSpacing.xs),
                          Expanded(
                            child: Text(
                              '${CurrencyFormatter.formatIdr(withdrawalLocked)} sedang dalam proses pencairan',
                              style: AppTypography.tabularStyle(
                                textTheme.caption.copyWith(
                                  color: ServioColorTokens.onPrimary.withValues(
                                    alpha: 0.90,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              SizedBox(
                height: 48,
                child: ElevatedButton.icon(
                  onPressed: canWithdraw ? onWithdrawTap : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: ServioColorTokens.onPrimary,
                    foregroundColor: ServioColorTokens.light.primary,
                    disabledBackgroundColor: ServioColorTokens.onPrimary
                        .withValues(alpha: 0.24),
                    disabledForegroundColor: ServioColorTokens.onPrimary
                        .withValues(alpha: 0.78),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: AppRadius.inputAll,
                    ),
                  ),
                  icon: const Icon(PhosphorIconsBold.bank, size: 18),
                  label: const Text('Tarik ke Rekening Bank'),
                ),
              ),
              if (blockedNotice != null) ...[
                const SizedBox(height: AppSpacing.sm),
                Text(
                  blockedNotice,
                  style: textTheme.caption.copyWith(
                    color: ServioColorTokens.onPrimary.withValues(alpha: 0.88),
                  ),
                ),
              ],
            ],
          ),
        ),
        if (pendingRefundTotal > 0 || withdrawalLocked > 0) ...[
          const SizedBox(height: AppSpacing.md),
          _SPayKpiRow(
            pendingRefundTotal: pendingRefundTotal,
            withdrawalLocked: withdrawalLocked,
          ),
        ],
      ],
    );
  }
}

class _HeroFrostedPill extends StatelessWidget {
  const _HeroFrostedPill({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.servioText;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: ServioColorTokens.onPrimary.withValues(alpha: 0.16),
        borderRadius: AppRadius.pillAll,
        border: Border.all(
          color: ServioColorTokens.onPrimary.withValues(alpha: 0.26),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: textTheme.microLabel.copyWith(
                color: ServioColorTokens.onPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RefundOnlyDisclaimerBanner extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.skyLight,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.primaryBright.withValues(alpha: 0.22)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            PhosphorIconsFill.shieldCheck,
            size: 20,
            color: colors.primaryBright,
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Dompet Khusus Pengembalian Dana',
                  style: textTheme.caption.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Saldo S-Pay hanya menerima pengembalian dana dari pembatalan '
                  'pesanan atau klaim garansi. Tidak mendukung isi ulang '
                  'maupun pembayaran belanja.',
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

class _SPayKpiRow extends StatelessWidget {
  const _SPayKpiRow({
    required this.pendingRefundTotal,
    required this.withdrawalLocked,
  });

  final int pendingRefundTotal;
  final int withdrawalLocked;

  @override
  Widget build(BuildContext context) {
    final cards = <Widget>[
      if (pendingRefundTotal > 0)
        _KpiStatCard(
          label: 'Pengembalian diproses',
          value: CurrencyFormatter.formatIdr(pendingRefundTotal),
          tone: StatusBadgeTone.info,
        ),
      if (withdrawalLocked > 0)
        _KpiStatCard(
          label: 'Sedang ditarik',
          value: CurrencyFormatter.formatIdr(withdrawalLocked),
          tone: StatusBadgeTone.warning,
        ),
    ];
    if (cards.isEmpty) return const SizedBox.shrink();
    if (cards.length == 1) return cards.first;

    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth < 340) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              cards[0],
              const SizedBox(height: AppSpacing.sm),
              cards[1],
            ],
          );
        }
        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: cards[0]),
              const SizedBox(width: AppSpacing.sm),
              Expanded(child: cards[1]),
            ],
          ),
        );
      },
    );
  }
}

class _KpiStatCard extends StatelessWidget {
  const _KpiStatCard({
    required this.label,
    required this.value,
    required this.tone,
  });

  final String label;
  final String value;
  final StatusBadgeTone tone;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final textTheme = context.servioText;
    final palette = StatusBadge.resolveToneColors(colors, tone);

    return Container(
      decoration: BoxDecoration(
        color: colors.surfaceCard,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: palette.foreground.withValues(alpha: 0.22)),
        boxShadow: AppShadows.card(isDark),
      ),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: textTheme.microLabel.copyWith(
              color: colors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              maxLines: 1,
              style: AppTypography.tabularStyle(
                textTheme.bodyPrimary.copyWith(
                  color: palette.foreground,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
