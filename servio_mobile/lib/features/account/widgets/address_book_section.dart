import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/state/location_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../location/models/saved_address.dart';
import '../../location/services/emsifa_region_service.dart';
import '../../location/widgets/address_cascading_form.dart';

/// Address Book CRUD section on `ProfileDetailScreen` (`CUST-27`).
class AddressBookSection extends StatefulWidget {
  const AddressBookSection({
    super.key,
    required this.locationController,
    this.regionService,
    this.selectionMode = false,
    this.defaultRecipientName,
    this.defaultPhone,
  });

  final LocationController locationController;
  final EmsifaRegionService? regionService;
  final bool selectionMode;
  final String? defaultRecipientName;
  final String? defaultPhone;

  @override
  State<AddressBookSection> createState() => _AddressBookSectionState();
}

class _AddressBookSectionState extends State<AddressBookSection> {
  String? _mutatingAddressId;

  void _openAddEditSheet(BuildContext context, {SavedAddress? editing}) {
    ServioBottomSheet.show<void>(
      context,
      title: editing == null
          ? 'Tambah Alamat Baru'
          : 'Ubah Alamat (${editing.label})',
      subtitle: 'Pilih wilayah lengkap Indonesia hingga kelurahan & pin peta',
      child: Builder(
        builder: (sheetCtx) => AddressCascadingForm(
          isCustomer: true,
          initialAddress: editing,
          requireRecipientFields: true,
          defaultRecipientName: widget.defaultRecipientName,
          defaultPhone: widget.defaultPhone,
          regionService: widget.regionService,
          onSubmit: (created) async {
            final res = editing == null
                ? await widget.locationController.createAddressRemote(created)
                : await widget.locationController.updateAddressRemote(
                    created.copyWith(id: editing.id),
                  );
            if (!sheetCtx.mounted) return;
            if (!res.isSuccess) {
              FloatingToast.show(
                sheetCtx,
                message: res.message ?? 'Gagal menyimpan alamat.',
                type: ToastType.error,
              );
              return;
            }
            FloatingToast.show(
              sheetCtx,
              message: res.message ??
                  (editing == null
                      ? 'Alamat baru ditambahkan.'
                      : 'Alamat ${created.label} diperbarui.'),
              type: ToastType.success,
            );
            Navigator.of(sheetCtx).pop();
          },
        ),
      ),
    );
  }

  Future<void> _setDefault(BuildContext context, SavedAddress address) async {
    if (_mutatingAddressId != null) return;
    setState(() => _mutatingAddressId = address.id);
    final res = await widget.locationController.setDefaultAddressRemote(
      address.id,
    );
    if (!mounted) return;
    setState(() => _mutatingAddressId = null);
    if (!context.mounted) return;
    FloatingToast.show(
      context,
      message: res.message ??
          (res.isSuccess
              ? '"${address.label}" ditetapkan sebagai Alamat Utama.'
              : 'Gagal menetapkan alamat utama.'),
      type: res.isSuccess ? ToastType.success : ToastType.error,
    );
  }

