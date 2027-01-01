import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../features/after_sales/models/after_sales_enums.dart';
import '../../features/product_orders/models/product_order_enums.dart';
import '../../features/service_orders/models/product_order_summary_model.dart';
import '../../features/service_orders/models/service_order_enums.dart';
import '../../features/service_orders/models/service_order_models.dart';
import '../../features/spay/models/spay_models.dart';
import '../theme/customer_color_tokens.dart';

/// Semantic tone categories mapped read-only onto [CustomerColorTokens].
enum CustomerStatusKind { success, warning, error, info, inProgress, neutral }

/// Distinguishes "belum ada penugasan" from "data teknisi belum termuat" (A02).
enum WorkerAssignmentDisplayState { unassigned, loadingOrUnavailable, assigned }

/// Customer-facing presentation descriptor derived read-only from domain enums.
///
/// Single source of truth for Home, Orders list, Order detail, Claims, and
/// Notifications (`prompt.md` §§4.1, 5.2, 6.2).
@immutable
class CustomerStatusView {
  const CustomerStatusView({
    required this.label,
    required this.kind,
    required this.icon,
    this.nextActionLabel,
    this.nextActor = 'Sistem',
    this.instruction = '',
    this.phaseIndex,
    this.isCancelledOrFailed = false,
    this.needsAction = false,
    this.cardActionLabel,
  });

  final String label;
  final CustomerStatusKind kind;
  final IconData icon;
  final String? nextActionLabel;
  final String nextActor;
  final String instruction;

  /// Zero-based phase index (`0..4` for service, `0..3` for product/claim),
  /// or `null` for pre-phase / cancelled / rejected / unknown states.
  final int? phaseIndex;

  final bool isCancelledOrFailed;
  final bool needsAction;

  /// Card-level action button strictly per `prompt.md` §5.2 (`null` = no button).
  final String? cardActionLabel;

  CustomerStatusPalette palette(CustomerColorTokens colors) => switch (kind) {
    CustomerStatusKind.success => colors.statusSuccess,
    CustomerStatusKind.warning => colors.statusWarning,
    CustomerStatusKind.error => colors.statusError,
    CustomerStatusKind.info => colors.statusInfo,
    CustomerStatusKind.inProgress => colors.statusInProgress,
    CustomerStatusKind.neutral => colors.statusNeutral,
  };
}

/// Pure read-only status adapter translating internal enums into everyday
/// Indonesian (`prompt.md` §§4.1 & 6.2) without changing backend contracts.
abstract final class CustomerStatusMapper {
  /// Five normal phases for Service Orders (`prompt.md` §4.3).
  static const List<String> servicePhases = [
    'Pesanan diterima',
    'Teknisi ditugaskan',
    'Pemeriksaan',
    'Pengerjaan',
    'Selesai',
  ];

  /// Four normal phases for Product Orders (`prompt.md` §4.4).
  static const List<String> productPhases = [
    'Dibayar',
    'Disiapkan',
    'Dikirim',
    'Diterima',
  ];

  /// Four normal phases for Claims (`prompt.md` §4.6).
  static const List<String> claimPhases = [
    'Pengajuan diterima',
    'Diperiksa',
    'Sedang ditangani',
    'Penyelesaian',
  ];

  /// Resolves worker identity display state cleanly (A02).
  static WorkerAssignmentDisplayState workerDisplayState(
    ServiceOrderModel order,
  ) {
    final hasName =
        order.workerName != null && order.workerName!.trim().isNotEmpty;
    if (hasName) return WorkerAssignmentDisplayState.assigned;

    final isActiveStagePastAssign = switch (order.subStatus) {
      ServiceOrderSubStatus.workerAccepted ||
      ServiceOrderSubStatus.workerOtw ||
      ServiceOrderSubStatus.workerArrived ||
      ServiceOrderSubStatus.diagnosing ||
      ServiceOrderSubStatus.waitingCustomerConsent ||
      ServiceOrderSubStatus.inPersonConsentRecorded ||
      ServiceOrderSubStatus.priceApproved ||
      ServiceOrderSubStatus.executing ||
      ServiceOrderSubStatus.workFinished ||
      ServiceOrderSubStatus.executionPending ||
      ServiceOrderSubStatus.waitingWorkerCloseVisit ||
      ServiceOrderSubStatus.visitClosed ||
      ServiceOrderSubStatus.awaitingCustomerConfirmation ||
      ServiceOrderSubStatus.completedNormal ||
      ServiceOrderSubStatus.autoCompleted72h => true,
      _ => false,
    };

    final hasAssignmentHint =
        (order.assignmentId?.trim().isNotEmpty ?? false) ||
        (order.assignmentStatus?.trim().toUpperCase() == 'ACCEPTED');

    if (isActiveStagePastAssign || hasAssignmentHint) {
      return WorkerAssignmentDisplayState.loadingOrUnavailable;
    }
    return WorkerAssignmentDisplayState.unassigned;
  }

