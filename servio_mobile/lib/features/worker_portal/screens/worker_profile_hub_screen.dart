import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/network/api_config.dart';
import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_shadows.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/theme_switcher_tile.dart';
import '../controllers/worker_portal_controller.dart';
import '../widgets/worker_gps_telemetry_card.dart';
import '../widgets/worker_photo_gallery_field.dart';

/// Complete Shopee-style Worker Profil Hub (`WORK-05`, `/worker/profile`).
class WorkerProfileHubScreen extends StatefulWidget {
  const WorkerProfileHubScreen({
    super.key,
    required this.session,
    required this.themeController,
    required this.onLogout,
    this.controller,
    this.onOpenGuide,
    this.onOpenJobsCompleted,
  });

  final AppSessionController session;
  final ThemeController themeController;
  final VoidCallback onLogout;
  final WorkerPortalController? controller;
  final VoidCallback? onOpenGuide;
  final VoidCallback? onOpenJobsCompleted;

  @override
  State<WorkerProfileHubScreen> createState() => _WorkerProfileHubScreenState();
}

class _WorkerProfileHubScreenState extends State<WorkerProfileHubScreen> {
  WorkerPortalController? _ownedController;

  WorkerPortalController get _controller =>
      widget.controller ?? (_ownedController ??= WorkerPortalController());

  bool _isUploadingAvatar = false;

  @override
  void dispose() {
    _ownedController?.dispose();
    super.dispose();
  }

