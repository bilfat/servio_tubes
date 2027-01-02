/// Pure Indonesian formatting helpers for Customer UI (`prompt.md` §§6.1–6.2).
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

  /// Formats nullable [amount] safely without turning missing data into `Rp0`.
  static String rupiahOrUnavailable(
    num? amount, {
    String fallback = 'Belum tersedia',
  }) {
    if (amount == null) return fallback;
    return rupiah(amount);
  }

  /// Formats a service price estimate (`Estimasi Rp150.000–Rp300.000`).
  static String serviceEstimate(num minPrice, num maxPrice) {
    if (maxPrice > minPrice) {
      return 'Estimasi ${rupiah(minPrice)}–${rupiah(maxPrice)}';
    }
    return 'Mulai ${rupiah(minPrice)}';
  }

  /// Formats duration in days using full Indonesian word (`18 hari`, never `18 hr`).
  static String daysLabel(int days) {
    if (days <= 0) return '0 hari';
    return '$days hari';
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
  static String dateTimeWib(DateTime dt) =>
      '${shortDate(dt)}, ${timeDot(dt)} WIB';

  /// Formats rating or honest empty label when unrated.
  static String ratingLabel(double rating, {int count = 0}) {
    if (rating <= 0 || count <= 0) {
      return 'Belum ada ulasan';
    }
    return '${rating.toStringAsFixed(1)} ($count ulasan)';
  }

  /// Translates raw service mode enums into everyday Indonesian.
  static String serviceModeLabel(String? raw) {
    final code = (raw ?? '').trim().toUpperCase();
    return switch (code) {
      'WORKSHOP' || 'IN_STORE' || 'AT_WORKSHOP' => 'Datang ke bengkel',
      'HOME_VISIT' || 'ONSITE' || 'ON_SITE' || '' => 'Kunjungan ke rumah',
      _ => 'Kunjungan ke rumah',
    };
  }

  /// Translates raw schedule mode enums into everyday Indonesian.
  static String scheduleModeLabel(String? raw) {
    final code = (raw ?? '').trim().toUpperCase();
    return switch (code) {
      'SEKARANG' || 'ASAP' || 'IMMEDIATE' => 'Secepatnya',
      'SLOT' || 'NANTI' || 'SCHEDULED' => 'Permintaan jadwal',
      _ => 'Permintaan jadwal',
    };
  }

  /// Translates internal actor role codes into customer-friendly Indonesian.
  static String actorLabel(String? raw) {
    final code = (raw ?? '').trim().toUpperCase();
    return switch (code) {
      'CUSTOMER' => 'Kamu',
      'WORKER' || 'TECHNICIAN' => 'Teknisi',
      'PROVIDER' => 'Penyedia jasa',
      'MERCHANT' => 'Toko',
      'COURIER' => 'Kurir',
      'FINANCE' => 'Sistem pembayaran',
      'SYSTEM' || '' => 'Sistem',
      _ => 'Sistem',
    };
  }

  /// Translates raw backend event codes / status strings into readable Indonesian.
  static String humanizeEventTitle(String? raw) {
    final value = (raw ?? '').trim();
    if (value.isEmpty) return 'Pembaruan status';
    final upper = value.toUpperCase();
    return switch (upper) {
      'CREATED' || 'ORDER_CREATED' => 'Pesanan dibuat',
      'PENDING_DIAGNOSIS_PAYMENT' ||
      'DIAGNOSIS_PAYMENT_PENDING' => 'Menunggu pembayaran biaya survei',
      'PAID_WAITING_DISPATCH' || 'DIAGNOSIS_PAID' => 'Pesanan diterima mitra',
      'ASSIGNED_WAITING_WORKER' ||
      'WORKER_ASSIGNED' ||
      'DISPATCHED_WAITING_ACCEPTANCE' => 'Menunggu konfirmasi teknisi',
      'WORKER_ACCEPTED' => 'Teknisi ditugaskan',
      'WORKER_ON_THE_WAY' || 'WORKER_OTW' => 'Teknisi menuju lokasi',
      'WORKER_ARRIVED' => 'Teknisi tiba di lokasi',
      'DIAGNOSIS_IN_PROGRESS' || 'DIAGNOSING' => 'Pemeriksaan berlangsung',
      'DIAGNOSIS_SUBMITTED' ||
      'WAITING_CUSTOMER_CONSENT' => 'Hasil pemeriksaan tersedia',
      'IN_PERSON_CONSENT_RECORDED' => 'Persetujuan langsung tercatat',
      'PRICE_APPROVED' || 'CONSENT_APPROVED' => 'Biaya disetujui',
      'EXECUTION_IN_PROGRESS' || 'EXECUTING' => 'Sedang dikerjakan',
      'WORKER_FINISHED' || 'WORK_FINISHED' => 'Pekerjaan selesai dilaporkan',
      'EXECUTION_PAID' ||
      'PAID_WAITING_COMPLETION' => 'Pembayaran pekerjaan diterima',
      'VISIT_CLOSED' => 'Kunjungan selesai',
      'AWAITING_CUSTOMER_CONFIRMATION' => 'Menunggu konfirmasimu',
      'COMPLETED' || 'COMPLETED_NORMAL' => 'Pesanan selesai',
      'AUTO_COMPLETED_72H' => 'Pesanan selesai otomatis',
      'CANCELLED' || 'CANCELLED_BEFORE_OTW' => 'Pesanan dibatalkan',
      'CANCELLED_DIAGNOSIS_UNPAID' => 'Dibatalkan karena belum dibayar',
      'CANCELLED_PRICE_REJECTED' => 'Dibatalkan karena biaya ditolak',
      'CANCELLED_PROVIDER_REJECTED' => 'Pesanan ditolak penyedia jasa',
      'RESCHEDULE_PROPOSED' => 'Usulan jadwal baru',
      'RESCHEDULE_ACCEPTED' => 'Jadwal baru disetujui',
      'RESCHEDULE_REJECTED' => 'Jadwal baru ditolak',
      'VISIT_DELAYED' => 'Keterlambatan kunjungan',
      'DECISION_ACCEPT_INITIAL' || 'ACCEPT_INITIAL' => 'Klaim diterima mitra',
      'CASE_SUBMITTED' || 'SUBMITTED' => 'Pengajuan klaim diterima',
      'UNDER_REVIEW' => 'Klaim sedang diperiksa',
      'RETURN_SHIPPED' => 'Barang retur dikirim',
      'ITEM_RECEIVED' => 'Barang retur diterima toko',
      'EXTERNAL_STATUS_UPDATED' => 'Status penanganan diperbarui',
      'REFUND_CREDIT' => 'Pengembalian dana masuk S-Pay',
      'WITHDRAWAL_LOCK' => 'Dana dikunci untuk penarikan',
      'WITHDRAWAL_SUCCEEDED' => 'Penarikan dana berhasil',
      'WITHDRAWAL_UNLOCK' => 'Dana penarikan dikembalikan',
      _ =>
        RegExp(r'^[A-Z0-9_]+$').hasMatch(value) ? 'Pembaruan pesanan' : value,
    };
  }

  /// Calculates remaining warranty ratio `remaining / total` clamped `[0, 1]`.
  ///
  /// Returns `null` when [totalDays] is unknown or invalid (`<= 0`) so UI never
  /// fabricates a misleading progress percentage.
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
    return 'Sisa ${daysLabel(remainingDays)}';
  }

  /// Shortens long UUID/ULID references for compact list cards while keeping
  /// short human-readable codes (e.g. `RFN-2026-0102`) intact.
  static String compactRef(String raw, {int tailLength = 6}) {
    final trimmed = raw.trim();
    if (trimmed.length <= 16) return trimmed;
    final prefixMatch = RegExp(
      r'^([A-Z]{2,5}(?:-[A-Z]{2,5})*-)',
    ).firstMatch(trimmed);
    final prefix = prefixMatch?.group(1) ?? '';
    final rest = trimmed.substring(prefix.length);
    if (rest.length <= tailLength + 2) return trimmed;
    final tail = rest.substring(rest.length - tailLength);
    return '$prefix···$tail';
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
        lower.contains('failed to fetch') ||
        lower.contains('load failed') ||
        lower.contains('networkerror') ||
        lower.contains('xmlhttprequest') ||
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