  /// Resolves service status with context from [ServiceOrderModel] (A01–A03).
  static CustomerStatusView serviceOrder(ServiceOrderModel order) {
    if (order.hasUnknownStatus) {
      return unknown;
    }
    if (order.isPaymentExpired) {
      return serviceSubStatus(ServiceOrderSubStatus.paymentOverdue);
    }
    // Completed payment required on workFinished only when explicitly unpaid & > 0
    if (order.subStatus == ServiceOrderSubStatus.workFinished &&
        !order.isExecutionPaid &&
        order.remainingExecutionPayable > 0) {
      return const CustomerStatusView(
        label: 'Menunggu pembayaran',
        kind: CustomerStatusKind.warning,
        icon: PhosphorIconsRegular.creditCard,
        nextActor: 'Kamu',
        instruction:
            'Pekerjaan selesai dilaporkan. Selesaikan tagihan yang aktif.',
        phaseIndex: 3,
        needsAction: true,
        nextActionLabel: 'Bayar sekarang',
        cardActionLabel: 'Bayar sekarang',
      );
    }
    if (order.subStatus == ServiceOrderSubStatus.completedNormal ||
        order.subStatus == ServiceOrderSubStatus.autoCompleted72h) {
      return CustomerStatusView(
        label: 'Selesai',
        kind: CustomerStatusKind.success,
        icon: PhosphorIconsRegular.checkCircle,
        nextActor: 'Tidak ada',
        instruction: order.subStatus == ServiceOrderSubStatus.autoCompleted72h
            ? 'Pesanan selesai otomatis setelah batas waktu konfirmasi berakhir.'
            : 'Pekerjaan selesai dan garansi berlaku sesuai ketentuan.',
        phaseIndex: 4,
        needsAction: false,
        nextActionLabel: order.isReviewed ? null : 'Nilai',
        cardActionLabel: order.isReviewed ? null : 'Nilai',
      );
    }
    return serviceSubStatus(order.subStatus);
  }

