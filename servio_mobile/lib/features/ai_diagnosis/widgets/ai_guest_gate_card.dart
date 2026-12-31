import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';

/// Guest preview gate shown on `Tanya AI` when the user has not authenticated (`CUST-10`).
class AiGuestGateCard extends StatelessWidget {
  const AiGuestGateCard({
    super.key,
    required this.onLoginTap,
    required this.onRegisterTap,
    required this.onBackToHomeTap,
    required this.onExploreCatalogTap,
  });

  final VoidCallback onLoginTap;
  final VoidCallback onRegisterTap;
  final VoidCallback onBackToHomeTap;
  final VoidCallback onExploreCatalogTap;

  static const _benefits = <(IconData, String, String)>[
    (
      PhosphorIconsFill.camera,
      'Ceritakan dengan teks atau foto',
      'Kirim keterangan dan foto agar saran awal lebih sesuai kondisi di rumahmu.',
    ),
    (
      PhosphorIconsFill.shieldCheck,
      'Langkah aman sebelum teknisi datang',
      'Kenali kemungkinan penyebab masalah dan hal yang sebaiknya dihindari.',
    ),
    (
      PhosphorIconsFill.wrench,
      'Rekomendasi jasa dan produk',
      'Lihat pilihan layanan atau suku cadang terkait tanpa otomatis memesan.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.heroAll,
      padding: AppSpacing.heroPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: AppSpacing.xs,
            runSpacing: AppSpacing.xs,
            children: const [
              StatusBadge(
                label: 'Analisis AI',
                icon: PhosphorIconsFill.sparkle,
                tone: StatusBadgeTone.primary,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            'Ada masalah di rumahmu?',
            style: textTheme.h1.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            'Masuk atau daftar untuk menanyakan kendala lewat Analisis AI dan melihat rekomendasi jasa atau produk yang cocok.',
            style: textTheme.bodySecondary.copyWith(
              color: colors.textSecondary,
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          for (final item in _benefits) ...[
            _BenefitRow(
              icon: item.$1,
              title: item.$2,
              subtitle: item.$3,
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
          const SizedBox(height: AppSpacing.md),
          ServioButton.primary(
            label: 'Masuk / Daftar',
            icon: PhosphorIconsRegular.signIn,
            onPressed: onLoginTap,
          ),
          const SizedBox(height: AppSpacing.sm),
          ServioButton.outline(
            label: 'Daftar Akun Baru',
            icon: PhosphorIconsRegular.userPlus,
            onPressed: onRegisterTap,
          ),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            alignment: WrapAlignment.center,
            children: [
              TextButton.icon(
                onPressed: onBackToHomeTap,
                icon: const Icon(PhosphorIconsRegular.house, size: 18),
                label: const Text('Kembali ke Beranda'),
              ),
              TextButton.icon(
                onPressed: onExploreCatalogTap,
                icon: const Icon(PhosphorIconsRegular.compass, size: 18),
                label: const Text('Jelajahi Katalog'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _BenefitRow extends StatelessWidget {
  const _BenefitRow({
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: colors.surfaceSubtle,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: colors.skyLight,
              borderRadius: AppRadius.xsAll,
            ),
            alignment: Alignment.center,
            child: Icon(icon, size: 18, color: colors.primaryBright),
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
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  subtitle,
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
