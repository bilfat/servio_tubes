import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../features/after_sales/models/after_sales_enums.dart';
import '../../features/product_orders/models/product_order_enums.dart';
import '../../features/service_orders/models/product_order_summary_model.dart';
import '../../features/service_orders/models/service_order_enums.dart';
import '../theme/customer_color_tokens.dart';

/// Semantic tone categories mapped read-only onto [CustomerColorTokens].
enum CustomerStatusKind {
  success,
  warning,
  error,
  info,
  inProgress,
  neutral,
}

/// Customer-facing presentation descriptor derived read-only from domain enums.
@immutable
class CustomerStatusView {
  const CustomerStatusView({
    required this.label,
    required this.kind,
    required this.icon,
    this.nextActionLabel,
  });

  final String label;
  final CustomerStatusKind kind;
  final IconData icon;
  final String? nextActionLabel;

  CustomerStatusPalette palette(CustomerColorTokens colors) => switch (kind) {
    CustomerStatusKind.success => colors.statusSuccess,
    CustomerStatusKind.warning => colors.statusWarning,
    CustomerStatusKind.error => colors.statusError,
    CustomerStatusKind.info => colors.statusInfo,
    CustomerStatusKind.inProgress => colors.statusInProgress,
    CustomerStatusKind.neutral => colors.statusNeutral,
  };
}

/// Pure read-only status label adapter translating internal enums into everyday
/// Indonesian (`MASTER_PROMPT_SERVIO.md` §§6.5 & 8.1) without changing backend codes.
abstract final class CustomerStatusMapper {
  static CustomerStatusView serviceSubStatus(ServiceOrderSubStatus status) =>
      switch (status) {
        ServiceOrderSubStatus.diagnosisPending => const CustomerStatusView(
          label: 'Belum Bayar',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.creditCard,
          nextActionLabel: 'Bayar Sekarang',
        ),
        ServiceOrderSubStatus.executionPending => const CustomerStatusView(
          label: 'Menunggu Pembayaran Jasa',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.creditCard,
          nextActionLabel: 'Bayar Jasa',
        ),
        ServiceOrderSubStatus.paymentOverdue => const CustomerStatusView(
          label: 'Batas Bayar Terlewat',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.clockCountdown,
          nextActionLabel: 'Cek Status',
        ),
        ServiceOrderSubStatus.unassigned ||
        ServiceOrderSubStatus.assignedPending => const CustomerStatusView(
          label: 'Menunggu Jadwal',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.calendarBlank,
          nextActionLabel: 'Lihat Jadwal',
        ),
        ServiceOrderSubStatus.workerAccepted => const CustomerStatusView(
          label: 'Terjadwal',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.calendarCheck,
          nextActionLabel: 'Lihat Jadwal',
        ),
        ServiceOrderSubStatus.rescheduleProposed => const CustomerStatusView(
          label: 'Perlu Persetujuan',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.calendarPlus,
          nextActionLabel: 'Lihat Jadwal',
        ),
        ServiceOrderSubStatus.workerOtw => const CustomerStatusView(
          label: 'Menuju Lokasi',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.navigationArrow,
          nextActionLabel: 'Lihat Progres',
        ),
        ServiceOrderSubStatus.workerArrived => const CustomerStatusView(
          label: 'Teknisi Tiba',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.mapPin,
          nextActionLabel: 'Lihat Progres',
        ),
        ServiceOrderSubStatus.diagnosing => const CustomerStatusView(
          label: 'Sedang Diperiksa',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.magnifyingGlass,
          nextActionLabel: 'Lihat Progres',
        ),
        ServiceOrderSubStatus.waitingCustomerConsent ||
        ServiceOrderSubStatus.inPersonConsentRecorded =>
          const CustomerStatusView(
            label: 'Perlu Persetujuan',
            kind: CustomerStatusKind.warning,
            icon: PhosphorIconsRegular.fileText,
            nextActionLabel: 'Lihat Penawaran',
          ),
        ServiceOrderSubStatus.priceApproved => const CustomerStatusView(
          label: 'Penawaran Disetujui',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.checkCircle,
          nextActionLabel: 'Lihat Progres',
        ),
        ServiceOrderSubStatus.executing => const CustomerStatusView(
          label: 'Sedang Dikerjakan',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.wrench,
          nextActionLabel: 'Lihat Progres',
        ),
        ServiceOrderSubStatus.workFinished ||
        ServiceOrderSubStatus.waitingWorkerCloseVisit ||
        ServiceOrderSubStatus.visitClosed ||
        ServiceOrderSubStatus.awaitingCustomerConfirmation =>
          const CustomerStatusView(
            label: 'Menunggu Konfirmasi',
            kind: CustomerStatusKind.warning,
            icon: PhosphorIconsRegular.checkSquare,
            nextActionLabel: 'Konfirmasi Penyelesaian',
          ),
        ServiceOrderSubStatus.completedNormal ||
        ServiceOrderSubStatus.autoCompleted72h => const CustomerStatusView(
          label: 'Selesai',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.checkCircle,
          nextActionLabel: 'Beri Penilaian',
        ),
        ServiceOrderSubStatus.cancelledBeforeOtw ||
        ServiceOrderSubStatus.cancelledDiagnosisUnpaid ||
        ServiceOrderSubStatus.cancelledPriceRejected ||
        ServiceOrderSubStatus.cancelledSparepartUnavailable ||
        ServiceOrderSubStatus.cancelledRemoteTimeout ||
        ServiceOrderSubStatus.cancelledOperationalFailure ||
        ServiceOrderSubStatus.cancelledProviderRejected =>
          const CustomerStatusView(
            label: 'Dibatalkan',
            kind: CustomerStatusKind.neutral,
            icon: PhosphorIconsRegular.xCircle,
            nextActionLabel: 'Lihat Detail',
          ),
      };