  static CustomerStatusView serviceSubStatus(
    ServiceOrderSubStatus status,
  ) => switch (status) {
    ServiceOrderSubStatus.diagnosisPending => const CustomerStatusView(
      label: 'Belum bayar',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.creditCard,
      nextActor: 'Kamu',
      instruction: 'Selesaikan pembayaran biaya survei untuk memproses jadwal.',
      phaseIndex: null,
      needsAction: true,
      nextActionLabel: 'Bayar sekarang',
      cardActionLabel: 'Bayar sekarang',
    ),
    ServiceOrderSubStatus.executionPending => const CustomerStatusView(
      label: 'Menunggu pembayaran',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.creditCard,
      nextActor: 'Kamu',
      instruction:
          'Bayar sisa tagihan pengerjaan sesuai rincian yang disetujui.',
      phaseIndex: 3,
      needsAction: true,
      nextActionLabel: 'Bayar sekarang',
      cardActionLabel: 'Bayar sekarang',
    ),
    ServiceOrderSubStatus.paymentOverdue => const CustomerStatusView(
      label: 'Batas bayar berakhir',
      kind: CustomerStatusKind.error,
      icon: PhosphorIconsRegular.clockCountdown,
      nextActor: 'Tidak ada',
      instruction:
          'Batas waktu pembayaran berakhir. Pesanan tidak dapat dibayar lagi.',
      phaseIndex: null,
      isCancelledOrFailed: true,
      needsAction: false,
    ),
    ServiceOrderSubStatus.unassigned => const CustomerStatusView(
      label: 'Menunggu konfirmasi',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.calendarBlank,
      nextActor: 'Penyedia jasa',
      instruction: 'Penyedia jasa sedang menyiapkan penugasan teknisi.',
      phaseIndex: 0,
    ),
    ServiceOrderSubStatus.assignedPending => const CustomerStatusView(
      label: 'Menunggu teknisi',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.clock,
      nextActor: 'Teknisi',
      instruction: 'Menunggu teknisi mengonfirmasi jadwal kunjungan.',
      phaseIndex: 0,
    ),
    ServiceOrderSubStatus.workerAccepted => const CustomerStatusView(
      label: 'Teknisi ditugaskan',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.calendarCheck,
      nextActor: 'Teknisi',
      instruction: 'Teknisi sudah dijadwalkan untuk kunjunganmu.',
      phaseIndex: 1,
    ),
    ServiceOrderSubStatus.rescheduleProposed => const CustomerStatusView(
      label: 'Usulan jadwal baru',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.calendarPlus,
      nextActor: 'Kamu',
      instruction: 'Tinjau usulan jadwal baru dari penyedia jasa.',
      phaseIndex: 1,
      needsAction: true,
      nextActionLabel: 'Tanggapi jadwal',
      cardActionLabel: 'Tanggapi jadwal',
    ),
    ServiceOrderSubStatus.workerOtw => const CustomerStatusView(
      label: 'Menuju lokasi',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.navigationArrow,
      nextActor: 'Teknisi',
      instruction: 'Teknisi sedang menuju lokasi kunjungan.',
      phaseIndex: 1,
    ),
    ServiceOrderSubStatus.workerArrived => const CustomerStatusView(
      label: 'Teknisi tiba',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.mapPin,
      nextActor: 'Teknisi',
      instruction: 'Teknisi sudah tiba dan bersiap melakukan pemeriksaan.',
      phaseIndex: 1,
    ),
    ServiceOrderSubStatus.diagnosing => const CustomerStatusView(
      label: 'Sedang diperiksa',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.magnifyingGlass,
      nextActor: 'Teknisi',
      instruction: 'Teknisi sedang memeriksa kondisi unitmu.',
      phaseIndex: 2,
    ),
    ServiceOrderSubStatus.waitingCustomerConsent => const CustomerStatusView(
      label: 'Tinjau biaya',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.fileText,
      nextActor: 'Kamu',
      instruction:
          'Hasil pemeriksaan tersedia. Tinjau rincian biaya sebelum menyetujui.',
      phaseIndex: 2,
      needsAction: true,
      nextActionLabel: 'Tinjau biaya',
      cardActionLabel: 'Tinjau biaya',
    ),
    ServiceOrderSubStatus.inPersonConsentRecorded => const CustomerStatusView(
      label: 'Menunggu konfirmasi',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.fileText,
      nextActor: 'Teknisi',
      instruction: 'Persetujuan di lokasi sudah dicatat.',
      phaseIndex: 2,
      needsAction: false,
    ),
    ServiceOrderSubStatus.priceApproved => const CustomerStatusView(
      label: 'Biaya disetujui',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.checkCircle,
      nextActor: 'Teknisi',
      instruction: 'Biaya disetujui. Teknisi segera memulai pengerjaan.',
      phaseIndex: 3,
    ),
    ServiceOrderSubStatus.executing => const CustomerStatusView(
      label: 'Sedang dikerjakan',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.wrench,
      nextActor: 'Teknisi',
      instruction: 'Perbaikan unit sedang berlangsung.',
      phaseIndex: 3,
    ),
    ServiceOrderSubStatus.workFinished => const CustomerStatusView(
      label: 'Pekerjaan dilaporkan',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.clipboardText,
      nextActor: 'Teknisi',
      instruction: 'Menunggu laporan kunjungan ditutup oleh teknisi.',
      phaseIndex: 3,
    ),
    ServiceOrderSubStatus.waitingWorkerCloseVisit => const CustomerStatusView(
      label: 'Menutup kunjungan',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.clipboardText,
      nextActor: 'Teknisi',
      instruction:
          'Pembayaran diterima. Menunggu teknisi menyelesaikan laporan kunjungan.',
      phaseIndex: 3,
    ),
    ServiceOrderSubStatus.visitClosed ||
    ServiceOrderSubStatus.awaitingCustomerConfirmation =>
      const CustomerStatusView(
        label: 'Perlu konfirmasi',
        kind: CustomerStatusKind.warning,
        icon: PhosphorIconsRegular.checkSquare,
        nextActor: 'Kamu',
        instruction: 'Periksa hasil pekerjaan lalu konfirmasi selesai.',
        phaseIndex: 3,
        needsAction: true,
        nextActionLabel: 'Konfirmasi selesai',
        cardActionLabel: 'Konfirmasi selesai',
      ),
    ServiceOrderSubStatus.completedNormal => const CustomerStatusView(
      label: 'Selesai',
      kind: CustomerStatusKind.success,
      icon: PhosphorIconsRegular.checkCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan selesai. Garansi berlaku sesuai ketentuan.',
      phaseIndex: 4,
    ),
    ServiceOrderSubStatus.autoCompleted72h => const CustomerStatusView(
      label: 'Selesai',
      kind: CustomerStatusKind.success,
      icon: PhosphorIconsRegular.checkCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan selesai otomatis setelah 72 jam.',
      phaseIndex: 4,
    ),
    ServiceOrderSubStatus.cancelledBeforeOtw => const CustomerStatusView(
      label: 'Dibatalkan',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan dibatalkan sebelum teknisi berangkat.',
      isCancelledOrFailed: true,
    ),
    ServiceOrderSubStatus.cancelledDiagnosisUnpaid => const CustomerStatusView(
      label: 'Dibatalkan',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan dibatalkan karena batas bayar survei berakhir.',
      isCancelledOrFailed: true,
    ),
    ServiceOrderSubStatus.cancelledPriceRejected => const CustomerStatusView(
      label: 'Dibatalkan',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan dibatalkan karena penawaran biaya ditolak.',
      isCancelledOrFailed: true,
    ),
    ServiceOrderSubStatus.cancelledSparepartUnavailable =>
      const CustomerStatusView(
        label: 'Dibatalkan',
        kind: CustomerStatusKind.neutral,
        icon: PhosphorIconsRegular.xCircle,
        nextActor: 'Tidak ada',
        instruction: 'Pesanan dihentikan karena suku cadang tidak tersedia.',
        isCancelledOrFailed: true,
      ),
    ServiceOrderSubStatus.cancelledRemoteTimeout => const CustomerStatusView(
      label: 'Dibatalkan',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Batas waktu persetujuan biaya telah berakhir.',
      isCancelledOrFailed: true,
    ),
    ServiceOrderSubStatus.cancelledOperationalFailure =>
      const CustomerStatusView(
        label: 'Dibatalkan',
        kind: CustomerStatusKind.neutral,
        icon: PhosphorIconsRegular.xCircle,
        nextActor: 'Tidak ada',
        instruction: 'Pesanan dibatalkan karena kendala operasional.',
        isCancelledOrFailed: true,
      ),
    ServiceOrderSubStatus.cancelledProviderRejected => const CustomerStatusView(
      label: 'Ditolak mitra',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Penyedia jasa tidak dapat menerima pesanan ini.',
      isCancelledOrFailed: true,
    ),
  };

