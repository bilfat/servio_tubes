import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../core/theme/app_motion.dart';
import '../../core/theme/app_radius.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/app_typography.dart';
import 'servio_count_badge.dart';

/// Shopee-style Customer top bar: Search (+ AI Camera) or warm personal greeting,
/// Cart badge, Chat badge, and GPS location selector.
class ShopeeTopHeader extends StatelessWidget {
  const ShopeeTopHeader({
    super.key,
    required this.locationLabel,
    required this.cartCount,
    required this.chatUnreadCount,
    required this.onSearchTap,
    required this.onAiCameraTap,
    required this.onCartTap,
    required this.onChatTap,
    required this.onLocationTap,
    this.searchPlaceholder = 'Cari servis AC, sparepart...',
    this.greetingName,
    this.cartIconKey,
    this.cartBounceListenable,
    this.showSearch = true,
  });

  final String locationLabel;
  final int cartCount;
  final int chatUnreadCount;
  final VoidCallback onSearchTap;
  final VoidCallback onAiCameraTap;
  final VoidCallback onCartTap;
  final VoidCallback onChatTap;
  final VoidCallback onLocationTap;
  final String searchPlaceholder;

  /// Optional customer display name shown in the Home header greeting when [showSearch] is `false`.
  final String? greetingName;
  final GlobalKey? cartIconKey;
  final ValueListenable<int>? cartBounceListenable;

  /// When `false` the search pill is replaced by a warm greeting + compact location pill.
  final bool showSearch;

