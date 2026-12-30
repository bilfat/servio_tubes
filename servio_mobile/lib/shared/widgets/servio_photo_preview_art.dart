import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../core/network/api_config.dart';
import '../../core/theme/app_radius.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/app_typography.dart';
import 'status_badge.dart';

/// Semantic icon variant for [ServioPhotoPreviewArt] empty/fallback state.
enum ServioPhotoArtKind {
  pod,
  product,
  before,
  after,
  damage,
  work,
}

/// Remote/memory image card driven by [ServioColorTokens].
///
/// Renders `Image.memory` for [memoryBytes] or `data:image/...;base64,...` URIs,
/// `Image.network` for HTTP(S), `/storage/...`, or `/api/...` paths, and a clean
/// icon fallback when no real photo is available or loading fails.
class ServioPhotoPreviewArt extends StatelessWidget {
  const ServioPhotoPreviewArt({
    super.key,
    required this.label,
    required this.kind,
    this.badgeText,
    this.height = 96,
    this.showFooterLabel = false,
    this.baseUrlOverride,
    this.memoryBytes,
    this.fallbackIcon,
  });

  final String label;
  final ServioPhotoArtKind kind;
  final String? badgeText;
  final double height;
  final bool showFooterLabel;
  final String? baseUrlOverride;
  final Uint8List? memoryBytes;
  final IconData? fallbackIcon;

  /// Decodes a `data:image/...;base64,...` URI into raw bytes, else returns `null`.
  static Uint8List? decodeDataUri(String rawLabel) {
    final trimmed = rawLabel.trim();
    if (trimmed.isEmpty) return null;
    final lower = trimmed.toLowerCase();
    if (!lower.startsWith('data:image/')) return null;
    final commaIdx = trimmed.indexOf(',');
    if (commaIdx <= 0 || commaIdx >= trimmed.length - 1) return null;
    final header = lower.substring(0, commaIdx);
    if (!header.contains(';base64')) return null;
    final payload = trimmed.substring(commaIdx + 1).replaceAll(RegExp(r'\s+'), '');
    if (payload.isEmpty) return null;
    try {
      return base64Decode(payload);
    } on FormatException {
      return null;
    }
  }

