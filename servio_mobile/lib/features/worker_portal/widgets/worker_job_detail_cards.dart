import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/servio_route_map_card.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../service_orders/models/service_order_enums.dart';
import '../../service_orders/models/service_order_models.dart';
import '../../service_orders/widgets/work_proof_card.dart';

/// Dedicated rose cancellation / rejection card with S-Pay refund box.
class WorkerCancelledRefundCard extends StatelessWidget {
  const WorkerCancelledRefundCard({super.key, required this.order});

  final ServiceOrderModel order;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final isWorkerRejected =
        order.assignmentStatus == 'REJECTED' &&
        order.mainStatus != ServiceOrderMainStatus.cancelled;
    final isRejected =
        order.assignmentStatus == 'REJECTED' ||
        order.subStatus == ServiceOrderSubStatus.cancelledProviderRejected;
    final refundAmount = order.refundAmountIdr;
    final actorName =
        order.cancelledByName ??
        (isRejected ? order.providerName : 'Pelanggan / Sistem');
    final timestampText =
        order.cancelledAtLabel ??
        (isWorkerRejected
            ? 'Dikembalikan ke bengkel untuk ditugaskan lagi'
            : 'Dibatalkan / dihentikan oleh sistem');
    final reasonText = (order.cancelReason?.trim().isNotEmpty ?? false)
        ? order.cancelReason!.trim()
        : (isWorkerRejected
            ? 'Penugasan ditolak oleh teknisi.'
            : 'Pesanan tidak dapat dilanjutkan.');

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.errorSubtle,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.error.withValues(alpha: 0.45)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(PhosphorIconsFill.xCircle, size: 22, color: colors.error),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isWorkerRejected
                          ? 'Penugasan Ditolak — Dikembalikan ke Antrean Provider'
                          : isRejected
                          ? 'Penugasan Ditolak / Dikembalikan'
                          : 'Pesanan Telah Dibatalkan',
                      style: textTheme.h3.copyWith(color: colors.errorInk),
                    ),
                    Text(
                      timestampText,
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              StatusBadge(
                label: isWorkerRejected ? 'Ditolak' : 'Status: Batal',
                tone: StatusBadgeTone.error,
                compact: true,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Container(
            width: double.infinity,
            padding: AppSpacing.cardPadding,
            decoration: BoxDecoration(
              color: colors.surfaceCard,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.error.withValues(alpha: 0.25)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  children: [
                    Text(
                      'Alasan Pembatalan / Penolakan',
                      style: textTheme.microLabel.copyWith(color: colors.errorInk),
                    ),
                    Text(
                      'Pihak: $actorName',
                      style: textTheme.microLabel.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  '"$reasonText"',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (isWorkerRejected)
            Container(
              width: double.infinity,
              padding: AppSpacing.cardPadding,
              decoration: BoxDecoration(
                color: colors.infoSubtle,
                borderRadius: AppRadius.inputAll,
                border: Border.all(color: colors.info.withValues(alpha: 0.35)),
              ),
              child: Text(
                'Pesanan tidak dibatalkan. Penugasan Anda dikembalikan ke antrean provider untuk ditugaskan ulang ke teknisi lain.',
                style: textTheme.caption.copyWith(
                  color: colors.textSecondary,
                ),
              ),
            )
          else if (refundAmount != null && refundAmount > 0)
            Container(
              width: double.infinity,
              padding: AppSpacing.cardPadding,
              decoration: BoxDecoration(
                color: colors.successSubtle,
                borderRadius: AppRadius.inputAll,
                border: Border.all(color: colors.success.withValues(alpha: 0.35)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: AppSpacing.sm,
                    runSpacing: AppSpacing.xs,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            PhosphorIconsFill.shieldCheck,
                            size: 16,
                            color: colors.success,
                          ),
                          const SizedBox(width: AppSpacing.xs),
                          Flexible(
                            child: Text(
                              'Pengembalian Dana S-Pay',
                              style: textTheme.caption.copyWith(
                                color: colors.textPrimary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const StatusBadge(
                        label: 'Refund S-Pay',
                        tone: StatusBadgeTone.success,
                        compact: true,
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  SizedBox(
                    width: double.infinity,
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: AppSpacing.sm,
                      runSpacing: AppSpacing.xs,
                      children: [
                        Text(
                          'Nominal Biaya Survei / Diagnosis:',
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                        Text(
                          refundAmount > 0
                              ? CurrencyFormatter.formatIdr(refundAmount)
                              : '-',
                          style: AppTypography.tabularStyle(
                            textTheme.bodyPrimary.copyWith(
                              color: colors.successInk,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    'Dana yang memenuhi syarat pengembalian diteruskan ke saldo dompet S-Pay pelanggan (biaya diagnosis tidak dikembalikan setelah survei selesai).',
                    style: textTheme.microLabel.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// Callout banner when `order.followUpDraft != null`.
class WorkerFollowUpOfferCard extends StatelessWidget {
  const WorkerFollowUpOfferCard({
    super.key,
    required this.onOpenFollowUp,
    this.draft,
  });

  final VoidCallback onOpenFollowUp;
  final WorkerFollowUpDraftModel? draft;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final draftStatus = (draft?.status ?? 'DRAFT').toUpperCase();
    final isDraft = draftStatus == 'DRAFT';
    final isActivated = draftStatus == 'ACTIVATED';
    final isExpired = draftStatus == 'EXPIRED';
    final hasDate = draft?.recommendedDate?.trim().isNotEmpty == true;
    final hasSlot = draft?.recommendedSlot?.trim().isNotEmpty == true;
    final hasNotes = draft?.notes?.trim().isNotEmpty == true;
    final hasActivatedId = draft?.activatedOrderId?.trim().isNotEmpty == true;

    final Color bgColor = isActivated
        ? colors.successSubtle
        : isExpired
            ? colors.surfaceSubtle
            : colors.warningSubtle;
    final Color borderColor = isActivated
        ? colors.success.withValues(alpha: 0.45)
        : isExpired
            ? colors.border
            : colors.warning.withValues(alpha: 0.45);
    final Color iconColor = isActivated
        ? colors.success
        : isExpired
            ? colors.textSecondary
            : colors.warning;

    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    isActivated
                        ? PhosphorIconsFill.checkCircle
                        : isExpired
                            ? PhosphorIconsRegular.clockCountdown
                            : PhosphorIconsFill.arrowClockwise,
                    size: 18,
                    color: iconColor,
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  Flexible(
                    child: Text(
                      isActivated
                          ? 'Order Lanjutan Aktif'
                          : isExpired
                              ? 'Usulan jadwal lanjutan kedaluwarsa'
                              : 'Tersedia Opsi Lanjutkan Perbaikan',
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              if (isDraft)
                ServioButton.workerHighContrast(
                  label: 'Lanjutkan Perbaikan',
                  workerTone: WorkerButtonTone.warning,
                  isExpanded: false,
                  onPressed: onOpenFollowUp,
                )
              else
                StatusBadge(
                  label: isActivated
                      ? (hasActivatedId
                            ? '#${draft!.activatedOrderId!.trim()}'
                            : 'AKTIF')
                      : 'KEDALUWARSA',
                  tone: isActivated
                      ? StatusBadgeTone.success
                      : StatusBadgeTone.neutral,
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            isActivated
                ? 'Pelanggan telah mengonfirmasi kunjungan lanjutan (Rp 0)${hasActivatedId ? ' — Order #${draft!.activatedOrderId!.trim()}' : ''}.'
                : isExpired
                    ? 'Masa berlaku draft kunjungan lanjutan ini telah berakhir.'
                    : 'Menunggu konfirmasi pelanggan. Hasil pemeriksaan sebelumnya tersimpan dan kunjungan lanjutan bebas biaya diagnosa kedua (Rp 0).',
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
          if (isDraft && (hasNotes || hasDate || hasSlot)) ...[
            const SizedBox(height: AppSpacing.xs),
            if (hasNotes)
              Text(
                'Catatan: ${draft!.notes!.trim()}',
                style: textTheme.caption.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            if (hasDate || hasSlot)
              Text(
                'Rekomendasi Jadwal: ${draft?.recommendedDate ?? '-'} ${hasSlot ? '(${draft!.recommendedSlot})' : ''}',
                style: textTheme.microLabel.copyWith(
                  color: colors.primaryBright,
                  fontWeight: FontWeight.w600,
                ),
              ),
          ],
        ],
      ),
    );
  }
}

/// Assigned Technician Profile Card (`Teknisi Bertugas Resmi`).
class WorkerAssignedProfileCard extends StatelessWidget {
  const WorkerAssignedProfileCard({super.key, required this.order});

  final ServiceOrderModel order;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final workerName = order.workerName?.trim().isNotEmpty == true
        ? order.workerName!.trim()
        : 'Teknisi';

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            children: [
              Text(
                'Teknisi Bertugas Resmi',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const StatusBadge(
                label: 'Teknisi Terverifikasi',
                icon: PhosphorIconsFill.sealCheck,
                tone: StatusBadgeTone.success,
                compact: true,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: colors.skyLight,
                  borderRadius: AppRadius.inputAll,
                  border: Border.all(color: colors.border),
                ),
                alignment: Alignment.center,
                child: Icon(
                  PhosphorIconsFill.userCircle,
                  size: 30,
                  color: colors.primaryBright,
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      workerName,
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if ((order.workerPhone ?? '').trim().isNotEmpty)
                      Text(
                        order.workerPhone!.trim(),
                        style: AppTypography.tabularStyle(
                          textTheme.caption.copyWith(color: colors.textSecondary),
                        ),
                      ),
                    if (order.workerRating != null)
                      Text(
                        'Rating ${order.workerRating!.toStringAsFixed(1)} · ${order.providerName}',
                        style: textTheme.microLabel.copyWith(
                          color: colors.successInk,
                        ),
                      ),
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

/// Customer Contact, Address, Schedule, Delay Report & Route Maps Card.
class WorkerCustomerLocationCard extends StatelessWidget {
  const WorkerCustomerLocationCard({
    super.key,
    required this.order,
    this.onReportDelay,
    this.urlLauncher,
  });

  final ServiceOrderModel order;
  final VoidCallback? onReportDelay;
  final Future<bool> Function(Uri uri)? urlLauncher;

  /// Resolves safe `(origin, destination)` route coordinates for a worker visit, or `null` if destination missing.
  static ({LatLng origin, LatLng destination})? resolveRouteEndpoints(
    ServiceOrderModel order,
  ) {
    final destLat =
        order.destinationLat ??
        (order.trackingLat != 0 ? order.trackingLat : null);
    final destLng =
        order.destinationLng ??
        (order.trackingLng != 0 ? order.trackingLng : null);
    if (destLat == null || destLng == null) return null;
    var origLat = order.trackingLat != 0 ? order.trackingLat : destLat - 0.012;
    var origLng = order.trackingLng != 0 ? order.trackingLng : destLng - 0.012;
    if ((origLat - destLat).abs() < 0.0001 &&
        (origLng - destLng).abs() < 0.0001) {
      origLat = destLat - 0.012;
      origLng = destLng - 0.012;
    }
    return (origin: LatLng(origLat, origLng), destination: LatLng(destLat, destLng));
  }

  /// Launches Customer Phone / WhatsApp selector cleanly from any worker detail view.
  static Future<void> showContactSheet(
    BuildContext context,
    ServiceOrderModel order, {
    Future<bool> Function(Uri uri)? urlLauncher,
  }) async {
    await _launchContactSheetImpl(
      context,
      order: order,
      urlLauncher: urlLauncher,
    );
  }

  static Future<void> _launchContactUri(
    BuildContext context, {
    required String rawPhone,
    required String customerName,
    required bool isWhatsApp,
    Future<bool> Function(Uri uri)? urlLauncher,
  }) async {
    final cleaned = rawPhone.replaceAll(RegExp(r'[^0-9+]'), '');
    if (cleaned.isEmpty) {
      FloatingToast.show(
        context,
        message: 'Nomor kontak pelanggan tidak tersedia.',
        type: ToastType.warning,
      );
      return;
    }
    final waPhone = cleaned.startsWith('0')
        ? '62${cleaned.substring(1)}'
        : cleaned.replaceFirst('+', '');
    final uri = isWhatsApp
        ? Uri.parse('https://wa.me/$waPhone')
        : Uri(scheme: 'tel', path: cleaned);

    var launched = false;
    try {
      launched = await (urlLauncher ??
          (u) => launchUrl(u, mode: LaunchMode.externalApplication))(uri);
    } catch (_) {
      launched = false;
    }
    if (!context.mounted) return;
    FloatingToast.show(
      context,
      message: launched
          ? (isWhatsApp
              ? 'Membuka WhatsApp untuk $customerName ($rawPhone).'
              : 'Membuka panggilan telepon ke $customerName ($rawPhone).')
          : 'Perangkat tidak dapat membuka ${isWhatsApp ? 'WhatsApp' : 'aplikasi telepon'} ($rawPhone).',
      type: launched ? ToastType.success : ToastType.info,
    );
  }

  static Future<void> _launchContactSheetImpl(
    BuildContext context, {
    required ServiceOrderModel order,
    Future<bool> Function(Uri uri)? urlLauncher,
  }) async {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final name = order.customerName?.trim().isNotEmpty == true
        ? order.customerName!.trim()
        : 'Pelanggan';
    final rawPhone = order.customerPhone?.trim() ?? '';
    final phoneDisplay = rawPhone.isNotEmpty ? rawPhone : '-';

    final isWhatsApp = await ServioBottomSheet.show<bool>(
      context,
      title: 'Hubungi Pelanggan',
      subtitle: '$name · $phoneDisplay',
      child: Builder(
        builder: (sheetCtx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: AppSpacing.cardPadding,
              decoration: BoxDecoration(
                color: colors.surfaceSoft,
                borderRadius: AppRadius.inputAll,
                border: Border.all(color: colors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: textTheme.bodyPrimary.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    phoneDisplay,
                    style: AppTypography.tabularStyle(
                      textTheme.bodySecondary.copyWith(
                        color: colors.primaryBright,
                      ),
                    ),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    '${order.addressStreet}, ${order.cityLabel}',
                    style: textTheme.caption.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            ServioButton.workerHighContrast(
              key: const Key('worker_contact_tel_btn'),
              label: 'Telepon Pelanggan',
              icon: PhosphorIconsFill.phoneCall,
              workerTone: WorkerButtonTone.success,
              onPressed: () => Navigator.of(sheetCtx).pop(false),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              key: const Key('worker_contact_wa_btn'),
              label: 'WhatsApp Pelanggan',
              icon: PhosphorIconsRegular.whatsappLogo,
              onPressed: () => Navigator.of(sheetCtx).pop(true),
            ),
          ],
        ),
      ),
    );
    if (isWhatsApp == null || !context.mounted) return;
    await _launchContactUri(
      context,
      rawPhone: rawPhone,
      customerName: name,
      isWhatsApp: isWhatsApp,
      urlLauncher: urlLauncher,
    );
  }

  Future<void> _showContactSheet(BuildContext context) {
    return _launchContactSheetImpl(
      context,
      order: order,
      urlLauncher: urlLauncher,
    );
  }

  Future<void> _showMapsPreviewSheet(BuildContext context) {
    final endpoints = resolveRouteEndpoints(order);
    if (endpoints == null) {
      FloatingToast.show(
        context,
        message: 'Koordinat lokasi pelanggan belum tersedia.',
        type: ToastType.warning,
      );
      return Future<void>.value();
    }

    return ServioBottomSheet.show<void>(
      context,
      title: 'Peta Rute Kunjungan',
      subtitle: order.fullFormattedAddress,
      stickyFooter: ServioButton.primary(
        label: 'Tutup Peta Rute',
        onPressed: () => Navigator.of(context).pop(),
      ),
      child: ServioRouteMapCard(
        origin: endpoints.origin,
        destination: endpoints.destination,
        trackingStatus: order.trackingActive
            ? order.trackingStatus
            : TrackingStatus.departed,
        originLabel: order.providerName,
        destinationLabel: order.fullFormattedAddress,
        workerName: order.workerName,
        originPinTag: 'Posisi Saya',
        destinationPinTag: 'Pelanggan',
        lastUpdatedLabel: order.trackingLastUpdatedLabel,
        isTelemetryStale: order.isTelemetryStale,
        backendEtaMinutes: order.trackingEtaMinutes > 0
            ? order.trackingEtaMinutes
            : null,
        backendDistanceKm: order.trackingDistanceKm > 0
            ? order.trackingDistanceKm
            : null,
        compact: true,
        mapHeight: 188,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final customerName = order.customerName?.trim().isNotEmpty == true
        ? order.customerName!.trim()
        : 'Pelanggan';
    final customerPhone = order.customerPhone?.trim().isNotEmpty == true
        ? order.customerPhone!.trim()
        : '-';

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Alamat Pengerjaan & Jadwal',
            style: textTheme.h3.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            children: [
              Icon(
                PhosphorIconsFill.user,
                size: 16,
                color: colors.primaryBright,
              ),
              const SizedBox(width: AppSpacing.xs),
              Expanded(
                child: Text(
                  '$customerName · $customerPhone',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            order.fullFormattedAddress,
            style: textTheme.bodyPrimary.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (order.addressNotes.isNotEmpty) ...[
            const SizedBox(height: 2),
            Text(
              'Patokan: ${order.addressNotes}',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Jadwal: ${order.scheduledDateLabel} · ${order.scheduledTimeLabel}',
            style: textTheme.caption.copyWith(
              color: colors.primaryBright,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (order.delayMinutes != null && order.delayMinutes! > 0) ...[
            const SizedBox(height: AppSpacing.sm),
            Container(
              key: const Key('worker_active_delay_banner'),
              width: double.infinity,
              padding: const EdgeInsets.all(AppSpacing.sm),
              decoration: BoxDecoration(
                color: colors.warningSubtle,
                borderRadius: AppRadius.inputAll,
                border: Border.all(
                  color: colors.warning.withValues(alpha: 0.45),
                ),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    PhosphorIconsFill.clockCountdown,
                    size: 16,
                    color: colors.warning,
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  Expanded(
                    child: Text(
                      'Terlambat +${order.delayMinutes} menit'
                      '${order.delayReason?.trim().isNotEmpty == true ? ' — Alasan: ${order.delayReason!.trim()}' : ''}',
                      style: textTheme.caption.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            children: [
              ServioButton.outline(
                label: 'Hubungi Pelanggan',
                icon: PhosphorIconsRegular.phone,
                isExpanded: false,
                onPressed: () => _showContactSheet(context),
              ),
              ServioButton.outline(
                label: 'Buka Peta Rute',
                icon: PhosphorIconsRegular.navigationArrow,
                isExpanded: false,
                onPressed: () => _showMapsPreviewSheet(context),
              ),
              if (onReportDelay != null &&
                  (order.subStatus == ServiceOrderSubStatus.workerAccepted ||
                      order.subStatus == ServiceOrderSubStatus.workerOtw))
                ServioButton.outline(
                  key: const Key('worker_report_delay_btn'),
                  label: 'Laporkan Keterlambatan',
                  icon: PhosphorIconsRegular.clockCountdown,
                  isExpanded: false,
                  onPressed: onReportDelay,
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Service & Warranty Info Card + Complaint Symptoms & Visual Thumbnails.
class WorkerServiceWarrantyComplaintCard extends StatelessWidget {
  const WorkerServiceWarrantyComplaintCard({super.key, required this.order});

  final ServiceOrderModel order;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final serviceModeLabel = order.serviceMode == 'WORKSHOP'
        ? 'Bengkel / Workshop'
        : 'Kunjungan ke Rumah';
    final subcat = order.subcategoryName?.trim().isNotEmpty == true
        ? order.subcategoryName!.trim()
        : (order.categoryName ?? 'Layanan Terstandar');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Layanan Dipesan & Garansi',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.sm),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 64,
                    height: 64,
                    child: ServioPhotoPreviewArt(
                      label: order.serviceThumbnailLabel ?? order.serviceTitle,
                      kind: ServioPhotoArtKind.after,
                      height: 64,
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Wrap(
                          spacing: AppSpacing.xs,
                          runSpacing: AppSpacing.xs,
                          children: [
                            StatusBadge(
                              label: subcat,
                              tone: StatusBadgeTone.info,
                              compact: true,
                            ),
                            StatusBadge(
                              label: serviceModeLabel,
                              tone: StatusBadgeTone.neutral,
                              compact: true,
                            ),
                          ],
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text(
                          order.serviceTitle,
                          style: textTheme.bodyPrimary.copyWith(
                            color: colors.textPrimary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        Text(
                          order.providerName,
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              if (order.warrantyDays > 0) ...[
                StatusBadge(
                  label: 'Garansi ${order.warrantyDays} Hari Servio',
                  icon: PhosphorIconsFill.shieldCheck,
                  tone: StatusBadgeTone.success,
                  compact: true,
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Jaminan purnajual terproteksi: Perbaikan ulang gratis untuk kendala komponen yang sama selama ${order.warrantyDays} hari kalender.',
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ] else
                const StatusBadge(
                  label: 'Tanpa Garansi Tambahan',
                  tone: StatusBadgeTone.neutral,
                  compact: true,
                ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Keluhan & Foto Kerusakan Awal',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                '${order.brand} — ${order.issueDetails}',
                style: textTheme.bodySecondary.copyWith(
                  color: colors.textPrimary,
                ),
              ),
              if (order.symptoms.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: AppSpacing.xs,
                  runSpacing: AppSpacing.xs,
                  children: [
                    for (final sym in order.symptoms)
                      StatusBadge(
                        label: sym,
                        tone: StatusBadgeTone.warning,
                        compact: true,
                      ),
                  ],
                ),
              ],
              if (order.attachmentNames.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [
                    for (final photo in order.attachmentNames)
                      SizedBox(
                        width: 120,
                        child: InkWell(
                          onTap: () => showProofPhotoPreviewSheet(
                            context,
                            stageTag: 'KELUHAN',
                            fileName: photo,
                          ),
                          borderRadius: AppRadius.inputAll,
                          child: ServioPhotoPreviewArt(
                            label: photo,
                            kind: ServioPhotoArtKind.damage,
                            badgeText: 'KELUHAN',
                            height: 76,
                            showFooterLabel: true,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