  Future<void> _confirmDelete(BuildContext context, SavedAddress address) async {
    if (_mutatingAddressId != null) return;
    if (!widget.locationController.isRemoteEnabled &&
        widget.locationController.savedAddresses.length <= 1) {
      FloatingToast.show(
        context,
        message: 'Minimal satu alamat tersimpan harus dipertahankan.',
        type: ToastType.warning,
      );
      return;
    }
    final confirm = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Hapus Alamat?'),
        content: Text('Yakin ingin menghapus alamat "${address.label}"?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (confirm != true || !context.mounted) return;

    setState(() => _mutatingAddressId = address.id);
    final res = await widget.locationController.deleteAddressRemote(address.id);
    if (!mounted) return;
    setState(() => _mutatingAddressId = null);
    if (!context.mounted) return;
    FloatingToast.show(
      context,
      message: res.isSuccess
          ? 'Alamat "${address.label}" dihapus.'
          : (res.message ?? 'Gagal menghapus alamat.'),
      type: res.isSuccess ? ToastType.info : ToastType.error,
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: widget.locationController,
      builder: (context, _) {
        final addresses = widget.locationController.savedAddresses;
        final isSyncing = widget.locationController.isSyncingAddresses;
        final syncError = widget.locationController.addressError;
        final selectedId =
            widget.locationController.activeLocation.selectedAddressId;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              width: double.infinity,
              child: Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.xs,
                children: [
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: AppSpacing.xs,
                    children: [
                      Text(
                        'Buku Alamat Saya (${addresses.length})',
                        style: textTheme.h3.copyWith(color: colors.textPrimary),
                      ),
                      if (isSyncing)
                        SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: colors.primaryBright,
                          ),
                        ),
                    ],
                  ),
                  ServioButton.outline(
                    label: 'Tambah Alamat',
                    icon: PhosphorIconsBold.plus,
                    isExpanded: false,
                    onPressed: () => _openAddEditSheet(context),
                  ),
                ],
              ),
            ),
            if (syncError != null) ...[
              const SizedBox(height: AppSpacing.sm),
              GlassContainer(
                key: const ValueKey('address_book_error_banner'),
                tier: GlassTier.solid,
                borderRadius: AppRadius.cardAll,
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.sm,
                ),
                child: Row(
                  children: [
                    Icon(
                      PhosphorIconsFill.warningCircle,
                      size: 16,
                      color: colors.warning,
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    Expanded(
                      child: Text(
                        syncError,
                        style: textTheme.caption.copyWith(
                          color: colors.textPrimary,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: isSyncing
                          ? null
                          : () => widget.locationController
                                .syncAddressesFromBackend(),
                      child: const Text('Perbarui'),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: AppSpacing.md),
            if (addresses.isEmpty && !isSyncing)
              GlassContainer(
                tier: GlassTier.solid,
                borderRadius: AppRadius.cardAll,
                padding: AppSpacing.cardPadding,
                child: Column(
                  children: [
                    Icon(
                      PhosphorIconsRegular.mapPinLine,
                      size: 28,
                      color: colors.textMuted,
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      'Belum ada alamat tersimpan.',
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            for (final address in addresses) ...[
              Builder(
                builder: (context) {
                  final isSelected = selectedId == address.id;
                  final cardInner = GlassContainer(
                    key: ValueKey('address_book_card_${address.id}'),
                    tier: GlassTier.solid,
                    borderRadius: AppRadius.cardAll,
                    padding: AppSpacing.cardPadding,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            if (widget.selectionMode) ...[
                              Icon(
                                isSelected
                                    ? PhosphorIconsFill.checkCircle
                                    : PhosphorIconsRegular.circle,
                                size: 20,
                                color: isSelected
                                    ? colors.primaryBright
                                    : colors.textMuted,
                              ),
                              const SizedBox(width: AppSpacing.xs),
                            ],
                            Expanded(
                              child: Wrap(
                                spacing: AppSpacing.xs,
                                runSpacing: AppSpacing.xs,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(
                                    address.label,
                                    style: textTheme.h3.copyWith(
                                      color: colors.textPrimary,
                                    ),
                                  ),
                                  if (address.isDefault)
                                    const StatusBadge(
                                      label: 'Alamat Utama',
                                      tone: StatusBadgeTone.success,
                                      compact: true,
                                    ),
                                  if (widget.selectionMode && isSelected)
                                    const StatusBadge(
                                      label: 'Terpilih',
                                      tone: StatusBadgeTone.primary,
                                      compact: true,
                                    ),
                                ],
                              ),
                            ),
                            IconButton(
                              onPressed: _mutatingAddressId == address.id
                                  ? null
                                  : () => _confirmDelete(context, address),
                              tooltip: 'Hapus alamat',
                              constraints: const BoxConstraints(
                                minWidth: 48,
                                minHeight: 48,
                              ),
                              icon: Icon(
                                PhosphorIconsRegular.trash,
                                size: 20,
                                color: colors.error,
                              ),
                            ),
                          ],
                        ),
                        Text(
                          '${address.recipientName} · ${address.phone}',
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text(
                          address.fullAddress,
                          style: textTheme.bodySecondary.copyWith(
                            color: colors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.md),
                        Wrap(
                          spacing: AppSpacing.sm,
                          runSpacing: AppSpacing.xs,
                          children: [
                            if (widget.selectionMode && !isSelected)
                              ServioButton.primary(
                                key: ValueKey(
                                  'address_book_select_${address.id}',
                                ),
                                label: 'Pilih',
                                isExpanded: false,
                                onPressed: () => widget.locationController
                                    .selectAddress(address),
                              ),
                            if (!address.isDefault)
                              ServioButton.outline(
                                label: 'Jadikan Utama',
                                isExpanded: false,
                                isLoading: _mutatingAddressId == address.id,
                                onPressed: _mutatingAddressId != null
                                    ? null
                                    : () => _setDefault(context, address),
                              ),
                            ServioButton.outline(
                              label: 'Ubah',
                              isExpanded: false,
                              onPressed: _mutatingAddressId != null
                                  ? null
                                  : () => _openAddEditSheet(
                                      context,
                                      editing: address,
                                    ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                  final card = (widget.selectionMode && isSelected)
                      ? DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: AppRadius.cardAll,
                            border: Border.all(
                              color: colors.primaryBright,
                              width: 1.5,
                            ),
                          ),
                          child: cardInner,
                        )
                      : cardInner;
                  if (!widget.selectionMode) return card;
                  return InkWell(
                    onTap: () =>
                        widget.locationController.selectAddress(address),
                    borderRadius: AppRadius.cardAll,
                    child: card,
                  );
                },
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
          ],
        );
      },
    );
  }
}
