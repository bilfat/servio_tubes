import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../core/theme/app_spacing.dart';
import 'floating_toast.dart';
import 'servio_bottom_sheet.dart';
import 'servio_button.dart';

/// Result of picking a single photo or video from the device camera or gallery.
typedef PickedMediaResult = ({
  List<int>? bytes,
  String? name,
  String? mimeType,
  int sizeBytes,
  bool unsupported,
});

/// Metadata returned by [ServioMediaPicker.promptAndUploadMedia].
typedef UploadedMediaResult = ({
  String url,
  String fileName,
  String mimeType,
  int sizeBytes,
});

/// Shared real camera/gallery/video picker wrapper using `image_picker`.
///
/// Never fabricates dummy filenames or placeholder bytes when a platform plugin
/// is unavailable — it returns `unsupported: true` and shows an honest warning.
class ServioMediaPicker {
  const ServioMediaPicker._();

  static const int defaultMaxBytes = 10 * 1024 * 1024;
  static const int defaultMaxImageBytes = 5 * 1024 * 1024;

  /// Optional deterministic test hooks replacing [ImagePicker].
  static Future<({List<int> bytes, String name})?> Function(ImageSource source)?
  debugImagePickerOverride;

  static Future<List<({List<int> bytes, String name})>> Function()?
  debugMultiImagePickerOverride;

  static Future<({List<int> bytes, String name})?> Function(ImageSource source)?
  debugVideoPickerOverride;

  /// Infers a standard MIME type from [fileName] extension.
  static String inferMimeType(String fileName, {bool isVideo = false}) {
    final lower = fileName.trim().toLowerCase();
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    if (lower.endsWith('.gif')) return 'image/gif';
    if (lower.endsWith('.mp4')) return 'video/mp4';
    if (lower.endsWith('.mov') || lower.endsWith('.qt')) {
      return 'video/quicktime';
    }
    if (lower.endsWith('.webm')) return 'video/webm';
    return isVideo ? 'video/mp4' : 'image/jpeg';
  }

  /// Picks a single photo from [source] (camera or gallery).
  static Future<PickedMediaResult> pickImageBytes(
    ImageSource source, {
    int maxBytes = defaultMaxImageBytes,
  }) async {
    final override = debugImagePickerOverride;
    if (override != null) {
      final res = await override(source);
      if (res == null) {
        return (
          bytes: null,
          name: null,
          mimeType: null,
          sizeBytes: 0,
          unsupported: false,
        );
      }
      return (
        bytes: res.bytes,
        name: res.name,
        mimeType: inferMimeType(res.name),
        sizeBytes: res.bytes.length,
        unsupported: false,
      );
    }
    try {
      final picked = await ImagePicker().pickImage(
        source: source,
        imageQuality: 80,
        maxWidth: 1600,
      );
      if (picked == null) {
        return (
          bytes: null,
          name: null,
          mimeType: null,
          sizeBytes: 0,
          unsupported: false,
        );
      }
      final bytes = await picked.readAsBytes();
      final name = picked.name.trim().isNotEmpty
          ? picked.name.trim()
          : 'foto_${DateTime.now().millisecondsSinceEpoch}.jpg';
      final mime =
          (picked.mimeType != null && picked.mimeType!.trim().isNotEmpty)
          ? picked.mimeType!.trim().toLowerCase()
          : inferMimeType(name);
      return (
        bytes: bytes,
        name: name,
        mimeType: mime,
        sizeBytes: bytes.length,
        unsupported: false,
      );
    } on MissingPluginException {
      return _unsupported;
    } on PlatformException {
      return _unsupported;
    } on StateError {
      return _unsupported;
    } on UnimplementedError {
      return _unsupported;
    } on UnsupportedError {
      return _unsupported;
    }
  }

  /// Picks one or more photos from the device gallery.
  static Future<({List<({List<int> bytes, String name, String mimeType})> items, bool unsupported})>
  pickMultiImageBytes({int limit = 3}) async {
    final override = debugMultiImagePickerOverride;
    if (override != null) {
      final picked = await override();
      return (
        items: picked
            .take(limit)
            .map(
              (e) => (
                bytes: e.bytes,
                name: e.name,
                mimeType: inferMimeType(e.name),
              ),
            )
            .toList(growable: false),
        unsupported: false,
      );
    }
    try {
      final files = await ImagePicker().pickMultiImage(
        imageQuality: 80,
        maxWidth: 1600,
        limit: limit < 2 ? null : limit,
      );
      final out = <({List<int> bytes, String name, String mimeType})>[];
      for (final file in files.take(limit)) {
        final bytes = await file.readAsBytes();
        final name = file.name.trim().isNotEmpty
            ? file.name.trim()
            : 'foto_${DateTime.now().millisecondsSinceEpoch}_${out.length + 1}.jpg';
        final mime =
            (file.mimeType != null && file.mimeType!.trim().isNotEmpty)
            ? file.mimeType!.trim().toLowerCase()
            : inferMimeType(name);
        out.add((bytes: bytes, name: name, mimeType: mime));
      }
      return (items: out, unsupported: false);
    } on MissingPluginException {
      return (
        items: const <({List<int> bytes, String name, String mimeType})>[],
        unsupported: true,
      );
    } on PlatformException {
      return (
        items: const <({List<int> bytes, String name, String mimeType})>[],
        unsupported: true,
      );
    } on StateError {
      return (
        items: const <({List<int> bytes, String name, String mimeType})>[],
        unsupported: true,
      );
    } on UnimplementedError {
      return (
        items: const <({List<int> bytes, String name, String mimeType})>[],
        unsupported: true,
      );
    } on UnsupportedError {
      return (
        items: const <({List<int> bytes, String name, String mimeType})>[],
        unsupported: true,
      );
    }
  }

