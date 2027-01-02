import 'dart:async';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/worker_portal_controller.dart';
import '../models/worker_operational_models.dart';
import '../services/worker_location_sync_helper.dart';

/// Non-blocking GPS Shift Check-In banner, H-1 hour window enforcement & monthly punctuality recap (`WORK-01`).
class WorkerCheckinAttendanceCard extends StatefulWidget {
  const WorkerCheckinAttendanceCard({
    super.key,
    required this.controller,
    this.onRefreshRecap,
    this.nowProvider,
  });

  final WorkerPortalController controller;
  final Future<void> Function()? onRefreshRecap;
  final DateTime Function()? nowProvider;

  @override
  State<WorkerCheckinAttendanceCard> createState() =>
      _WorkerCheckinAttendanceCardState();
}

class _WorkerCheckinAttendanceCardState
    extends State<WorkerCheckinAttendanceCard> {
  bool _showHistory = false;
  Timer? _windowTimer;
  String? _gpsWarningMessage;
  WorkerLocationPermissionStatus? _gpsWarningStatus;

  DateTime get _now => (widget.nowProvider ?? DateTime.now)();

  @override
  void initState() {
    super.initState();
    // Refresh countdown / unlock check-in button automatically once the H-1 hour window opens.
    _windowTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _windowTimer?.cancel();
    super.dispose();
  }

  Future<void> _handleCheckIn(BuildContext context) async {
    setState(() {
      _gpsWarningMessage = null;
      _gpsWarningStatus = null;
    });
    final res = await widget.controller.submitDailyCheckIn();
    if (!context.mounted) return;
    if (!res.success && widget.controller.lastCheckInGpsStatus != null) {
      setState(() {
        _gpsWarningMessage = res.message;
        _gpsWarningStatus = widget.controller.lastCheckInGpsStatus;
      });
    }
    FloatingToast.show(
      context,
      message: res.message,
      type: res.success ? ToastType.success : ToastType.error,
    );
  }

  Future<void> _openGpsSettings() async {
    if (_gpsWarningStatus == WorkerLocationPermissionStatus.deniedForever) {
      await Geolocator.openAppSettings();
    } else {
      await Geolocator.openLocationSettings();
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = widget.controller;
    final onRefreshRecap = widget.onRefreshRecap;
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final overview = controller.checkInOverview;
    final today = overview?.todayCheckIn;
    final isCheckedIn = today != null || controller.isCheckedIn;
    final rule =
        overview?.scheduleRule ??
        const WorkerCheckInRule(
          expectedTime: '08:30',
          graceMinutes: 15,
          timezone: 'Asia/Jakarta',
        );
    final summary =
        overview?.summary ??
        WorkerCheckInSummary(
          totalDays: isCheckedIn ? 1 : 0,
          onTimeCount: isCheckedIn ? 1 : 0,
          lateCount: 0,
          punctualityRatePercent: isCheckedIn ? 100 : 0,
        );
    final orgName = controller.providerOrganizationName;
    final recentItems =
        overview?.items.take(3).toList(growable: false) ??
        const <WorkerCheckInRecord>[];

    return Container(
      decoration: BoxDecoration(
        color: colors.skyLight,
        borderRadius: AppRadius.cardAll,
        border: Border.all(color: colors.primaryInk.withValues(alpha: 0.22)),
      ),
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              ServioIconWell.tinted(
                icon: PhosphorIconsFill.mapPinArea,
                tint: isCheckedIn ? colors.successSubtle : colors.warningSubtle,
                ink: isCheckedIn ? colors.successInk : colors.warningInk,
                size: 38,
                iconSize: 18,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Absensi hari ini',
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                    if (orgName != null && orgName.isNotEmpty)
                      Text(
                        orgName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.microLabel.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                  ],
                ),
              ),
              IconButton(
                key: const Key('worker_checkin_refresh_btn'),
                tooltip: 'Perbarui absensi',
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                onPressed: controller.isSyncing
                    ? null
                    : () => (onRefreshRecap ?? controller.loadCheckInRecap)(),
                icon: Icon(
                  PhosphorIconsRegular.arrowsClockwise,
                  size: 18,
                  color: colors.primaryInk,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          if (!isCheckedIn)
            _PendingCheckInBanner(
              rule: rule,
              now: _now,
              isSubmitting: controller.isSubmitting,
              gpsWarningMessage: _gpsWarningMessage,
              gpsWarningStatus: _gpsWarningStatus,
              onOpenGpsSettings: _openGpsSettings,
              onSubmit: () => _handleCheckIn(context),
            )
          else
            _CheckedInBanner(
              today: today,
              rule: rule,
              fallbackLabel: controller.lastCheckInLabel,
            ),
          const SizedBox(height: AppSpacing.md),
          Text(
            'Rekap bulan ini',
            style: textTheme.caption.copyWith(
              color: colors.textSecondary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          LayoutBuilder(
            builder: (context, constraints) {
              final textScale = MediaQuery.textScalerOf(context).scale(1.0);
              final useTwoColumn =
                  constraints.maxWidth < 330 || textScale > 1.15;
              final tiles = [
                _RecapTile(
                  label: 'Hadir',
                  value: '${summary.totalDays}',
                  toneColor: colors.primaryInk,
                  tintColor: colors.skyLight,
                ),
                _RecapTile(
                  label: 'Tepat Waktu',
                  value: '${summary.onTimeCount}',
                  toneColor: colors.successInk,
                  tintColor: colors.successSubtle,
                ),
                _RecapTile(
                  label: 'Terlambat',
                  value: '${summary.lateCount}',
                  toneColor: summary.lateCount > 0
                      ? colors.errorInk
                      : colors.warningInk,
                  tintColor: summary.lateCount > 0
                      ? colors.errorSubtle
                      : colors.warningSubtle,
                ),
                _RecapTile(
                  label: 'Tepat waktu',
                  value: '${summary.punctualityRatePercent}%',
                  toneColor: summary.punctualityRatePercent >= 80
                      ? colors.successInk
                      : colors.warningInk,
                  tintColor: summary.punctualityRatePercent >= 80
                      ? colors.successSubtle
                      : colors.warningSubtle,
                ),
              ];

              if (useTwoColumn) {
                return Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(child: tiles[0]),
                          const SizedBox(width: AppSpacing.xs),
                          Expanded(child: tiles[1]),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(child: tiles[2]),
                          const SizedBox(width: AppSpacing.xs),
                          Expanded(child: tiles[3]),
                        ],
                      ),
                    ),
                  ],
                );
              }

              return IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (var i = 0; i < tiles.length; i++) ...[
                      Expanded(child: tiles[i]),
                      if (i < tiles.length - 1)
                        const SizedBox(width: AppSpacing.xs),
                    ],
                  ],
                ),
              );
            },
          ),
          if (recentItems.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            InkWell(
              onTap: () => setState(() => _showHistory = !_showHistory),
              borderRadius: AppRadius.inputAll,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Riwayat absensi (${recentItems.length})',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    Icon(
                      _showHistory
                          ? PhosphorIconsRegular.caretUp
                          : PhosphorIconsRegular.caretDown,
                      size: 16,
                      color: colors.textSecondary,
                    ),
                  ],
                ),
              ),
            ),
            if (_showHistory) ...[
              const SizedBox(height: AppSpacing.xs),
              for (var i = 0; i < recentItems.length; i++) ...[
                _CheckInHistoryRow(item: recentItems[i]),
                if (i < recentItems.length - 1)
                  Divider(height: 1, color: colors.border),
              ],
            ],
          ],
        ],
      ),
    );
  }
}