  static CustomerStatusView productHubStatus(ProductOrderStatus status) =>
      switch (status) {
        ProductOrderStatus.belumBayar => const CustomerStatusView(
          label: 'Belum Bayar',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.creditCard,
          nextActionLabel: 'Bayar Sekarang',
        ),
        ProductOrderStatus.diproses => const CustomerStatusView(
          label: 'Diproses',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.package,
          nextActionLabel: 'Lihat Detail',
        ),
        ProductOrderStatus.dikirim => const CustomerStatusView(
          label: 'Dikirim',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.truck,
          nextActionLabel: 'Lacak Pesanan',
        ),
        ProductOrderStatus.tiba => const CustomerStatusView(
          label: 'Tiba',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.mapPin,
          nextActionLabel: 'Pesanan Diterima',
        ),
        ProductOrderStatus.selesai => const CustomerStatusView(
          label: 'Selesai',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.checkCircle,
          nextActionLabel: 'Beri Penilaian',
        ),
        ProductOrderStatus.batal => const CustomerStatusView(
          label: 'Dibatalkan',
          kind: CustomerStatusKind.neutral,
          icon: PhosphorIconsRegular.xCircle,
          nextActionLabel: 'Lihat Detail',
        ),
        ProductOrderStatus.penilaian => const CustomerStatusView(
          label: 'Selesai',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.star,
          nextActionLabel: 'Beri Penilaian',
        ),
      };

  static CustomerStatusView checkoutPayment(CheckoutPaymentStatus status) =>
      switch (status) {
        CheckoutPaymentStatus.pending => const CustomerStatusView(
          label: 'Menunggu Pembayaran',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.clock,
        ),
        CheckoutPaymentStatus.paid => const CustomerStatusView(
          label: 'Pembayaran Berhasil',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.checkCircle,
        ),
        CheckoutPaymentStatus.expired => const CustomerStatusView(
          label: 'Batas Waktu Berakhir',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.clockCountdown,
        ),
        CheckoutPaymentStatus.cancelled => const CustomerStatusView(
          label: 'Dibatalkan',
          kind: CustomerStatusKind.neutral,
          icon: PhosphorIconsRegular.xCircle,
        ),
        CheckoutPaymentStatus.failed => const CustomerStatusView(
          label: 'Pembayaran Gagal',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.warningCircle,
        ),
      };

  static CustomerStatusView claimStatus(AfterSalesMainStatus status) =>
      switch (status) {
        AfterSalesMainStatus.submitted ||
        AfterSalesMainStatus.underReview => const CustomerStatusView(
          label: 'Sedang Ditinjau',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.clock,
        ),
        AfterSalesMainStatus.awaitingCustomerConsent ||
        AfterSalesMainStatus.awaitingCustomerInfo ||
        AfterSalesMainStatus.awaitingReturn => const CustomerStatusView(
          label: 'Perlu Tindakan',
          kind: CustomerStatusKind.warning,
          icon: PhosphorIconsRegular.warningCircle,
        ),
        AfterSalesMainStatus.inResolution => const CustomerStatusView(
          label: 'Sedang Diproses',
          kind: CustomerStatusKind.inProgress,
          icon: PhosphorIconsRegular.gear,
        ),
        AfterSalesMainStatus.completed => const CustomerStatusView(
          label: 'Selesai',
          kind: CustomerStatusKind.success,
          icon: PhosphorIconsRegular.checkCircle,
        ),
        AfterSalesMainStatus.rejected => const CustomerStatusView(
          label: 'Ditolak',
          kind: CustomerStatusKind.error,
          icon: PhosphorIconsRegular.xCircle,
        ),
        AfterSalesMainStatus.cancelled => const CustomerStatusView(
          label: 'Dibatalkan',
          kind: CustomerStatusKind.neutral,
          icon: PhosphorIconsRegular.xCircle,
        ),
      };

  /// Safe fallback for any unknown or unrecognized backend status string.
  static const CustomerStatusView unknown = CustomerStatusView(
    label: 'Status belum tersedia',
    kind: CustomerStatusKind.neutral,
    icon: PhosphorIconsRegular.question,
  );
}