  /// Picks or records a single video from [source] (camera or gallery).
  static Future<PickedMediaResult> pickVideoBytes(
    ImageSource source, {
    Duration maxDuration = const Duration(seconds: 60),
  }) async {
    final override = debugVideoPickerOverride;
    if (override != null) {
      final res = await override(source);
      if (res == null) {
        return (
          bytes: null,
          name: null,
          mimeType: null,
          sizeBytes: 0,
          unsupported: false,
        );
      }
      return (
        bytes: res.bytes,
        name: res.name,
        mimeType: inferMimeType(res.name, isVideo: true),
        sizeBytes: res.bytes.length,
        unsupported: false,
      );
    }
    try {
      final picked = await ImagePicker().pickVideo(
        source: source,
        maxDuration: maxDuration,
      );
      if (picked == null) {
        return (
          bytes: null,
          name: null,
          mimeType: null,
          sizeBytes: 0,
          unsupported: false,
        );
      }
      final bytes = await picked.readAsBytes();
      final name = picked.name.trim().isNotEmpty
          ? picked.name.trim()
          : 'video_${DateTime.now().millisecondsSinceEpoch}.mp4';
      final mime =
          (picked.mimeType != null && picked.mimeType!.trim().isNotEmpty)
          ? picked.mimeType!.trim().toLowerCase()
          : inferMimeType(name, isVideo: true);
      return (
        bytes: bytes,
        name: name,
        mimeType: mime,
        sizeBytes: bytes.length,
        unsupported: false,
      );
    } on MissingPluginException {
      return _unsupported;
    } on PlatformException {
      return _unsupported;
    } on StateError {
      return _unsupported;
    } on UnimplementedError {
      return _unsupported;
    } on UnsupportedError {
      return _unsupported;
    }
  }

  static const PickedMediaResult _unsupported = (
    bytes: null,
    name: null,
    mimeType: null,
    sizeBytes: 0,
    unsupported: true,
  );

