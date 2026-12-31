import '../../../shared/widgets/status_badge.dart';
import '../../service_orders/models/service_order_enums.dart';

/// Label status yang sederhana untuk tampilan worker.
/// Label asli dari model tidak diubah; pemetaan hanya untuk ditampilkan.
extension WorkerSubStatusLabel on ServiceOrderSubStatus {
  String get workerLabelId => switch (this) {
    ServiceOrderSubStatus.workFinished => 'Menunggu Pembayaran',
    ServiceOrderSubStatus.waitingWorkerCloseVisit => 'Menunggu penutupan',
    ServiceOrderSubStatus.visitClosed => 'Selesai',
    ServiceOrderSubStatus.autoCompleted72h => 'Selesai',
    ServiceOrderSubStatus.awaitingCustomerConfirmation =>
      'Menunggu konfirmasi pelanggan',
    _ => labelId,
  };

  StatusBadgeTone get workerTone => switch (this) {
    ServiceOrderSubStatus.visitClosed ||
    ServiceOrderSubStatus.completedNormal ||
    ServiceOrderSubStatus.autoCompleted72h => StatusBadgeTone.success,
    ServiceOrderSubStatus.workFinished ||
    ServiceOrderSubStatus.waitingWorkerCloseVisit ||
    ServiceOrderSubStatus.awaitingCustomerConfirmation ||
    ServiceOrderSubStatus.waitingCustomerConsent => StatusBadgeTone.warning,
    ServiceOrderSubStatus.executing ||
    ServiceOrderSubStatus.diagnosing ||
    ServiceOrderSubStatus.workerOtw ||
    ServiceOrderSubStatus.workerArrived => StatusBadgeTone.primary,
    _ => StatusBadgeTone.neutral,
  };
}
