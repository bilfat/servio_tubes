import 'package:flutter/material.dart';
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

/// Non-blocking GPS Shift Check-In banner, status card & monthly punctuality recap (`WORK-01`).
class WorkerCheckinAttendanceCard extends StatefulWidget {
  const WorkerCheckinAttendanceCard({
    super.key,
    required this.controller,
    this.onRefreshRecap,
  });

  final WorkerPortalController controller;
  final Future<void> Function()? onRefreshRecap;

  @override
  State<WorkerCheckinAttendanceCard> createState() =>
      _WorkerCheckinAttendanceCardState();
}

class _WorkerCheckinAttendanceCardState
    extends State<WorkerCheckinAttendanceCard> {
  bool _showHistory = false;

  Future<void> _handleCheckIn(BuildContext context) async {
    final res = await widget.controller.submitDailyCheckIn();
    if (!context.mounted) return;
    FloatingToast.show(
      context,
      message: res.message,
      type: res.success ? ToastType.success : ToastType.error,
    );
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
              isSubmitting: controller.isSubmitting,
              onSubmit: () => _handleCheckIn(context),
            )
          else
            _CheckedInBanner(
              today: today,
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
    required this.isSubmitting,
    required this.onSubmit,
  });

  final WorkerCheckInRule rule;
  final bool isSubmitting;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      key: const Key('worker_checkin_reminder_banner'),
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: colors.warningSubtle,
        borderRadius: AppRadius.inputAll,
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
              const StatusBadge(
                label: 'Belum absen',
                icon: PhosphorIconsFill.warningCircle,
                tone: StatusBadgeTone.warning,
                compact: true,
              ),
              Text(
                'Masuk jam ${rule.expectedTime} WIB · toleransi ${rule.graceMinutes} menit',
                style: AppTypography.tabularStyle(
                  textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Absen dulu sebelum berangkat. Lokasimu tercatat lewat GPS.',
            style: textTheme.caption.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.sm),
          ServioButton.workerHighContrast(
            key: const Key('worker_checkin_gps_btn'),
            label: isSubmitting ? 'Mengambil lokasi...' : 'Absen sekarang',
            icon: PhosphorIconsBold.mapPin,
            workerTone: WorkerButtonTone.warning,
            onPressed: isSubmitting ? null : onSubmit,
          ),
        ],
      ),
    );
  }
}

class _CheckedInBanner extends StatelessWidget {
  const _CheckedInBanner({required this.today, required this.fallbackLabel});

  final WorkerCheckInRecord? today;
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
              'GPS: ${today!.latitude.toStringAsFixed(5)}, ${today!.longitude.toStringAsFixed(5)}',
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