  /// Shows a Kamera / Galeri bottom sheet for choosing a photo source.
  static Future<ImageSource?> promptImageSource(
    BuildContext context, {
    String title = 'Pilih Sumber Foto',
    String subtitle = 'Maks. 5 MB · JPG, PNG, atau WEBP',
  }) {
    return ServioBottomSheet.show<ImageSource>(
      context,
      title: title,
      subtitle: subtitle,
      child: Builder(
        builder: (sheetCtx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ServioButton.primary(
              key: const Key('photo_source_camera_btn'),
              label: 'Ambil Foto Kamera',
              icon: PhosphorIconsRegular.camera,
              onPressed: () => Navigator.of(sheetCtx).pop(ImageSource.camera),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              key: const Key('photo_source_gallery_btn'),
              label: 'Pilih dari Galeri',
              icon: PhosphorIconsRegular.images,
              onPressed: () => Navigator.of(sheetCtx).pop(ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
  }

  /// Shows a Rekam Video Kamera / Pilih Video Galeri bottom sheet.
  static Future<ImageSource?> promptVideoSource(
    BuildContext context, {
    String title = 'Pilih Sumber Video',
    String subtitle = 'Maks. 10 MB · MP4, MOV, atau WEBM',
  }) {
    return ServioBottomSheet.show<ImageSource>(
      context,
      title: title,
      subtitle: subtitle,
      child: Builder(
        builder: (sheetCtx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ServioButton.primary(
              key: const Key('video_source_camera_btn'),
              label: 'Rekam Video Kamera',
              icon: PhosphorIconsRegular.videoCamera,
              onPressed: () => Navigator.of(sheetCtx).pop(ImageSource.camera),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              key: const Key('video_source_gallery_btn'),
              label: 'Pilih Video dari Galeri',
              icon: PhosphorIconsRegular.filmStrip,
              onPressed: () => Navigator.of(sheetCtx).pop(ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
  }

  /// Prompts for a photo, validates size, optionally uploads it, and returns the uploaded URL/name.
  ///
  /// Returns `null` if cancelled, unsupported, oversized, or upload fails.
  static Future<String?> promptAndUploadPhoto(
    BuildContext context, {
    Future<String?> Function(List<int> bytes, String fileName)? onUploadBytes,
    int maxBytes = defaultMaxImageBytes,
    VoidCallback? onUploadStarted,
    VoidCallback? onUploadFinished,
    String title = 'Pilih Sumber Foto',
    String subtitle = 'Maks. 5 MB · JPG, PNG, atau WEBP',
  }) async {
    final result = await promptAndUploadMedia(
      context,
      allowVideo: false,
      maxBytes: maxBytes,
      onUploadBytes: onUploadBytes == null
          ? null
          : (bytes, fileName, _) => onUploadBytes(bytes, fileName),
      onUploadStarted: onUploadStarted,
      onUploadFinished: onUploadFinished,
      title: title,
      subtitle: subtitle,
    );
    return result?.url;
  }

  /// Prompts for a photo (or photo/video when [allowVideo] is `true`), validates size,
  /// uploads real bytes when [onUploadBytes] is provided, and returns metadata.
  static Future<UploadedMediaResult?> promptAndUploadMedia(
    BuildContext context, {
    bool allowVideo = false,
    int maxBytes = defaultMaxBytes,
    Future<String?> Function(List<int> bytes, String fileName, String mimeType)?
    onUploadBytes,
    VoidCallback? onUploadStarted,
    VoidCallback? onUploadFinished,
    String title = 'Pilih Sumber Media',
    String? subtitle,
  }) async {
    final resolvedSubtitle =
        subtitle ??
        (allowVideo
            ? 'Maks. ${(maxBytes / (1024 * 1024)).round()} MB · JPG, PNG, WEBP, MP4'
            : 'Maks. ${(maxBytes / (1024 * 1024)).round()} MB · JPG, PNG, atau WEBP');

    final choice = await ServioBottomSheet.show<({ImageSource source, bool video})>(
      context,
      title: title,
      subtitle: resolvedSubtitle,
      child: Builder(
        builder: (sheetCtx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ServioButton.primary(
              key: const Key('photo_source_camera_btn'),
              label: 'Ambil Foto Kamera',
              icon: PhosphorIconsRegular.camera,
              onPressed: () => Navigator.of(
                sheetCtx,
              ).pop((source: ImageSource.camera, video: false)),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              key: const Key('photo_source_gallery_btn'),
              label: 'Pilih Foto dari Galeri',
              icon: PhosphorIconsRegular.images,
              onPressed: () => Navigator.of(
                sheetCtx,
              ).pop((source: ImageSource.gallery, video: false)),
            ),
            if (allowVideo) ...[
              const SizedBox(height: AppSpacing.sm),
              ServioButton.outline(
                key: const Key('video_source_gallery_btn'),
                label: 'Pilih / Rekam Video',
                icon: PhosphorIconsRegular.videoCamera,
                onPressed: () => Navigator.of(
                  sheetCtx,
                ).pop((source: ImageSource.gallery, video: true)),
              ),
            ],
          ],
        ),
      ),
    );
    if (choice == null || !context.mounted) return null;

    final picked = choice.video
        ? await pickVideoBytes(choice.source)
        : await pickImageBytes(choice.source, maxBytes: maxBytes);

    if (picked.unsupported) {
      if (context.mounted) {
        FloatingToast.show(
          context,
          message: 'Kamera/galeri tidak tersedia di perangkat ini.',
          type: ToastType.warning,
        );
      }
      return null;
    }
    if (picked.bytes == null || picked.name == null) {
      return null;
    }
    if (picked.sizeBytes > maxBytes) {
      if (context.mounted) {
        final mb = (picked.sizeBytes / (1024 * 1024)).toStringAsFixed(1);
        final limitMb = (maxBytes / (1024 * 1024)).round();
        FloatingToast.show(
          context,
          message: 'Ukuran file ($mb MB) melebihi batas $limitMb MB.',
          type: ToastType.warning,
        );
      }
      return null;
    }

    final mimeType =
        picked.mimeType ?? inferMimeType(picked.name!, isVideo: choice.video);
    if (onUploadBytes == null) {
      return (
        url: picked.name!,
        fileName: picked.name!,
        mimeType: mimeType,
        sizeBytes: picked.sizeBytes,
      );
    }

    onUploadStarted?.call();
    try {
      final uploaded = await onUploadBytes(
        picked.bytes!,
        picked.name!,
        mimeType,
      );
      if (uploaded == null || uploaded.trim().isEmpty) {
        if (context.mounted) {
          FloatingToast.show(
            context,
            message: 'Gagal mengunggah media ke server. Silakan coba lagi.',
            type: ToastType.error,
          );
        }
        return null;
      }
      return (
        url: uploaded.trim(),
        fileName: picked.name!,
        mimeType: mimeType,
        sizeBytes: picked.sizeBytes,
      );
    } catch (_) {
      if (context.mounted) {
        FloatingToast.show(
          context,
          message: 'Gagal mengunggah media ke server. Silakan coba lagi.',
          type: ToastType.error,
        );
      }
      return null;
    } finally {
      onUploadFinished?.call();
    }
  }
}
