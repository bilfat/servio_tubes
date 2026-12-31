import 'package:flutter/material.dart';

import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Primary Deep Blue CTA implementing `DESIGN.md` v1.0 Section 5.1.
class CustomerPrimaryButton extends StatelessWidget {
  const CustomerPrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.isLoading = false,
    this.fullWidth = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool isLoading;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final enabled = onPressed != null && !isLoading;
    final child = _ButtonContent(
      label: label,
      icon: icon,
      isLoading: isLoading,
      foreground: enabled ? c.textInverse : c.actionDisabledFg,
    );

    final button = ElevatedButton(
      onPressed: enabled ? onPressed : null,
      style: ElevatedButton.styleFrom(
        backgroundColor: c.actionPrimary,
        foregroundColor: c.textInverse,
        disabledBackgroundColor: c.actionDisabledBg,
        disabledForegroundColor: c.actionDisabledFg,
        elevation: 0,
        minimumSize: Size(
          fullWidth ? double.infinity : 0,
          CustomerSizes.primaryControlHeight,
        ),
        padding: const EdgeInsets.symmetric(
          horizontal: CustomerSpace.s4,
          vertical: CustomerSpace.s3,
        ),
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
        textStyle: CustomerTypeTokens.button,
      ),
      child: child,
    );

    return Semantics(
      button: true,
      enabled: enabled,
      label: isLoading ? '$label, sedang memproses' : label,
      child: button,
    );
  }
}

/// Secondary outlined button (`DESIGN.md` v1.0 Section 5.1).
class CustomerSecondaryButton extends StatelessWidget {
  const CustomerSecondaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.isLoading = false,
    this.fullWidth = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool isLoading;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final enabled = onPressed != null && !isLoading;
    final fg = enabled
        ? (context.isCustomerDark ? c.textLink : c.actionPrimary)
        : c.actionDisabledFg;

    return OutlinedButton(
      onPressed: enabled ? onPressed : null,
      style: OutlinedButton.styleFrom(
        backgroundColor: c.actionSecondary,
        foregroundColor: fg,
        side: BorderSide(color: enabled ? fg : c.lineSubtle),
        minimumSize: Size(
          fullWidth ? double.infinity : 0,
          CustomerSizes.controlHeight,
        ),
        padding: const EdgeInsets.symmetric(
          horizontal: CustomerSpace.s4,
          vertical: CustomerSpace.s3,
        ),
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
        textStyle: CustomerTypeTokens.button,
      ),
      child: _ButtonContent(
        label: label,
        icon: icon,
        isLoading: isLoading,
        foreground: fg,
      ),
    );
  }
}

/// Explicit destructive button (`#B91C1C`, white text).
class CustomerDestructiveButton extends StatelessWidget {
  const CustomerDestructiveButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.isLoading = false,
    this.fullWidth = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool isLoading;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final enabled = onPressed != null && !isLoading;
    return ElevatedButton(
      onPressed: enabled ? onPressed : null,
      style: ElevatedButton.styleFrom(
        backgroundColor: c.actionDestructive,
        foregroundColor: c.textInverse,
        disabledBackgroundColor: c.actionDisabledBg,
        disabledForegroundColor: c.actionDisabledFg,
        elevation: 0,
        minimumSize: Size(
          fullWidth ? double.infinity : 0,
          CustomerSizes.controlHeight,
        ),
        padding: const EdgeInsets.symmetric(
          horizontal: CustomerSpace.s4,
          vertical: CustomerSpace.s3,
        ),
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
        textStyle: CustomerTypeTokens.button,
      ),
      child: _ButtonContent(
        label: label,
        icon: icon,
        isLoading: isLoading,
        foreground: enabled ? c.textInverse : c.actionDisabledFg,
      ),
    );
  }
}

/// High-contrast attention button (`#BE123C`) for rare urgent CTAs.
class CustomerAttentionButton extends StatelessWidget {
  const CustomerAttentionButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.fullWidth = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return ElevatedButton(
      onPressed: onPressed,
      style: ElevatedButton.styleFrom(
        backgroundColor: c.actionAttention,
        foregroundColor: c.textInverse,
        elevation: 0,
        minimumSize: Size(
          fullWidth ? double.infinity : 0,
          CustomerSizes.primaryControlHeight,
        ),
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
        textStyle: CustomerTypeTokens.button,
      ),
      child: _ButtonContent(
        label: label,
        icon: icon,
        isLoading: false,
        foreground: c.textInverse,
      ),
    );
  }
}

/// White bottom sticky action bar with hairline top divider and safe area.
class CustomerStickyActionBar extends StatelessWidget {
  const CustomerStickyActionBar({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        border: Border(top: BorderSide(color: c.lineSubtle)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            CustomerSpace.s4,
            CustomerSpace.s3,
            CustomerSpace.s4,
            CustomerSpace.s3,
          ),
          child: child,
        ),
      ),
    );
  }
}

class _ButtonContent extends StatelessWidget {
  const _ButtonContent({
    required this.label,
    required this.icon,
    required this.isLoading,
    required this.foreground,
  });

  final String label;
  final IconData? icon;
  final bool isLoading;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: foreground,
            ),
          ),
          const SizedBox(width: CustomerSpace.s2),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: CustomerTypeTokens.button.copyWith(color: foreground),
            ),
          ),
        ],
      );
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (icon != null) ...[
          Icon(icon, size: 18, color: foreground),
          const SizedBox(width: CustomerSpace.s2),
        ],
        Flexible(
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: CustomerTypeTokens.button.copyWith(color: foreground),
          ),
        ),
      ],
    );
  }
}
