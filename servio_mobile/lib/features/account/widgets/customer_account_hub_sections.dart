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
import '../../auth/models/app_user.dart';

/// Descriptor for a menu tile inside [AccountMenuGridCard].
class AccountMenuItem {
  const AccountMenuItem({
    required this.icon,
    required this.domainKey,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.badgeCount = 0,
  });

  final IconData icon;
  final String domainKey;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final int badgeCount;
}

/// Calm Servio navy header for Customer Profil Hub with quick counters & actions.
class CustomerProfileNavyHeader extends StatelessWidget {
  const CustomerProfileNavyHeader({
    super.key,
    required this.user,
    required this.isGuest,
    required this.hasNik,
    required this.cartCount,
    required this.chatUnreadCount,
    required this.activeOrderCount,
    required this.warrantyCount,
    required this.unreadNotifCount,
    required this.onSettingsTap,
    required this.onCartTap,
    required this.onChatTap,
    required this.onOrdersStatTap,
    required this.onWarrantyStatTap,
    required this.onNotifStatTap,
    required this.onProfileTap,
  });

  final AppUser? user;
  final bool isGuest;
  final bool hasNik;
  final int cartCount;
  final int chatUnreadCount;
  final int activeOrderCount;
  final int warrantyCount;
  final int unreadNotifCount;
  final VoidCallback onSettingsTap;
  final VoidCallback onCartTap;
  final VoidCallback onChatTap;
  final VoidCallback onOrdersStatTap;
  final VoidCallback onWarrantyStatTap;
  final VoidCallback onNotifStatTap;
  final VoidCallback onProfileTap;

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDarkMode;
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final avatarLabel = user?.avatarLabel;

