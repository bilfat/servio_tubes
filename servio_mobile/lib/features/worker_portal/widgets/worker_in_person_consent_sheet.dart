import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../service_orders/models/service_order_models.dart';

/// Result returned from [WorkerInPersonConsentSheet.show].
typedef WorkerInPersonConsentResult = ({String decision, String notes});

/// In-person customer consent sheet shown at `WAITING_CUSTOMER_CONSENT` stage.
class WorkerInPersonConsentSheet {
  const WorkerInPersonConsentSheet._();

  static Future<WorkerInPersonConsentResult?> show(
    BuildContext context, {
    required ServiceOrderModel order,
  }) {
    return ServioBottomSheet.show<WorkerInPersonConsentResult>(
      context,
      title: 'Catat persetujuan pelanggan',
      subtitle: '${order.orderNumber} • ${order.serviceTitle}',
      child: _InPersonConsentBody(order: order),
    );
  }
}

class _InPersonConsentBody extends StatefulWidget {
  const _InPersonConsentBody({required this.order});

  final ServiceOrderModel order;

  @override
  State<_InPersonConsentBody> createState() => _InPersonConsentBodyState();
}

class _InPersonConsentBodyState extends State<_InPersonConsentBody> {
  final TextEditingController _notesController = TextEditingController();
  bool _confirmedByCustomer = false;

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  void _confirm() {
    if (!_confirmedByCustomer) {
      FloatingToast.show(
        context,
        message: 'Centang konfirmasi pernyataan pelanggan dulu.',
        type: ToastType.error,
      );
      return;
    }
    Navigator.of(context).pop((
      decision: 'APPROVED',
      notes: _notesController.text.trim(),
    ));
  }

  void _reject() {
    if (!_confirmedByCustomer) {
      FloatingToast.show(
        context,
        message: 'Centang konfirmasi kehadiran & pernyataan pelanggan dulu.',
        type: ToastType.error,
      );
      return;
    }
    final notes = _notesController.text.trim();
    if (notes.length < 5) {
      FloatingToast.show(
        context,
        message: 'Tulis alasan penolakan pelanggan minimal 5 karakter.',
        type: ToastType.error,
      );
      return;
    }
    Navigator.of(context).pop((
      decision: 'REJECTED',
      notes: notes,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final total = widget.order.diagnosis?.totalAmount ?? 0;
    final customerName =
        (widget.order.customerName?.trim().isNotEmpty ?? false)
        ? widget.order.customerName!.trim()
        : 'Pelanggan';
    final customerPhone = widget.order.customerPhone ?? '-';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(AppSpacing.sm),
          decoration: BoxDecoration(
            color: colors.warningSubtle,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.warning),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Tunjukkan layar rincian estimasi berikut kepada pelanggan:',
                style: textTheme.bodySecondary.copyWith(
                  fontWeight: FontWeight.w600,
                  color: colors.textPrimary,
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Pelanggan: $customerName ($customerPhone)',
                style: textTheme.caption.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Total Estimasi: ${CurrencyFormatter.formatIdr(total)}',
                style: textTheme.h3.copyWith(color: colors.primaryBright),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.sm),
        Container(
          padding: const EdgeInsets.all(AppSpacing.sm),
          decoration: BoxDecoration(
            color: colors.surfaceSoft,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.border),
          ),
          child: Text(
            'Pernyataan Persetujuan: "$customerName ($customerPhone) menyetujui tindakan perbaikan dan rincian biaya pengerjaan sebesar ${CurrencyFormatter.formatIdr(total)} untuk dilanjutkan di lokasi."',
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
        ),
        const SizedBox(height: AppSpacing.sm),
        CheckboxListTile(
          value: _confirmedByCustomer,
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(
            'Pelanggan ($customerName) telah menyetujui biaya dan memberi izin pengerjaan sekarang',
            style: textTheme.bodySecondary,
          ),
          onChanged: (v) => setState(() => _confirmedByCustomer = v ?? false),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Catatan Persetujuan (Opsional)',
          style: textTheme.bodySecondary.copyWith(
            fontWeight: FontWeight.w700,
            color: colors.textPrimary,
          ),
        ),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_consent_notes_field'),
          controller: _notesController,
          hint: 'Contoh: Pelanggan menyetujui penggantian komponen di lokasi...',
          maxLines: 2,
        ),
        const SizedBox(height: AppSpacing.md),
        ServioButton.workerHighContrast(
          label: 'Catat & Mulai Pengerjaan',
          icon: PhosphorIconsRegular.checkCircle,
          onPressed: _confirm,
        ),
        const SizedBox(height: AppSpacing.xs),
        ServioButton.outline(
          label: 'Catat Penolakan Pelanggan di Lokasi',
          icon: PhosphorIconsRegular.xCircle,
          onPressed: _reject,
        ),
      ],
    );
  }
}
