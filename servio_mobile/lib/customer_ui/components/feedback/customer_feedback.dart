import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../formatters/customer_status_mapper.dart';
import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';
import '../buttons/customer_buttons.dart';

/// Semantic status chip with icon + readable foreground/tint (`DESIGN.md` §2.3 & §5.5).
class CustomerStatusBadge extends StatelessWidget {
  const CustomerStatusBadge({
    super.key,
    required this.label,
    required this.kind,
    this.icon,
    this.compact = false,
  });

  factory CustomerStatusBadge.fromView(
    CustomerStatusView view, {
    Key? key,
    bool compact = false,
  }) => CustomerStatusBadge(
    key: key,
    label: view.label,
    kind: view.kind,
    icon: view.icon,
    compact: compact,
  );

  final String label;
  final CustomerStatusKind kind;
  final IconData? icon;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final palette = switch (kind) {
      CustomerStatusKind.success => c.statusSuccess,
      CustomerStatusKind.warning => c.statusWarning,
      CustomerStatusKind.error => c.statusError,
      CustomerStatusKind.info => c.statusInfo,
      CustomerStatusKind.inProgress => c.statusInProgress,
      CustomerStatusKind.neutral => c.statusNeutral,
    };

    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? CustomerSpace.s2 : CustomerSpace.s3,
        vertical: compact ? 3 : CustomerSpace.s1 + 1,
      ),
      decoration: BoxDecoration(
        color: palette.background,
        borderRadius: CustomerRadius.smAll,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(
              icon,
              size: compact ? 13 : 15,
              color: palette.foreground,
            ),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: CustomerTypeTokens.caption.copyWith(
                color: palette.foreground,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Inline semantic notice banner (`DESIGN.md` §5.6).
class CustomerInlineNotice extends StatelessWidget {
  const CustomerInlineNotice({
    super.key,
    required this.message,
    this.title,
    this.kind = CustomerStatusKind.inProgress,
    this.icon,
    this.actionLabel,
    this.onAction,
  });

  final String message;
  final String? title;
  final CustomerStatusKind kind;
  final IconData? icon;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final palette = switch (kind) {
      CustomerStatusKind.success => c.statusSuccess,
      CustomerStatusKind.warning => c.statusWarning,
      CustomerStatusKind.error => c.statusError,
      CustomerStatusKind.info => c.statusInfo,
      CustomerStatusKind.inProgress => c.statusInProgress,
      CustomerStatusKind.neutral => c.statusNeutral,
    };
    final resolvedIcon = icon ?? switch (kind) {
      CustomerStatusKind.success => PhosphorIconsFill.checkCircle,
      CustomerStatusKind.warning => PhosphorIconsFill.warningCircle,
      CustomerStatusKind.error => PhosphorIconsFill.xCircle,
      CustomerStatusKind.info ||
      CustomerStatusKind.inProgress => PhosphorIconsFill.info,
      CustomerStatusKind.neutral => PhosphorIconsRegular.info,
    };

    return Container(
      padding: const EdgeInsets.all(CustomerSpace.s3),
      decoration: BoxDecoration(
        color: palette.background,
        borderRadius: CustomerRadius.mdAll,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(resolvedIcon, size: 20, color: palette.foreground),
          const SizedBox(width: CustomerSpace.s3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (title != null && title!.trim().isNotEmpty) ...[
                  Text(
                    title!,
                    style: CustomerTypeTokens.bodyMedium.copyWith(
                      color: palette.foreground,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                ],
                Text(
                  message,
                  style: CustomerTypeTokens.caption.copyWith(
                    color: c.textPrimary,
                  ),
                ),
                if (actionLabel != null && onAction != null) ...[
                  const SizedBox(height: CustomerSpace.s2),
                  TextButton(
                    onPressed: onAction,
                    style: TextButton.styleFrom(
                      padding: EdgeInsets.zero,
                      minimumSize: const Size(48, 36),
                      tapTargetSize: MaterialTapTargetSize.padded,
                      foregroundColor: palette.foreground,
                    ),
                    child: Text(
                      actionLabel!,
                      style: CustomerTypeTokens.caption.copyWith(
                        color: palette.foreground,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Calm loading placeholder box respecting reduced motion (`DESIGN.md` §5.6).
class CustomerSkeletonBox extends StatefulWidget {
  const CustomerSkeletonBox({
    super.key,
    required this.height,
    this.width = double.infinity,
    this.borderRadius,
  });

  final double height;
  final double width;
  final BorderRadius? borderRadius;

  @override
  State<CustomerSkeletonBox> createState() => _CustomerSkeletonBoxState();
}

class _CustomerSkeletonBoxState extends State<CustomerSkeletonBox>
    with SingleTickerProviderStateMixin {
  AnimationController? _controller;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce = MediaQuery.disableAnimationsOf(context);
    if (reduce) {
      _controller?.dispose();
      _controller = null;
    } else {
      _controller ??= AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 1100),
      )..repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final radius = widget.borderRadius ?? CustomerRadius.mdAll;
    final controller = _controller;
    if (controller == null) {
      return Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(color: c.surfaceSubtle, borderRadius: radius),
      );
    }
    return AnimatedBuilder(
      animation: controller,
      builder: (_, _) {
        final color = Color.lerp(
          c.surfaceSubtle,
          c.lineSubtle.withValues(alpha: 0.7),
          controller.value,
        )!;
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(color: color, borderRadius: radius),
        );
      },
    );
  }
}

/// Reusable skeleton list for chat inbox, orders, and catalog loading states.
class CustomerLoadingList extends StatelessWidget {
  const CustomerLoadingList({
    super.key,
    this.itemCount = 4,
    this.itemHeight = 84,
  });

  final int itemCount;
  final double itemHeight;

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      padding: const EdgeInsets.all(CustomerSpace.s4),
      itemCount: itemCount,
      separatorBuilder: (_, _) => const SizedBox(height: CustomerSpace.s3),
      itemBuilder: (_, _) => CustomerSkeletonBox(
        height: itemHeight,
        borderRadius: CustomerRadius.lgAll,
      ),
    );
  }
}

/// Friendly empty state shown strictly after a successful empty fetch.
class CustomerEmptyState extends StatelessWidget {
  const CustomerEmptyState({
    super.key,
    required this.title,
    required this.message,
    this.icon = PhosphorIconsRegular.tray,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String message;
  final IconData icon;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Padding(
      padding: const EdgeInsets.all(CustomerSpace.s6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 80,
            height: 80,
            decoration: BoxDecoration(
              color: c.surfaceSky,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 36, color: c.brandDeepBlue),
          ),
          const SizedBox(height: CustomerSpace.s4),
          Text(
            title,
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.heading3.copyWith(color: c.textPrimary),
          ),
          const SizedBox(height: CustomerSpace.s2),
          Text(
            message,
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.body.copyWith(color: c.textSecondary),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: CustomerSpace.s5),
            CustomerPrimaryButton(
              label: actionLabel!,
              fullWidth: false,
              onPressed: onAction,
            ),
          ],
        ],
      ),
    );
  }
}

/// Human-friendly error state with retry action (never exposes raw technical output).
class CustomerErrorState extends StatelessWidget {
  const CustomerErrorState({
    super.key,
    required this.message,
    this.title = 'Belum bisa memuat data',
    this.retryLabel = 'Coba Lagi',
    this.onRetry,
  });

  final String title;
  final String message;
  final String retryLabel;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Padding(
      padding: const EdgeInsets.all(CustomerSpace.s6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 80,
            height: 80,
            decoration: BoxDecoration(
              color: c.statusError.background,
              shape: BoxShape.circle,
            ),
            child: Icon(
              PhosphorIconsRegular.wifiSlash,
              size: 36,
              color: c.statusError.foreground,
            ),
          ),
          const SizedBox(height: CustomerSpace.s4),
          Text(
            title,
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.heading3.copyWith(color: c.textPrimary),
          ),
          const SizedBox(height: CustomerSpace.s2),
          Text(
            message,
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.body.copyWith(color: c.textSecondary),
          ),
          if (onRetry != null) ...[
            const SizedBox(height: CustomerSpace.s5),
            CustomerSecondaryButton(
              label: retryLabel,
              icon: PhosphorIconsRegular.arrowsClockwise,
              fullWidth: false,
              onPressed: onRetry,
            ),
          ],
        ],
      ),
    );
  }
}
