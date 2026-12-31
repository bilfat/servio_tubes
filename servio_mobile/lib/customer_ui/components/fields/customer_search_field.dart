import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Single-scope search control implementing `DESIGN.md` v1.0 Section 5.3.
///
/// Works either as a tappable trigger (`onTap != null`, read-only) on Beranda,
/// or as a live editable search field on Jasa, Produk, and Search screens.
class CustomerSearchField extends StatelessWidget {
  const CustomerSearchField({
    super.key,
    required this.hint,
    this.controller,
    this.onTap,
    this.onChanged,
    this.onSubmitted,
    this.onClear,
    this.autofocus = false,
    this.trailing,
  });

  final String hint;
  final TextEditingController? controller;
  final VoidCallback? onTap;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final VoidCallback? onClear;
  final bool autofocus;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final hasText = controller?.text.isNotEmpty ?? false;

    if (onTap != null) {
      return Semantics(
        button: true,
        label: hint,
        child: Material(
          color: c.surfaceSubtle,
          borderRadius: CustomerRadius.mdAll,
          child: InkWell(
            onTap: onTap,
            borderRadius: CustomerRadius.mdAll,
            child: Container(
              constraints: const BoxConstraints(
                minHeight: CustomerSizes.controlHeight,
              ),
              padding: const EdgeInsets.symmetric(horizontal: CustomerSpace.s4),
              decoration: BoxDecoration(
                borderRadius: CustomerRadius.mdAll,
                border: Border.all(color: c.lineSubtle),
              ),
              child: Row(
                children: [
                  Icon(
                    PhosphorIconsRegular.magnifyingGlass,
                    size: CustomerSizes.iconDefault,
                    color: c.textSecondary,
                  ),
                  const SizedBox(width: CustomerSpace.s3),
                  Expanded(
                    child: Text(
                      hint,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: CustomerTypeTokens.body.copyWith(
                        color: c.textSecondary,
                      ),
                    ),
                  ),
                  if (trailing != null) ...[
                    const SizedBox(width: CustomerSpace.s2),
                    trailing!,
                  ],
                ],
              ),
            ),
          ),
        ),
      );
    }

    return TextField(
      controller: controller,
      autofocus: autofocus,
      onChanged: onChanged,
      onSubmitted: onSubmitted,
      textInputAction: TextInputAction.search,
      style: CustomerTypeTokens.bodyLarge.copyWith(color: c.textPrimary),
      decoration: InputDecoration(
        hintText: hint,
        filled: true,
        fillColor: c.surfaceSubtle,
        prefixIcon: Icon(
          PhosphorIconsRegular.magnifyingGlass,
          size: CustomerSizes.iconDefault,
          color: c.textSecondary,
        ),
        suffixIcon: hasText && onClear != null
            ? IconButton(
                onPressed: onClear,
                tooltip: 'Hapus pencarian',
                constraints: const BoxConstraints(
                  minWidth: CustomerSizes.touchMin,
                  minHeight: CustomerSizes.touchMin,
                ),
                icon: Icon(
                  PhosphorIconsRegular.x,
                  size: 18,
                  color: c.textSecondary,
                ),
              )
            : trailing,
        enabledBorder: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.lineSubtle),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.lineFocus, width: 2),
        ),
      ),
    );
  }
}
