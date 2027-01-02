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
import '../../../shared/widgets/servio_media_picker.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../controllers/after_sales_controller.dart';
import '../models/after_sales_models.dart';
import 'warranty_certificate_sheet.dart';

/// Action sheets & dialogs for warranty decisions, evidence upload, report escalation, and lightbox.
class WarrantyDecisionSheets {
  const WarrantyDecisionSheets._();

  static Future<void> showCertificate(
    BuildContext context, {
    required WarrantyCardModel warranty,
    VoidCallback? onClaim,
  }) {
    return WarrantyCertificateSheet.show(
      context,
      warranty: warranty,
      onClaim: onClaim,
    );
  }

  static Future<void> showAdditionalEvidence(
    BuildContext context, {
    required AfterSalesController controller,
    required WarrantyClaimCaseModel claimCase,
  }) {
    return ServioBottomSheet.show<void>(
      context,
      title: 'Tambah Bukti Tambahan',
      subtitle: claimCase.caseNumber,
      child: _AdditionalEvidenceSheetBody(
        controller: controller,
        claimCase: claimCase,
      ),
    );
  }

  static Future<void> showSolutionDecision(
    BuildContext context, {
    required AfterSalesController controller,
    required WarrantyClaimCaseModel claimCase,
  }) {
    final proposal = claimCase.proposal;
    if (proposal == null) return Future.value();
    return ServioBottomSheet.show<void>(
      context,
      title: 'Tawaran Solusi Mitra',
      subtitle: claimCase.caseNumber,
      child: _SolutionDecisionSheetBody(
        controller: controller,
        claimCase: claimCase,
        proposal: proposal,
      ),
    );
  }

  /// Reason-input report modal for both `REJECTED` and `isSlaOverdue` claims.
  static Future<WarrantyClaimCaseModel?> showReportIssue(
    BuildContext context, {
    required AfterSalesController controller,
    required WarrantyClaimCaseModel claimCase,
  }) {
    return ServioBottomSheet.show<WarrantyClaimCaseModel>(
      context,
      title: 'Laporkan Masalah ke Dukungan',
      subtitle: '${claimCase.caseNumber} · ${claimCase.partnerName}',
      child: _ReportIssueSheetBody(
        controller: controller,
        claimCase: claimCase,
      ),
    );
  }

  /// Interactive evidence lightbox dialog inspecting simulated local evidence labels.
  static Future<void> showEvidenceLightbox(
    BuildContext context, {
    required List<String> photoLabels,
    int initialIndex = 0,
  }) {
    if (photoLabels.isEmpty) return Future.value();
    return showDialog<void>(
      context: context,
      builder: (_) => _EvidenceLightboxDialog(
        photoLabels: photoLabels,
        initialIndex: initialIndex.clamp(0, photoLabels.length - 1),
      ),
    );
  }
}

class _AdditionalEvidenceSheetBody extends StatefulWidget {
  const _AdditionalEvidenceSheetBody({
    required this.controller,
    required this.claimCase,
  });

  final AfterSalesController controller;
  final WarrantyClaimCaseModel claimCase;

  @override
  State<_AdditionalEvidenceSheetBody> createState() =>
      _AdditionalEvidenceSheetBodyState();
}

