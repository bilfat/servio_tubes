import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../controllers/account_hub_controller.dart';
import '../widgets/customer_account_hub_sections.dart';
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
            CustomerProfileNavyHeader(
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
                    NikVerificationNudgeBanner(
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
                            RouteNames.customerOrdersWith(
                              domain: 'product',
                              locked: true,
                            ),
                          ),
                      onServiceOrdersTap:
                          onServiceOrdersTap ??
                          () => _push(
                            context,
                            RouteNames.customerOrdersWith(
                              domain: 'service',
                              locked: true,
                            ),
                          ),
                      onWarrantyTap: () => _push(context, RouteNames.warranties),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    WarrantyShortcutCard(
                      onServiceWarrantyTap: () => _push(
                        context,
                        RouteNames.warrantiesWith(
                          domain: 'service',
                          locked: true,
                        ),
                      ),
                      onProductWarrantyTap: () => _push(
                        context,
                        RouteNames.warrantiesWith(
                          domain: 'product',
                          locked: true,
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    GlassContainer(
                      tier: GlassTier.solid,
                      borderRadius: AppRadius.cardAll,
                      child: ClipRRect(
                        borderRadius: AppRadius.cardAll,
                        child: AccountMenuRow(
                          key: const Key('profile_reviews_tile'),
                          icon: PhosphorIconsFill.star,
                          domainKey: 'maintenance',
                          title: 'Penilaian Saya',
                          subtitle: reviewCount > 0
                              ? '$reviewCount pesanan menunggu dinilai'
                              : 'Lihat ulasan & balasan mitra',
                          badgeCount: reviewCount,
                          onTap: () => _push(context, RouteNames.reviews),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                  ],
                  if (!isGuest) ...[
                    GlassContainer(
                      tier: GlassTier.solid,
                      borderRadius: AppRadius.cardAll,
                      child: ClipRRect(
                        borderRadius: AppRadius.cardAll,
                        child: AccountMenuRow(
                          key: const Key('profile_notifications_tile'),
                          icon: PhosphorIconsFill.bell,
                          domainKey: 'automotive',
                          title: 'Notifikasi & Info Terkini',
                          subtitle: 'Update pesanan & promo',
                          badgeCount: unreadNotifCount,
                          onTap: () => _push(context, RouteNames.notifications),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AccountMenuGridCard(
                      key: const Key('profile_wallet_protection_grid'),
                      label: 'Dompet & Perlindungan',
                      items: [
                        AccountMenuItem(
                          icon: PhosphorIconsFill.wallet,
                          domainKey: 'ac',
                          title: 'S-Pay Refund',
                          subtitle: 'Saldo refund & cairkan bank',
                          onTap: () => _push(context, RouteNames.spay),
                        ),
                        AccountMenuItem(
                          icon: PhosphorIconsFill.shieldCheck,
                          domainKey: 'cleaning',
                          title: 'Pusat Garansi & Komplain',
                          subtitle: 'Klaim & pengembalian',
                          badgeCount: warrantyCount,
                          onTap: () => _push(context, RouteNames.warranties),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AccountMenuGridCard(
                      key: const Key('profile_activity_settings_grid'),
                      label: 'Aktivitas & Pengaturan Akun',
                      items: [
                        AccountMenuItem(
                          icon: PhosphorIconsFill.bookBookmark,
                          domainKey: 'ac',
                          title: 'Buku Logbook Servis',
                          subtitle: 'Riwayat perbaikan & ekspor',
                          onTap: () => _push(context, RouteNames.history),
                        ),
                        AccountMenuItem(
                          icon: PhosphorIconsFill.heart,
                          domainKey: 'automotive',
                          title: 'Favorit',
                          subtitle: 'Layanan & produk simpanan',
                          onTap: () => _push(context, RouteNames.favorites),
                        ),
                        AccountMenuItem(
                          icon: PhosphorIconsFill.sparkle,
                          domainKey: 'maintenance',
                          title: 'Rekomendasi Cerdas',
                          subtitle: 'Saran perawatan hemat',
                          onTap: () =>
                              _push(context, RouteNames.recommendations),
                        ),
                        AccountMenuItem(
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
                  AccountMenuGridCard(
                    key: const Key('profile_help_guide_grid'),
                    label: 'Panduan SERVIO',
                    items: [
                      AccountMenuItem(
                        icon: PhosphorIconsFill.compass,
                        domainKey: 'home',
                        title: 'Cara Kerja & SOP',
                        subtitle: '4 langkah perlindungan Servio',
                        onTap: () => _push(context, RouteNames.howItWorks),
                      ),
                      AccountMenuItem(
                        icon: PhosphorIconsFill.question,
                        domainKey: 'maintenance',
                        title: 'FAQ & Perlindungan',
                        subtitle: 'Garansi & sparepart',
                        onTap: () => _push(context, RouteNames.faq),
                      ),
                    ],
                  ),
                  if (!isGuest) ...[
                    const SizedBox(height: AppSpacing.md),
                    AccountLogoutCardButton(onTap: onLogout),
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