  String _firstName(String? raw) {
    final trimmed = raw?.trim() ?? '';
    if (trimmed.isEmpty) return '';
    return trimmed.split(RegExp(r'\s+')).first;
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final shortName = _firstName(greetingName);
    final greeting = shortName.isNotEmpty
        ? 'Halo, $shortName'
        : 'Selamat Datang';
    final initial = shortName.isNotEmpty
        ? shortName.substring(0, 1).toUpperCase()
        : 'S';

    return Material(
      color: showSearch ? colors.background : colors.pageCanvas(isDark),
      child: Container(
        decoration: BoxDecoration(
          border: isDark && showSearch
              ? Border(bottom: BorderSide(color: colors.border))
              : null,
        ),
        child: SafeArea(
          bottom: false,
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              AppSpacing.lg,
              showSearch ? AppSpacing.sm : AppSpacing.sm,
              AppSpacing.sm,
              showSearch ? AppSpacing.xs : AppSpacing.xs,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    if (showSearch) ...[
                      Expanded(
                        child: _SearchPill(
                          placeholder: searchPlaceholder,
                          onSearchTap: onSearchTap,
                          onAiCameraTap: onAiCameraTap,
                        ),
                      ),
                      const SizedBox(width: AppSpacing.xs),
                    ] else
                      Expanded(
                        child: Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: isDark
                                    ? colors.surfaceElevated
                                    : colors.skyLight,
                                shape: BoxShape.circle,
                                border: Border.all(color: colors.border),
                              ),
                              child: shortName.isNotEmpty
                                  ? Text(
                                      initial,
                                      style: context.servioText.h3.copyWith(
                                        color: colors.primaryInk,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    )
                                  : Icon(
                                      PhosphorIconsFill.user,
                                      size: 18,
                                      color: colors.primaryInk,
                                    ),
                            ),
                            const SizedBox(width: AppSpacing.sm + 2),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    greeting,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: context.servioText.h3.copyWith(
                                      color: colors.textPrimary,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  InkWell(
                                    onTap: onLocationTap,
                                    borderRadius: AppRadius.pillAll,
                                    child: ConstrainedBox(
                                      constraints: const BoxConstraints(
                                        minWidth: 48,
                                        minHeight: 48,
                                      ),
                                      child: Align(
                                        alignment: Alignment.centerLeft,
                                        widthFactor: 1.0,
                                        heightFactor: 1.0,
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Icon(
                                              PhosphorIconsFill.mapPin,
                                              size: 13,
                                              color: colors.primaryInk,
                                            ),
                                            const SizedBox(
                                              width: AppSpacing.xs,
                                            ),
                                            Flexible(
                                              child: Text(
                                                locationLabel,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: context
                                                    .servioText
                                                    .caption
                                                    .copyWith(
                                                      color:
                                                          colors.textSecondary,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                    ),
                                              ),
                                            ),
                                            const SizedBox(width: 2),
                                            Icon(
                                              PhosphorIconsRegular.caretDown,
                                              size: 12,
                                              color: colors.textSecondary,
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    _BouncingCartIconButton(
                      iconKey: cartIconKey,
                      bounceListenable: cartBounceListenable,
                      count: cartCount,
                      onTap: onCartTap,
                    ),
                    _HeaderBadgeIconButton(
                      icon: PhosphorIconsRegular.chatCircleText,
                      count: chatUnreadCount,
                      tooltip: 'Chat',
                      onTap: onChatTap,
                    ),
                  ],
                ),
                if (showSearch)
                  ConstrainedBox(
                    constraints: const BoxConstraints(
                      minWidth: 48,
                      minHeight: 48,
                    ),
                    child: InkWell(
                      onTap: onLocationTap,
                      borderRadius: AppRadius.pillAll,
                      child: Align(
                        alignment: Alignment.centerLeft,
                        widthFactor: 1.0,
                        heightFactor: 1.0,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            vertical: AppSpacing.xs + 2,
                            horizontal: AppSpacing.xs,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                PhosphorIconsFill.mapPin,
                                size: 14,
                                color: colors.primaryInk,
                              ),
                              const SizedBox(width: AppSpacing.xs),
                              Flexible(
                                child: Text(
                                  locationLabel,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: context.servioText.caption.copyWith(
                                    color: colors.textPrimary,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              const SizedBox(width: AppSpacing.xs),
                              Icon(
                                PhosphorIconsRegular.caretDown,
                                size: 14,
                                color: colors.textSecondary,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SearchPill extends StatelessWidget {
  const _SearchPill({
    required this.placeholder,
    required this.onSearchTap,
    required this.onAiCameraTap,
  });

  final String placeholder;
  final VoidCallback onSearchTap;
  final VoidCallback onAiCameraTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;

    return Container(
      height: 48,
      decoration: BoxDecoration(
        color: isDark ? colors.surfaceSoft : colors.surfaceSubtle,
        borderRadius: AppRadius.pillAll,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              onTap: onSearchTap,
              borderRadius: AppRadius.pillAll,
              child: Padding(
                padding: const EdgeInsets.only(left: AppSpacing.md),
                child: Row(
                  children: [
                    Icon(PhosphorIconsRegular.magnifyingGlass, size: 18, color: colors.textMuted),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: Text(
                        placeholder,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: context.servioText.bodySecondary.copyWith(color: colors.textSecondary),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          IconButton(
            onPressed: onAiCameraTap,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            tooltip: 'Diagnosa Kamera AI',
            icon: Icon(PhosphorIconsRegular.camera, size: 20, color: colors.primaryBright),
          ),
        ],
      ),
    );
  }
}

class _BouncingCartIconButton extends StatefulWidget {
  const _BouncingCartIconButton({
    required this.iconKey,
    required this.bounceListenable,
    required this.count,
    required this.onTap,
  });

  final GlobalKey? iconKey;
  final ValueListenable<int>? bounceListenable;
  final int count;
  final VoidCallback onTap;

  @override
  State<_BouncingCartIconButton> createState() =>
      _BouncingCartIconButtonState();
}

class _BouncingCartIconButtonState extends State<_BouncingCartIconButton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 260),
    );
    _scale = TweenSequence<double>([
      TweenSequenceItem(
        tween: Tween(begin: 1.0, end: 1.24)
            .chain(CurveTween(curve: Curves.easeOutCubic)),
        weight: 45,
      ),
      TweenSequenceItem(
        tween: Tween(begin: 1.24, end: 1.0)
            .chain(CurveTween(curve: Curves.easeInOutCubic)),
        weight: 55,
      ),
    ]).animate(_controller);
    widget.bounceListenable?.addListener(_handleBounce);
  }

  @override
  void didUpdateWidget(covariant _BouncingCartIconButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.bounceListenable != widget.bounceListenable) {
      oldWidget.bounceListenable?.removeListener(_handleBounce);
      widget.bounceListenable?.addListener(_handleBounce);
    }
  }

  @override
  void dispose() {
    widget.bounceListenable?.removeListener(_handleBounce);
    _controller.dispose();
    super.dispose();
  }

  void _handleBounce() {
    if (!mounted || AppMotion.shouldReduceMotion(context)) {
      return;
    }
    _controller.forward(from: 0.0);
  }

  @override
  Widget build(BuildContext context) {
    return ScaleTransition(
      scale: _scale,
      child: KeyedSubtree(
        key: widget.iconKey,
        child: _HeaderBadgeIconButton(
          icon: PhosphorIconsRegular.shoppingCartSimple,
          count: widget.count,
          tooltip: 'Keranjang',
          onTap: widget.onTap,
        ),
      ),
    );
  }
}

class _HeaderBadgeIconButton extends StatelessWidget {
  const _HeaderBadgeIconButton({
    required this.icon,
    required this.count,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final int count;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;

    return IconButton(
      onPressed: onTap,
      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
      tooltip: tooltip,
      icon: Container(
        width: 38,
        height: 38,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: colors.surfaceCard,
          shape: BoxShape.circle,
          border: Border.all(color: colors.border),
        ),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Icon(icon, size: 19, color: colors.textPrimary),
            if (count > 0)
              Positioned(
                top: -8,
                right: -10,
                child: ServioCountBadge(count: count),
              ),
          ],
        ),
      ),
    );
  }
}
