/// Pure Indonesian formatting helpers for Customer UI (`DESIGN.md` Section 7.2).
///
/// Display-only: never parse formatted strings back into numeric calculations.
abstract final class CustomerFormatters {
  static const List<String> _monthsShort = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];

  /// Formats [amount] as `Rp150.000` (no space between `Rp` and digits).
  static String rupiah(num amount) {
    final rounded = amount.round();
    final isNegative = rounded < 0;
    final digits = rounded.abs().toString();
    final buffer = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      final posFromEnd = digits.length - i;
      if (i > 0 && posFromEnd % 3 == 0) {
        buffer.write('.');
      }
      buffer.write(digits[i]);
    }
    return isNegative ? '-Rp$buffer' : 'Rp$buffer';
  }

  /// Formats a service price estimate (`Estimasi Rp150.000–Rp300.000`).
  static String serviceEstimate(num minPrice, num maxPrice) {
    if (maxPrice > minPrice) {
      return 'Estimasi ${rupiah(minPrice)}–${rupiah(maxPrice)}';
    }
    return 'Mulai ${rupiah(minPrice)}';
  }

  /// Formats date as `31 Des 2026`.
  static String shortDate(DateTime dt) {
    final local = dt.toLocal();
    return '${local.day} ${_monthsShort[local.month - 1]} ${local.year}';
  }

  /// Formats time as `14.30` (Indonesian dot separator).
  static String timeDot(DateTime dt) {
    final local = dt.toLocal();
    final h = local.hour.toString().padLeft(2, '0');
    final m = local.minute.toString().padLeft(2, '0');
    return '$h.$m';
  }

  /// Formats date and time as `31 Des 2026, 14.30 WIB`.
  static String dateTimeWib(DateTime dt) => '${shortDate(dt)}, ${timeDot(dt)} WIB';

  /// Formats rating or honest empty label when unrated.
  static String ratingLabel(double rating, {int count = 0}) {
    if (rating <= 0 || count <= 0) {
      return 'Belum ada ulasan';
    }
    return '${rating.toStringAsFixed(1)} ($count ulasan)';
  }

  /// Calculates remaining warranty ratio `remaining / total` clamped `[0, 1]`.
  ///
  /// Returns `null` when [totalDays] is unknown or invalid (`<= 0`) so UI never
  /// fabricates a misleading progress percentage (e.g., 19/90 = 21% on a 30-day warranty).
  static double? warrantyRemainingRatio({
    required int remainingDays,
    required int? totalDays,
  }) {
    if (totalDays == null || totalDays <= 0) return null;
    if (remainingDays <= 0) return 0.0;
    return (remainingDays / totalDays).clamp(0.0, 1.0);
  }

  /// Formats honest remaining warranty text without fabricating days.
  static String warrantyRemainingLabel(int remainingDays) {
    if (remainingDays <= 0) return 'Masa berlaku berakhir';
    return 'Sisa $remainingDays hari';
  }

  /// Masks bank account or sensitive numeric identifier preserving last 4 digits.
  static String maskAccount(String raw) {
    final digits = raw.replaceAll(RegExp(r'\s+'), '');
    if (digits.length <= 4) return '••••';
    return '•••• ${digits.substring(digits.length - 4)}';
  }

  /// Maps technical error strings into safe everyday Indonesian customer messages.
  static String friendlyError(String? raw, {required String fallback}) {
    if (raw == null || raw.trim().isEmpty) return fallback;
    final lower = raw.toLowerCase();
    if (lower.contains('socketexception') ||
        lower.contains('failed host lookup') ||
        lower.contains('network') ||
        lower.contains('koneksi') ||
        lower.contains('connection')) {
      return 'Koneksi terputus. Periksa internet dan coba lagi.';
    }
    if (lower.contains('timeout') || lower.contains('timed out')) {
      return 'Waktu tunggu habis. Silakan coba lagi.';
    }
    if (lower.contains('401') ||
        lower.contains('unauthorized') ||
        lower.contains('unauthenticated') ||
        lower.contains('token expired')) {
      return 'Silakan masuk kembali.';
    }
    if (lower.contains('403') || lower.contains('forbidden')) {
      return 'Kamu belum memiliki akses untuk tindakan ini.';
    }
    if (lower.contains('500') ||
        lower.contains('exception') ||
        lower.contains('http') ||
        lower.contains('payload') ||
        lower.contains('dto') ||
        lower.contains('null') ||
        lower.contains('json')) {
      return fallback;
    }
    return raw.trim();
  }
}
