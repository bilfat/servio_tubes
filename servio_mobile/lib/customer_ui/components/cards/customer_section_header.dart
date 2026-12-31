import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Section header with optional `Lihat Semua` link (`DESIGN.md` v1.0).
class CustomerSectionHeader extends StatelessWidget {
  const CustomerSectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: CustomerTypeTokens.heading3.copyWith(
                  color: c.textPrimary,
                ),
              ),
              if (subtitle != null && subtitle!.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(
                  subtitle!,
                  style: CustomerTypeTokens.caption.copyWith(
                    color: c.textSecondary,
                  ),
                ),
              ],
            ],
          ),
        ),
        if (actionLabel != null && onAction != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: CustomerSpace.s2),
              foregroundColor: c.textLink,
              minimumSize: const Size(48, 40),
            ),
            child: Text(
              actionLabel!,
              style: CustomerTypeTokens.bodyMedium.copyWith(
                color: c.textLink,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
      ],
    );
  }
}

/// Pastel square shortcut / category tile (`DESIGN.md` v1.0 Section 5.4).
class CustomerShortcutTile extends StatelessWidget {
  const CustomerShortcutTile({
    super.key,
    required this.label,
    required this.icon,
    required this.backgroundColor,
    required this.iconColor,
    required this.onTap,
    this.badgeCount = 0,
  });

  final String label;
  final IconData icon;
  final Color backgroundColor;
  final Color iconColor;
  final VoidCallback onTap;
  final int badgeCount;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Semantics(
      button: true,
      label: badgeCount > 0 ? '$label, $badgeCount aktif' : label,
      child: InkWell(
        onTap: onTap,
        borderRadius: CustomerRadius.mdAll,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            vertical: CustomerSpace.s1,
            horizontal: CustomerSpace.s1,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Stack(
                clipBehavior: Clip.none,
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: backgroundColor,
                      borderRadius: CustomerRadius.lgAll,
                    ),
                    child: Icon(icon, size: 24, color: iconColor),
                  ),
                  if (badgeCount > 0)
                    Positioned(
                      top: -4,
                      right: -4,
                      child: Container(
                        constraints: const BoxConstraints(
                          minWidth: 18,
                          minHeight: 18,
                        ),
                        padding: const EdgeInsets.symmetric(horizontal: 5),
                        decoration: BoxDecoration(
                          color: c.actionAttention,
                          borderRadius: CustomerRadius.fullAll,
                          border: Border.all(
                            color: c.surfaceDefault,
                            width: 1.5,
                          ),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          badgeCount > 99 ? '99+' : '$badgeCount',
                          style: CustomerTypeTokens.caption.copyWith(
                            color: c.textInverse,
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            height: 1.1,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: CustomerSpace.s2),
              Text(
                label,
                maxLines: 2,
                textAlign: TextAlign.center,
                overflow: TextOverflow.ellipsis,
                style: CustomerTypeTokens.caption.copyWith(
                  color: c.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Editorial discovery banner using real project photography & dark scrim.
class CustomerEditorialBanner extends StatelessWidget {
  const CustomerEditorialBanner({
    super.key,
    required this.title,
    required this.subtitle,
    required this.ctaLabel,
    required this.assetImagePath,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final String ctaLabel;
  final String assetImagePath;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Material(
      color: c.brandDeepBlue,
      borderRadius: CustomerRadius.lgAll,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 148),
          child: Stack(
            children: [
              Positioned.fill(
                child: Image.asset(
                  assetImagePath,
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => ColoredBox(color: c.brandDeepBlue),
                ),
              ),
              const Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [
                        Color(0xE60F4C81),
                        Color(0xB30F4C81),
                        Color(0x260F4C81),
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(CustomerSpace.s4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    FractionallySizedBox(
                      widthFactor: 0.72,
                      child: Text(
                        title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.heading3.copyWith(
                          color: c.textInverse,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    FractionallySizedBox(
                      widthFactor: 0.68,
                      child: Text(
                        subtitle,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.textInverse.withValues(alpha: 0.92),
                        ),
                      ),
                    ),
                    const SizedBox(height: CustomerSpace.s2),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: CustomerSpace.s3,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: c.surfaceDefault,
                        borderRadius: CustomerRadius.fullAll,
                      ),
                      child: Text(
                        ctaLabel,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.brandDeepBlue,
                          fontWeight: FontWeight.w700,
                        ),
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

/// Flat navigation row for Profile & Settings (`DESIGN.md` v1.0 Section 5.4).
class CustomerListRow extends StatelessWidget {
  const CustomerListRow({
    super.key,
    required this.title,
    required this.icon,
    required this.onTap,
    this.subtitle,
    this.trailingText,
    this.badgeCount = 0,
    this.iconBg,
    this.iconColor,
  });

  final String title;
  final String? subtitle;
  final IconData icon;
  final VoidCallback onTap;
  final String? trailingText;
  final int badgeCount;
  final Color? iconBg;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return InkWell(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 56),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: CustomerSpace.s4,
            vertical: CustomerSpace.s3,
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: iconBg ?? c.surfaceSubtle,
                  borderRadius: CustomerRadius.mdAll,
                ),
                child: Icon(
                  icon,
                  size: 20,
                  color: iconColor ?? c.brandDeepBlue,
                ),
              ),
              const SizedBox(width: CustomerSpace.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: CustomerTypeTokens.bodyMedium.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (subtitle != null && subtitle!.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        subtitle!,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.textSecondary,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (badgeCount > 0) ...[
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: CustomerSpace.s2,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: c.actionAttention,
                    borderRadius: CustomerRadius.fullAll,
                  ),
                  child: Text(
                    badgeCount > 99 ? '99+' : '$badgeCount',
                    style: CustomerTypeTokens.caption.copyWith(
                      color: c.textInverse,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: CustomerSpace.s2),
              ] else if (trailingText != null && trailingText!.isNotEmpty) ...[
                Text(
                  trailingText!,
                  style: CustomerTypeTokens.caption.copyWith(
                    color: c.textSecondary,
                  ),
                ),
                const SizedBox(width: CustomerSpace.s1),
              ],
              Icon(
                PhosphorIconsRegular.caretRight,
                size: 16,
                color: c.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Compact pastel summary tile for S-Pay refund balance or active warranty.
class CustomerCompactInfoTile extends StatelessWidget {
  const CustomerCompactInfoTile({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    required this.backgroundColor,
    required this.accentColor,
    required this.onTap,
    this.caption,
  });

  final String label;
  final String value;
  final String? caption;
  final IconData icon;
  final Color backgroundColor;
  final Color accentColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Material(
      color: backgroundColor,
      borderRadius: CustomerRadius.lgAll,
      child: InkWell(
        onTap: onTap,
        borderRadius: CustomerRadius.lgAll,
        child: Padding(
          padding: const EdgeInsets.all(CustomerSpace.s3),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(icon, size: 18, color: accentColor),
                  const SizedBox(width: CustomerSpace.s1),
                  Expanded(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: CustomerTypeTokens.caption.copyWith(
                        color: c.textSecondary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: CustomerSpace.s2),
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: CustomerTypeTokens.priceCard.copyWith(
                  color: c.textPrimary,
                ),
              ),
              if (caption != null && caption!.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(
                  caption!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: CustomerTypeTokens.caption.copyWith(
                    color: c.textSecondary,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