  static CustomerStatusView productHubStatus(
    ProductOrderStatus status, {
    bool isReviewed = false,
    bool isPaymentExpired = false,
  }) => switch (status) {
    ProductOrderStatus.belumBayar when isPaymentExpired =>
      const CustomerStatusView(
        label: 'Batas bayar berakhir',
        kind: CustomerStatusKind.error,
        icon: PhosphorIconsRegular.clockCountdown,
        nextActor: 'Tidak ada',
        instruction:
            'Batas waktu pembayaran berakhir. Pesanan tidak dapat dibayar lagi.',
        phaseIndex: null,
        isCancelledOrFailed: true,
        needsAction: false,
      ),
    ProductOrderStatus.belumBayar => const CustomerStatusView(
      label: 'Belum bayar',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.creditCard,
      nextActor: 'Kamu',
      instruction: 'Selesaikan pembayaran sebelum batas waktu berakhir.',
      phaseIndex: null,
      needsAction: true,
      nextActionLabel: 'Bayar sekarang',
      cardActionLabel: 'Bayar sekarang',
    ),
    ProductOrderStatus.diproses => const CustomerStatusView(
      label: 'Disiapkan',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.package,
      nextActor: 'Toko',
      instruction: 'Pembayaran diterima. Toko sedang menyiapkan pesananmu.',
      phaseIndex: 1,
    ),
    ProductOrderStatus.dikirim => const CustomerStatusView(
      label: 'Dikirim',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.truck,
      nextActor: 'Kurir',
      instruction: 'Pesanan sedang dalam pengiriman.',
      phaseIndex: 2,
    ),
    ProductOrderStatus.tiba => const CustomerStatusView(
      label: 'Sudah diantar',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.mapPin,
      nextActor: 'Kamu',
      instruction:
          'Kurir melaporkan barang tiba. Periksa lalu konfirmasi penerimaan.',
      phaseIndex: 2,
      needsAction: true,
      nextActionLabel: 'Konfirmasi diterima',
      cardActionLabel: 'Konfirmasi diterima',
    ),
    ProductOrderStatus.selesai ||
    ProductOrderStatus.penilaian => CustomerStatusView(
      label: 'Selesai',
      kind: CustomerStatusKind.success,
      icon: PhosphorIconsRegular.checkCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan telah diterima dan selesai.',
      phaseIndex: 3,
      nextActionLabel: isReviewed ? null : 'Nilai',
      cardActionLabel: isReviewed ? null : 'Nilai',
    ),
    ProductOrderStatus.batal => const CustomerStatusView(
      label: 'Dibatalkan',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pesanan telah dibatalkan.',
      isCancelledOrFailed: true,
    ),
  };

