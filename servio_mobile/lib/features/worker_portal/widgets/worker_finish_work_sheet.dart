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

/// Completion proof payload validated with mandatory Before & After photos.
class WorkerFinishWorkPayload {
  const WorkerFinishWorkPayload({
    required this.beforePhotos,
    required this.afterPhotos,
    required this.workSummary,
    required this.testResults,
    this.notes = '',
    this.voltage = '',
    this.currentAmpere = '',
    this.freonPsi = '',
    this.outputTemp = '',
    this.actualPartUsage = const <Map<String, dynamic>>[],
  });

  final List<String> beforePhotos;
  final List<String> afterPhotos;
  final String workSummary;
  final String testResults;
  final String notes;
  final String voltage;
  final String currentAmpere;
  final String freonPsi;
  final String outputTemp;
  final List<Map<String, dynamic>> actualPartUsage;
}

/// Modal collecting Before/After photos, work summary, and technical test results.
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
  static const _beforePresets = <String>[];
  static const _afterPresets = <String>[];

  final TextEditingController _summaryController = TextEditingController();
  final TextEditingController _testResultsController = TextEditingController();
  final TextEditingController _notesController = TextEditingController();
  final TextEditingController _voltageController = TextEditingController();
  final TextEditingController _ampereController = TextEditingController();
  final TextEditingController _freonController = TextEditingController();
  final TextEditingController _tempController = TextEditingController();
  final TextEditingController _usedPartsController = TextEditingController();
  late final List<String> _selectedBefore;
  final List<String> _selectedAfter = <String>[];

  @override
  void initState() {
    super.initState();
    final seeded =
        widget.order.diagnosis?.damagePhotoLabels ?? const <String>[];
    _selectedBefore = <String>[...seeded];
    final diagParts = widget.order.diagnosis?.spareparts ?? const [];
    if (diagParts.isNotEmpty) {
      _usedPartsController.text = diagParts
          .map((p) => '${p.name} x${p.quantity}')
          .join('\n');
    }
  }

  @override
  void dispose() {
    _summaryController.dispose();
    _testResultsController.dispose();
    _notesController.dispose();
    _voltageController.dispose();
    _ampereController.dispose();
    _freonController.dispose();
    _tempController.dispose();
    _usedPartsController.dispose();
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
    if (_selectedBefore.isEmpty || _selectedAfter.isEmpty) {
      FloatingToast.show(
        context,
        message: 'Wajib pilih minimal 1 Foto Before dan 1 Foto After.',
        type: ToastType.error,
      );
      return;
    }
    if (_summaryController.text.trim().isEmpty ||
        _testResultsController.text.trim().isEmpty) {
      FloatingToast.show(
        context,
        message: 'Ringkasan pengerjaan dan hasil uji fungsi wajib diisi.',
        type: ToastType.error,
      );
      return;
    }

    final usedPartLines = _usedPartsController.text
        .split('\n')
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty)
        .map((line) => <String, dynamic>{'name': line})
        .toList(growable: false);

    Navigator.of(context).pop(
      WorkerFinishWorkPayload(
        beforePhotos: List<String>.unmodifiable(_selectedBefore),
        afterPhotos: List<String>.unmodifiable(_selectedAfter),
        workSummary: _summaryController.text.trim(),
        testResults: _testResultsController.text.trim(),
        notes: _notesController.text.trim(),
        voltage: _voltageController.text.trim(),
        currentAmpere: _ampereController.text.trim(),
        freonPsi: _freonController.text.trim(),
        outputTemp: _tempController.text.trim(),
        actualPartUsage: usedPartLines,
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
          title: 'Foto sebelum pengerjaan *',
          photos: _selectedBefore,
          kind: ServioPhotoArtKind.before,
          presetOptions: _beforePresets,
          addPrefix: 'before_kondisi_',
          addButtonKey: const Key('finish_add_before_photo_button'),
          addButtonLabel: 'Tambah Before',
          onUploadBytes: widget.onUploadPhoto == null
              ? null
              : (bytes, name) => widget.onUploadPhoto!(bytes, name, 'BEFORE'),
          onAddPhoto: (name) => setState(() => _selectedBefore.add(name)),
          onRemoveAt: (idx) => setState(() => _selectedBefore.removeAt(idx)),
          onTogglePreset: (preset) => _togglePhoto(_selectedBefore, preset),
        ),
        const SizedBox(height: AppSpacing.sm),
        WorkerPhotoGalleryField(
          title: 'Foto sesudah pengerjaan *',
          photos: _selectedAfter,
          kind: ServioPhotoArtKind.after,
          presetOptions: _afterPresets,
          addPrefix: 'after_hasil_',
          addButtonKey: const Key('finish_add_after_photo_button'),
          addButtonLabel: 'Tambah After',
          onUploadBytes: widget.onUploadPhoto == null
              ? null
              : (bytes, name) => widget.onUploadPhoto!(bytes, name, 'AFTER'),
          onAddPhoto: (name) => setState(() => _selectedAfter.add(name)),
          onRemoveAt: (idx) => setState(() => _selectedAfter.removeAt(idx)),
          onTogglePreset: (preset) => _togglePhoto(_selectedAfter, preset),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text('Ringkasan Pengerjaan *', style: labelStyle),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_finish_summary_field'),
          controller: _summaryController,
          hint: 'Contoh: Penggantian kapasitor selesai & unit dibersihkan...',
          maxLines: 2,
        ),
        const SizedBox(height: AppSpacing.sm),
        Text('Hasil Uji Teknis *', style: labelStyle),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_finish_test_results_field'),
          controller: _testResultsController,
          hint: 'Contoh: Suhu keluar 16.0 C, arus stabil 3.8 A...',
        ),
        const SizedBox(height: AppSpacing.sm),
        Text('Hasil pengukuran alat (boleh kosong)', style: labelStyle),
        const SizedBox(height: AppSpacing.xs),
        Row(
          children: [
            Expanded(
              child: ServioTextField(
                key: const Key('worker_finish_voltage_field'),
                controller: _voltageController,
                label: 'Tegangan (V)',
                hint: '220',
                keyboardType: TextInputType.number,
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: ServioTextField(
                key: const Key('worker_finish_ampere_field'),
                controller: _ampereController,
                label: 'Arus (A)',
                hint: '3.8',
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.xs),
        Row(
          children: [
            Expanded(
              child: ServioTextField(
                key: const Key('worker_finish_freon_field'),
                controller: _freonController,
                label: 'Freon (PSI, khusus AC)',
                hint: '140',
                keyboardType: TextInputType.number,
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: ServioTextField(
                key: const Key('worker_finish_temp_field'),
                controller: _tempController,
                label: 'Suhu Output (°C)',
                hint: '16.5',
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Sparepart Aktual Terpakai (Opsional — hanya log audit)',
          style: labelStyle,
        ),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_finish_used_parts_field'),
          controller: _usedPartsController,
          hint: 'Satu item per baris, mis. Kapasitor 2uF x1',
          maxLines: 3,
        ),
        const SizedBox(height: AppSpacing.sm),
        Text('Catatan Tambahan (Opsional)', style: labelStyle),
        const SizedBox(height: AppSpacing.xs),
        ServioTextField(
          key: const Key('worker_finish_notes_field'),
          controller: _notesController,
          hint: 'Info tambahan untuk pelanggan...',
        ),
        const SizedBox(height: AppSpacing.md),
        ServioButton.workerHighContrast(
          label: 'Kirim Bukti Selesai Pengerjaan',
          icon: PhosphorIconsRegular.checkCircle,
          onPressed: _submit,
        ),
      ],
    );
  }
}
