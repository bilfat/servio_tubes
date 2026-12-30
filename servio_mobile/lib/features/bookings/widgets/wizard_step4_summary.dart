import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../features/service_orders/models/service_order_enums.dart';
import '../models/booking_wizard_state.dart';
import 'wizard_step4_cards.dart';

/// Step 4 of Booking Wizard: Cost breakdown, conditional survey payment selector, & terms consent (`CUST-11`).
class WizardStep4Summary extends StatelessWidget {
  const WizardStep4Summary({
    super.key,
    required this.state,
    required this.onPaymentMethodSelected,
    required this.onTermsChanged,
  });

  final BookingWizardState state;
  final ValueChanged<ServicePaymentMethod> onPaymentMethodSelected;
  final ValueChanged<bool> onTermsChanged;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final service = state.selectedService;
    final requiresSurveyPayment = state.diagnosisFee > 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        WizardOrderRecapCard(
          serviceTitle: service?.title ?? 'Layanan Servio',
          providerName: service?.providerName ?? 'Mitra Servio',
          brand: state.brand.trim(),
          address: '${state.street.trim()}, ${state.cityLabel}',
          schedule: '${state.scheduledDateLabel} • ${state.scheduledTimeLabel}',
        ),
        const SizedBox(height: AppSpacing.md),
        WizardCostBreakdownCard(
          diagnosisFee: state.diagnosisFee,
          platformFee: state.platformFee,
          totalFee: state.totalFee,
        ),
        if (requiresSurveyPayment) ...[
          const SizedBox(height: AppSpacing.md),
          Container(
            key: const ValueKey('wizard_doku_hosted_info'),
            padding: AppSpacing.cardPadding,
            decoration: BoxDecoration(
              color: colors.surfaceSoft,
              borderRadius: AppRadius.cardAll,
              border: Border.all(color: colors.border),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  PhosphorIconsFill.shieldCheck,
                  size: 18,
                  color: colors.primaryBright,
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: Text(
                    'Metode pembayaran biaya survei dipilih langsung di halaman resmi DOKU Checkout setelah booking dibuat. Biaya survei memotong total perbaikan jika Anda menyetujui diagnosa.',
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ] else ...[
          const SizedBox(height: AppSpacing.md),
          Container(
            padding: AppSpacing.cardPadding,
            decoration: BoxDecoration(
              color: colors.successSubtle,
              borderRadius: AppRadius.cardAll,
              border: Border.all(color: colors.success),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  PhosphorIconsFill.checkCircle,
                  size: 18,
                  color: colors.success,
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: Text(
                    'Layanan ini bebas biaya survei (Rp 0). Pembayaran hanya dilakukan setelah diagnosa & harga pengerjaan Anda setujui.',
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.textPrimary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: AppSpacing.md),
        Container(
          decoration: BoxDecoration(
            color: colors.surfaceCard,
            borderRadius: AppRadius.cardAll,
            border: Border.all(
              color: state.termsAccepted ? colors.border : colors.error,
            ),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: InkWell(
              key: const ValueKey('wizard_terms_checkbox'),
              onTap: () => onTermsChanged(!state.termsAccepted),
              borderRadius: AppRadius.cardAll,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.sm,
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Checkbox(
                      value: state.termsAccepted,
                      onChanged: (val) => onTermsChanged(val ?? false),
                    ),
                    Expanded(
                      child: Text(
                        'Saya menyetujui Syarat & Ketentuan layanan Servio serta standar SOP teknisi.',
                        style: textTheme.bodySecondary.copyWith(
                          color: colors.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Text(
          'Jaminan & Kebijakan Layanan Servio',
          style: textTheme.h3.copyWith(color: colors.textPrimary),
        ),
        const SizedBox(height: AppSpacing.sm),
        const _PolicySlaGrid(),
      ],
    );
  }
}

class _PolicySlaGrid extends StatelessWidget {
  const _PolicySlaGrid();

  static const List<({IconData icon, String title, String subtitle})> _items = [
    (
      icon: PhosphorIconsFill.shieldCheck,
      title: 'Pembayaran Terproteksi',
      subtitle: 'Dana diteruskan setelah Anda mengonfirmasi pekerjaan selesai sesuai SOP.',
    ),
    (
      icon: PhosphorIconsFill.certificate,
      title: 'Garansi Pengerjaan Resmi',
      subtitle: 'Perlindungan garansi perbaikan berlaku langsung setelah penyelesaian.',
    ),
    (
      icon: PhosphorIconsFill.receipt,
      title: 'Transparansi Kuotasi & Survei',
      subtitle: 'Bebas tolak diagnosa jika harga tidak cocok sebelum pengerjaan dimulai.',
    ),
    (
      icon: PhosphorIconsFill.userCheck,
      title: 'Teknisi Terverifikasi',
      subtitle: 'Identitas mitra & pekerja teraudit lengkap dengan pelacakan langsung.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      children: _items
          .map(
            (item) => Container(
              margin: const EdgeInsets.only(bottom: AppSpacing.xs),
              padding: AppSpacing.cardPadding,
              decoration: BoxDecoration(
                color: colors.ivoryLight,
                borderRadius: AppRadius.cardAll,
                border: Border.all(color: colors.border),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(item.icon, size: 18, color: colors.primaryBright),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.title,
                          style: textTheme.bodySecondary.copyWith(
                            color: colors.textPrimary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          item.subtitle,
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          )
          .toList(growable: false),
    );
  }
}
