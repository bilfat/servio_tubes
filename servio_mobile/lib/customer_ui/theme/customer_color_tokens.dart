import 'package:flutter/material.dart';

/// Semantic status tone pair following `DESIGN.md` Section 2.3.
@immutable
class CustomerStatusPalette {
  const CustomerStatusPalette({
    required this.accent,
    required this.foreground,
    required this.background,
  });

  final Color accent;
  final Color foreground;
  final Color background;
}

/// Customer-scoped color tokens implementing `DESIGN.md` v1.0 (Warm Modern Marketplace).
///
/// Kept isolated from `lib/core/theme/app_colors.dart` so non-customer roles (Worker)
/// remain unchanged.
@immutable
class CustomerColorTokens extends ThemeExtension<CustomerColorTokens> {
  const CustomerColorTokens({
    required this.brandDeepBlue,
    required this.brandCoral,
    required this.brandSoftSky,
    required this.brandWarmIvory,
    required this.brandSoftRose,
    required this.surfacePage,
    required this.surfaceDefault,
    required this.surfaceSubtle,
    required this.surfaceSky,
    required this.surfaceIvory,
    required this.surfaceRose,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.textInverse,
    required this.textLink,
    required this.textAccent,
    required this.actionPrimary,
    required this.actionPrimaryPressed,
    required this.actionSecondary,
    required this.actionAttention,
    required this.actionAttentionPressed,
    required this.actionDestructive,
    required this.actionDisabledBg,
    required this.actionDisabledFg,
    required this.lineSubtle,
    required this.lineControl,
    required this.lineFocus,
    required this.overlayScrim,
    required this.statusSuccess,
    required this.statusWarning,
    required this.statusError,
    required this.statusInfo,
    required this.statusInProgress,
    required this.statusNeutral,
  });

  // Brand primitives
  final Color brandDeepBlue;
  final Color brandCoral;
  final Color brandSoftSky;
  final Color brandWarmIvory;
  final Color brandSoftRose;

  // Surfaces
  final Color surfacePage;
  final Color surfaceDefault;
  final Color surfaceSubtle;
  final Color surfaceSky;
  final Color surfaceIvory;
  final Color surfaceRose;

  // Text
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color textInverse;
  final Color textLink;
  final Color textAccent;

  // Actions
  final Color actionPrimary;
  final Color actionPrimaryPressed;
  final Color actionSecondary;
  final Color actionAttention;
  final Color actionAttentionPressed;
  final Color actionDestructive;
  final Color actionDisabledBg;
  final Color actionDisabledFg;

  // Lines & overlays
  final Color lineSubtle;
  final Color lineControl;
  final Color lineFocus;
  final Color overlayScrim;

  // Status pairs
  final CustomerStatusPalette statusSuccess;
  final CustomerStatusPalette statusWarning;
  final CustomerStatusPalette statusError;
  final CustomerStatusPalette statusInfo;
  final CustomerStatusPalette statusInProgress;
  final CustomerStatusPalette statusNeutral;

