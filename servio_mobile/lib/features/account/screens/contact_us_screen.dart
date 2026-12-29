import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../controllers/account_hub_controller.dart';

/// Quick contacts & official SERVIO support channels (`/contact`, `CUST-27`).
class ContactUsScreen extends StatelessWidget {
  const ContactUsScreen({super.key, this.controller});

  final AccountHubController? controller;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return FocusedPageScaffold(
      title: 'Hubungi Kami',
      subtitle: 'Hubungi kanal dukungan resmi SERVIO',
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.lg,
          AppSpacing.md,
          AppSpacing.lg,
          AppSpacing.xxl,
        ),
        children: [
          GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Kanal Bantuan Resmi',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Pilih saluran komunikasi resmi SERVIO untuk bantuan pesanan, garansi, atau kendala akun.',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [
                    ServioButton.primary(
                      key: const ValueKey('contact_channel_livechat_btn'),
                      label: 'Live Chat',
                      icon: PhosphorIconsRegular.chatCircleDots,
                      isExpanded: false,
                      onPressed: () =>
                          Navigator.of(context).pushNamed(RouteNames.chat),
                    ),
                    ServioButton.outline(
                      key: const ValueKey('contact_channel_wa_btn'),
                      label: 'WhatsApp Official',
                      icon: PhosphorIconsRegular.whatsappLogo,
                      isExpanded: false,
                      onPressed: () {
                        Clipboard.setData(
                          const ClipboardData(text: '+628111500789'),
                        );
                        FloatingToast.show(
                          context,
                          message:
                              'Nomor WhatsApp Support +62 811-1500-789 disalin ke clipboard.',
                          type: ToastType.success,
                        );
                      },
                    ),
                    ServioButton.outline(
                      key: const ValueKey('contact_channel_call_btn'),
                      label: 'Call Center 1500-789',
                      icon: PhosphorIconsRegular.phone,
                      isExpanded: false,
                      onPressed: () => showDialog<void>(
                        context: context,
                        builder: (dialogCtx) => AlertDialog(
                          title: const Text('Call Center 1500-789'),
                          content: const Text(
                            'Hubungi hotline pelanggan SERVIO 1500-789 setiap Senin-Sabtu 08:00-20:00 WIB.',
                          ),
                          actions: [
                            TextButton(
                              onPressed: () => Navigator.of(dialogCtx).pop(),
                              child: const Text('Tutup'),
                            ),
                          ],
                        ),
                      ),
                    ),
                    ServioButton.outline(
                      key: const ValueKey('contact_channel_email_btn'),
                      label: 'support@servio.id',
                      icon: PhosphorIconsRegular.envelope,
                      isExpanded: false,
                      onPressed: () {
                        Clipboard.setData(
                          const ClipboardData(text: 'support@servio.id'),
                        );
                        FloatingToast.show(
                          context,
                          message: 'Email support@servio.id disalin ke clipboard.',
                          type: ToastType.success,
                        );
                      },
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          GlassContainer(
            key: const ValueKey('contact_sla_office_card'),
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Jam Operasional & Kantor Pusat',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Kantor Pusat Operasional: Gedung Servio Tower Lt. 8, Kemang Selatan, Jakarta Selatan (Senin–Sabtu, 08:00–20:00 WIB).',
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
