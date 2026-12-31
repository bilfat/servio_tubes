import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../service_orders/models/service_order_models.dart';
import 'worker_photo_gallery_field.dart';

/// Simplified completion proof payload: after photo(s), summary, and optional notes.
class WorkerFinishWorkPayload {
  const WorkerFinishWorkPayload({
    required this.afterPhotos,
    required this.workSummary,
    this.notes = '',
  });

  final List<String> afterPhotos;
  final String workSummary;
  final String notes;
}

/// Modal collecting simplified completion proof (After photo, summary, optional notes).
class WorkerFinishWorkSheet {
  const WorkerFinishWorkSheet._();

  static Future<WorkerFinishWorkPayload?> show(
    BuildContext context, {
    required ServiceOrderModel order,
    Future<String?> Function(List<int> bytes, String fileName, String purpose)?
    onUploadPhoto,
  }) {
    return ServioBottomSheet.show<WorkerFinishWorkPayload>(
      context,
      title: 'Selesaikan Pengerjaan Fisik',
      subtitle: '${order.orderNumber} • ${order.serviceTitle}',
      child: _FinishWorkFormBody(order: order, onUploadPhoto: onUploadPhoto),
    );
  }
}

class _FinishWorkFormBody extends StatefulWidget {
  const _FinishWorkFormBody({required this.order, this.onUploadPhoto});

  final ServiceOrderModel order;
  final Future<String?> Function(
    List<int> bytes,
    String fileName,
    String purpose,
  )?
  onUploadPhoto;

  @override
  State<_FinishWorkFormBody> createState() => _FinishWorkFormBodyState();
}

class _FinishWorkFormBodyState extends State<_FinishWorkFormBody> {
  static const _afterPresets = <String>[];

  final TextEditingController _summaryController = TextEditingController();
  final TextEditingController _notesController = TextEditingController();
  final List<String> _selectedAfter = <String>[];

  @override
  void dispose() {
    _summaryController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  void _togglePhoto(List<String> target, String photo) {
    setState(() {
      if (target.contains(photo)) {
        target.remove(photo);
      } else {
        target.add(photo);
      }
    });
  }

  void _submit() {
    if (_selectedAfter.isEmpty) {
      FloatingToast.show(
        context,
        message: 'Wajib unggah minimal 1 foto sesudah pengerjaan.',
        type: ToastType.error,
      );
      return;
    }
    if (_summaryController.text.trim().length < 3) {
      FloatingToast.show(
        context,
        message: 'Ringkasan pengerjaan wajib diisi (min. 3 karakter).',
        type: ToastType.error,
      );
      return;
    }

    Navigator.of(context).pop(
      WorkerFinishWorkPayload(
        afterPhotos: List<String>.unmodifiable(_selectedAfter),
        workSummary: _summaryController.text.trim(),
        notes: _notesController.text.trim(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final labelStyle = textTheme.bodySecondary.copyWith(
      fontWeight: FontWeight.w700,
      color: colors.textPrimary,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        WorkerPhotoGalleryField(
          title: 'Foto sesudah pengerjaan *',
          photos: _selectedAfter,
          kind: ServioPhotoArtKind.after,
          presetOptions: _afterPresets,
          addPrefix: 'after_hasil_',
          addButtonKey: const Key('finish_add_after_photo_button'),
          addButtonLabel: 'Tambah Foto',
          onUploadBytes: widget.onUploadPhoto == null
              ? null
              : (bytes, name) => widget.onUploadPhoto!(bytes, name, 'AFTER'),
          onAddPhoto: (name) => setState(() => _selectedAfter.add(name)),
          onRemoveAt: (idx) => setState(() => _selectedAfter.removeAt(idx)),
          onTogglePreset: (preset) => _togglePhoto(_selectedAfter, preset),
        ),
        const SizedBox(height: AppSpacing.md),
        Text('Ringkasan Pengerjaan *', style: labelStyle),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_finish_summary_field'),
          controller: _summaryController,
          hint: 'Contoh: Perbaikan selesai dilakukan dan unit berfungsi normal...',
          maxLines: 3,
        ),
        const SizedBox(height: AppSpacing.md),
        Text('Catatan Tambahan (Opsional)', style: labelStyle),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_finish_notes_field'),
          controller: _notesController,
          hint: 'Info tambahan untuk pelanggan...',
          maxLines: 2,
        ),
        const SizedBox(height: AppSpacing.lg),
        ServioButton.workerHighContrast(
          label: 'Kirim Bukti Selesai Pengerjaan',
          icon: PhosphorIconsRegular.checkCircle,
          onPressed: _submit,
        ),
      ],
    );
  }
}
