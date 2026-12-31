import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';

/// Customer footer trust, KBLI 2026 compliance, and legal policy card (`CUST-27`).
class CustomerFooterTrustCard extends StatelessWidget {
  const CustomerFooterTrustCard({super.key});

  static const List<({IconData icon, String title, String subtitle})>
  _trustItems = [
    (
      icon: PhosphorIconsFill.clock,
      title: 'Garansi 30–90 Hari',
      subtitle:
          'Jaminan purna jual transparan dengan klaim digital langsung dari aplikasi.',
    ),
    (
      icon: PhosphorIconsFill.sealCheck,
      title: 'Teknisi & Toko Terverifikasi',
      subtitle:
          'Verifikasi identitas resmi, keahlian teknis, dan standar layanan.',
    ),
  ];

  void _openPolicySheet(
    BuildContext context, {
    required String title,
    required String subtitle,
    required List<String> points,
  }) {
    ServioBottomSheet.show<void>(
      context,
      title: title,
      subtitle: subtitle,
      stickyFooter: ServioButton.primary(
        label: 'Tutup',
        onPressed: () => Navigator.of(context).pop(),
      ),
      child: _LegalPolicySheetBody(points: points),
    );
  }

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
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: colors.skyLight,
                  borderRadius: AppRadius.inputAll,
                  border: Border.all(color: colors.border),
                ),
                alignment: Alignment.center,
                child: Icon(
                  PhosphorIconsFill.shieldStar,
                  size: 20,
                  color: colors.primaryBright,
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Jaminan Kepercayaan SERVIO',
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                    Text(
                      'Jasa, produk, dan perlindungan transaksi',
                      style: textTheme.microLabel.copyWith(
                        color: colors.secondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          for (var i = 0; i < _trustItems.length; i++) ...[
            _TrustHighlightRow(
              icon: _trustItems[i].icon,
              title: _trustItems[i].title,
              subtitle: _trustItems[i].subtitle,
            ),
            if (i < _trustItems.length - 1)
              const SizedBox(height: AppSpacing.sm),
          ],
          Divider(height: AppSpacing.xl, color: colors.border),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Icon(
                  PhosphorIconsBold.lockKey,
                  size: 15,
                  color: colors.primaryBright,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  'Terdaftar resmi PT Servio Teknologi Indonesia · KBLI 2026\nHotline Resmi: 1500-789 · support@servio.id',
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            children: [
              _PolicyLinkChip(
                label: 'Syarat & Ketentuan',
                onTap: () => _openPolicySheet(
                  context,
                  title: 'Syarat & Ketentuan',
                  subtitle: 'PT Servio Teknologi Indonesia · KBLI 2026',
                  points: const [
                    'Seluruh transaksi jasa dan produk diproses melalui sistem pembayaran resmi SERVIO sesuai ketentuan yang berlaku.',
                    'Biaya awal atau survei diperhitungkan sesuai ketentuan yang ditampilkan sebelum pemesanan apabila pelanggan menyetujui penawaran biaya mitra.',
                    'Setiap pesanan yang memenuhi syarat berhak mengajukan klaim garansi digital sesuai masa berlaku pada sertifikat transaksi.',
                  ],
                ),
              ),
              _PolicyLinkChip(
                label: 'Kebijakan Privasi',
                onTap: () => _openPolicySheet(
                  context,
                  title: 'Kebijakan Privasi Data',
                  subtitle: 'Perlindungan identitas dan alamat pelanggan',
                  points: const [
                    'Data identitas, nomor telepon, dan alamat pelanggan hanya digunakan untuk verifikasi akun, pengiriman produk, serta penugasan teknisi.',
                    'NIK 16 digit disimpan secara aman untuk menjaga keamanan klaim garansi dan pencairan pengembalian dana.',
                    'Pelanggan dapat mengelola perangkat yang sedang masuk melalui menu Keamanan Akun.',
                  ],
                ),
              ),
              _PolicyLinkChip(
                label: 'Kebijakan Pengembalian',
                onTap: () => _openPolicySheet(
                  context,
                  title: 'Kebijakan Pengembalian Dana & Barang',
                  subtitle: 'Pengembalian barang dan saldo S-Pay',
                  points: const [
                    'Pengajuan pengembalian barang mengikuti batas waktu dan syarat pada pesanan melalui halaman Cek Kelayakan Pengembalian.',
                    'Untuk barang rusak saat diterima atau kurang, lampirkan kemasan asli dan video pembukaan paket agar pemeriksaan berjalan lancar.',
                    'Dana pengembalian yang disetujui masuk ke S-Pay (khusus pengembalian dana) dan hanya dapat dicairkan ke rekening bank terdaftar — tidak dapat diisi ulang atau dipakai membayar pesanan.',
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TrustHighlightRow extends StatelessWidget {
  const _TrustHighlightRow({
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

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 32,
          height: 32,
          decoration: BoxDecoration(
            color: colors.surfaceSoft,
            borderRadius: AppRadius.xsAll,
            border: Border.all(color: colors.border),
          ),
          alignment: Alignment.center,
          child: Icon(icon, size: 17, color: colors.primaryBright),
        ),
        const SizedBox(width: AppSpacing.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: textTheme.bodySecondary.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                subtitle,
                style: textTheme.caption.copyWith(color: colors.textSecondary),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _PolicyLinkChip extends StatelessWidget {
  const _PolicyLinkChip({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 42),
      child: Material(
        type: MaterialType.transparency,
        borderRadius: AppRadius.inputAll,
        child: Ink(
          decoration: BoxDecoration(
            color: colors.skyLight,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.border),
          ),
          child: InkWell(
            onTap: onTap,
            borderRadius: AppRadius.inputAll,
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: AppSpacing.sm,
              ),
              child: Center(
                widthFactor: 1.0,
                heightFactor: 1.0,
                child: Text(
                  label,
                  style: textTheme.caption.copyWith(
                    color: colors.primaryInk,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LegalPolicySheetBody extends StatelessWidget {
  const _LegalPolicySheetBody({required this.points});

  final List<String> points;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < points.length; i++) ...[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Icon(
                  PhosphorIconsFill.checkCircle,
                  size: 16,
                  color: colors.success,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  points[i],
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                  ),
                ),
              ),
            ],
          ),
          if (i < points.length - 1) const SizedBox(height: AppSpacing.md),
        ],
      ],
    );
  }
}
