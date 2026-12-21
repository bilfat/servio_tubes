import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_count_badge.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../auth/models/app_user.dart';
import '../controllers/account_hub_controller.dart';
import '../widgets/customer_footer_trust_card.dart';
import '../widgets/shopee_orders_shortcut_card.dart';

/// Customer Tab 5 `Profil` Hub redesigned in calm Servio navy + grouped rows.
class CustomerAccountHubTab extends StatelessWidget {
  const CustomerAccountHubTab({
    super.key,
    required this.session,
    this.themeController,
    this.accountController,
    required this.onLogin,
    required this.onRegister,
    required this.onLogout,
    this.onOpenOrdersTab,
    this.onProductOrdersTap,
    this.onServiceOrdersTap,
    this.unpaidCount = 0,
    this.processingCount = 0,
    this.activeDeliveryCount = 0,
    this.reviewCount = 0,
    this.warrantyCount = 0,
    this.productOrderCount,
    this.serviceOrderCount,
    this.unreadNotifCount = 0,
    this.cartCount = 0,
    this.chatUnreadCount = 0,
  });

  final AppSessionController session;
  final ThemeController? themeController;
  final AccountHubController? accountController;
  final VoidCallback onLogin;
  final VoidCallback onRegister;
  final VoidCallback onLogout;
  final VoidCallback? onOpenOrdersTab;
  final VoidCallback? onProductOrdersTap;
  final VoidCallback? onServiceOrdersTap;
  final int unpaidCount;
  final int processingCount;
  final int activeDeliveryCount;
  final int reviewCount;
  final int warrantyCount;
  final int? productOrderCount;
  final int? serviceOrderCount;
  final int unreadNotifCount;
  final int cartCount;
  final int chatUnreadCount;

