import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../core/router/route_guards.dart';
import '../../core/router/route_names.dart';
import '../../core/router/url_strategy.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/app_typography.dart';

/// Full-focus scaffold for screens where the floating bottom bar is hidden (`navigasi-menu.md` 3).
class FocusedPageScaffold extends StatelessWidget {
  const FocusedPageScaffold({
    super.key,
    required this.title,
    required this.body,
    this.subtitle,
    this.actions,
    this.bottomBar,
    this.onBack,
    this.showBackButton = true,
    this.backgroundColor,
    this.floatingActionButton,
  });

  final String title;
  final Widget body;
  final String? subtitle;
  final List<Widget>? actions;
  final Widget? bottomBar;
  final VoidCallback? onBack;
  final bool showBackButton;
  final Color? backgroundColor;
  final Widget? floatingActionButton;

  /// Pops the current route when history exists, or falls back to the role home route
  /// so back buttons never become a dead no-op after web refresh or deep-link entry.
  static Future<void> popOrFallback(
    BuildContext context, {
    String? fallbackRoute,
  }) async {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      await navigator.maybePop();
      return;
    }
    final currentPath = RouteNames.extractPath(
      ModalRoute.of(context)?.settings.name,
    );
    final target = fallbackRoute ??
        (RouteGuards.isWorkerRoute(currentPath)
            ? RouteNames.workerDashboard
            : RouteNames.customerHome);
    replaceBrowserPath(target);
    navigator.pushNamedAndRemoveUntil(target, (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;

    return Scaffold(
      resizeToAvoidBottomInset: true,
      backgroundColor: backgroundColor ?? colors.pageCanvas(context.isDarkMode),
      floatingActionButton: floatingActionButton,
      appBar: AppBar(
        automaticallyImplyLeading: false,
        leading: showBackButton
            ? IconButton(
                onPressed: onBack ?? () => popOrFallback(context),
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                tooltip: 'Kembali',
                icon: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: colors.surfaceCard,
                    shape: BoxShape.circle,
                    border: Border.all(color: colors.border),
                  ),
                  child: Icon(
                    PhosphorIconsRegular.arrowLeft,
                    size: 18,
                    color: colors.textPrimary,
                  ),
                ),
              )
            : null,
        titleSpacing: showBackButton ? AppSpacing.xs : AppSpacing.lg,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: context.servioText.h2.copyWith(color: colors.textPrimary),
            ),
            if (subtitle != null)
              Text(
                subtitle!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: context.servioText.caption.copyWith(
                  color: colors.textSecondary,
                ),
              ),
          ],
        ),
        actions: actions,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, color: colors.border),
        ),
      ),
      body: body,
      bottomNavigationBar: bottomBar != null
          ? Container(
              decoration: BoxDecoration(
                color: colors.surfaceCard,
                border: Border(top: BorderSide(color: colors.border)),
              ),
              child: SafeArea(top: false, child: bottomBar!),
            )
          : null,
    );
  }
}
