import 'package:flutter/material.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/worker_top_header.dart';

/// Top bar worker: header bersama + tombol profil bulat di samping lonceng
/// notifikasi, supaya profil bisa dibuka langsung tanpa lewat menu samping.
class WorkerTopBarWithProfile extends StatelessWidget {
  const WorkerTopBarWithProfile({
    super.key,
    required this.pageTitle,
    required this.isOnline,
    required this.notifCount,
    required this.onToggleOnline,
    required this.onNotifTap,
    required this.onProfileTap,
    required this.workerName,
    this.avatarUrl,
  });

  final String pageTitle;
  final bool isOnline;
  final int notifCount;
  final VoidCallback onToggleOnline;
  final VoidCallback onNotifTap;
  final VoidCallback onProfileTap;
  final String workerName;
  final String? avatarUrl;

  String get _initials {
    final parts = workerName.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return 'T';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final url = avatarUrl?.trim();

    return Material(
      color: colors.background,
      child: Row(
        children: [
          Expanded(
            child: WorkerTopHeader(
              pageTitle: pageTitle,
              isOnline: isOnline,
              notifCount: notifCount,
              onToggleOnline: onToggleOnline,
              onNotifTap: onNotifTap,
            ),
          ),
          Padding(
            padding: const EdgeInsets.only(right: AppSpacing.sm),
            child: Tooltip(
              message: 'Buka profil',
              child: InkWell(
                key: const Key('worker_top_profile_btn'),
                onTap: onProfileTap,
                customBorder: const CircleBorder(),
                child: CircleAvatar(
                  radius: 19,
                  backgroundColor: colors.skyLight,
                  foregroundImage: (url != null && url.isNotEmpty)
                      ? NetworkImage(url)
                      : null,
                  child: Text(
                    _initials,
                    style: context.servioText.caption.copyWith(
                      color: colors.primaryInk,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
