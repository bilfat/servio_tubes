import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/form_validators.dart';
import '../../../shared/widgets/servio_text_field.dart';

/// Label chip selector + optional custom label field used by [AddressCascadingForm].
class AddressLabelSelector extends StatelessWidget {
  const AddressLabelSelector({
    super.key,
    required this.options,
    required this.selectedLabel,
    required this.customLabelController,
    required this.onSelectLabel,
  });

  final List<String> options;
  final String selectedLabel;
  final TextEditingController customLabelController;
  final ValueChanged<String> onSelectLabel;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Label Alamat',
          style: textTheme.bodySecondary.copyWith(
            color: colors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: AppSpacing.xs),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.sm,
          children: options
              .map((label) {
                final selected = selectedLabel == label;
                return ChoiceChip(
                  label: Text(label),
                  selected: selected,
                  onSelected: (_) => onSelectLabel(label),
                  selectedColor: colors.sky,
                  backgroundColor: colors.surfaceSoft,
                  labelStyle: textTheme.caption.copyWith(
                    color: selected ? colors.primaryBright : colors.textPrimary,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                  side: BorderSide(
                    color: selected ? colors.primaryBright : colors.border,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: AppRadius.pillAll,
                  ),
                );
              })
              .toList(growable: false),
        ),
        if (selectedLabel == 'Lainnya') ...[
          const SizedBox(height: AppSpacing.md),
          ServioTextField(
            key: const ValueKey('address_custom_label_field'),
            controller: customLabelController,
            label: 'Nama Label Kustom *',
            hint: 'Contoh: Rumah Orang Tua / Gudang',
            prefixIcon: PhosphorIconsRegular.tag,
            validator: (value) =>
                FormValidators.validateRequired(value, 'Label alamat'),
          ),
        ],
      ],
    );
  }
}

/// Detail blok/nomor, RT/RW, kode pos, penerima, patokan, and default-address toggle fields.
class AddressDetailAndRecipientFields extends StatelessWidget {
  const AddressDetailAndRecipientFields({
    super.key,
    required this.blockDetailController,
    required this.rtRwController,
    required this.postalCodeController,
    required this.recipientController,
    required this.phoneController,
    required this.landmarkController,
    required this.requireRecipientFields,
    required this.isDefault,
    required this.onToggleDefault,
  });

  final TextEditingController blockDetailController;
  final TextEditingController rtRwController;
  final TextEditingController postalCodeController;
  final TextEditingController recipientController;
  final TextEditingController phoneController;
  final TextEditingController landmarkController;
  final bool requireRecipientFields;
  final bool isDefault;
  final ValueChanged<bool> onToggleDefault;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ServioTextField(
          key: const ValueKey('address_block_detail_field'),
          controller: blockDetailController,
          label: 'Detail Alamat / Blok, No., Lantai (Opsional)',
          hint: 'Contoh: Blok A No. 12, Lt. 2 / Unit 5B',
          prefixIcon: PhosphorIconsRegular.buildings,
        ),
        const SizedBox(height: AppSpacing.md),
        Row(
          children: [
            Expanded(
              child: ServioTextField(
                key: const ValueKey('address_rtrw_field'),
                controller: rtRwController,
                label: 'RT / RW (Opsional)',
                hint: '004/002',
                prefixIcon: PhosphorIconsRegular.signpost,
              ),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: ServioTextField(
                key: const ValueKey('address_postal_field'),
                controller: postalCodeController,
                label: 'Kode Pos',
                hint: '12160',
                prefixIcon: PhosphorIconsRegular.envelopeSimple,
                keyboardType: TextInputType.number,
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        ServioTextField(
          key: const ValueKey('address_recipient_field'),
          controller: recipientController,
          label: requireRecipientFields
              ? 'Nama Penerima *'
              : 'Nama Penerima (Opsional)',
          hint: 'Nama lengkap penerima atau kontak lokasi',
          prefixIcon: PhosphorIconsRegular.user,
          validator: requireRecipientFields
              ? (v) => FormValidators.validateRequired(v, 'Nama penerima')
              : null,
        ),
        const SizedBox(height: AppSpacing.md),
        ServioTextField(
          key: const ValueKey('address_phone_field'),
          controller: phoneController,
          label: requireRecipientFields
              ? 'Nomor Telepon *'
              : 'Nomor Telepon (Opsional)',
          hint: '0812xxxxxxxx',
          prefixIcon: PhosphorIconsRegular.phone,
          keyboardType: TextInputType.phone,
          validator: (value) {
            if (requireRecipientFields) {
              final req = FormValidators.validateRequired(
                value,
                'Nomor telepon',
              );
              if (req != null) return req;
              return FormValidators.validatePhone(value);
            }
            if (value == null || value.trim().isEmpty) return null;
            return FormValidators.validatePhone(value);
          },
        ),
        const SizedBox(height: AppSpacing.md),
        ServioTextField(
          controller: landmarkController,
          label: 'Patokan Lokasi (Opsional)',
          hint: 'Contoh: Depan apotek atau gerbang biru',
          prefixIcon: PhosphorIconsRegular.navigationArrow,
        ),
        const SizedBox(height: AppSpacing.sm),
        InkWell(
          key: const ValueKey('address_is_default_checkbox'),
          onTap: () => onToggleDefault(!isDefault),
          borderRadius: AppRadius.inputAll,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
            child: Row(
              children: [
                Checkbox(
                  value: isDefault,
                  onChanged: (val) => onToggleDefault(val ?? false),
                ),
                Expanded(
                  child: Text(
                    'Jadikan sebagai alamat utama',
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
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
