import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_shadows.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../features/auth/models/app_user.dart';

/// Authenticated Customer S-Pay Refund wallet & Loyalty hero card (`CUST-01`).
///
/// Calm deep Servio navy hero card (`#0F4C81 → #0B3860` Light / `#111A2C → #1A263E` Dark)
/// with a single escrow trust badge, privacy toggle, loyalty crown pill, and clean actions.
class HomeWalletLoyaltyStrip extends StatefulWidget {
  const HomeWalletLoyaltyStrip({
    super.key,
    required this.user,
    this.spayBalance = 0,
    this.loyaltyPoints = 0,
    required this.onSpayTap,
    required this.onLoyaltyTap,
    this.onWarrantiesTap,
  });

  final AppUser? user;
  final int spayBalance;
  final int loyaltyPoints;
  final VoidCallback onSpayTap;
  final VoidCallback onLoyaltyTap;
  final VoidCallback? onWarrantiesTap;

  @override
  State<HomeWalletLoyaltyStrip> createState() => _HomeWalletLoyaltyStripState();
}

class _HomeWalletLoyaltyStripState extends State<HomeWalletLoyaltyStrip> {
  bool _isBalanceHidden = false;

  String _formatPoints(int points) {
    final formatted = CurrencyFormatter.formatIdr(points).replaceFirst('Rp ', '');
    return '$formatted Poin';
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final textTheme = context.servioText;
    final tierLabel = widget.user?.loyaltyTier ?? 'Gold';
    final balanceText = _isBalanceHidden
        ? 'Rp ••••••'
        : CurrencyFormatter.formatIdr(widget.spayBalance);

    return Container(
      decoration: BoxDecoration(
        gradient: ServioColorTokens.heroGradientFor(isDark),
        borderRadius: AppRadius.heroAll,
        border: isDark ? Border.all(color: colors.border) : null,
        boxShadow: AppShadows.md(isDark),
      ),
      padding: AppSpacing.heroPadding,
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
                      width: 34,
                      height: 34,
                      padding: const EdgeInsets.all(AppSpacing.xs),
                      decoration: BoxDecoration(
                        color: ServioColorTokens.onPrimary.withValues(
                          alpha: 0.14,
                        ),
                        borderRadius: AppRadius.iconWellAll,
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
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm + 2,
                    vertical: AppSpacing.xs + 1,
                  ),
                  decoration: BoxDecoration(
                    color: ServioColorTokens.onPrimary.withValues(alpha: 0.14),
                    borderRadius: AppRadius.pillAll,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        PhosphorIconsFill.shieldCheck,
                        size: 13,
                        color: ServioColorTokens.onPrimary,
                      ),
                      const SizedBox(width: AppSpacing.xs),
                      Flexible(
                        child: Text(
                          'Escrow Terproteksi',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: textTheme.microLabel.copyWith(
                            color: ServioColorTokens.onPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Row(
            children: [
              Expanded(
                child: Material(
                  color: Colors.transparent,
                  child: InkWell(
                    onTap: widget.onSpayTap,
                    borderRadius: AppRadius.inputAll,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 48),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            balanceText,
                            maxLines: 1,
                            style: AppTypography.tabularStyle(
                              textTheme.displayHero.copyWith(
                                color: ServioColorTokens.onPrimary,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              IconButton(
                key: const ValueKey('spay_eye_toggle'),
                onPressed: () {
                  setState(() => _isBalanceHidden = !_isBalanceHidden);
                },
                constraints: const BoxConstraints(
                  minWidth: 48,
                  minHeight: 48,
                ),
                tooltip: _isBalanceHidden
                    ? 'Tampilkan saldo S-Pay'
                    : 'Sembunyikan saldo S-Pay',
                icon: Icon(
                  _isBalanceHidden
                      ? PhosphorIconsRegular.eyeSlash
                      : PhosphorIconsRegular.eye,
                  size: 20,
                  color: ServioColorTokens.onPrimary,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: widget.onLoyaltyTap,
                  borderRadius: AppRadius.pillAll,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 44),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      widthFactor: 1.0,
                      heightFactor: 1.0,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.md,
                          vertical: AppSpacing.xs + 2,
                        ),
                        decoration: BoxDecoration(
                          color: ServioColorTokens.onPrimary.withValues(
                            alpha: 0.16,
                          ),
                          borderRadius: AppRadius.pillAll,
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              PhosphorIconsFill.crown,
                              size: 14,
                              color: ServioColorTokens.onPrimary,
                            ),
                            const SizedBox(width: AppSpacing.xs),
                            Flexible(
                              child: Text(
                                '${_formatPoints(widget.loyaltyPoints)} · $tierLabel',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.caption.copyWith(
                                  color: ServioColorTokens.onPrimary,
                                  fontWeight: FontWeight.w700,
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
              Wrap(
                spacing: AppSpacing.xs,
                runSpacing: AppSpacing.xs,
                children: [
                  _SpayActionChip(
                    label: 'Mutasi S-Pay',
                    icon: PhosphorIconsRegular.wallet,
                    onTap: widget.onSpayTap,
                  ),
                  if (widget.onWarrantiesTap != null)
                    _SpayActionChip(
                      label: 'Garansi',
                      icon: PhosphorIconsRegular.shieldCheck,
                      onTap: widget.onWarrantiesTap!,
                    ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SpayActionChip extends StatelessWidget {
  const _SpayActionChip({
    required this.label,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.servioText;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.pillAll,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.sm,
              vertical: AppSpacing.xs,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 15, color: ServioColorTokens.onPrimary),
                const SizedBox(width: AppSpacing.xs),
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.caption.copyWith(
                      color: ServioColorTokens.onPrimary,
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