  Future<void> _openPhotoSheet() async {
    final user = widget.session.currentUser;
    final hasAnyPhoto =
        (user?.avatarUrl?.trim().isNotEmpty ?? false) ||
        (_controller.avatarLabel?.trim().isNotEmpty ?? false) ||
        (user?.avatarLabel?.trim().isNotEmpty ?? false);

    final action = await ServioBottomSheet.show<String>(
      context,
      title: 'Foto Profil Teknisi',
      subtitle: 'Maks. 5 MB · Terlihat oleh pelanggan saat penugasan aktif',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ServioButton.primary(
            key: const Key('worker_avatar_camera_btn'),
            label: 'Ambil Foto Kamera',
            icon: PhosphorIconsRegular.camera,
            onPressed: () => Navigator.of(context).pop('CAMERA'),
          ),
          const SizedBox(height: AppSpacing.sm),
          ServioButton.outline(
            key: const Key('worker_avatar_gallery_btn'),
            label: 'Pilih dari Galeri',
            icon: PhosphorIconsRegular.images,
            onPressed: () => Navigator.of(context).pop('GALLERY'),
          ),
          if (hasAnyPhoto) ...[
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              key: const Key('worker_avatar_remove_btn'),
              label: 'Hapus Foto Profil',
              icon: PhosphorIconsRegular.trash,
              onPressed: () => Navigator.of(context).pop('REMOVE'),
            ),
          ],
        ],
      ),
    );
    if (action == null || !mounted) return;
    if (action == 'REMOVE') {
      setState(() => _isUploadingAvatar = true);
      final res = await widget.session.updateProfile(
        displayName: user?.name ?? 'Teknisi',
        clearAvatar: true,
        clearAvatarLabel: true,
      );
      _controller.removeAvatar();
      if (!mounted) return;
      setState(() => _isUploadingAvatar = false);
      FloatingToast.show(
        context,
        message: res.isSuccess
            ? 'Foto profil dikembalikan ke inisial.'
            : (res.message ?? 'Gagal menghapus foto profil.'),
        type: res.isSuccess ? ToastType.info : ToastType.error,
      );
      return;
    }

    final source =
        action == 'CAMERA' ? ImageSource.camera : ImageSource.gallery;
    final picked = await WorkerPhotoGalleryField.pickImageBytes(source);
    if (!mounted) return;
    if (picked.unsupported || picked.bytes == null || picked.name == null) {
      if (picked.unsupported && mounted) {
        FloatingToast.show(
          context,
          message: 'Pemilih foto tidak tersedia di perangkat ini.',
          type: ToastType.warning,
        );
      }
      return;
    }

    final uploadBytes = picked.bytes!;
    final uploadName = picked.name!;

    setState(() => _isUploadingAvatar = true);
    final res = await widget.session.uploadProfileAvatar(
      bytes: uploadBytes,
      filename: uploadName,
      avatarLabel: uploadName,
    );
    if (!mounted) return;
    setState(() => _isUploadingAvatar = false);
    if (res.isSuccess) {
      _controller.updateAvatar(uploadName);
    }
    FloatingToast.show(
      context,
      message: res.isSuccess
          ? 'Foto profil berhasil diperbarui.'
          : (res.message ?? 'Gagal mengunggah foto profil.'),
      type: res.isSuccess ? ToastType.success : ToastType.error,
    );
  }

  Future<void> _openPasswordSheet() async {
    final changed = await ServioBottomSheet.show<bool>(
      context,
      title: 'Keamanan & Kata Sandi',
      subtitle: 'Ubah kata sandi akun teknisi Servio',
      child: _WorkerPasswordForm(session: widget.session),
    );
    if (changed == true && mounted) {
      FloatingToast.show(
        context,
        message: 'Kata sandi akun teknisi berhasil diperbarui.',
        type: ToastType.success,
      );
    }
  }

  Widget _buildProfileAvatar(
    BuildContext context, {
    required String? avatarUrl,
    required String? avatarLabel,
  }) {
    final colors = context.servioColors;
    final labelFallback = (avatarLabel != null && avatarLabel.trim().isNotEmpty)
        ? ClipOval(
            child: SizedBox(
              width: 56,
              height: 56,
              child: ServioPhotoPreviewArt(
                label: avatarLabel,
                kind: ServioPhotoArtKind.pod,
                height: 56,
              ),
            ),
          )
        : CircleAvatar(
            radius: 28,
            backgroundColor: colors.skyLight,
            child: Icon(
              PhosphorIconsFill.wrench,
              size: 26,
              color: colors.primaryInk,
            ),
          );

    final normalizedAvatar = avatarUrl?.trim();
    final isBackendPlaceholder = normalizedAvatar == '/brand/logo.png';
    final resolvedUrl = isBackendPlaceholder
        ? null
        : ApiConfig.resolveMediaUrl(
            normalizedAvatar,
            baseUrl: ApiConfig.identityBaseUrl,
          );
    final hasRemoteAvatar =
        resolvedUrl != null &&
        (resolvedUrl.startsWith('http://') ||
            resolvedUrl.startsWith('https://'));

    if (!hasRemoteAvatar) return labelFallback;

    return ClipOval(
      child: SizedBox(
        width: 56,
        height: 56,
        child: Image.network(
          resolvedUrl,
          fit: BoxFit.cover,
          errorBuilder: (_, _, _) => labelFallback,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([widget.session, _controller]),
      builder: (context, _) {
        final colors = context.servioColors;
        final textTheme = context.servioText;
        final isDark = context.isDarkMode;
        final user = widget.session.currentUser;
        final orgName =
            _controller.providerOrganizationName ??
            user?.organizationName ??
            'Mitra Penyedia Jasa';
        final employeeId = user?.employeeId ?? '-';
        final available = _controller.isAvailable;
        final avatarLabel = _controller.avatarLabel ?? user?.avatarLabel;
        final checkInOverview = _controller.checkInOverview;
        final checkInSummary = checkInOverview?.summary;
        final checkInStatusSummary = _controller.isCheckedIn
            ? (_controller.lastCheckInLabel ?? 'Sudah Check-In')
            : 'Belum Check-In Hari Ini';
        final punctualityLine = checkInSummary != null
            ? '${checkInSummary.onTimeCount}/${checkInSummary.totalDays} Tepat Waktu (${checkInSummary.punctualityRatePercent}%)'
            : (_controller.isCheckedIn ? 'Hadir Hari Ini' : 'Ketuk Dashboard untuk Check-In');

        return ListView(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            AppSpacing.md,
            AppSpacing.lg,
            AppSpacing.xxl,
          ),
          children: [
            // Calm Servio navy hero header card
            Container(
              padding: AppSpacing.heroPadding,
              decoration: BoxDecoration(
                gradient: ServioColorTokens.heroGradientFor(isDark),
                borderRadius: AppRadius.heroAll,
                border: isDark ? Border.all(color: colors.border) : null,
                boxShadow: AppShadows.card(isDark),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      InkWell(
                        key: const Key('worker_avatar_button'),
                        onTap: _isUploadingAvatar ? null : _openPhotoSheet,
                        borderRadius: AppRadius.pillAll,
                        child: _isUploadingAvatar
                            ? const SizedBox(
                                width: 56,
                                height: 56,
                                child: Center(
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: ServioColorTokens.onPrimary,
                                  ),
                                ),
                              )
                            : _buildProfileAvatar(
                                context,
                                avatarUrl: user?.avatarUrl,
                                avatarLabel: avatarLabel,
                              ),
                      ),
                      const SizedBox(width: AppSpacing.md),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user?.name ?? 'Teknisi',
                              style: textTheme.h2.copyWith(
                                color: ServioColorTokens.onPrimary,
                              ),
                            ),
                            Text(
                              'Naungan: $orgName',
                              key: const Key('worker_profile_org_name'),
                              style: textTheme.caption.copyWith(
                                color: ServioColorTokens.onPrimary.withValues(
                                  alpha: 0.9,
                                ),
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              'ID: $employeeId',
                              style: textTheme.microLabel.copyWith(
                                color: ServioColorTokens.onPrimary.withValues(
                                  alpha: 0.78,
                                ),
                              ),
                            ),
                            if (avatarLabel != null &&
                                avatarLabel.trim().isNotEmpty)
                              Text(
                                'Foto: $avatarLabel',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.microLabel.copyWith(
                                  color: ServioColorTokens.onPrimary.withValues(
                                    alpha: 0.85,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Wrap(
                    spacing: AppSpacing.xs,
                    runSpacing: AppSpacing.xs,
                    children: [
                      const _HeroPillBadge(
                        label: 'Akun Terverifikasi',
                        icon: PhosphorIconsFill.sealCheck,
                      ),
                      const _HeroPillBadge(label: 'Teknisi Lapangan'),
                      _HeroPillBadge(
                        label: _controller.workerRatingScore != null
                            ? '★ ${_controller.workerRatingScore!.toStringAsFixed(1)} · ${_controller.completedMonthCount} Selesai'
                            : '${_controller.completedMonthCount} Tugas Selesai',
                      ),
                    ],
                  ),
                  Divider(
                    height: AppSpacing.lg,
                    color: ServioColorTokens.onPrimary.withValues(alpha: 0.18),
                  ),
                  SwitchListTile(
                    key: const Key('worker_profile_availability_switch'),
                    contentPadding: EdgeInsets.zero,
                    value: available,
                    activeThumbColor: ServioColorTokens.onPrimary,
                    activeTrackColor: colors.successInk,
                    inactiveThumbColor: ServioColorTokens.onPrimary,
                    inactiveTrackColor: ServioColorTokens.onPrimary.withValues(
                      alpha: 0.28,
                    ),
                    onChanged: (_) {
                      unawaited(() async {
                        final ok = await _controller.toggleAvailabilityAsync();
                        if (!context.mounted) return;
                        if (!ok) {
                          FloatingToast.show(
                            context,
                            message:
                                _controller.actionErrorMessage ??
                                'Gagal memperbarui status kesiapan.',
                            type: ToastType.error,
                          );
                          return;
                        }
                        FloatingToast.show(
                          context,
                          message: _controller.isAvailable
                              ? 'Status kerja diubah ke Siap Bertugas.'
                              : 'Status kerja diubah ke Istirahat.',
                          type: ToastType.info,
                        );
                      }());
                    },
                    title: Text(
                      available
                          ? 'Status Kerja: Siap Bertugas'
                          : 'Status Kerja: Istirahat',
                      style: textTheme.h3.copyWith(
                        color: ServioColorTokens.onPrimary,
                      ),
                    ),
                    subtitle: Text(
                      'Menentukan apakah bengkel dapat menugaskan order baru',
                      style: textTheme.caption.copyWith(
                        color: ServioColorTokens.onPrimary.withValues(
                          alpha: 0.82,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: _MetricMiniCard(
                          title: 'Provider Naungan',
                          value: orgName,
                          icon: PhosphorIconsFill.buildings,
                          tint: colors.skyLight,
                          ink: colors.primaryInk,
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: _MetricMiniCard(
                          title: 'Jadwal Kerja Bengkel',
                          value: _controller.workshopScheduleLabel,
                          icon: PhosphorIconsFill.clock,
                          tint: colors.infoSubtle,
                          ink: colors.infoInk,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: _MetricMiniCard(
                          title: 'Kontak WA & Email',
                          value:
                              '${(user?.phone.trim().isNotEmpty ?? false) ? user!.phone : '-'}\n${(user?.email.trim().isNotEmpty ?? false) ? user!.email : '-'}',
                          icon: PhosphorIconsFill.phone,
                          tint: colors.successSubtle,
                          ink: colors.successInk,
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: _MetricMiniCard(
                          title: 'Absensi Check-In Shift',
                          value: '$checkInStatusSummary\n$punctualityLine',
                          icon: PhosphorIconsFill.mapPinArea,
                          tint: _controller.isCheckedIn
                              ? colors.successSubtle
                              : colors.warningSubtle,
                          ink: _controller.isCheckedIn
                              ? colors.successInk
                              : colors.warningInk,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.md),
            WorkerGpsTelemetryCard(
              telemetry: _controller.gpsTelemetry,
              onToggleTracking: () {
                unawaited(() async {
                  final ok = await _controller.toggleGpsTrackingAsync();
                  if (!context.mounted) return;
                  if (!ok) {
                    FloatingToast.show(
                      context,
                      message:
                          _controller.actionErrorMessage ??
                          'Lokasi GPS tidak tersedia.',
                      type: ToastType.error,
                    );
                    return;
                  }
                  FloatingToast.show(
                    context,
                    message: _controller.gpsTelemetry.isActive
                        ? 'Pelacakan GPS diaktifkan.'
                        : 'Pelacakan GPS dihentikan.',
                    type: ToastType.info,
                  );
                }());
              },
            ),
            const SizedBox(height: AppSpacing.md),
            GlassContainer(
              tier: GlassTier.solid,
              borderRadius: AppRadius.cardAll,
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
              child: Column(
                children: [
                  ListTile(
                    onTap: widget.onOpenGuide ??
                        () => Navigator.of(context).pushNamed(
                          RouteNames.workerGuide,
                        ),
                    leading: ServioIconWell.tinted(
                      icon: PhosphorIconsFill.bookOpenText,
                      tint: colors.skyLight,
                      ink: colors.primaryInk,
                      size: 38,
                      iconSize: 18,
                    ),
                    title: Text(
                      'Buku Saku Panduan SOP & Batasan Wewenang',
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: Text(
                      '8 Langkah Pengerjaan, Batasan Wewenang & Garansi',
                      style: textTheme.caption.copyWith(color: colors.textMuted),
                    ),
                    trailing: Icon(
                      PhosphorIconsRegular.caretRight,
                      color: colors.textMuted,
                    ),
                  ),
                  Divider(height: 1, color: colors.border),
                  ListTile(
                    onTap: widget.onOpenJobsCompleted ??
                        () => FloatingToast.show(
                          context,
                          message:
                              '${_controller.completedMonthCount} tugas tuntas bulan ini.',
                          type: ToastType.info,
                        ),
                    leading: ServioIconWell.tinted(
                      icon: PhosphorIconsFill.chartBar,
                      tint: colors.infoSubtle,
                      ink: colors.infoInk,
                      size: 38,
                      iconSize: 18,
                    ),
                    title: Text(
                      'Riwayat Tugas & Performa',
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: Text(
                      '${_controller.fullRepairCompletedCount} Servis · ${_controller.diagnosisOnlyCompletedCount} Diagnosa',
                      style: textTheme.caption.copyWith(color: colors.textMuted),
                    ),
                    trailing: Icon(
                      PhosphorIconsRegular.caretRight,
                      color: colors.textMuted,
                    ),
                  ),
                  Divider(height: 1, color: colors.border),
                  ListTile(
                    onTap: _openPasswordSheet,
                    leading: ServioIconWell.tinted(
                      icon: PhosphorIconsFill.lockKey,
                      tint: colors.warningSubtle,
                      ink: colors.warningInk,
                      size: 38,
                      iconSize: 18,
                    ),
                    title: Text(
                      'Ubah Kata Sandi / Keamanan',
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    trailing: Icon(
                      PhosphorIconsRegular.caretRight,
                      color: colors.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            ThemeSwitcherTile(controller: widget.themeController),
            const SizedBox(height: AppSpacing.lg),
            ServioButton.outline(
              label: 'Keluar Akun',
              icon: PhosphorIconsRegular.signOut,
              onPressed: widget.onLogout,
            ),
          ],
        );
      },
    );
  }
}

class _HeroPillBadge extends StatelessWidget {
  const _HeroPillBadge({required this.label, this.icon});

  final String label;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: 4,
      ),
      decoration: BoxDecoration(
        color: ServioColorTokens.onPrimary.withValues(alpha: 0.16),
        borderRadius: AppRadius.pillAll,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: ServioColorTokens.onPrimary),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: context.servioText.microLabel.copyWith(
                color: ServioColorTokens.onPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MetricMiniCard extends StatelessWidget {
  const _MetricMiniCard({
    required this.title,
    required this.value,
    required this.icon,
    required this.tint,
    required this.ink,
  });

  final String title;
  final String value;
  final IconData icon;
  final Color tint;
  final Color ink;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Row(
            children: [
              ServioIconWell.tinted(
                icon: icon,
                tint: tint,
                ink: ink,
                size: 26,
                iconSize: 13,
                borderRadius: AppRadius.xsAll,
              ),
              const SizedBox(width: AppSpacing.xs),
              Expanded(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(color: colors.textMuted),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            value,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: textTheme.caption.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _WorkerPasswordForm extends StatefulWidget {
  const _WorkerPasswordForm({required this.session});

  final AppSessionController session;

  @override
  State<_WorkerPasswordForm> createState() => _WorkerPasswordFormState();
}

class _WorkerPasswordFormState extends State<_WorkerPasswordForm> {
  final TextEditingController _oldCtrl = TextEditingController();
  final TextEditingController _newCtrl = TextEditingController();
  String? _error;
  bool _isSubmitting = false;

  @override
  void dispose() {
    _oldCtrl.dispose();
    _newCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final oldPass = _oldCtrl.text.trim();
    final newPass = _newCtrl.text.trim();
    if (oldPass.isEmpty) {
      setState(() => _error = 'Kata sandi saat ini wajib diisi.');
      return;
    }
    if (newPass.length < 6) {
      setState(() => _error = 'Kata sandi baru minimal 6 karakter.');
      return;
    }
    setState(() {
      _isSubmitting = true;
      _error = null;
    });
    final res = await widget.session.changePassword(
      oldPassword: oldPass,
      newPassword: newPass,
    );
    if (!mounted) return;
    if (!res.isSuccess) {
      setState(() {
        _isSubmitting = false;
        _error = res.message;
      });
      return;
    }
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          key: const Key('worker_old_password_field'),
          controller: _oldCtrl,
          obscureText: true,
          enabled: !_isSubmitting,
          decoration: const InputDecoration(labelText: 'Kata Sandi Saat Ini'),
        ),
        const SizedBox(height: AppSpacing.sm),
        TextField(
          key: const Key('worker_new_password_field'),
          controller: _newCtrl,
          obscureText: true,
          enabled: !_isSubmitting,
          decoration: InputDecoration(
            labelText: 'Kata Sandi Baru (Min. 6 karakter)',
            errorText: _error,
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        ServioButton.workerHighContrast(
          key: const Key('worker_save_password_btn'),
          label: _isSubmitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru',
          onPressed: _isSubmitting ? null : () => unawaited(_submit()),
        ),
      ],
    );
  }
}

