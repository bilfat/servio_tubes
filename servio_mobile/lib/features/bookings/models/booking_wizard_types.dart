/// Real media attachment selected during Booking Step 1 (`CUST-11`).
class BookingAttachment {
  const BookingAttachment({
    required this.id,
    required this.fileName,
    required this.mimeType,
    required this.sizeBytes,
    this.bytes,
    this.uploadedUrl,
  });

  final String id;
  final String fileName;
  final String mimeType;
  final int sizeBytes;
  final List<int>? bytes;
  final String? uploadedUrl;

  bool get isVideo => mimeType.toLowerCase().startsWith('video/');

  double get sizeMb => sizeBytes / (1024 * 1024);

  String get formattedSize => sizeBytes >= 1024 * 1024
      ? '${sizeMb.toStringAsFixed(1)} MB'
      : '${(sizeBytes / 1024).round()} KB';

  String get extensionBadge => switch (mimeType.toLowerCase()) {
    'image/png' => 'PNG',
    'image/webp' => 'WEBP',
    'image/gif' => 'GIF',
    'video/mp4' => 'MP4',
    'video/quicktime' => 'MOV',
    'video/webm' => 'WEBM',
    _ => 'JPEG',
  };

  BookingAttachment copyWith({String? uploadedUrl}) {
    return BookingAttachment(
      id: id,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
      bytes: bytes,
      uploadedUrl: uploadedUrl ?? this.uploadedUrl,
    );
  }
}

/// Coverage evaluation result for Booking Step 2 (`TERJANGKAU` / `DI LUAR AREA`).
class BookingCoverageEvaluation {
  const BookingCoverageEvaluation({
    required this.isCovered,
    required this.distanceKm,
    required this.maxRadiusKm,
    required this.citySupported,
    required this.reason,
  });

  final bool isCovered;
  final double distanceKm;
  final double maxRadiusKm;
  final bool citySupported;
  final String reason;

  String get badgeLabel => isCovered ? 'TERJANGKAU' : 'DI LUAR AREA';

  String get code => isCovered ? 'COVERED' : 'NOT_COVERED';
}