class _AdditionalEvidenceSheetBodyState
    extends State<_AdditionalEvidenceSheetBody> {
  final TextEditingController _textController = TextEditingController();
  String? _uploadedPhotoRef;
  bool _isUploading = false;
  String? _error;

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _pickEvidenceMedia() async {
    if (_isUploading) return;
    final uploaded = await ServioMediaPicker.promptAndUploadMedia(
      context,
      allowVideo: true,
      title: 'Unggah Bukti Tambahan',
      onUploadBytes: widget.controller.hasRemoteSupport
          ? (bytes, name, _) => widget.controller.uploadMediaRemote(
              fileBytes: bytes,
              fileName: name,
            )
          : null,
      onUploadStarted: () {
        if (mounted) setState(() => _isUploading = true);
      },
      onUploadFinished: () {
        if (mounted) setState(() => _isUploading = false);
      },
    );
    if (!mounted || uploaded == null) return;
    setState(() => _uploadedPhotoRef = uploaded.url);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ServioTextField(
          controller: _textController,
          label: 'Keterangan Tambahan',
          hint: 'Tuliskan detail tambahan untuk tim peninjau...',
          errorText: _error,
          maxLines: 3,
          onChanged: (_) {
            if (_error != null) setState(() => _error = null);
          },
        ),
        const SizedBox(height: AppSpacing.sm),
        if (_uploadedPhotoRef != null) ...[
          Stack(
            children: [
              ServioPhotoPreviewArt(
                label: _uploadedPhotoRef!,
                kind: ServioPhotoArtKind.damage,
                height: 112,
                showFooterLabel: true,
              ),
              Positioned(
                top: 4,
                right: 4,
                child: IconButton(
                  tooltip: 'Hapus bukti',
                  constraints: const BoxConstraints(
                    minWidth: 48,
                    minHeight: 48,
                  ),
                  style: IconButton.styleFrom(
                    backgroundColor: colors.surfaceCard,
                  ),
                  onPressed: () => setState(() => _uploadedPhotoRef = null),
                  icon: Icon(
                    PhosphorIconsRegular.trash,
                    size: 16,
                    color: colors.errorInk,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
        ],
        ServioButton.outline(
          key: const Key('additional_evidence_upload_btn'),
          label: _isUploading
              ? 'Mengunggah...'
              : (_uploadedPhotoRef == null
                    ? 'Lampirkan Foto / Video (Opsional)'
                    : 'Ganti Foto / Video'),
          icon: PhosphorIconsRegular.camera,
          isLoading: _isUploading,
          onPressed: _isUploading ? null : _pickEvidenceMedia,
        ),
        const SizedBox(height: AppSpacing.md),
        ServioButton.primary(
          label: 'Simpan Bukti',
          icon: PhosphorIconsBold.floppyDisk,
          onPressed: _isUploading
              ? null
              : () async {
                  final trimmedNote = _textController.text.trim();
                  if (trimmedNote.isEmpty && _uploadedPhotoRef == null) {
                    setState(
                      () => _error =
                          'Isi keterangan tambahan atau lampirkan foto/video bukti.',
                    );
                    return;
                  }
                  final effectiveNote = trimmedNote.isNotEmpty
                      ? trimmedNote
                      : 'Lampiran bukti tambahan pelanggan';
                  final res = widget.controller.hasRemoteSupport
                      ? await widget.controller.addAdditionalEvidenceRemote(
                          widget.claimCase.id,
                          note: effectiveNote,
                          photoLabel: _uploadedPhotoRef,
                        )
                      : widget.controller.addAdditionalEvidence(
                          widget.claimCase.id,
                          note: effectiveNote,
                          photoLabel: _uploadedPhotoRef,
                        );
                  if (!context.mounted) return;
                  if (res == null) {
                    setState(
                      () => _error =
                          widget.controller.syncError ??
                          'Gagal menyimpan bukti tambahan.',
                    );
                    return;
                  }
                  FloatingToast.show(
                    context,
                    message:
                        widget.claimCase.status ==
                            AfterSalesMainStatus.awaitingCustomerInfo
                        ? 'Bukti tersimpan. Klik "Ajukan Ulang" jika bukti sudah lengkap.'
                        : 'Bukti tambahan berhasil disimpan.',
                    type: ToastType.success,
                  );
                  Navigator.of(context).pop();
                },
        ),
      ],
    );
  }
}

class _SolutionDecisionSheetBody extends StatefulWidget {
  const _SolutionDecisionSheetBody({
    required this.controller,
    required this.claimCase,
    required this.proposal,
  });

  final AfterSalesController controller;
  final WarrantyClaimCaseModel claimCase;
  final SolutionProposalModel proposal;

  @override
  State<_SolutionDecisionSheetBody> createState() =>
      _SolutionDecisionSheetBodyState();
}

class _SolutionDecisionSheetBodyState
    extends State<_SolutionDecisionSheetBody> {
  final TextEditingController _reasonController = TextEditingController();

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: AppSpacing.cardPadding,
          decoration: BoxDecoration(
            color: colors.surfaceSoft,
            borderRadius: AppRadius.cardAll,
            border: Border.all(color: colors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                widget.proposal.proposedSolution.labelId,
                style: textTheme.h3.copyWith(color: colors.primaryBright),
              ),
              if (widget.proposal.proposedAmountIdr > 0) ...[
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Nominal Kompensasi / Refund: ${CurrencyFormatter.formatIdr(widget.proposal.proposedAmountIdr)}',
                  style: AppTypography.tabularStyle(
                    textTheme.caption.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: AppSpacing.xs),
              Text(
                widget.proposal.partnerNote,
                style: textTheme.bodyPrimary.copyWith(
                  color: colors.textSecondary,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        ServioTextField(
          controller: _reasonController,
          label: 'Catatan Keputusan (Opsional)',
          hint: 'Tuliskan catatan jika menyetujui atau menolak...',
          maxLines: 2,
        ),
        const SizedBox(height: AppSpacing.lg),
        ServioButton.primary(
          label: 'Setujui Tawaran Solusi',
          icon: PhosphorIconsBold.checkCircle,
          onPressed: () async {
            if (widget.controller.hasRemoteSupport) {
              await widget.controller.decideSolutionProposalRemote(
                widget.claimCase.id,
                accept: true,
                reason: _reasonController.text,
              );
            } else {
              widget.controller.decideSolutionProposal(
                widget.claimCase.id,
                accept: true,
                reason: _reasonController.text,
              );
            }
            if (context.mounted) Navigator.of(context).pop();
          },
        ),
        const SizedBox(height: AppSpacing.sm),
        ServioButton.outline(
          label: 'Tolak Tawaran',
          onPressed: () async {
            if (widget.controller.hasRemoteSupport) {
              await widget.controller.decideSolutionProposalRemote(
                widget.claimCase.id,
                accept: false,
                reason: _reasonController.text,
              );
            } else {
              widget.controller.decideSolutionProposal(
                widget.claimCase.id,
                accept: false,
                reason: _reasonController.text,
              );
            }
            if (context.mounted) Navigator.of(context).pop();
          },
        ),
      ],
    );
  }
}

class _ReportIssueSheetBody extends StatefulWidget {
  const _ReportIssueSheetBody({
    required this.controller,
    required this.claimCase,
  });

  final AfterSalesController controller;
  final WarrantyClaimCaseModel claimCase;

  @override
  State<_ReportIssueSheetBody> createState() => _ReportIssueSheetBodyState();
}

class _ReportIssueSheetBodyState extends State<_ReportIssueSheetBody> {
  final TextEditingController _reasonController = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final text = _reasonController.text.trim();
    if (text.length < 5) {
      setState(() => _error = 'Tuliskan alasan laporan minimal 5 karakter.');
      return;
    }
    final updated = widget.controller.hasRemoteSupport
        ? await widget.controller.escalateOrReportRejectedClaimRemote(
            widget.claimCase.id,
            reason: text,
          )
        : widget.controller.escalateOrReportRejectedClaim(
            widget.claimCase.id,
            reason: text,
          );
    if (!mounted || updated == null) return;
    FloatingToast.show(
      context,
      message: 'Laporan ${updated.caseNumber} diteruskan ke CS Servio.',
      type: ToastType.warning,
    );
    Navigator.of(context).pop(updated);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: AppSpacing.cardPadding,
          decoration: BoxDecoration(
            color: colors.warningSubtle,
            borderRadius: AppRadius.inputAll,
            border: Border.all(color: colors.warning.withValues(alpha: 0.3)),
          ),
          child: Text(
            widget.claimCase.isSlaOverdue
                ? 'Mitra melewati batas waktu respon 3 hari. Laporan Anda diteruskan langsung ke tim dukungan Servio.'
                : 'Laporkan penolakan klaim jika tidak sesuai dengan bukti kondisi lapangan.',
            style: textTheme.bodySecondary.copyWith(color: colors.textPrimary),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        ServioTextField(
          key: const Key('report_issue_reason_field'),
          controller: _reasonController,
          label: 'Alasan Pelaporan / Keberatan',
          hint: 'Contoh: Mitra tidak merespon > 3 hari atau bukti foto valid...',
          errorText: _error,
          maxLines: 3,
          onChanged: (_) {
            if (_error != null) setState(() => _error = null);
          },
        ),
        const SizedBox(height: AppSpacing.lg),
        ServioButton.secondary(
          label: 'Kirim Laporan',
          icon: PhosphorIconsBold.warningCircle,
          onPressed: _submit,
        ),
      ],
    );
  }
}

class _EvidenceLightboxDialog extends StatefulWidget {
  const _EvidenceLightboxDialog({
    required this.photoLabels,
    required this.initialIndex,
  });

  final List<String> photoLabels;
  final int initialIndex;

  @override
  State<_EvidenceLightboxDialog> createState() =>
      _EvidenceLightboxDialogState();
}

class _EvidenceLightboxDialogState extends State<_EvidenceLightboxDialog> {
  late int _index;

  @override
  void initState() {
    super.initState();
    _index = widget.initialIndex;
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final current = widget.photoLabels[_index];

    return Dialog(
      backgroundColor: colors.surfaceElevated,
      shape: RoundedRectangleBorder(borderRadius: AppRadius.cardAll),
      child: Padding(
        padding: AppSpacing.cardPadding,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Pratinjau Bukti (${_index + 1}/${widget.photoLabels.length})',
                    style: textTheme.h3.copyWith(color: colors.textPrimary),
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: Icon(
                    PhosphorIconsRegular.x,
                    color: colors.textSecondary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
            Builder(
              builder: (context) {
                final resolvedUrl = ServioPhotoPreviewArt.resolveNetworkUrl(
                  current,
                );
                final decodedBytes = ServioPhotoPreviewArt.decodeDataUri(
                  current,
                );
                if (decodedBytes != null) {
                  return ClipRRect(
                    borderRadius: AppRadius.cardAll,
                    child: Container(
                      height: 260,
                      color: colors.surfaceSoft,
                      child: InteractiveViewer(
                        minScale: 1,
                        maxScale: 4,
                        child: Image.memory(
                          decodedBytes,
                          fit: BoxFit.contain,
                          width: double.infinity,
                          height: 260,
                        ),
                      ),
                    ),
                  );
                }
                if (resolvedUrl != null) {
                  return ClipRRect(
                    borderRadius: AppRadius.cardAll,
                    child: Container(
                      height: 260,
                      color: colors.surfaceSoft,
                      child: InteractiveViewer(
                        minScale: 1,
                        maxScale: 4,
                        child: Image.network(
                          resolvedUrl,
                          fit: BoxFit.contain,
                          width: double.infinity,
                          height: 260,
                          loadingBuilder: (ctx, child, progress) {
                            if (progress == null) return child;
                            return const Center(
                              child: CircularProgressIndicator(),
                            );
                          },
                          errorBuilder: (_, __, ___) => Center(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  PhosphorIconsRegular.imageBroken,
                                  size: 40,
                                  color: colors.textMuted,
                                ),
                                const SizedBox(height: AppSpacing.xs),
                                Text(
                                  'Gagal memuat gambar bukti',
                                  style: textTheme.caption.copyWith(
                                    color: colors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  );
                }
                return ServioPhotoPreviewArt(
                  label: current,
                  kind: ServioPhotoArtKind.damage,
                  badgeText: 'Lampiran Bukti',
                  height: 220,
                  showFooterLabel: true,
                );
              },
            ),
            if (widget.photoLabels.length > 1) ...[
              const SizedBox(height: AppSpacing.md),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  ServioButton.outline(
                    label: 'Sebelumnya',
                    isExpanded: false,
                    onPressed: _index > 0
                        ? () => setState(() => _index--)
                        : null,
                  ),
                  ServioButton.outline(
                    label: 'Berikutnya',
                    isExpanded: false,
                    onPressed: _index < widget.photoLabels.length - 1
                        ? () => setState(() => _index++)
                        : null,
                  ),
                ],
              ),
            ],
            const SizedBox(height: AppSpacing.sm),
            ServioButton.primary(
              label: 'Tutup Pratinjau',
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      ),
    );
  }
}