  static CustomerStatusView canonicalProductStatus(
    CanonicalOrderStatus status, {
    bool isReviewed = false,
  }) => switch (status) {
    CanonicalOrderStatus.created || CanonicalOrderStatus.paymentPending =>
      productHubStatus(ProductOrderStatus.belumBayar),
    CanonicalOrderStatus.confirmed => const CustomerStatusView(
      label: 'Dibayar',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.checkCircle,
      nextActor: 'Toko',
      instruction: 'Pembayaran diterima. Menunggu toko memproses pesanan.',
      phaseIndex: 0,
    ),
    CanonicalOrderStatus.processing || CanonicalOrderStatus.packed =>
      productHubStatus(ProductOrderStatus.diproses),
    CanonicalOrderStatus.delivering => productHubStatus(
      ProductOrderStatus.dikirim,
    ),
    CanonicalOrderStatus.delivered => productHubStatus(ProductOrderStatus.tiba),
    CanonicalOrderStatus.completed => productHubStatus(
      ProductOrderStatus.selesai,
      isReviewed: isReviewed,
    ),
    CanonicalOrderStatus.cancelled => productHubStatus(
      ProductOrderStatus.batal,
    ),
  };

  static CustomerStatusView checkoutPayment(CheckoutPaymentStatus status) =>
      switch (status) {
        CheckoutPaymentStatus.pending => const CustomerStatusView(
          label: 'Menunggu pembayaran',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.clock,
          nextActor: 'Kamu',
          needsAction: true,
        ),
        CheckoutPaymentStatus.paid => const CustomerStatusView(
          label: 'Pembayaran berhasil',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.checkCircle,
          nextActor: 'Tidak ada',
        ),
        CheckoutPaymentStatus.expired => const CustomerStatusView(
          label: 'Kedaluwarsa',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.clockCountdown,
          nextActor: 'Kamu',
          isCancelledOrFailed: true,
        ),
        CheckoutPaymentStatus.cancelled => const CustomerStatusView(
          label: 'Dibatalkan',
          kind: CustomerStatusKind.neutral,
          icon: PhosphorIconsRegular.xCircle,
          nextActor: 'Tidak ada',
          isCancelledOrFailed: true,
        ),
        CheckoutPaymentStatus.failed => const CustomerStatusView(
          label: 'Pembayaran gagal',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.warningCircle,
          nextActor: 'Kamu',
          isCancelledOrFailed: true,
        ),
      };

