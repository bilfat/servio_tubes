import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../models/after_sales_constants.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_media_picker.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/after_sales_controller.dart';
import '../models/after_sales_models.dart';

/// Modal sheet for filing a warranty claim (`CUST-24`):
/// 2-column coverage + order/expiry summary, category-filtered solutions,
/// qty stepper, reason, min 10-char note, and visual photo preview chips (max 4).
class WarrantyClaimSheet extends StatefulWidget {
  const WarrantyClaimSheet({
    super.key,
    required this.controller,
    required this.warranty,
  });

  final AfterSalesController controller;
  final WarrantyCardModel warranty;

  static Future<WarrantyClaimCaseModel?> show(
    BuildContext context, {
    required AfterSalesController controller,
    required WarrantyCardModel warranty,
  }) {
    return ServioBottomSheet.show<WarrantyClaimCaseModel>(
      context,
      title: 'Ajukan Klaim Garansi',
      subtitle: '${warranty.orderNumber} · ${warranty.partnerName}',
      child: WarrantyClaimSheet(controller: controller, warranty: warranty),
    );
  }

  @override
  State<WarrantyClaimSheet> createState() => _WarrantyClaimSheetState();
}

class _WarrantyClaimSheetState extends State<WarrantyClaimSheet> {
  final TextEditingController _descController = TextEditingController();
  late String _selectedReason;
  late ClaimSolutionType _selectedSolution;
  int _claimedQty = 1;
  final List<String> _evidencePhotos = <String>[];
  String? _descError;
  bool _isUploadingPhoto = false;
  late DateTime _reworkDate;
  TimeOfDay _reworkTime = const TimeOfDay(hour: 10, minute: 0);

  static const _dayNames = <String>[
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
    'Minggu',
  ];
  static const _monthNames = <String>[
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];

  bool get _needsReworkSchedule =>
      widget.warranty.category == AfterSalesCategory.service &&
      _selectedSolution == ClaimSolutionType.rework;

  String get _formattedReworkSchedule {
    final day = _dayNames[_reworkDate.weekday - 1];
    final dd = _reworkDate.day.toString().padLeft(2, '0');
    final mon = _monthNames[_reworkDate.month - 1];
    final hh = _reworkTime.hour.toString().padLeft(2, '0');
    final mm = _reworkTime.minute.toString().padLeft(2, '0');
    return '$day, $dd $mon ${_reworkDate.year}, $hh:$mm WIB';
  }

  String get _formattedDateOnly {
    final day = _dayNames[_reworkDate.weekday - 1];
    final dd = _reworkDate.day.toString().padLeft(2, '0');
    final mon = _monthNames[_reworkDate.month - 1];
    return '$day, $dd $mon ${_reworkDate.year}';
  }

  String get _formattedTimeOnly {
    final hh = _reworkTime.hour.toString().padLeft(2, '0');
    final mm = _reworkTime.minute.toString().padLeft(2, '0');
    return '$hh:$mm WIB';
  }

  List<String> get _reasons =>
      widget.warranty.category == AfterSalesCategory.service
      ? AfterSalesConstants.serviceClaimReasons
      : AfterSalesConstants.productClaimReasons;

  List<ClaimSolutionType> get _availableSolutions =>
      widget.warranty.category == AfterSalesCategory.product
      ? const [ClaimSolutionType.replacement, ClaimSolutionType.refund]
      : const [ClaimSolutionType.rework, ClaimSolutionType.refund];

  @override
  void initState() {
    super.initState();
    _selectedReason = _reasons.first;
    _selectedSolution = _availableSolutions.first;
    final tomorrow = DateTime.now().add(const Duration(days: 1));
    _reworkDate = DateTime(tomorrow.year, tomorrow.month, tomorrow.day);
  }

