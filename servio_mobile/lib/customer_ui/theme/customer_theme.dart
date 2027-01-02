import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import 'customer_color_tokens.dart';
import 'customer_dimensions.dart';
import 'customer_type_tokens.dart';

/// Builds Customer-scoped [ThemeData] without altering Worker or global themes.
///
/// Includes [ServioColorTokens] alongside [CustomerColorTokens] so shared
/// components rendered inside Customer routes continue reading semantic colors
/// seamlessly while Customer-native tokens drive the Warm Modern Marketplace look.
class CustomerTheme {
  const CustomerTheme._();

  static ThemeData light() =>
      _build(Brightness.light, CustomerColorTokens.light);

  static ThemeData dark() => _build(Brightness.dark, CustomerColorTokens.dark);

  static ThemeData forBrightness(Brightness brightness) =>
      brightness == Brightness.dark ? dark() : light();

  static ThemeData _build(Brightness brightness, CustomerColorTokens c) {
    final isDark = brightness == Brightness.dark;
    final textTheme = CustomerTypeTokens.buildTextTheme(c);

    // Bridge ServioColorTokens for existing shared widgets inside customer subtree.
    final bridge = isDark
        ? ServioColorTokens.dark
        : ServioColorTokens.light.copyWith(
            primary: c.brandDeepBlue,
            primaryDark: c.actionPrimaryPressed,
            primaryBright: c.brandDeepBlue,
            secondary: c.brandCoral,
            secondaryDark: c.actionAttention,
            sky: c.brandSoftSky,
            ivory: c.brandWarmIvory,
            background: c.surfaceDefault,
            surfaceCard: c.surfaceDefault,
            surfaceElevated: c.surfaceDefault,
            surfaceSubtle: c.surfacePage,
            surfaceSoft: c.surfaceSubtle,
            border: c.lineSubtle,
            textPrimary: c.textPrimary,
            textSecondary: c.textSecondary,
            textMuted: c.textMuted,
          );

    final colorScheme = ColorScheme(
      brightness: brightness,
      primary: isDark ? const Color(0xFF60A5FA) : c.actionPrimary,
      onPrimary: c.textInverse,
      secondary: c.actionAttention,
      onSecondary: c.textInverse,
      error: c.actionDestructive,
      onError: c.textInverse,
      surface: c.surfaceDefault,
      onSurface: c.textPrimary,
      surfaceContainerHighest: c.surfaceSubtle,
      surfaceContainerLow: c.surfacePage,
      outline: c.lineControl,
      outlineVariant: c.lineSubtle,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      fontFamily: CustomerTypeTokens.fontFamily,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: c.surfaceDefault,
      textTheme: textTheme,
      extensions: [c, bridge],
      dividerTheme: DividerThemeData(
        color: c.lineSubtle,
        thickness: 1,
        space: 1,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: c.surfaceDefault,
        foregroundColor: c.textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: CustomerTypeTokens.heading2.copyWith(
          color: c.textPrimary,
        ),
      ),
      cardTheme: CardThemeData(
        color: c.surfaceDefault,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: CustomerRadius.lgAll,
          side: BorderSide(color: c.lineSubtle),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.surfaceDefault,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: CustomerSpace.s4,
          vertical: CustomerSpace.s3,
        ),
        hintStyle: CustomerTypeTokens.bodyLarge.copyWith(color: c.textMuted),
        labelStyle: CustomerTypeTokens.bodyMedium.copyWith(
          color: c.textSecondary,
        ),
        border: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.lineControl),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.lineControl.withValues(alpha: 0.65)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.lineFocus, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.actionDestructive, width: 1.5),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: CustomerRadius.mdAll,
          borderSide: BorderSide(color: c.actionDestructive, width: 2),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: c.actionPrimary,
          foregroundColor: c.textInverse,
          disabledBackgroundColor: c.actionDisabledBg,
          disabledForegroundColor: c.actionDisabledFg,
          elevation: 0,
          minimumSize: const Size(0, CustomerSizes.primaryControlHeight),
          padding: const EdgeInsets.symmetric(
            horizontal: CustomerSpace.s4,
            vertical: CustomerSpace.s3,
          ),
          shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
          textStyle: CustomerTypeTokens.button,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: c.actionPrimary,
          foregroundColor: c.textInverse,
          disabledBackgroundColor: c.actionDisabledBg,
          disabledForegroundColor: c.actionDisabledFg,
          elevation: 0,
          minimumSize: const Size(0, CustomerSizes.primaryControlHeight),
          padding: const EdgeInsets.symmetric(
            horizontal: CustomerSpace.s4,
            vertical: CustomerSpace.s3,
          ),
          shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
          textStyle: CustomerTypeTokens.button,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: isDark ? c.textLink : c.actionPrimary,
          side: BorderSide(color: isDark ? c.textLink : c.actionPrimary),
          minimumSize: const Size(0, CustomerSizes.controlHeight),
          padding: const EdgeInsets.symmetric(
            horizontal: CustomerSpace.s4,
            vertical: CustomerSpace.s3,
          ),
          shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
          textStyle: CustomerTypeTokens.button,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: c.textLink,
          minimumSize: const Size(
            CustomerSizes.touchMin,
            CustomerSizes.touchMin,
          ),
          shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
          textStyle: CustomerTypeTokens.button,
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: c.surfaceDefault,
        shape: const RoundedRectangleBorder(
          borderRadius: CustomerRadius.sheetTop,
        ),
        showDragHandle: true,
        dragHandleColor: c.lineSubtle,
        dragHandleSize: const Size(36, 4),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: c.surfaceDefault,
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.lgAll),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: c.surfaceDefault,
        selectedColor: isDark ? c.textLink : c.actionPrimary,
        secondarySelectedColor: isDark ? c.textLink : c.actionPrimary,
        checkmarkColor: isDark ? c.surfacePage : c.textInverse,
        disabledColor: c.actionDisabledBg,
        side: BorderSide(color: c.lineSubtle),
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.smAll),
        labelStyle: CustomerTypeTokens.caption.copyWith(
          color: c.textPrimary,
          fontWeight: FontWeight.w600,
        ),
        secondaryLabelStyle: CustomerTypeTokens.caption.copyWith(
          color: isDark ? c.surfacePage : c.textInverse,
          fontWeight: FontWeight.w600,
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: c.textPrimary,
        contentTextStyle: CustomerTypeTokens.body.copyWith(
          color: c.surfaceDefault,
        ),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
      ),
    );
  }
}

/// Applies [CustomerTheme] strictly to a customer subtree.
class CustomerThemeScope extends StatelessWidget {
  const CustomerThemeScope({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final brightness = Theme.of(context).brightness;
    return Theme(data: CustomerTheme.forBrightness(brightness), child: child);
  }
}

/// Ergonomic accessors for Customer-scoped design tokens.
extension CustomerThemeContext on BuildContext {
  CustomerColorTokens get customerColors =>
      Theme.of(this).extension<CustomerColorTokens>() ??
      (Theme.of(this).brightness == Brightness.dark
          ? CustomerColorTokens.dark
          : CustomerColorTokens.light);

  bool get isCustomerDark => Theme.of(this).brightness == Brightness.dark;
}
