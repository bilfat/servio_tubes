import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../features/discovery/models/service_model.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_media_picker.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/status_badge.dart';
import '../models/booking_wizard_state.dart';
import 'wizard_step1_dropzone.dart';
import 'wizard_step1_sheets.dart';

/// Step 1 of Booking Wizard: Service summary/switcher, unit brand, complaint, & real photo/video picker (`CUST-11`).
class WizardStep1Issue extends StatelessWidget {
  const WizardStep1Issue({
    super.key,
    required this.state,
    required this.brandController,
    required this.issueController,
    required this.onSelectService,
    required this.onBrandChanged,
    required this.onIssueChanged,
    required this.onAddAttachment,
    required this.onRemoveAttachment,
    this.attachmentError,
  });

  final BookingWizardState state;
  final TextEditingController brandController;
  final TextEditingController issueController;
  final ValueChanged<ServiceItemModel> onSelectService;
  final ValueChanged<String> onBrandChanged;
  final ValueChanged<String> onIssueChanged;
  final ValueChanged<BookingAttachment> onAddAttachment;
  final ValueChanged<String> onRemoveAttachment;
  final String? attachmentError;

  Future<void> _pickPhoto(BuildContext context, ImageSource source) async {
    final picked = await ServioMediaPicker.pickImageBytes(
      source,
      maxBytes: BookingWizardState.maxAttachmentBytes,
    );
    if (!context.mounted) return;
    if (picked.unsupported) {
      FloatingToast.show(
        context,
        message: 'Kamera/galeri tidak tersedia di perangkat ini.',
        type: ToastType.warning,
      );
      return;
    }
    if (picked.bytes == null || picked.name == null) return;
    onAddAttachment(
      BookingAttachment(
        id: 'att-${DateTime.now().microsecondsSinceEpoch}',
        fileName: picked.name!,
        mimeType:
            picked.mimeType ?? ServioMediaPicker.inferMimeType(picked.name!),
        sizeBytes: picked.sizeBytes,
        bytes: picked.bytes,
      ),
    );
  }

  Future<void> _pickVideo(BuildContext context) async {
    final source = await ServioMediaPicker.promptVideoSource(context);
    if (source == null || !context.mounted) return;
    final picked = await ServioMediaPicker.pickVideoBytes(source);
    if (!context.mounted) return;
    if (picked.unsupported) {
      FloatingToast.show(
        context,
        message: 'Pemilih/kamera video tidak tersedia di perangkat ini.',
        type: ToastType.warning,
      );
      return;
    }
    if (picked.bytes == null || picked.name == null) return;
    onAddAttachment(
      BookingAttachment(
        id: 'att-vid-${DateTime.now().microsecondsSinceEpoch}',
        fileName: picked.name!,
        mimeType:
            picked.mimeType ??
            ServioMediaPicker.inferMimeType(picked.name!, isVideo: true),
        sizeBytes: picked.sizeBytes,
        bytes: picked.bytes,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ServiceSummaryCard(
          service: state.selectedService,
          onPickService: () => _openServicePicker(context),
        ),
        const SizedBox(height: AppSpacing.lg),
        ServioTextField(
          key: const ValueKey('wizard_brand_field'),
          controller: brandController,
          label: 'Merek / Tipe Unit *',
          hint: 'Contoh: Daikin Split 1 PK / LG Inverter',
          helperText: 'Minimal 2 karakter',
          prefixIcon: PhosphorIconsRegular.tag,
          textInputAction: TextInputAction.next,
          onChanged: onBrandChanged,
        ),
        const SizedBox(height: AppSpacing.md),
        ServioTextField(
          key: const ValueKey('wizard_issue_field'),
          controller: issueController,
          label: 'Detail Keluhan *',
          hint: 'Jelaskan kendala unit, suara aneh, atau bagian yang perlu dicek...',
          helperText: 'Minimal 5 karakter agar teknisi siap membawa alat',
          maxLines: 3,
          textInputAction: TextInputAction.newline,
          onChanged: onIssueChanged,
        ),
        const SizedBox(height: AppSpacing.lg),
        ComplaintMediaDropzone(
          attachments: state.attachments,
          attachmentError: attachmentError,
          onCapturePhoto: () => _pickPhoto(context, ImageSource.camera),
          onPickGalleryPhoto: () => _pickPhoto(context, ImageSource.gallery),
          onPickVideo: () => _pickVideo(context),
          onRemoveAttachment: onRemoveAttachment,
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Format didukung: JPEG, PNG, WEBP, MP4, MOV, WEBM • Maksimal ${BookingWizardState.maxAttachments} file (10 MB/file).',
          style: textTheme.caption.copyWith(color: colors.textSecondary),
        ),
      ],
    );
  }

  Future<void> _openServicePicker(BuildContext context) async {
    final picked = await ServioBottomSheet.show<ServiceItemModel>(
      context,
      title: 'Pilih Layanan Jasa',
      subtitle: 'Tentukan layanan teknisi yang Anda butuhkan',
      child: ServicePickerSheetContent(
        selectedServiceId: state.selectedServiceId,
        availableServices: state.catalogServices,
        onPicked: (item) => Navigator.of(context).pop(item),
      ),
    );
    if (picked != null) {
      onSelectService(picked);
    }
  }
}

class _ServiceSummaryCard extends StatelessWidget {
  const _ServiceSummaryCard({
    required this.service,
    required this.onPickService,
  });

  final ServiceItemModel? service;
  final VoidCallback onPickService;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.surfaceCard,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.border),
      ),
      child: service == null
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Belum Ada Layanan Terpilih',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Pilih layanan teknisi terlebih dahulu untuk memulai pemesanan.',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                ServioButton.primary(
                  key: const ValueKey('wizard_pick_service_btn'),
                  label: 'Pilih Layanan',
                  icon: PhosphorIconsRegular.wrench,
                  onPressed: onPickService,
                ),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: colors.skyLight,
                        borderRadius: AppRadius.inputAll,
                      ),
                      alignment: Alignment.center,
                      child: Icon(
                        PhosphorIconsFill.wrench,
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
                            service!.title,
                            style: textTheme.h3.copyWith(
                              color: colors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          Text(
                            '${service!.providerName} • ${service!.providerCity}',
                            style: textTheme.bodySecondary.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    StatusBadge(
                      label: service!.surveyBadgeLabel,
                      tone: service!.isFreeSurvey
                          ? StatusBadgeTone.success
                          : service!.surveyRequirement ==
                                SurveyRequirement.required
                          ? StatusBadgeTone.warning
                          : StatusBadgeTone.info,
                      compact: true,
                    ),
                    Text(
                      'Estimasi ${CurrencyFormatter.formatIdr(service!.minPrice)} - ${CurrencyFormatter.formatIdr(service!.maxPrice)}',
                      style: AppTypography.tabularStyle(
                        textTheme.caption.copyWith(color: colors.textSecondary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                ServioButton.outline(
                  key: const ValueKey('wizard_change_service_btn'),
                  label: 'Ganti Layanan',
                  icon: PhosphorIconsRegular.arrowsLeftRight,
                  onPressed: onPickService,
                ),
              ],
            ),
    );
  }
}