  /// Resolves [rawLabel] to an absolute HTTP(S) URL if it represents remote media, else `null`.
  ///
  /// On Flutter Web (`kIsWeb`), routes `/storage/...` paths through the service's
  /// CORS-safe streaming endpoint so CanvasKit `Image.network` renders cleanly.
  static String? resolveNetworkUrl(
    String rawLabel, {
    String? baseUrlOverride,
  }) {
    final trimmed = rawLabel.trim();
    if (trimmed.isEmpty) return null;
    final lower = trimmed.toLowerCase();
    if (lower.startsWith('data:')) return null;
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) return null;
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      if (kIsWeb) {
        final uri = Uri.tryParse(trimmed);
        final path = uri?.path ?? '';
        final mapped = _mapStoragePathForWeb(path);
        if (mapped != null) return mapped;
      }
      return trimmed;
    }
    if (trimmed.startsWith('/storage/')) {
      if (kIsWeb) {
        final mapped = _mapStoragePathForWeb(trimmed);
        if (mapped != null) return mapped;
      }
      final base =
          baseUrlOverride ??
          ((lower.contains('/avatars/') || lower.contains('/profile'))
              ? ApiConfig.identityBaseUrl
              : (lower.contains('/chat/') ||
                    lower.contains('chat-media') ||
                    lower.contains('chat_media'))
              ? ApiConfig.chatBaseUrl
              : lower.contains('after_sales_media')
              ? ApiConfig.afterSalesBaseUrl
              : lower.contains('/product')
              ? ApiConfig.productBaseUrl
              : ApiConfig.orderJasaBaseUrl);
      return ApiConfig.resolveMediaUrl(trimmed, baseUrl: base);
    }
    if (trimmed.startsWith('/api/')) {
      final base =
          baseUrlOverride ??
          (lower.contains('/after-sales/')
              ? ApiConfig.afterSalesBaseUrl
              : (lower.contains('/profiles/') || lower.contains('/avatars/'))
              ? ApiConfig.identityBaseUrl
              : lower.contains('/chat/')
              ? ApiConfig.chatBaseUrl
              : lower.contains('/product-media/') || lower.contains('/products/')
              ? ApiConfig.productBaseUrl
              : lower.contains('/order-barang/')
              ? ApiConfig.orderBarangBaseUrl
              : ApiConfig.orderJasaBaseUrl);
      return ApiConfig.resolveMediaUrl(trimmed, baseUrl: base);
    }
    return null;
  }

  static String? _mapStoragePathForWeb(String path) {
    final trimmed = path.trim();
    final storageIndex = trimmed.toLowerCase().indexOf('/storage/');
    if (storageIndex < 0) return null;
    final clean = trimmed.substring(storageIndex);
    final lower = clean.toLowerCase();
    if (lower.startsWith('/storage/customer_media/')) {
      final name = clean.substring('/storage/customer_media/'.length);
      if (name.isNotEmpty && !name.contains('/')) {
        return ApiConfig.resolveMediaUrl(
          '/api/v1/order-jasa/media/customer_media/$name',
          baseUrl: ApiConfig.orderJasaBaseUrl,
        );
      }
    }
    if (lower.startsWith('/storage/worker_media/')) {
      final name = clean.substring('/storage/worker_media/'.length);
      if (name.isNotEmpty && !name.contains('/')) {
        return ApiConfig.resolveMediaUrl(
          '/api/v1/order-jasa/media/worker_media/$name',
          baseUrl: ApiConfig.orderJasaBaseUrl,
        );
      }
    }
    if (lower.startsWith('/storage/chat-media/')) {
      final name = clean.substring('/storage/chat-media/'.length);
      if (name.isNotEmpty && !name.contains('/')) {
        return ApiConfig.resolveMediaUrl(
          '/api/v1/chat/media/$name',
          baseUrl: ApiConfig.chatBaseUrl,
        );
      }
    }
    if (lower.startsWith('/storage/avatars/')) {
      final name = clean.substring('/storage/avatars/'.length);
      if (name.isNotEmpty && !name.contains('/')) {
        return ApiConfig.resolveMediaUrl(
          '/api/v1/profiles/avatar-media/$name',
          baseUrl: ApiConfig.identityBaseUrl,
        );
      }
    }
    if (lower.startsWith('/storage/after_sales_media/')) {
      final name = clean.substring('/storage/after_sales_media/'.length);
      if (name.isNotEmpty && !name.contains('/')) {
        return ApiConfig.resolveMediaUrl(
          '/api/v1/after-sales/media/$name',
          baseUrl: ApiConfig.afterSalesBaseUrl,
        );
      }
    }
    return null;
  }

  /// Returns a concise, user-friendly label (never exposing raw data URIs or JSON).
  static String formatDisplayLabel(String rawLabel, {String? fallback}) {
    final trimmed = rawLabel.trim();
    if (trimmed.isEmpty) return fallback ?? 'Foto';
    final lower = trimmed.toLowerCase();
    if (lower.startsWith('data:image/')) return fallback ?? 'Foto terlampir';
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return fallback ?? 'Bukti foto';
    }
    if (lower.startsWith('http://') ||
        lower.startsWith('https://') ||
        trimmed.startsWith('/')) {
      final uri = Uri.tryParse(trimmed);
      final segments = uri?.pathSegments.where((s) => s.isNotEmpty).toList();
      if (segments != null && segments.isNotEmpty) {
        return fallback ?? segments.last;
      }
      return fallback ?? 'Foto terlampir';
    }
    return trimmed;
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final tone = switch (kind) {
      ServioPhotoArtKind.pod => StatusBadgeTone.success,
      ServioPhotoArtKind.product => StatusBadgeTone.primary,
      ServioPhotoArtKind.after => StatusBadgeTone.success,
      ServioPhotoArtKind.before => StatusBadgeTone.warning,
      ServioPhotoArtKind.damage => StatusBadgeTone.error,
      ServioPhotoArtKind.work => StatusBadgeTone.primary,
    };
    final palette = StatusBadge.resolveToneColors(colors, tone);
    final effectiveBytes =
        (memoryBytes != null && memoryBytes!.isNotEmpty)
            ? memoryBytes
            : decodeDataUri(label);
    final networkUrl = effectiveBytes == null
        ? resolveNetworkUrl(label, baseUrlOverride: baseUrlOverride)
        : null;
    final hasImageSource = effectiveBytes != null || networkUrl != null;

    final iconSize = (height * 0.36).clamp(16.0, 32.0);
    final cleanFallback = ColoredBox(
      color: colors.surfaceSoft,
      child: Center(
        child: Icon(
          fallbackIcon ?? _iconForKind(kind),
          size: iconSize,
          color: colors.textMuted,
        ),
      ),
    );

    final footerLabel = formatDisplayLabel(label, fallback: badgeText);

    final overlayContent = (badgeText == null && !showFooterLabel)
        ? null
        : Padding(
            padding: const EdgeInsets.all(AppSpacing.sm),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                if (badgeText != null)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.xs,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: colors.surfaceCard.withValues(alpha: 0.92),
                      borderRadius: AppRadius.pillAll,
                      border: Border.all(
                        color: palette.foreground.withValues(alpha: 0.3),
                      ),
                    ),
                    child: Text(
                      badgeText!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.tabularStyle(
                        textTheme.microLabel.copyWith(
                          color: palette.foreground,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  )
                else
                  const SizedBox.shrink(),
                if (showFooterLabel)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.sm,
                      vertical: AppSpacing.xs,
                    ),
                    decoration: BoxDecoration(
                      color: colors.surfaceCard.withValues(alpha: 0.92),
                      borderRadius: AppRadius.xsAll,
                      border: Border.all(color: colors.border),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          _iconForKind(kind),
                          size: 13,
                          color: palette.foreground,
                        ),
                        const SizedBox(width: AppSpacing.xs),
                        Expanded(
                          child: Text(
                            footerLabel,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.microLabel.copyWith(
                              color: colors.textPrimary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          );

    return ClipRRect(
      borderRadius: AppRadius.inputAll,
      child: Container(
        height: height,
        width: double.infinity,
        decoration: BoxDecoration(
          color: colors.surfaceSoft,
          borderRadius: AppRadius.inputAll,
          border: Border.all(
            color: hasImageSource
                ? colors.border
                : colors.border.withValues(alpha: 0.9),
          ),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (effectiveBytes != null)
              Image.memory(
                effectiveBytes,
                fit: BoxFit.cover,
                width: double.infinity,
                height: height,
                errorBuilder: (_, _, _) => cleanFallback,
              )
            else if (networkUrl != null)
              Image.network(
                networkUrl,
                fit: BoxFit.cover,
                width: double.infinity,
                height: height,
                loadingBuilder: (_, child, progress) {
                  if (progress == null) return child;
                  return ColoredBox(
                    color: colors.surfaceSoft,
                    child: Center(
                      child: SizedBox(
                        width: (height * 0.24).clamp(14.0, 22.0),
                        height: (height * 0.24).clamp(14.0, 22.0),
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: colors.primaryBright,
                        ),
                      ),
                    ),
                  );
                },
                errorBuilder: (_, _, _) => cleanFallback,
              )
            else
              cleanFallback,
            if (overlayContent != null) overlayContent,
          ],
        ),
      ),
    );
  }

  static IconData _iconForKind(ServioPhotoArtKind kind) => switch (kind) {
    ServioPhotoArtKind.pod => PhosphorIconsRegular.image,
    ServioPhotoArtKind.product => PhosphorIconsRegular.package,
    ServioPhotoArtKind.before => PhosphorIconsRegular.camera,
    ServioPhotoArtKind.after => PhosphorIconsRegular.camera,
    ServioPhotoArtKind.damage => PhosphorIconsRegular.warningCircle,
    ServioPhotoArtKind.work => PhosphorIconsRegular.toolbox,
  };
}