class _PendingCheckInBanner extends StatelessWidget {
  const _PendingCheckInBanner({
    required this.rule,
    required this.now,
    required this.isSubmitting,
    required this.onSubmit,
    this.gpsWarningMessage,
    this.gpsWarningStatus,
    this.onOpenGpsSettings,
  });

  final WorkerCheckInRule rule;
  final DateTime now;
  final bool isSubmitting;
  final VoidCallback onSubmit;
  final String? gpsWarningMessage;
  final WorkerLocationPermissionStatus? gpsWarningStatus;
  final VoidCallback? onOpenGpsSettings;

  String _formatCountdown(Duration d) {
    final totalMinutes = (d.inSeconds / 60).ceil();
    if (totalMinutes < 60) {
      return '$totalMinutes menit';
    }
    final hours = totalMinutes ~/ 60;
    final mins = totalMinutes % 60;
    if (mins == 0) return '$hours jam';
    return '$hours jam $mins menit';
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final earliestTime = rule.resolvedEarliestTime;
    final isWindowOpen = rule.isWindowOpenAt(now);
    final timeUntilOpen = rule.timeUntilOpenAt(now);
    final showGpsSettingsBtn =
        gpsWarningStatus == WorkerLocationPermissionStatus.serviceDisabled ||
        gpsWarningStatus == WorkerLocationPermissionStatus.deniedForever;

    return Container(
      key: const Key('worker_checkin_reminder_banner'),
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: isWindowOpen ? colors.warningSubtle : colors.surfaceCard,
        borderRadius: AppRadius.inputAll,
        border: isWindowOpen
            ? null
            : Border.all(color: colors.primaryInk.withValues(alpha: 0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: AppSpacing.xs,
            runSpacing: AppSpacing.xs,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusBadge(
                label: isWindowOpen ? 'Belum absen' : 'Belum dibuka',
                icon: isWindowOpen
                    ? PhosphorIconsFill.warningCircle
                    : PhosphorIconsFill.clock,
                tone: isWindowOpen
                    ? StatusBadgeTone.warning
                    : StatusBadgeTone.info,
                compact: true,
              ),
              Text(
                'Batas check-in ${rule.expectedTime} WIB · toleransi ${rule.graceMinutes} menit',
                style: AppTypography.tabularStyle(
                  textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.sm,
              vertical: AppSpacing.xs,
            ),
            decoration: BoxDecoration(
              color: isWindowOpen
                  ? colors.surfaceCard.withValues(alpha: 0.72)
                  : colors.skyLight,
              borderRadius: AppRadius.xsAll,
            ),
            child: Row(
              children: [
                Icon(
                  isWindowOpen
                      ? PhosphorIconsFill.gpsFix
                      : PhosphorIconsFill.lockKey,
                  size: 14,
                  color: isWindowOpen ? colors.warningInk : colors.primaryInk,
                ),
                const SizedBox(width: AppSpacing.xs),
                Expanded(
                  child: Text(
                    isWindowOpen
                        ? 'Check-in dibuka sejak $earliestTime WIB (H-1 jam). Wajib aktifkan GPS saat check-in.'
                        : 'Check-in dibuka mulai $earliestTime WIB (H-1 jam sebelum batas check-in) · sisa ${_formatCountdown(timeUntilOpen)}.',
                    style: textTheme.microLabel.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            isWindowOpen
                ? 'Nyalakan GPS perangkat lalu tekan tombol di bawah. Lokasimu otomatis tampil di halaman penyedia jasa.'
                : 'Tombol check-in akan aktif otomatis pada pukul $earliestTime WIB. Pastikan GPS aktif saat waktu check-in tiba.',
            style: textTheme.caption.copyWith(color: colors.textPrimary),
          ),
          if (gpsWarningMessage != null && gpsWarningMessage!.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            Container(
              key: const Key('worker_checkin_gps_warning'),
              padding: const EdgeInsets.all(AppSpacing.sm),
              decoration: BoxDecoration(
                color: colors.errorSubtle,
                borderRadius: AppRadius.xsAll,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        PhosphorIconsFill.warningCircle,
                        size: 16,
                        color: colors.errorInk,
                      ),
                      const SizedBox(width: AppSpacing.xs),
                      Expanded(
                        child: Text(
                          gpsWarningMessage!,
                          style: textTheme.microLabel.copyWith(
                            color: colors.errorInk,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (showGpsSettingsBtn && onOpenGpsSettings != null) ...[
                    const SizedBox(height: AppSpacing.xs),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton.icon(
                        key: const Key('worker_checkin_open_gps_settings_btn'),
                        onPressed: onOpenGpsSettings,
                        icon: Icon(
                          PhosphorIconsBold.gearSix,
                          size: 14,
                          color: colors.errorInk,
                        ),
                        label: Text(
                          gpsWarningStatus ==
                                  WorkerLocationPermissionStatus.deniedForever
                              ? 'Buka Pengaturan Izin'
                              : 'Aktifkan GPS',
                          style: textTheme.microLabel.copyWith(
                            color: colors.errorInk,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
          const SizedBox(height: AppSpacing.sm),
          ServioButton.workerHighContrast(
            key: const Key('worker_checkin_gps_btn'),
            label: !isWindowOpen
                ? 'Belum dibuka ($earliestTime WIB)'
                : isSubmitting
                ? 'Mengambil lokasi GPS...'
                : 'Check-In Sekarang (GPS)',
            icon: isWindowOpen
                ? PhosphorIconsBold.mapPin
                : PhosphorIconsBold.clock,
            workerTone: isWindowOpen
                ? WorkerButtonTone.warning
                : WorkerButtonTone.primary,
            onPressed: (!isWindowOpen || isSubmitting) ? null : onSubmit,
          ),
        ],
      ),
    );
  }
}

class _CheckedInBanner extends StatelessWidget {
  const _CheckedInBanner({
    required this.today,
    required this.rule,
    required this.fallbackLabel,
  });

  final WorkerCheckInRecord? today;
  final WorkerCheckInRule rule;
  final String? fallbackLabel;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final isLate = today != null && !today!.isOnTime;
    final bgColor = isLate ? colors.warningSubtle : colors.successSubtle;
    final statusText = today != null
        ? (today!.isOnTime
              ? 'Tepat Waktu'
              : 'Terlambat ${WorkerPortalRemoteSync.formatLateDuration(today!.lateMinutes)}')
        : 'Sudah absen';
    final hasLocationLabel =
        today != null && today!.locationLabel?.trim().isNotEmpty == true;
    final locText = today != null
        ? (hasLocationLabel ? today!.locationLabel!.trim() : null)
        : (fallbackLabel ?? 'Sudah absen hari ini');

    return Container(
      key: const Key('worker_checkin_completed_banner'),
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: AppRadius.inputAll,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: AppSpacing.xs,
            runSpacing: AppSpacing.xs,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusBadge(
                label: statusText,
                icon: isLate
                    ? PhosphorIconsFill.clockCountdown
                    : PhosphorIconsFill.checkCircle,
                tone: isLate
                    ? StatusBadgeTone.warning
                    : StatusBadgeTone.success,
                compact: true,
              ),
              if (today?.checkedInAt != null)
                Text(
                  '${WorkerPortalRemoteSync.formatWibTime(today!.checkedInAt!)} WIB',
                  style: AppTypography.tabularStyle(
                    textTheme.microLabel.copyWith(
                      color: colors.textSecondary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          ),
          if (locText != null) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              locText,
              style: textTheme.caption.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ] else
            const SizedBox(height: AppSpacing.xs),
          if (today != null)
            Text(
              'GPS: ${today!.latitude.toStringAsFixed(5)}, ${today!.longitude.toStringAsFixed(5)} · Batas check-in ${rule.expectedTime} WIB',
              style: AppTypography.tabularStyle(
                textTheme.microLabel.copyWith(color: colors.textSecondary),
              ),
            ),
        ],
      ),
    );
  }
}

class _RecapTile extends StatelessWidget {
  const _RecapTile({
    required this.label,
    required this.value,
    required this.toneColor,
    required this.tintColor,
  });

  final String label;
  final String value;
  final Color toneColor;
  final Color tintColor;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.xs,
        vertical: AppSpacing.sm,
      ),
      decoration: BoxDecoration(
        color: tintColor,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: toneColor.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTypography.tabularStyle(
              textTheme.h3.copyWith(color: toneColor),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: textTheme.microLabel.copyWith(color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _CheckInHistoryRow extends StatelessWidget {
  const _CheckInHistoryRow({required this.item});

  final WorkerCheckInRecord item;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final locLabel = item.locationLabel?.trim().isNotEmpty == true
        ? item.locationLabel!.trim()
        : '${item.latitude.toStringAsFixed(4)}, ${item.longitude.toStringAsFixed(4)}';

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          ServioIconWell.tinted(
            icon: item.isOnTime
                ? PhosphorIconsFill.checkCircle
                : PhosphorIconsFill.clockCountdown,
            tint: item.isOnTime ? colors.successSubtle : colors.warningSubtle,
            ink: item.isOnTime ? colors.successInk : colors.warningInk,
            size: 30,
            iconSize: 15,
            borderRadius: AppRadius.xsAll,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.workDate.isNotEmpty ? item.workDate : 'Hari ini',
                  style: AppTypography.tabularStyle(
                    textTheme.caption.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                Text(
                  locLabel,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.xs),
          Text(
            item.isOnTime
                ? 'Tepat Waktu'
                : 'Terlambat ${WorkerPortalRemoteSync.formatLateDuration(item.lateMinutes)}',
            style: textTheme.microLabel.copyWith(
              color: item.isOnTime ? colors.successInk : colors.warningInk,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}