  static CustomerStatusView claimStatus(
    AfterSalesMainStatus status,
  ) => switch (status) {
    AfterSalesMainStatus.submitted => const CustomerStatusView(
      label: 'Pengajuan diterima',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.fileText,
      nextActor: 'Mitra',
      instruction: 'Pengajuan klaim sudah diterima dan menunggu pemeriksaan.',
      phaseIndex: 0,
    ),
    AfterSalesMainStatus.underReview => const CustomerStatusView(
      label: 'Diperiksa',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.magnifyingGlass,
      nextActor: 'Mitra',
      instruction: 'Pengajuan dan bukti sedang diperiksa.',
      phaseIndex: 1,
    ),
    AfterSalesMainStatus.awaitingCustomerInfo => const CustomerStatusView(
      label: 'Lengkapi bukti',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.uploadSimple,
      nextActor: 'Kamu',
      instruction: 'Tambahkan bukti yang diminta agar klaim dapat dilanjutkan.',
      phaseIndex: 1,
      needsAction: true,
      nextActionLabel: 'Lengkapi bukti',
      cardActionLabel: 'Lengkapi bukti',
    ),
    AfterSalesMainStatus.awaitingCustomerConsent => const CustomerStatusView(
      label: 'Tinjau solusi',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.handshake,
      nextActor: 'Kamu',
      instruction: 'Tinjau usulan penyelesaian dari mitra.',
      phaseIndex: 1,
      needsAction: true,
      nextActionLabel: 'Tinjau solusi',
      cardActionLabel: 'Tinjau solusi',
    ),
    AfterSalesMainStatus.awaitingReturn => const CustomerStatusView(
      label: 'Kirim barang retur',
      kind: CustomerStatusKind.warning,
      icon: PhosphorIconsRegular.package,
      nextActor: 'Kamu',
      instruction: 'Kirim barang sesuai instruksi pengembalian.',
      phaseIndex: 2,
      needsAction: true,
      nextActionLabel: 'Kirim retur',
      cardActionLabel: 'Kirim retur',
    ),
    AfterSalesMainStatus.inResolution => const CustomerStatusView(
      label: 'Sedang ditangani',
      kind: CustomerStatusKind.inProgress,
      icon: PhosphorIconsRegular.gear,
      nextActor: 'Mitra',
      instruction: 'Solusi klaim sedang dikerjakan.',
      phaseIndex: 2,
    ),
    AfterSalesMainStatus.completed => const CustomerStatusView(
      label: 'Selesai',
      kind: CustomerStatusKind.success,
      icon: PhosphorIconsRegular.checkCircle,
      nextActor: 'Tidak ada',
      instruction: 'Penanganan klaim sudah selesai.',
      phaseIndex: 3,
    ),
    AfterSalesMainStatus.rejected => const CustomerStatusView(
      label: 'Ditolak',
      kind: CustomerStatusKind.error,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pengajuan klaim tidak disetujui.',
      isCancelledOrFailed: true,
    ),
    AfterSalesMainStatus.cancelled => const CustomerStatusView(
      label: 'Dibatalkan',
      kind: CustomerStatusKind.neutral,
      icon: PhosphorIconsRegular.xCircle,
      nextActor: 'Tidak ada',
      instruction: 'Pengajuan klaim dibatalkan.',
      isCancelledOrFailed: true,
    ),
  };

  static CustomerStatusView refundStatus(SPayRefundStatus status) =>
      switch (status) {
        SPayRefundStatus.pending => const CustomerStatusView(
          label: 'Menunggu diproses',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.clock,
          nextActor: 'Sistem pembayaran',
          instruction: 'Pengembalian dana sedang dijadwalkan.',
        ),
        SPayRefundStatus.processing => const CustomerStatusView(
          label: 'Sedang diproses',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.arrowsClockwise,
          nextActor: 'Sistem pembayaran',
          instruction: 'Dana sedang diproses menuju S-Pay.',
        ),
        SPayRefundStatus.succeeded => const CustomerStatusView(
          label: 'Masuk S-Pay',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.checkCircle,
          nextActor: 'Tidak ada',
          instruction: 'Dana sudah tercatat pada saldo S-Pay.',
        ),
        SPayRefundStatus.failed => const CustomerStatusView(
          label: 'Gagal',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.warningCircle,
          nextActor: 'Sistem pembayaran',
          instruction:
              'Pengembalian dana gagal. Hubungi bantuan jika berlanjut.',
          isCancelledOrFailed: true,
        ),
        SPayRefundStatus.reversed => const CustomerStatusView(
          label: 'Dibalikkan',
          kind: CustomerStatusKind.neutral,
          icon: PhosphorIconsRegular.arrowCounterClockwise,
          nextActor: 'Tidak ada',
          instruction: 'Pengembalian dana disesuaikan atau dibalikkan.',
          isCancelledOrFailed: true,
        ),
      };

  /// Safe fallback for any unknown or unrecognized backend status string.
  static const CustomerStatusView unknown = CustomerStatusView(
    label: 'Status belum tersedia',
    kind: CustomerStatusKind.neutral,
    icon: PhosphorIconsRegular.question,
    nextActor: 'Sistem',
    instruction: 'Periksa status terbaru beberapa saat lagi.',
    nextActionLabel: 'Periksa status',
  );
}
