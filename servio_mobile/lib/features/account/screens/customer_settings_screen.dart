import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/theme_switcher_tile.dart';

/// Dedicated Customer Settings screen (`L37`, `/settings`) hosting appearance,
/// account shortcuts (when signed in), help, policies, and logout.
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
      body: ListenableBuilder(
        listenable: Listenable.merge([session, themeController]),
        builder: (context, _) {
          final c = context.customerColors;
          final user = session.currentUser;
          final isGuest = session.isGuest;
          final hasNik = user?.nik != null && user!.nik!.trim().isNotEmpty;

          return ColoredBox(
            color: c.surfacePage,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                CustomerSpace.formMargin,
                CustomerSpace.s4,
                CustomerSpace.formMargin,
                CustomerSpace.s8,
              ),
              children: [
                if (!isGuest) ...[
                  _SettingsSectionCard(
                    title: 'Akun & identitas',
                    rows: [
                      _SettingsNavRow(
                        icon: PhosphorIconsRegular.userCircle,
                        title: 'Ubah profil',
                        subtitle: 'Nama, foto profil, dan kontak',
                        onTap: () =>
                            _navigate(context, RouteNames.customerProfile),
                      ),
                      _SettingsNavRow(
                        icon: PhosphorIconsRegular.identificationCard,
                        title: 'Identitas akun',
                        subtitle: hasNik
                            ? 'Identitas sudah terverifikasi'
                            : 'Diperlukan hanya pada pengajuan tertentu',
                        onTap: () =>
                            _navigate(context, RouteNames.customerProfile),
                      ),
                      _SettingsNavRow(
                        icon: PhosphorIconsRegular.mapPin,
                        title: 'Alamat saya',
                        subtitle: 'Kelola alamat layanan dan pengiriman',
                        onTap: () =>
                            _navigate(context, RouteNames.profileAddresses),
                      ),
                    ],
                  ),
                  const SizedBox(height: CustomerSpace.s4),
                ],
                _SettingsSectionLabel(label: 'Tampilan'),
                const SizedBox(height: CustomerSpace.s2),
                ThemeSwitcherTile(controller: themeController),
                const SizedBox(height: CustomerSpace.s4),
                if (!isGuest) ...[
                  _SettingsSectionCard(
                    title: 'Preferensi & keamanan',
                    rows: [
                      _SettingsNavRow(
                        icon: PhosphorIconsRegular.bell,
                        title: 'Notifikasi',
                        subtitle: 'Info pesanan, garansi, dan pengembalian dana',
                        onTap: () =>
                            _navigate(context, RouteNames.notifications),
                      ),
                      _SettingsNavRow(
                        icon: PhosphorIconsRegular.lockKey,
                        title: 'Keamanan',
                        subtitle: 'Ubah kata sandi dan kelola perangkat aktif',
                        onTap: () => _navigate(context, RouteNames.security),
                      ),
                    ],
                  ),
                  const SizedBox(height: CustomerSpace.s4),
                ],
                _SettingsSectionCard(
                  title: isGuest ? 'Bantuan & kebijakan' : 'Dana & bantuan',
                  rows: [
                    if (!isGuest)
                      _SettingsNavRow(
                        icon: PhosphorIconsRegular.wallet,
                        title: 'S-Pay',
                        subtitle: 'Saldo pengembalian dana dan rekening bank',
                        onTap: () => _navigate(context, RouteNames.spay),
                      ),
                    _SettingsNavRow(
                      icon: PhosphorIconsRegular.lifebuoy,
                      title: 'Pusat bantuan',
                      subtitle: 'Pertanyaan umum, panduan, dan hubungi kami',
                      onTap: () => _navigate(context, RouteNames.support),
                    ),
                    _SettingsNavRow(
                      icon: PhosphorIconsRegular.fileText,
                      title: 'Cara kerja',
                      subtitle: 'Ringkasan layanan dan perlindungan SERVIO',
                      onTap: () => _navigate(context, RouteNames.howItWorks),
                    ),
                  ],
                ),
                const SizedBox(height: CustomerSpace.s5),
                if (isGuest) ...[
                  CustomerPrimaryButton(
                    label: 'Masuk',
                    onPressed: () => _navigate(
                      context,
                      RouteNames.authDestination(
                        RouteNames.login,
                        RouteNames.customerSettings,
                      ),
                    ),
                  ),
                  const SizedBox(height: CustomerSpace.s2),
                  CustomerSecondaryButton(
                    label: 'Buat akun',
                    onPressed: () => _navigate(
                      context,
                      RouteNames.authDestination(
                        RouteNames.register,
                        RouteNames.customerSettings,
                      ),
                    ),
                  ),
                ] else
                  Material(
                    color: c.surfaceDefault,
                    borderRadius: CustomerRadius.mdAll,
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: CustomerRadius.mdAll,
                        border: Border.all(color: c.lineSubtle),
                      ),
                      child: InkWell(
                        key: const Key('settings_logout_btn'),
                        onTap: onLogout,
                        borderRadius: CustomerRadius.mdAll,
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(
                            minHeight: CustomerSizes.primaryControlHeight,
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
                                  size: 20,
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
            ),
          );
        },
      ),
    );
  }
}

class _SettingsSectionLabel extends StatelessWidget {
  const _SettingsSectionLabel({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: CustomerSpace.s1),
      child: Text(
        label,
        style: CustomerTypeTokens.caption.copyWith(
          color: c.textSecondary,
          fontWeight: FontWeight.w600,
        ),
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
                color: c.textSecondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          for (var i = 0; i < rows.length; i++) ...[
            rows[i],
            if (i < rows.length - 1)
              Divider(
                height: 1,
                indent: CustomerSpace.s4 + 40 + CustomerSpace.s3,
                color: c.lineSubtle,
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
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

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
                  color: c.surfaceSky,
                  borderRadius: CustomerRadius.mdAll,
                ),
                child: Icon(
                  icon,
                  size: 20,
                  color: context.isCustomerDark ? c.textLink : c.brandDeepBlue,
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
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: CustomerTypeTokens.caption.copyWith(
                        color: c.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: CustomerSpace.s2),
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