    return Container(
      decoration: BoxDecoration(
        gradient: ServioColorTokens.heroGradientFor(isDark),
        borderRadius: AppRadius.headerBottom,
        border: isDark
            ? Border(bottom: BorderSide(color: colors.border))
            : null,
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            AppSpacing.xs,
            AppSpacing.sm,
            AppSpacing.md,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Profil',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.h3.copyWith(
                        color: ServioColorTokens.onPrimary,
                      ),
                    ),
                  ),
                  _HeaderActionIcon(
                    buttonKey: const Key('profile_settings_btn'),
                    icon: PhosphorIconsRegular.gearSix,
                    tooltip: 'Pengaturan',
                    onTap: onSettingsTap,
                  ),
                  _HeaderActionIcon(
                    icon: PhosphorIconsRegular.shoppingCart,
                    tooltip: 'Keranjang',
                    badgeCount: cartCount,
                    onTap: onCartTap,
                  ),
                  _HeaderActionIcon(
                    icon: PhosphorIconsRegular.chatCircleDots,
                    tooltip: 'Chat',
                    badgeCount: chatUnreadCount,
                    onTap: onChatTap,
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Padding(
                padding: const EdgeInsets.only(right: AppSpacing.sm),
                child: InkWell(
                  key: const Key('profile_header_edit_tap'),
                  onTap: onProfileTap,
                  borderRadius: AppRadius.cardAll,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(2.0),
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            color: ServioColorTokens.onPrimary,
                          ),
                          child: CircleAvatar(
                            radius: 23,
                            backgroundColor: colors.primaryLight,
                            child: avatarLabel != null
                                ? Text(
                                    avatarLabel
                                        .substring(
                                          0,
                                          avatarLabel.length >= 2 ? 2 : 1,
                                        )
                                        .toUpperCase(),
                                    style: textTheme.h3.copyWith(
                                      color: ServioColorTokens.onPrimary,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  )
                                : const Icon(
                                    PhosphorIconsFill.userCircle,
                                    size: 36,
                                    color: ServioColorTokens.onPrimary,
                                  ),
                          ),
                        ),
                        const SizedBox(width: AppSpacing.md),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user?.name ?? 'Tamu Servio',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.h2.copyWith(
                                  color: ServioColorTokens.onPrimary,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                isGuest
                                    ? 'Ketuk untuk masuk ke akun Servio Anda'
                                    : (user?.email ?? ''),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.caption.copyWith(
                                  color: ServioColorTokens.onPrimary.withValues(
                                    alpha: 0.86,
                                  ),
                                ),
                              ),
                              const SizedBox(height: AppSpacing.xs + 2),
                              Wrap(
                                spacing: AppSpacing.xs,
                                runSpacing: AppSpacing.xs,
                                children: [
                                  _HeaderFrostChip(
                                    label: isGuest
                                        ? 'Mode Tamu'
                                        : (hasNik
                                              ? 'Identitas Terverifikasi'
                                              : 'Edit Profil'),
                                    icon: isGuest
                                        ? PhosphorIconsRegular.user
                                        : (hasNik
                                              ? PhosphorIconsFill.sealCheck
                                              : PhosphorIconsRegular
                                                    .pencilSimple),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: AppSpacing.xs),
                        Icon(
                          PhosphorIconsRegular.caretRight,
                          size: 18,
                          color: ServioColorTokens.onPrimary.withValues(
                            alpha: 0.88,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              if (!isGuest) ...[
                const SizedBox(height: AppSpacing.md),
                Padding(
                  padding: const EdgeInsets.only(right: AppSpacing.sm),
                  child: Row(
                    children: [
                      Expanded(
                        child: _FrostedStatTile(
                          value: '$activeOrderCount',
                          label: 'Pesanan Aktif',
                          onTap: onOrdersStatTap,
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: _FrostedStatTile(
                          value: '$warrantyCount',
                          label: 'Garansi Aktif',
                          onTap: onWarrantyStatTap,
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: _FrostedStatTile(
                          value: '$unreadNotifCount',
                          label: 'Notifikasi',
                          onTap: onNotifStatTap,
                        ),
                      ),
                    ],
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

class _HeaderFrostChip extends StatelessWidget {
  const _HeaderFrostChip({required this.label, required this.icon});

  final String label;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: ServioColorTokens.onPrimary.withValues(alpha: 0.16),
        borderRadius: AppRadius.pillAll,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: ServioColorTokens.onPrimary),
          const SizedBox(width: AppSpacing.xs),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: context.servioText.microLabel.copyWith(
                color: ServioColorTokens.onPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _FrostedStatTile extends StatelessWidget {
  const _FrostedStatTile({
    required this.value,
    required this.label,
    required this.onTap,
  });

  final String value;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.servioText;

    return Material(
      color: ServioColorTokens.onPrimary.withValues(alpha: 0.14),
      borderRadius: AppRadius.inputAll,
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.inputAll,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm,
            vertical: AppSpacing.md,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTypography.tabularStyle(
                  textTheme.h2.copyWith(
                    color: ServioColorTokens.onPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(height: 2),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: textTheme.microLabel.copyWith(
                  color: ServioColorTokens.onPrimary.withValues(alpha: 0.88),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HeaderActionIcon extends StatelessWidget {
  const _HeaderActionIcon({
    this.buttonKey,
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.badgeCount = 0,
  });

  final Key? buttonKey;
  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final int badgeCount;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          IconButton(
            key: buttonKey,
            tooltip: tooltip,
            onPressed: onTap,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: Icon(
              icon,
              size: 22,
              color: ServioColorTokens.onPrimary,
            ),
          ),
          if (badgeCount > 0)
            Positioned(
              right: 6,
              top: 6,
              child: IgnorePointer(
                child: ServioCountBadge(count: badgeCount),
              ),
            ),
        ],
      ),
    );
  }
}

/// Nudge banner prompting authenticated customers without NIK to verify identity.
class NikVerificationNudgeBanner extends StatelessWidget {
  const NikVerificationNudgeBanner({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      decoration: BoxDecoration(
        color: colors.warningSubtle,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.warning.withValues(alpha: 0.35)),
      ),
      padding: AppSpacing.cardPadding,
      child: Row(
        children: [
          ServioIconWell.tinted(
            icon: PhosphorIconsFill.identificationCard,
            tint: colors.surfaceCard.withValues(alpha: 0.72),
            ink: colors.warningInk,
            size: 40,
            iconSize: 20,
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Lengkapi Profil & NIK 16 Digit',
                  style: textTheme.bodyPrimary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Diperlukan untuk klaim garansi resmi.',
                  style: textTheme.caption.copyWith(color: colors.textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          TextButton(
            onPressed: onTap,
            child: Text(
              'Lengkapi',
              style: textTheme.caption.copyWith(
                color: colors.primaryInk,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Grouped 2-column menu card for Customer Profil Hub.
class AccountMenuGridCard extends StatelessWidget {
  const AccountMenuGridCard({
    super.key,
    required this.label,
    required this.items,
  });

  final String label;
  final List<AccountMenuItem> items;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            label,
            style: textTheme.bodyPrimary.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          for (var i = 0; i < items.length; i += 2) ...[
            if (i > 0) const SizedBox(height: AppSpacing.sm),
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(child: _AccountGridTile(item: items[i])),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: i + 1 < items.length
                        ? _AccountGridTile(item: items[i + 1])
                        : const SizedBox.shrink(),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _AccountGridTile extends StatelessWidget {
  const _AccountGridTile({required this.item});

  final AccountMenuItem item;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Material(
      color: colors.surfaceCard,
      borderRadius: AppRadius.inputAll,
      child: InkWell(
        onTap: item.onTap,
        borderRadius: AppRadius.inputAll,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.border),
          ),
          padding: const EdgeInsets.all(AppSpacing.sm + 2),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ServioIconWell.domain(
                    context: context,
                    icon: item.icon,
                    domainKey: item.domainKey,
                    size: 38,
                    iconSize: 19,
                  ),
                  if (item.badgeCount > 0)
                    ServioCountBadge(count: item.badgeCount),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                item.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: textTheme.caption.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                item.subtitle,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: textTheme.microLabel.copyWith(
                  color: colors.textSecondary,
                  height: 1.25,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Standalone menu row used for Customer notifications entry.
class AccountMenuRow extends StatelessWidget {
  const AccountMenuRow({
    super.key,
    required this.icon,
    required this.domainKey,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.badgeCount = 0,
  });

  final IconData icon;
  final String domainKey;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final int badgeCount;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.lg,
            vertical: AppSpacing.md,
          ),
          child: Row(
            children: [
              ServioIconWell.domain(
                context: context,
                icon: icon,
                domainKey: domainKey,
                size: 40,
                iconSize: 20,
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              if (badgeCount > 0) ...[
                const SizedBox(width: AppSpacing.sm),
                ServioCountBadge(count: badgeCount),
              ],
              const SizedBox(width: AppSpacing.xs),
              Icon(
                PhosphorIconsRegular.caretRight,
                size: 16,
                color: colors.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Crisp bordered logout action card for Customer Profil Hub.
class AccountLogoutCardButton extends StatelessWidget {
  const AccountLogoutCardButton({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      child: Material(
        color: Colors.transparent,
        borderRadius: AppRadius.cardAll,
        child: InkWell(
          onTap: onTap,
          borderRadius: AppRadius.cardAll,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 52),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.lg,
                vertical: AppSpacing.md,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    PhosphorIconsRegular.signOut,
                    size: 20,
                    color: colors.errorInk,
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Text(
                    'Keluar Akun',
                    style: textTheme.bodyPrimary.copyWith(
                      color: colors.errorInk,
                      fontWeight: FontWeight.w700,
                    ),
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