  /// Soft pastel gradient for welcome, onboarding & AI hero moments (`#FFE5EA` -> `#E0F2FE`).
  LinearGradient get softGradient => LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [surfaceRose, surfaceSky],
  );

  /// Brand moment gradient (`#F43F5E` -> `#0F4C81`), strictly limited use.
  static const LinearGradient brandGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFFF43F5E), Color(0xFF0F4C81)],
  );

  /// Calm Deep Blue header gradient for Profile and S-Pay balance card.
  LinearGradient get deepBlueHeaderGradient => LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [brandDeepBlue, actionPrimaryPressed],
  );

  /// Official Light Mode tokens (`DESIGN.md` v1.0 Sections 2.1–2.3).
  static const CustomerColorTokens light = CustomerColorTokens(
    brandDeepBlue: Color(0xFF0F4C81),
    brandCoral: Color(0xFFF43F5E),
    brandSoftSky: Color(0xFFE0F2FE),
    brandWarmIvory: Color(0xFFFFF8F1),
    brandSoftRose: Color(0xFFFFE5EA),
    surfacePage: Color(0xFFF7F9FC),
    surfaceDefault: Color(0xFFFFFFFF),
    surfaceSubtle: Color(0xFFF1F5F9),
    surfaceSky: Color(0xFFE0F2FE),
    surfaceIvory: Color(0xFFFFF8F1),
    surfaceRose: Color(0xFFFFE5EA),
    textPrimary: Color(0xFF172033),
    textSecondary: Color(0xFF475569),
    textMuted: Color(0xFF64748B),
    textInverse: Color(0xFFFFFFFF),
    textLink: Color(0xFF0F4C81),
    textAccent: Color(0xFFBE123C),
    actionPrimary: Color(0xFF0F4C81),
    actionPrimaryPressed: Color(0xFF0B3A63),
    actionSecondary: Color(0xFFFFFFFF),
    actionAttention: Color(0xFFBE123C),
    actionAttentionPressed: Color(0xFF9F1239),
    actionDestructive: Color(0xFFB91C1C),
    actionDisabledBg: Color(0xFFE2E8F0),
    actionDisabledFg: Color(0xFF64748B),
    lineSubtle: Color(0xFFE2E8F0),
    lineControl: Color(0xFF64748B),
    lineFocus: Color(0xFF0F4C81),
    overlayScrim: Color(0x73172033),
    statusSuccess: CustomerStatusPalette(
      accent: Color(0xFF10B981),
      foreground: Color(0xFF065F46),
      background: Color(0xFFD1FAE5),
    ),
    statusWarning: CustomerStatusPalette(
      accent: Color(0xFFF59E0B),
      foreground: Color(0xFF92400E),
      background: Color(0xFFFEF3C7),
    ),
    statusError: CustomerStatusPalette(
      accent: Color(0xFFEF4444),
      foreground: Color(0xFFB91C1C),
      background: Color(0xFFFEE2E2),
    ),
    statusInfo: CustomerStatusPalette(
      accent: Color(0xFF8B5CF6),
      foreground: Color(0xFF5B21B6),
      background: Color(0xFFEDE9FE),
    ),
    statusInProgress: CustomerStatusPalette(
      accent: Color(0xFF0F4C81),
      foreground: Color(0xFF0F4C81),
      background: Color(0xFFE0F2FE),
    ),
    statusNeutral: CustomerStatusPalette(
      accent: Color(0xFF64748B),
      foreground: Color(0xFF475569),
      background: Color(0xFFF1F5F9),
    ),
  );

  /// Accessible Dark Mode companion preserving customer theme switcher support.
  static const CustomerColorTokens dark = CustomerColorTokens(
    brandDeepBlue: Color(0xFF0F4C81),
    brandCoral: Color(0xFFFB7185),
    brandSoftSky: Color(0xFF102A43),
    brandWarmIvory: Color(0xFF1F1B18),
    brandSoftRose: Color(0xFF331823),
    surfacePage: Color(0xFF090E1A),
    surfaceDefault: Color(0xFF111A2C),
    surfaceSubtle: Color(0xFF162035),
    surfaceSky: Color(0xFF102A43),
    surfaceIvory: Color(0xFF1F1B18),
    surfaceRose: Color(0xFF331823),
    textPrimary: Color(0xFFF8FAFC),
    textSecondary: Color(0xFFCBD5E1),
    textMuted: Color(0xFF94A3B8),
    textInverse: Color(0xFFFFFFFF),
    textLink: Color(0xFF60A5FA),
    textAccent: Color(0xFFFB7185),
    actionPrimary: Color(0xFF0F4C81),
    actionPrimaryPressed: Color(0xFF0B3A63),
    actionSecondary: Color(0xFF162035),
    actionAttention: Color(0xFFBE123C),
    actionAttentionPressed: Color(0xFF9F1239),
    actionDestructive: Color(0xFFDC2626),
    actionDisabledBg: Color(0xFF1E293B),
    actionDisabledFg: Color(0xFF94A3B8),
    lineSubtle: Color(0xFF24324D),
    lineControl: Color(0xFF64748B),
    lineFocus: Color(0xFF60A5FA),
    overlayScrim: Color(0x99090E1A),
    statusSuccess: CustomerStatusPalette(
      accent: Color(0xFF34D399),
      foreground: Color(0xFF6EE7B7),
      background: Color(0xFF064E3B),
    ),
    statusWarning: CustomerStatusPalette(
      accent: Color(0xFFFBBF24),
      foreground: Color(0xFFFDE68A),
      background: Color(0xFF78350F),
    ),
    statusError: CustomerStatusPalette(
      accent: Color(0xFFF87171),
      foreground: Color(0xFFFECACA),
      background: Color(0xFF7F1D1D),
    ),
    statusInfo: CustomerStatusPalette(
      accent: Color(0xFFA78BFA),
      foreground: Color(0xFFDDD6FE),
      background: Color(0xFF4C1D95),
    ),
    statusInProgress: CustomerStatusPalette(
      accent: Color(0xFF3898EC),
      foreground: Color(0xFF93C5FD),
      background: Color(0xFF102A43),
    ),
    statusNeutral: CustomerStatusPalette(
      accent: Color(0xFF94A3B8),
      foreground: Color(0xFFCBD5E1),
      background: Color(0xFF1E293B),
    ),
  );

  @override
  CustomerColorTokens copyWith({
    Color? brandDeepBlue,
    Color? brandCoral,
    Color? brandSoftSky,
    Color? brandWarmIvory,
    Color? brandSoftRose,
    Color? surfacePage,
    Color? surfaceDefault,
    Color? surfaceSubtle,
    Color? surfaceSky,
    Color? surfaceIvory,
    Color? surfaceRose,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    Color? textInverse,
    Color? textLink,
    Color? textAccent,
    Color? actionPrimary,
    Color? actionPrimaryPressed,
    Color? actionSecondary,
    Color? actionAttention,
    Color? actionAttentionPressed,
    Color? actionDestructive,
    Color? actionDisabledBg,
    Color? actionDisabledFg,
    Color? lineSubtle,
    Color? lineControl,
    Color? lineFocus,
    Color? overlayScrim,
    CustomerStatusPalette? statusSuccess,
    CustomerStatusPalette? statusWarning,
    CustomerStatusPalette? statusError,
    CustomerStatusPalette? statusInfo,
    CustomerStatusPalette? statusInProgress,
    CustomerStatusPalette? statusNeutral,
  }) {
    return CustomerColorTokens(
      brandDeepBlue: brandDeepBlue ?? this.brandDeepBlue,
      brandCoral: brandCoral ?? this.brandCoral,
      brandSoftSky: brandSoftSky ?? this.brandSoftSky,
      brandWarmIvory: brandWarmIvory ?? this.brandWarmIvory,
      brandSoftRose: brandSoftRose ?? this.brandSoftRose,
      surfacePage: surfacePage ?? this.surfacePage,
      surfaceDefault: surfaceDefault ?? this.surfaceDefault,
      surfaceSubtle: surfaceSubtle ?? this.surfaceSubtle,
      surfaceSky: surfaceSky ?? this.surfaceSky,
      surfaceIvory: surfaceIvory ?? this.surfaceIvory,
      surfaceRose: surfaceRose ?? this.surfaceRose,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textMuted: textMuted ?? this.textMuted,
      textInverse: textInverse ?? this.textInverse,
      textLink: textLink ?? this.textLink,
      textAccent: textAccent ?? this.textAccent,
      actionPrimary: actionPrimary ?? this.actionPrimary,
      actionPrimaryPressed: actionPrimaryPressed ?? this.actionPrimaryPressed,
      actionSecondary: actionSecondary ?? this.actionSecondary,
      actionAttention: actionAttention ?? this.actionAttention,
      actionAttentionPressed:
          actionAttentionPressed ?? this.actionAttentionPressed,
      actionDestructive: actionDestructive ?? this.actionDestructive,
      actionDisabledBg: actionDisabledBg ?? this.actionDisabledBg,
      actionDisabledFg: actionDisabledFg ?? this.actionDisabledFg,
      lineSubtle: lineSubtle ?? this.lineSubtle,
      lineControl: lineControl ?? this.lineControl,
      lineFocus: lineFocus ?? this.lineFocus,
      overlayScrim: overlayScrim ?? this.overlayScrim,
      statusSuccess: statusSuccess ?? this.statusSuccess,
      statusWarning: statusWarning ?? this.statusWarning,
      statusError: statusError ?? this.statusError,
      statusInfo: statusInfo ?? this.statusInfo,
      statusInProgress: statusInProgress ?? this.statusInProgress,
      statusNeutral: statusNeutral ?? this.statusNeutral,
    );
  }

  @override
  CustomerColorTokens lerp(
    ThemeExtension<CustomerColorTokens>? other,
    double t,
  ) {
    if (other is! CustomerColorTokens) return this;
    CustomerStatusPalette lerpStatus(
      CustomerStatusPalette a,
      CustomerStatusPalette b,
    ) => CustomerStatusPalette(
      accent: Color.lerp(a.accent, b.accent, t)!,
      foreground: Color.lerp(a.foreground, b.foreground, t)!,
      background: Color.lerp(a.background, b.background, t)!,
    );
    return CustomerColorTokens(
      brandDeepBlue: Color.lerp(brandDeepBlue, other.brandDeepBlue, t)!,
      brandCoral: Color.lerp(brandCoral, other.brandCoral, t)!,
      brandSoftSky: Color.lerp(brandSoftSky, other.brandSoftSky, t)!,
      brandWarmIvory: Color.lerp(brandWarmIvory, other.brandWarmIvory, t)!,
      brandSoftRose: Color.lerp(brandSoftRose, other.brandSoftRose, t)!,
      surfacePage: Color.lerp(surfacePage, other.surfacePage, t)!,
      surfaceDefault: Color.lerp(surfaceDefault, other.surfaceDefault, t)!,
      surfaceSubtle: Color.lerp(surfaceSubtle, other.surfaceSubtle, t)!,
      surfaceSky: Color.lerp(surfaceSky, other.surfaceSky, t)!,
      surfaceIvory: Color.lerp(surfaceIvory, other.surfaceIvory, t)!,
      surfaceRose: Color.lerp(surfaceRose, other.surfaceRose, t)!,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t)!,
      textSecondary: Color.lerp(textSecondary, other.textSecondary, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      textInverse: Color.lerp(textInverse, other.textInverse, t)!,
      textLink: Color.lerp(textLink, other.textLink, t)!,
      textAccent: Color.lerp(textAccent, other.textAccent, t)!,
      actionPrimary: Color.lerp(actionPrimary, other.actionPrimary, t)!,
      actionPrimaryPressed: Color.lerp(
        actionPrimaryPressed,
        other.actionPrimaryPressed,
        t,
      )!,
      actionSecondary: Color.lerp(actionSecondary, other.actionSecondary, t)!,
      actionAttention: Color.lerp(actionAttention, other.actionAttention, t)!,
      actionAttentionPressed: Color.lerp(
        actionAttentionPressed,
        other.actionAttentionPressed,
        t,
      )!,
      actionDestructive: Color.lerp(
        actionDestructive,
        other.actionDestructive,
        t,
      )!,
      actionDisabledBg: Color.lerp(
        actionDisabledBg,
        other.actionDisabledBg,
        t,
      )!,
      actionDisabledFg: Color.lerp(
        actionDisabledFg,
        other.actionDisabledFg,
        t,
      )!,
      lineSubtle: Color.lerp(lineSubtle, other.lineSubtle, t)!,
      lineControl: Color.lerp(lineControl, other.lineControl, t)!,
      lineFocus: Color.lerp(lineFocus, other.lineFocus, t)!,
      overlayScrim: Color.lerp(overlayScrim, other.overlayScrim, t)!,
      statusSuccess: lerpStatus(statusSuccess, other.statusSuccess),
      statusWarning: lerpStatus(statusWarning, other.statusWarning),
      statusError: lerpStatus(statusError, other.statusError),
      statusInfo: lerpStatus(statusInfo, other.statusInfo),
      statusInProgress: lerpStatus(statusInProgress, other.statusInProgress),
      statusNeutral: lerpStatus(statusNeutral, other.statusNeutral),
    );
  }
}