  void _push(BuildContext context, String route) {
    Navigator.of(context).pushNamed(route);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        session,
        if (accountController != null) accountController!,
      ]),
      builder: (context, _) {
        final colors = context.servioColors;
        final textTheme = context.servioText;
        final user = session.currentUser;
        final isGuest = session.isGuest;
        final hasNik = user?.nik != null && user!.nik!.trim().isNotEmpty;
        final totalActiveOrders =
            (productOrderCount ?? (processingCount + activeDeliveryCount)) +
            (serviceOrderCount ?? (unpaidCount + reviewCount));

        return ListView(
          padding: EdgeInsets.only(
            bottom: AppSpacing.bottomNavClearance(context),
          ),
          children: [
            _ProfileNavyHeader(
              user: user,
              isGuest: isGuest,
              hasNik: hasNik,
              cartCount: cartCount,
              chatUnreadCount: chatUnreadCount,
              activeOrderCount: totalActiveOrders,
              warrantyCount: warrantyCount,
              unreadNotifCount: unreadNotifCount,
              onSettingsTap: () => _push(context, RouteNames.customerSettings),
              onCartTap: () => _push(context, RouteNames.cart),
              onChatTap: () => _push(context, RouteNames.chat),
              onOrdersStatTap:
                  onOpenOrdersTab ??
                  () => _push(context, RouteNames.customerOrders),
              onWarrantyStatTap: () => _push(context, RouteNames.warranties),
              onNotifStatTap: () => _push(context, RouteNames.notifications),
              onProfileTap: isGuest
                  ? onLogin
                  : () => _push(context, RouteNames.customerProfile),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.md,
                AppSpacing.lg,
                0,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!isGuest && !hasNik) ...[
                    _NikVerificationNudgeBanner(
                      onTap: () => _push(context, RouteNames.customerProfile),
                    ),
                    const SizedBox(height: AppSpacing.md),
                  ],
                  if (isGuest) ...[
                    GlassContainer(
                      tier: GlassTier.solid,
                      borderRadius: AppRadius.cardAll,
                      padding: AppSpacing.cardPadding,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            'Akses Penuh Layanan & Garansi',
                            style: textTheme.h3.copyWith(
                              color: colors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          Text(
                            'Masuk atau daftar sekarang untuk memesan jasa teknisi, melacak pengiriman, dan mengelola klaim garansi.',
                            style: textTheme.bodySecondary.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                          const SizedBox(height: AppSpacing.md),
                          ServioButton.primary(
                            label: 'Masuk / Daftar Sekarang',
                            useBrandGradient: true,
                            onPressed: onLogin,
                          ),
                          const SizedBox(height: AppSpacing.sm),
                          ServioButton.outline(
                            label: 'Daftar Akun Baru',
                            onPressed: onRegister,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                  ] else ...[
                    ShopeeOrdersShortcutCard(
                      unpaidCount: unpaidCount,
                      processingCount: processingCount,
                      activeDeliveryCount: activeDeliveryCount,
                      reviewCount: reviewCount,
                      warrantyCount: warrantyCount,
                      productOrderCount: productOrderCount,
                      serviceOrderCount: serviceOrderCount,
                      onViewAll:
                          onOpenOrdersTab ??
                          () => _push(context, RouteNames.customerOrders),
                      onProductOrdersTap:
                          onProductOrdersTap ??
                          () => _push(
                            context,
                            RouteNames.customerOrdersWith(domain: 'product'),
                          ),
                      onServiceOrdersTap:
                          onServiceOrdersTap ??
                          () => _push(
                            context,
                            RouteNames.customerOrdersWith(domain: 'service'),
                          ),
                      onWarrantyTap: () => _push(context, RouteNames.warranties),
                    ),
                    const SizedBox(height: AppSpacing.md),
                  ],
                  // Standalone Notifications card + 3 grouped 2-column grid cards
                  // matching the previous compact Profile layout with soft-shadow styling.
                  if (!isGuest) ...[
                    GlassContainer(
                      tier: GlassTier.solid,
                      borderRadius: AppRadius.cardAll,
                      child: ClipRRect(
                        borderRadius: AppRadius.cardAll,
                        child: _AccountMenuRow(
                          rowKey: const Key('profile_notifications_tile'),
                          icon: PhosphorIconsFill.bell,
                          domainKey: 'automotive',
                          title: 'Notifikasi & Info Terkini',
                          subtitle: 'Update pesanan, promo & info escrow',
                          badgeCount: unreadNotifCount,
                          onTap: () => _push(context, RouteNames.notifications),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    _MenuGridCard(
                      groupKey: const Key('profile_wallet_protection_grid'),
                      label: 'Dompet & Perlindungan',
                      items: [
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.wallet,
                          domainKey: 'ac',
                          title: 'S-Pay Refund',
                          subtitle: 'Saldo refund & cairkan bank',
                          onTap: () => _push(context, RouteNames.spay),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.coins,
                          domainKey: 'home',
                          title: 'Servio Koin & Voucher',
                          subtitle: 'Klaim promo & tier loyalitas',
                          onTap: () => _push(context, RouteNames.loyalty),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.shieldCheck,
                          domainKey: 'cleaning',
                          title: 'Pusat Garansi & Komplain',
                          subtitle: 'Klaim, retur & pantau SLA 72j',
                          badgeCount: warrantyCount,
                          onTap: () => _push(context, RouteNames.warranties),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.scales,
                          domainKey: 'automotive',
                          title: 'Pusat Mediasi & Sengketa',
                          subtitle: 'Mediasi 3 pihak & escrow aman',
                          onTap: () => _push(context, RouteNames.warranties),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.md),
                    _MenuGridCard(
                      groupKey: const Key('profile_activity_settings_grid'),
                      label: 'Aktivitas & Pengaturan Akun',
                      items: [
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.calendarCheck,
                          domainKey: 'environment',
                          title: 'Perawatan Berkala',
                          subtitle:
                              accountController != null &&
                                  accountController!.overdueMaintenanceCount > 0
                              ? '${accountController!.overdueMaintenanceCount} aset jatuh tempo'
                              : 'Jadwal servis rutin aset',
                          badgeCount:
                              accountController?.overdueMaintenanceCount ?? 0,
                          onTap: () => _push(context, RouteNames.maintenance),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.bookBookmark,
                          domainKey: 'ac',
                          title: 'Buku Logbook Servis',
                          subtitle: 'Riwayat perbaikan & ekspor',
                          onTap: () => _push(context, RouteNames.history),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.heart,
                          domainKey: 'automotive',
                          title: 'Favorit',
                          subtitle: 'Layanan & produk simpanan',
                          onTap: () => _push(context, RouteNames.favorites),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.sparkle,
                          domainKey: 'maintenance',
                          title: 'Rekomendasi Cerdas',
                          subtitle: 'Saran perawatan hemat',
                          onTap: () =>
                              _push(context, RouteNames.recommendations),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.userList,
                          domainKey: 'sparepart',
                          title: 'Profil & Buku Alamat Saya',
                          subtitle: 'Identitas, NIK & alamat',
                          onTap: () =>
                              _push(context, RouteNames.customerProfile),
                        ),
                        _AccountMenuItem(
                          icon: PhosphorIconsFill.lockKey,
                          domainKey: 'home',
                          title: 'Keamanan & Sesi Perangkat',
                          subtitle: 'Ubah sandi & sesi aktif',
                          onTap: () => _push(context, RouteNames.security),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.md),
                  ],
                  _MenuGridCard(
                    groupKey: const Key('profile_help_guide_grid'),
                    label: 'Bantuan & Panduan SERVIO',
                    items: [
                      _AccountMenuItem(
                        icon: PhosphorIconsFill.lifebuoy,
                        domainKey: 'ac',
                        title: 'Pusat Bantuan 24/7',
                        subtitle: 'Cari solusi & tim dukungan',
                        onTap: () => _push(context, RouteNames.support),
                      ),
                      _AccountMenuItem(
                        icon: PhosphorIconsFill.compass,
                        domainKey: 'home',
                        title: 'Cara Kerja & SOP',
                        subtitle: '4 langkah perlindungan Servio',
                        onTap: () => _push(context, RouteNames.howItWorks),
                      ),
                      _AccountMenuItem(
                        icon: PhosphorIconsFill.question,
                        domainKey: 'maintenance',
                        title: 'FAQ & Perlindungan',
                        subtitle: 'Garansi, escrow & sparepart',
                        onTap: () => _push(context, RouteNames.faq),
                      ),
                      _AccountMenuItem(
                        icon: PhosphorIconsFill.headset,
                        domainKey: 'environment',
                        title: 'Hubungi Kami',
                        subtitle: 'Kirim tiket ke layanan resmi',
                        onTap: () => _push(context, RouteNames.contact),
                      ),
                    ],
                  ),
                  if (!isGuest) ...[
                    const SizedBox(height: AppSpacing.md),
                    _LogoutCardButton(onTap: onLogout),
                  ],
                  const SizedBox(height: AppSpacing.lg),
                  const CustomerFooterTrustCard(),
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}

class _ProfileNavyHeader extends StatelessWidget {
  const _ProfileNavyHeader({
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
            AppSpacing.sm,
            AppSpacing.sm,
            AppSpacing.xl,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Profil Saya',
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
              const SizedBox(height: AppSpacing.md),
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
                          padding: const EdgeInsets.all(2.5),
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            color: ServioColorTokens.onPrimary,
                          ),
                          child: CircleAvatar(
                            radius: 28,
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
                                              ? 'Terverifikasi'
                                              : 'Lengkapi NIK'),
                                    icon: isGuest
                                        ? PhosphorIconsRegular.user
                                        : (hasNik
                                              ? PhosphorIconsFill.sealCheck
                                              : PhosphorIconsFill
                                                    .identificationCard),
                                  ),
                                  if (!isGuest && user?.loyaltyTier != null)
                                    _HeaderFrostChip(
                                      label: '${user!.loyaltyTier} Member',
                                      icon: PhosphorIconsFill.crown,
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
                const SizedBox(height: AppSpacing.lg),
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
                          label: 'Garansi',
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
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: context.servioText.microLabel.copyWith(
              color: ServioColorTokens.onPrimary,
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

class _NikVerificationNudgeBanner extends StatelessWidget {
  const _NikVerificationNudgeBanner({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      decoration: BoxDecoration(
        color: colors.warningSubtle,
        borderRadius: AppRadius.cardAll,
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
                  'Diperlukan untuk klaim garansi resmi & perlindungan escrow.',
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

class _MenuGridCard extends StatelessWidget {
  const _MenuGridCard({
    this.groupKey,
    required this.label,
    required this.items,
  });

  final Key? groupKey;
  final String label;
  final List<_AccountMenuItem> items;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      key: groupKey,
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

  final _AccountMenuItem item;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Material(
      color: colors.surfaceSubtle,
      borderRadius: AppRadius.inputAll,
      child: InkWell(
        onTap: item.onTap,
        borderRadius: AppRadius.inputAll,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.md),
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
                  color: colors.textMuted,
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

class _AccountMenuRow extends StatelessWidget {
  const _AccountMenuRow({
    this.rowKey,
    required this.icon,
    required this.domainKey,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.badgeCount = 0,
  });

  final Key? rowKey;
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
        key: rowKey,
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
                        color: colors.textMuted,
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

class _LogoutCardButton extends StatelessWidget {
  const _LogoutCardButton({required this.onTap});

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

class _AccountMenuItem {
  const _AccountMenuItem({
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
