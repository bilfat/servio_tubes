import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../../shared/widgets/theme_switcher_tile.dart';

/// Dedicated Customer Settings screen (`/settings`) hosting 3-mode Theme Switcher,
/// KYC, Security, & Logout.
class CustomerSettingsScreen extends StatelessWidget {
  const CustomerSettingsScreen({
    super.key,
    required this.session,
    required this.themeController,
    required this.onLogout,
    this.onNavigateRoute,
  });

  final AppSessionController session;
  final ThemeController themeController;
  final VoidCallback onLogout;
  final ValueChanged<String>? onNavigateRoute;

  void _navigate(BuildContext context, String route) {
    if (onNavigateRoute != null) {
      onNavigateRoute!(route);
      return;
    }
    Navigator.of(context).pushNamed(route);
  }

  @override
  Widget build(BuildContext context) {
    return FocusedPageScaffold(
      title: 'Pengaturan',
      subtitle: 'Akun, tampilan, & keamanan',
      body: ListenableBuilder(
        listenable: Listenable.merge([session, themeController]),
        builder: (context, _) {
          final colors = context.servioColors;
          final user = session.currentUser;
          final isGuest = session.isGuest;
          final hasNik = user?.nik != null && user!.nik!.trim().isNotEmpty;

          return ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.md,
              AppSpacing.lg,
              AppSpacing.xxl,
            ),
            children: [
              _SettingsSectionCard(
                title: 'Akun & Verifikasi',
                rows: [
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.userCircle,
                    iconColor: colors.primaryInk,
                    iconBackground: colors.sky,
                    title: 'Ubah Profil',
                    subtitle: 'Nama tampilan, foto profil, bio & kontak',
                    onTap: () => _navigate(context, RouteNames.customerProfile),
                  ),
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.identificationCard,
                    iconColor: hasNik ? colors.successInk : colors.warningInk,
                    iconBackground: hasNik
                        ? colors.successSubtle
                        : colors.warningSubtle,
                    title: 'Verifikasi Identitas',
                    subtitle: hasNik
                        ? 'Identitas sudah terverifikasi'
                        : 'Hanya diperlukan pada pengajuan klaim tertentu',
                    onTap: () => _navigate(context, RouteNames.customerProfile),
                  ),
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.mapPin,
                    iconColor: colors.infoInk,
                    iconBackground: colors.infoSubtle,
                    title: 'Buku Alamat',
                    subtitle: 'Kelola alamat servis & titik pengiriman',
                    onTap: () =>
                        _navigate(context, RouteNames.profileAddresses),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              ThemeSwitcherTile(controller: themeController),
              const SizedBox(height: AppSpacing.md),
              _SettingsSectionCard(
                title: 'Preferensi & Keamanan',
                rows: [
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.bell,
                    iconColor: colors.secondaryInk,
                    iconBackground: colors.secondarySubtle,
                    title: 'Notifikasi & Info',
                    subtitle: 'Info pesanan, garansi, dan pengembalian dana',
                    onTap: () => _navigate(context, RouteNames.notifications),
                  ),
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.lockKey,
                    iconColor: colors.primaryInk,
                    iconBackground: colors.sky,
                    title: 'Keamanan Akun',
                    subtitle: 'Ubah kata sandi dan kelola perangkat aktif',
                    onTap: () => _navigate(context, RouteNames.security),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              _SettingsSectionCard(
                title: 'Pembayaran & Bantuan',
                rows: [
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.wallet,
                    iconColor: colors.infoInk,
                    iconBackground: colors.infoSubtle,
                    title: 'S-Pay — Saldo Pengembalian Dana',
                    subtitle: 'Rekening bank dan riwayat pencairan saldo',
                    onTap: () => _navigate(context, RouteNames.spay),
                  ),
                  _SettingsNavRow(
                    icon: PhosphorIconsRegular.lifebuoy,
                    iconColor: colors.warningInk,
                    iconBackground: colors.warningSubtle,
                    title: 'Pusat Bantuan',
                    subtitle: 'Pertanyaan umum, panduan, dan hubungi tim SERVIO',
                    onTap: () => _navigate(context, RouteNames.support),
                  ),
                ],
              ),
              if (!isGuest) ...[
                const SizedBox(height: AppSpacing.lg),
                GlassContainer(
                  tier: GlassTier.solid,
                  borderRadius: AppRadius.cardAll,
                  child: Material(
                    color: Colors.transparent,
                    borderRadius: AppRadius.cardAll,
                    child: InkWell(
                      key: const Key('settings_logout_btn'),
                      onTap: onLogout,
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
                                style: context.servioText.bodyPrimary.copyWith(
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
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _SettingsSectionCard extends StatelessWidget {
  const _SettingsSectionCard({required this.title, required this.rows});

  final String title;
  final List<Widget> rows;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.sm,
              AppSpacing.lg,
              AppSpacing.xs,
            ),
            child: Text(
              title,
              style: textTheme.h3.copyWith(color: colors.textPrimary),
            ),
          ),
          for (var i = 0; i < rows.length; i++) ...[
            rows[i],
            if (i < rows.length - 1)
              Padding(
                padding: const EdgeInsets.only(left: 68),
                child: Divider(
                  height: 1,
                  color: colors.border.withValues(alpha: 0.65),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _SettingsNavRow extends StatelessWidget {
  const _SettingsNavRow({
    required this.icon,
    required this.iconColor,
    required this.iconBackground,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final Color iconColor;
  final Color iconBackground;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.lg,
          vertical: AppSpacing.md,
        ),
        child: Row(
          children: [
            ServioIconWell.tinted(
              icon: icon,
              tint: iconBackground,
              ink: iconColor,
              size: 38,
              iconSize: 20,
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: textTheme.bodyPrimary.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: textTheme.caption.copyWith(color: colors.textSecondary),
                  ),
                ],
              ),
            ),
            const SizedBox(width: AppSpacing.sm),
            Icon(
              PhosphorIconsRegular.caretRight,
              size: 16,
              color: colors.textMuted,
            ),
          ],
        ),
      ),
    );
  }
}
