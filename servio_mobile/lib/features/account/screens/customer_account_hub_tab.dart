import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../customer_ui/customer_ui.dart';
import '../controllers/account_hub_controller.dart';

/// Clean `Akun` Hub (`L34`, `prompt.md` §5.3):
/// Compact identity -> personal activity -> address, identity, security, settings ->
/// help, policy, logout. No dashboard stats or duplicated large Order shortcuts.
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
    this.activeClaimCount = 0,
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
  final int activeClaimCount;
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
        final c = context.customerColors;
        final user = session.currentUser;
        final isGuest = session.isGuest;
        final displayName = isGuest
            ? 'Tamu'
            : (user?.name.trim().isNotEmpty == true
                  ? user!.name.trim()
                  : 'Pelanggan');
        final subtitle = isGuest
            ? 'Masuk untuk menyimpan pesanan dan garansi'
            : (user?.email.trim().isNotEmpty == true ? user!.email.trim() : '');

        return ColoredBox(
          color: c.surfacePage,
          child: SafeArea(
            bottom: false,
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                CustomerSpace.listMargin,
                CustomerSpace.s3,
                CustomerSpace.listMargin,
                CustomerSpace.bottomNavClearance(context),
              ),
              children: [
                // Compact identity header (no dashboard statistics)
                _AccountIdentityCard(
                  displayName: displayName,
                  subtitle: subtitle,
                  isGuest: isGuest,
                  onTap: isGuest
                      ? onLogin
                      : () => _push(context, RouteNames.customerProfile),
                ),
                const SizedBox(height: CustomerSpace.s3),
                if (isGuest) ...[
                  Row(
                    children: [
                      Expanded(
                        child: CustomerPrimaryButton(
                          label: 'Masuk',
                          onPressed: onLogin,
                        ),
                      ),
                      const SizedBox(width: CustomerSpace.s3),
                      Expanded(
                        child: CustomerSecondaryButton(
                          label: 'Daftar',
                          onPressed: onRegister,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: CustomerSpace.s4),
                ] else ...[
                  _AccountGroupCard(
                    title: 'Aktivitas saya',
                    children: [
                      _AccountMenuItemTile(
                        key: const Key('profile_reviews_tile'),
                        icon: PhosphorIconsRegular.star,
                        label: 'Penilaian saya',
                        trailingBadge: reviewCount > 0 ? '$reviewCount' : null,
                        onTap: () => _push(context, RouteNames.reviews),
                      ),
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.heart,
                        label: 'Favorit',
                        onTap: () => _push(context, RouteNames.favorites),
                      ),
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.shieldCheck,
                        label: 'Garansi & Klaim',
                        trailingBadge: activeClaimCount > 0
                            ? '$activeClaimCount'
                            : null,
                        onTap: () => _push(context, RouteNames.warranties),
                      ),
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.wallet,
                        label: 'S-Pay',
                        onTap: () => _push(context, RouteNames.spay),
                      ),
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.clockCounterClockwise,
                        label: 'Riwayat layanan',
                        onTap: () => _push(context, RouteNames.history),
                      ),
                      _AccountMenuItemTile(
                        key: const Key('profile_notifications_tile'),
                        icon: PhosphorIconsRegular.bell,
                        label: 'Notifikasi',
                        trailingBadge: unreadNotifCount > 0
                            ? '$unreadNotifCount'
                            : null,
                        onTap: () => _push(context, RouteNames.notifications),
                        isLast: true,
                      ),
                    ],
                  ),
                  const SizedBox(height: CustomerSpace.s3),
                  _AccountGroupCard(
                    title: 'Akun',
                    children: [
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.mapPin,
                        label: 'Alamat saya',
                        onTap: () =>
                            _push(context, RouteNames.profileAddresses),
                      ),
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.lockKey,
                        label: 'Identitas & keamanan',
                        onTap: () => _push(context, RouteNames.security),
                      ),
                      _AccountMenuItemTile(
                        icon: PhosphorIconsRegular.gear,
                        label: 'Pengaturan',
                        onTap: () =>
                            _push(context, RouteNames.customerSettings),
                        isLast: true,
                      ),
                    ],
                  ),
                  const SizedBox(height: CustomerSpace.s3),
                ],
                _AccountGroupCard(
                  title: 'Bantuan & kebijakan',
                  children: [
                    _AccountMenuItemTile(
                      icon: PhosphorIconsRegular.question,
                      label: 'Pusat bantuan',
                      onTap: () => _push(context, RouteNames.support),
                    ),
                    _AccountMenuItemTile(
                      icon: PhosphorIconsRegular.compass,
                      label: 'Cara kerja',
                      onTap: () => _push(context, RouteNames.howItWorks),
                    ),
                    _AccountMenuItemTile(
                      icon: PhosphorIconsRegular.chatTeardropText,
                      label: 'Pertanyaan umum',
                      onTap: () => _push(context, RouteNames.faq),
                    ),
                    _AccountMenuItemTile(
                      icon: PhosphorIconsRegular.phone,
                      label: 'Hubungi kami',
                      onTap: () => _push(context, RouteNames.contact),
                      isLast: true,
                    ),
                  ],
                ),
                if (!isGuest) ...[
                  const SizedBox(height: CustomerSpace.s3),
                  Material(
                    color: c.surfaceDefault,
                    borderRadius: CustomerRadius.mdAll,
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: CustomerRadius.mdAll,
                        border: Border.all(color: c.lineSubtle),
                      ),
                      child: InkWell(
                        onTap: onLogout,
                        borderRadius: CustomerRadius.mdAll,
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(
                            minHeight: CustomerSizes.touchMin,
                          ),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: CustomerSpace.s4,
                              vertical: CustomerSpace.s3,
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  PhosphorIconsRegular.signOut,
                                  size: 18,
                                  color: c.statusError.foreground,
                                ),
                                const SizedBox(width: CustomerSpace.s2),
                                Text(
                                  'Keluar',
                                  style: CustomerTypeTokens.button.copyWith(
                                    color: c.statusError.foreground,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}

class _AccountIdentityCard extends StatelessWidget {
  const _AccountIdentityCard({
    required this.displayName,
    required this.subtitle,
    required this.isGuest,
    required this.onTap,
  });

  final String displayName;
  final String subtitle;
  final bool isGuest;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final initial = displayName.isNotEmpty
        ? displayName.substring(0, 1).toUpperCase()
        : 'P';

    return Material(
      color: c.surfaceDefault,
      borderRadius: CustomerRadius.mdAll,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: CustomerRadius.mdAll,
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.s4),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 24,
                  backgroundColor: c.surfaceSky,
                  child: Text(
                    initial,
                    style: CustomerTypeTokens.title.copyWith(
                      color: c.brandDeepBlue,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: CustomerSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        displayName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.title.copyWith(
                          color: c.textPrimary,
                        ),
                      ),
                      if (subtitle.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(
                          subtitle,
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
                if (!isGuest)
                  Text(
                    'Ubah',
                    style: CustomerTypeTokens.caption.copyWith(
                      color: c.textLink,
                      fontWeight: FontWeight.w600,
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

class _AccountGroupCard extends StatelessWidget {
  const _AccountGroupCard({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Container(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
              CustomerSpace.s4,
              CustomerSpace.s3,
              CustomerSpace.s4,
              CustomerSpace.s1,
            ),
            child: Text(
              title,
              style: CustomerTypeTokens.caption.copyWith(
                color: c.textMuted,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          ...children,
        ],
      ),
    );
  }
}

class _AccountMenuItemTile extends StatelessWidget {
  const _AccountMenuItemTile({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.trailingBadge,
    this.isLast = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final String? trailingBadge;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Column(
      children: [
        InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: CustomerSizes.touchMin,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: CustomerSpace.s4,
                vertical: CustomerSpace.s3,
              ),
              child: Row(
                children: [
                  Icon(icon, size: 20, color: c.textSecondary),
                  const SizedBox(width: CustomerSpace.s3),
                  Expanded(
                    child: Text(
                      label,
                      style: CustomerTypeTokens.bodyMedium.copyWith(
                        color: c.textPrimary,
                      ),
                    ),
                  ),
                  if (trailingBadge != null) ...[
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: c.surfaceSky,
                        borderRadius: CustomerRadius.fullAll,
                      ),
                      child: Text(
                        trailingBadge!,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.brandDeepBlue,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(width: CustomerSpace.s2),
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
        ),
        if (!isLast)
          Divider(
            height: 1,
            indent: CustomerSpace.s4 + 20 + CustomerSpace.s3,
            color: c.lineSubtle,
          ),
      ],
    );
  }
}