  Future<void> _pickReworkDate() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: _reworkDate.isBefore(today) ? today : _reworkDate,
      firstDate: today,
      lastDate: today.add(const Duration(days: 90)),
    );
    if (picked != null && mounted) {
      setState(() => _reworkDate = picked);
    }
  }

  Future<void> _pickReworkTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _reworkTime,
    );
    if (picked != null && mounted) {
      setState(() => _reworkTime = picked);
    }
  }

  @override
  void dispose() {
    _descController.dispose();
    super.dispose();
  }

  Future<void> _addPhoto() async {
    if (_evidencePhotos.length >= 4 || _isUploadingPhoto) return;
    final uploaded = await ServioMediaPicker.promptAndUploadMedia(
      context,
      allowVideo: true,
      title: 'Tambah Bukti Klaim Garansi',
      onUploadBytes: widget.controller.hasRemoteSupport
          ? (bytes, name, _) => widget.controller.uploadMediaRemote(
              fileBytes: bytes,
              fileName: name,
            )
          : null,
      onUploadStarted: () {
        if (mounted) setState(() => _isUploadingPhoto = true);
      },
      onUploadFinished: () {
        if (mounted) setState(() => _isUploadingPhoto = false);
      },
    );
    if (!mounted || uploaded == null) return;
    setState(() {
      _evidencePhotos.add(uploaded.url);
    });
  }

  Future<void> _submit() async {
    final desc = _descController.text.trim();
    if (desc.length < 10) {
      setState(() => _descError = 'Deskripsi kendala minimal 10 karakter');
      return;
    }

    final schedule = _needsReworkSchedule ? _formattedReworkSchedule : null;

    final created = widget.controller.hasRemoteSupport
        ? await widget.controller.submitWarrantyClaimRemote(
            warrantyId: widget.warranty.id,
            claimedQuantity: _claimedQty,
            selectedReason: _selectedReason,
            description: desc,
            chosenSolution: _selectedSolution,
            evidencePhotos: _evidencePhotos,
            requestedSchedule: schedule,
          )
        : widget.controller.submitWarrantyClaim(
            warrantyId: widget.warranty.id,
            claimedQuantity: _claimedQty,
            selectedReason: _selectedReason,
            description: desc,
            chosenSolution: _selectedSolution,
            evidencePhotos: _evidencePhotos,
            requestedSchedule: schedule,
          );
    if (!mounted) return;
    if (created == null) {
      FloatingToast.show(
        context,
        message:
            widget.controller.syncError ??
            'Klaim garansi tidak dapat diajukan ulang untuk order ini.',
        type: ToastType.error,
      );
      return;
    }

    FloatingToast.show(
      context,
      message: 'Klaim ${created.caseNumber} berhasil diajukan.',
      type: ToastType.success,
    );
    Navigator.of(context).pop(created);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final coverageText = widget.warranty.coverageItems.isNotEmpty
        ? widget.warranty.coverageItems.first
        : widget.warranty.termsSummary;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _TwoColumnWarrantySummary(
          warranty: widget.warranty,
          coverageText: coverageText,
        ),
        const SizedBox(height: AppSpacing.md),
        if (widget.warranty.quantity > 1) ...[
          Row(
            children: [
              Expanded(
                child: Text(
                  'Jumlah Unit Diklaim (Maks ${widget.warranty.quantity})',
                  style: textTheme.caption.copyWith(
                    color: colors.textSecondary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              IconButton(
                onPressed: _claimedQty > 1
                    ? () => setState(() => _claimedQty--)
                    : null,
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                icon: const Icon(PhosphorIconsRegular.minusCircle),
              ),
              Text(
                '$_claimedQty',
                style: AppTypography.tabularStyle(
                  textTheme.h3.copyWith(color: colors.textPrimary),
                ),
              ),
              IconButton(
                onPressed: _claimedQty < widget.warranty.quantity
                    ? () => setState(() => _claimedQty++)
                    : null,
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                icon: const Icon(PhosphorIconsRegular.plusCircle),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
        ],
        Text(
          'Alasan Pengajuan Klaim',
          style: textTheme.caption.copyWith(
            color: colors.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: AppSpacing.xs),
        DropdownButtonFormField<String>(
          initialValue: _selectedReason,
          isExpanded: true,
          decoration: InputDecoration(
            border: OutlineInputBorder(
              borderRadius: AppRadius.inputAll,
              borderSide: BorderSide(color: colors.border),
            ),
          ),
          items: [
            for (final reason in _reasons)
              DropdownMenuItem(value: reason, child: Text(reason)),
          ],
          onChanged: (val) {
            if (val != null) setState(() => _selectedReason = val);
          },
        ),
        const SizedBox(height: AppSpacing.md),
        Text(
          'Solusi yang Diharapkan',
          style: textTheme.caption.copyWith(
            color: colors.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: AppSpacing.xs),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.sm,
          children: [
            for (final sol in _availableSolutions)
              InkWell(
                onTap: () => setState(() => _selectedSolution = sol),
                borderRadius: AppRadius.pillAll,
                child: Container(
                  constraints: const BoxConstraints(minHeight: 48),
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.md,
                    vertical: AppSpacing.sm,
                  ),
                  decoration: BoxDecoration(
                    color: _selectedSolution == sol
                        ? colors.primary
                        : colors.surfaceSoft,
                    borderRadius: AppRadius.pillAll,
                    border: Border.all(
                      color: _selectedSolution == sol
                          ? colors.primary
                          : colors.border,
                    ),
                  ),
                  child: Center(
                    widthFactor: 1.0,
                    child: Text(
                      sol.labelId,
                      style: textTheme.caption.copyWith(
                        color: _selectedSolution == sol
                            ? ServioColorTokens.onPrimary
                            : colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        if (_needsReworkSchedule) ...[
          Container(
            key: const Key('warranty_rework_schedule_section'),
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: colors.skyLight,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.sky),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      PhosphorIconsBold.calendarCheck,
                      size: 16,
                      color: colors.primaryBright,
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    Expanded(
                      child: Text(
                        'Jadwal Perbaikan Ulang Pilihan Anda',
                        style: textTheme.caption.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  'Pilih tanggal, hari, dan jam yang Anda inginkan. Jika disetujui penyedia, teknisi pesanan asal akan otomatis dijadwalkan (Rp 0).',
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Row(
                  children: [
                    Expanded(
                      flex: 3,
                      child: InkWell(
                        key: const Key('warranty_rework_date_picker'),
                        onTap: _pickReworkDate,
                        borderRadius: AppRadius.inputAll,
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 46),
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.sm,
                            vertical: AppSpacing.xs,
                          ),
                          decoration: BoxDecoration(
                            color: colors.surfaceCard,
                            borderRadius: AppRadius.inputAll,
                            border: Border.all(color: colors.border),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                PhosphorIconsRegular.calendarBlank,
                                size: 16,
                                color: colors.primaryBright,
                              ),
                              const SizedBox(width: AppSpacing.xs),
                              Expanded(
                                child: Text(
                                  _formattedDateOnly,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: textTheme.caption.copyWith(
                                    color: colors.textPrimary,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      flex: 2,
                      child: InkWell(
                        key: const Key('warranty_rework_time_picker'),
                        onTap: _pickReworkTime,
                        borderRadius: AppRadius.inputAll,
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 46),
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.sm,
                            vertical: AppSpacing.xs,
                          ),
                          decoration: BoxDecoration(
                            color: colors.surfaceCard,
                            borderRadius: AppRadius.inputAll,
                            border: Border.all(color: colors.border),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                PhosphorIconsRegular.clock,
                                size: 16,
                                color: colors.primaryBright,
                              ),
                              const SizedBox(width: AppSpacing.xs),
                              Expanded(
                                child: Text(
                                  _formattedTimeOnly,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: textTheme.caption.copyWith(
                                    color: colors.textPrimary,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Jadwal diajukan: $_formattedReworkSchedule',
                  style: textTheme.microLabel.copyWith(
                    color: colors.primaryBright,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
        ],
        ServioTextField(
          key: const Key('warranty_claim_description_field'),
          controller: _descController,
          label: 'Deskripsi Kendala (Min. 10 Karakter)',
          hint:
              'Jelaskan gejala kerusakan setelah servis atau saat barang dipakai...',
          errorText: _descError,
          maxLines: 3,
          onChanged: (_) {
            if (_descError != null) setState(() => _descError = null);
          },
        ),
        const SizedBox(height: AppSpacing.md),
        Text(
          'Lampiran Foto Bukti',
          style: textTheme.caption.copyWith(
            color: colors.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: AppSpacing.xs),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.sm,
          children: [
            for (var i = 0; i < _evidencePhotos.length; i++)
              _PhotoThumbnailChip(
                label: _evidencePhotos[i],
                canDelete: _evidencePhotos.length > 1,
                onDelete: () => setState(() => _evidencePhotos.removeAt(i)),
              ),
          ],
        ),
        const SizedBox(height: AppSpacing.sm),
        ServioButton.outline(
          label: _isUploadingPhoto
              ? 'Mengunggah Bukti...'
              : 'Tambah Foto/Video Bukti (${_evidencePhotos.length}/4)',
          icon: PhosphorIconsRegular.camera,
          isLoading: _isUploadingPhoto,
          onPressed: (_evidencePhotos.length < 4 && !_isUploadingPhoto)
              ? _addPhoto
              : null,
        ),
        const SizedBox(height: AppSpacing.lg),
        ServioButton.primary(
          label: 'Kirim Pengajuan Klaim',
          icon: PhosphorIconsBold.paperPlaneRight,
          onPressed: _submit,
        ),
      ],
    );
  }
}

class _TwoColumnWarrantySummary extends StatelessWidget {
  const _TwoColumnWarrantySummary({
    required this.warranty,
    required this.coverageText,
  });

  final WarrantyCardModel warranty;
  final String coverageText;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Container(
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: colors.skyLight,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.sky),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Order & Masa Aktif',
                  style: textTheme.microLabel.copyWith(
                    color: colors.primaryBright,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  warranty.orderNumber,
                  style: textTheme.caption.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  warranty.validUntilLabel,
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                if (warranty.orderedAtLabel.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    'Order: ${warranty.orderedAtLabel}',
                    style: textTheme.microLabel.copyWith(color: colors.textSecondary),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        Expanded(
          child: Container(
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: colors.successSubtle,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.success.withValues(alpha: 0.3)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const StatusBadge(
                  label: 'Cakupan Garansi',
                  tone: StatusBadgeTone.success,
                  compact: true,
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  coverageText,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(
                    color: colors.textPrimary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _PhotoThumbnailChip extends StatelessWidget {
  const _PhotoThumbnailChip({
    required this.label,
    required this.canDelete,
    required this.onDelete,
  });

  final String label;
  final bool canDelete;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: colors.surfaceSoft,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: colors.skyLight,
              borderRadius: AppRadius.xsAll,
            ),
            alignment: Alignment.center,
            child: Icon(
              PhosphorIconsFill.imageSquare,
              size: 16,
              color: colors.primaryBright,
            ),
          ),
          const SizedBox(width: AppSpacing.xs),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 140),
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: textTheme.microLabel.copyWith(color: colors.textPrimary),
            ),
          ),
          if (canDelete) ...[
            const SizedBox(width: AppSpacing.xs),
            InkWell(
              onTap: onDelete,
              borderRadius: AppRadius.pillAll,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                child: Center(
                  widthFactor: 1.0,
                  heightFactor: 1.0,
                  child: Icon(
                    PhosphorIconsBold.x,
                    size: 14,
                    color: colors.textMuted,
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
