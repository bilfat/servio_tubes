import '../../account/models/account_feature_models.dart';
import '../../../customer_ui/formatters/customer_formatters.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';
import 'worker_task_json_mappers.dart';

export 'worker_task_json_mappers.dart';

Map<String, dynamic> asJasaMap(dynamic raw) {
  if (raw is Map<String, dynamic>) return raw;
  if (raw is Map) return Map<String, dynamic>.from(raw);
  return const <String, dynamic>{};
}

List<Map<String, dynamic>> asJasaList(dynamic raw) {
  if (raw is! List) return const <Map<String, dynamic>>[];
  return raw
      .whereType<Map>()
      .map((item) => Map<String, dynamic>.from(item))
      .toList(growable: false);
}

int asJasaInt(dynamic raw, [int fallback = 0]) {
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim()) ?? fallback;
  return fallback;
}

int? asJasaNullableInt(dynamic raw) {
  if (raw == null) return null;
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim());
  return null;
}

double? asJasaDouble(dynamic raw) {
  if (raw == null) return null;
  if (raw is double) return raw;
  if (raw is num) return raw.toDouble();
  if (raw is String) return double.tryParse(raw.trim());
  return null;
}

String? asJasaNonEmptyString(dynamic raw) {
  if (raw == null) return null;
  final s = raw.toString().trim();
  return s.isEmpty ? null : s;
}

List<String> asJasaStringList(dynamic raw) {
  if (raw is! List) return const <String>[];
  return raw
      .map((e) => e?.toString().trim() ?? '')
      .where((s) => s.isNotEmpty)
      .toList(growable: false);
}

List<String> _extractSymptoms(dynamic rawSymptoms) {
  if (rawSymptoms is List) {
    return asJasaStringList(rawSymptoms);
  }
  final map = asJasaMap(rawSymptoms);
  if (map.isEmpty) return const <String>[];

  final result = <String>[];
  for (final key in const ['issues', 'items', 'symptoms']) {
    if (map[key] is List) {
      result.addAll(asJasaStringList(map[key]));
    }
  }
  if (result.isNotEmpty) return result;

  for (final entry in map.entries) {
    final k = entry.key.trim();
    if (k == 'brand' || k == 'model') continue;
    final v = entry.value;
    if (v is List) {
      result.addAll(asJasaStringList(v));
    } else if (v == true) {
      result.add(k);
    } else if (v is String && v.trim().isNotEmpty) {
      result.add(v.trim());
    }
  }
  return List<String>.unmodifiable(result);
}

String? _formatIsoDateLocal(DateTime? dt) {
  if (dt == null) return null;
  final wib = dt.toUtc().add(const Duration(hours: 7));
  final y = wib.year.toString().padLeft(4, '0');
  final m = wib.month.toString().padLeft(2, '0');
  final d = wib.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

DateTime? asJasaDateTime(dynamic raw) {
  if (raw is DateTime) return raw;
  if (raw is String && raw.trim().isNotEmpty) {
    return DateTime.tryParse(raw.trim());
  }
  return null;
}

String formatJasaDate(DateTime? dt) {
  if (dt == null) return '-';
  final wib = dt.toUtc().add(const Duration(hours: 7));
  final d = wib.day.toString().padLeft(2, '0');
  final m = wib.month.toString().padLeft(2, '0');
  return '$d/$m/${wib.year}';
}

String formatJasaTime(DateTime? dt) {
  if (dt == null) return '-';
  final wib = dt.toUtc().add(const Duration(hours: 7));
  final h = wib.hour.toString().padLeft(2, '0');
  final min = wib.minute.toString().padLeft(2, '0');
  return '$h:$min';
}

String formatJasaTimestamp(DateTime? dt) {
  if (dt == null) return '-';
  return '${formatJasaDate(dt)} ${formatJasaTime(dt)}';
}

ServiceOrderSubStatus parseServiceSubStatus(
  String? raw, {
  String? cancelReasonCode,
}) {
  final reasonUpper = (cancelReasonCode ?? '').trim().toUpperCase();
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'CREATED':
    case 'PENDING_DIAGNOSIS_PAYMENT':
    case 'DIAGNOSIS_PAYMENT_PENDING':
    case 'DIAGNOSIS_PENDING':
      return ServiceOrderSubStatus.diagnosisPending;
    case 'EXECUTION_FINISHED':
    case 'PAYMENT_PENDING':
    case 'EXECUTION_PAYMENT_PENDING':
    case 'EXECUTION_PENDING':
      return ServiceOrderSubStatus.executionPending;
    case 'PAYMENT_OVERDUE':
      return ServiceOrderSubStatus.paymentOverdue;
    case 'PAID_WAITING_DISPATCH':
    case 'UNASSIGNED':
      return ServiceOrderSubStatus.unassigned;
    case 'DISPATCHED_WAITING_ACCEPTANCE':
    case 'ASSIGNED_WAITING_WORKER':
    case 'ASSIGNED_PENDING':
    case 'WORKER_ASSIGNED':
      return ServiceOrderSubStatus.assignedPending;
    case 'WORKER_ACCEPTED':
      return ServiceOrderSubStatus.workerAccepted;
    case 'RESCHEDULE_PROPOSED':
      return ServiceOrderSubStatus.rescheduleProposed;
    case 'WORKER_ON_THE_WAY':
    case 'WORKER_OTW':
      return ServiceOrderSubStatus.workerOtw;
    case 'WORKER_ARRIVED':
      return ServiceOrderSubStatus.workerArrived;
    case 'DIAGNOSIS_IN_PROGRESS':
    case 'DIAGNOSING':
      return ServiceOrderSubStatus.diagnosing;
    case 'DIAGNOSIS_SUBMITTED':
    case 'WAITING_CUSTOMER_CONSENT':
      return ServiceOrderSubStatus.waitingCustomerConsent;
    case 'IN_PERSON_CONSENT_RECORDED':
      return ServiceOrderSubStatus.inPersonConsentRecorded;
    case 'PRICE_APPROVED':
    case 'CONSENT_APPROVED':
    case 'DIAGNOSIS_APPROVED':
      return ServiceOrderSubStatus.priceApproved;
    case 'EXECUTION_IN_PROGRESS':
    case 'EXECUTING':
      return ServiceOrderSubStatus.executing;
    case 'WORKER_FINISHED':
    case 'WORK_FINISHED':
      return ServiceOrderSubStatus.workFinished;
    case 'PAID_WAITING_COMPLETION':
    case 'WAITING_WORKER_CLOSE_VISIT':
    case 'EXECUTION_PAID':
      return ServiceOrderSubStatus.waitingWorkerCloseVisit;
    case 'VISIT_CLOSED':
      return ServiceOrderSubStatus.visitClosed;
    case 'AWAITING_CUSTOMER_CONFIRMATION':
      return ServiceOrderSubStatus.awaitingCustomerConfirmation;
    case 'AUTO_COMPLETED_72H':
      return ServiceOrderSubStatus.autoCompleted72h;
    case 'COMPLETED':
    case 'COMPLETED_NORMAL':
      return ServiceOrderSubStatus.completedNormal;
    case 'CANCELLED_DIAGNOSIS_UNPAID':
      return ServiceOrderSubStatus.cancelledDiagnosisUnpaid;
    case 'CANCELLED_PRICE_REJECTED':
      return ServiceOrderSubStatus.cancelledPriceRejected;
    case 'CANCELLED_SPAREPART_UNAVAILABLE':
      return ServiceOrderSubStatus.cancelledSparepartUnavailable;
    case 'CANCELLED_REMOTE_TIMEOUT':
      return ServiceOrderSubStatus.cancelledRemoteTimeout;
    case 'CANCELLED_OPERATIONAL_FAILURE':
      return ServiceOrderSubStatus.cancelledOperationalFailure;
    case 'CANCELLED_PROVIDER_REJECTED':
      return ServiceOrderSubStatus.cancelledProviderRejected;
    case 'CANCELLED':
      if (reasonUpper == 'PROVIDER_REJECTED' || reasonUpper == 'PROVIDER_UNABLE') {
        return ServiceOrderSubStatus.cancelledProviderRejected;
      }
      if (reasonUpper == 'DIAGNOSIS_PAYMENT_EXPIRED') {
        return ServiceOrderSubStatus.cancelledDiagnosisUnpaid;
      }
      if (reasonUpper == 'CUSTOMER_REJECTED_DIAGNOSIS' ||
          reasonUpper == 'CUSTOMER_DECLINED_REPAIR') {
        return ServiceOrderSubStatus.cancelledPriceRejected;
      }
      if (reasonUpper == 'SPAREPART_UNAVAILABLE') {
        return ServiceOrderSubStatus.cancelledSparepartUnavailable;
      }
      if (reasonUpper == 'CUSTOMER_REMOTE_NO_RESPONSE') {
        return ServiceOrderSubStatus.cancelledRemoteTimeout;
      }
      return ServiceOrderSubStatus.cancelledBeforeOtw;
    case 'CANCELLED_BEFORE_OTW':
      return ServiceOrderSubStatus.cancelledBeforeOtw;
    default:
      return ServiceOrderSubStatus.unassigned;
  }
}

ServiceOrderMainStatus resolveMainStatus(
  ServiceOrderSubStatus sub,
  String? rawStatus,
) {
  final upper = (rawStatus ?? '').trim().toUpperCase();
  if (upper.startsWith('CANCELLED')) return ServiceOrderMainStatus.cancelled;
  if (upper.startsWith('COMPLETED') || upper == 'AUTO_COMPLETED_72H') {
    return ServiceOrderMainStatus.completed;
  }
  switch (sub) {
    case ServiceOrderSubStatus.diagnosisPending:
    case ServiceOrderSubStatus.executionPending:
    case ServiceOrderSubStatus.paymentOverdue:
      return ServiceOrderMainStatus.pendingPayment;
    case ServiceOrderSubStatus.unassigned:
    case ServiceOrderSubStatus.assignedPending:
    case ServiceOrderSubStatus.workerAccepted:
    case ServiceOrderSubStatus.rescheduleProposed:
      return ServiceOrderMainStatus.scheduled;
    case ServiceOrderSubStatus.completedNormal:
    case ServiceOrderSubStatus.autoCompleted72h:
      return ServiceOrderMainStatus.completed;
    case ServiceOrderSubStatus.cancelledBeforeOtw:
    case ServiceOrderSubStatus.cancelledDiagnosisUnpaid:
    case ServiceOrderSubStatus.cancelledPriceRejected:
    case ServiceOrderSubStatus.cancelledSparepartUnavailable:
    case ServiceOrderSubStatus.cancelledRemoteTimeout:
    case ServiceOrderSubStatus.cancelledOperationalFailure:
    case ServiceOrderSubStatus.cancelledProviderRejected:
      return ServiceOrderMainStatus.cancelled;
    default:
      return ServiceOrderMainStatus.inProgress;
  }
}

TrackingStatus resolveTrackingStatus(String? rawStatus, String? rawTracking) {
  switch ((rawTracking ?? '').trim().toUpperCase()) {
    case 'DEPARTED':
      return TrackingStatus.departed;
    case 'NEARBY':
      return TrackingStatus.nearby;
    case 'ARRIVED':
      return TrackingStatus.arrived;
    case 'INACTIVE':
      return TrackingStatus.inactive;
  }
  switch ((rawStatus ?? '').trim().toUpperCase()) {
    case 'WORKER_ON_THE_WAY':
    case 'WORKER_OTW':
      return TrackingStatus.departed;
    case 'WORKER_ARRIVED':
    case 'DIAGNOSIS_IN_PROGRESS':
    case 'DIAGNOSING':
    case 'EXECUTION_IN_PROGRESS':
    case 'EXECUTING':
      return TrackingStatus.arrived;
    default:
      return TrackingStatus.inactive;
  }
}

SparepartSource parseSparepartSource(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'SERVIO_MERCHANT':
    case 'MERCHANT_05A':
      return SparepartSource.merchant05a;
    case 'CUSTOMER_SUPPLIED':
    case 'CUSTOMER':
    case 'CUSTOMER_OWN':
      return SparepartSource.customerOwn;
    case 'PROVIDER_SUPPLIED':
    case 'PROVIDER':
    default:
      return SparepartSource.provider;
  }
}

ServicePaymentMethod? parseServicePaymentMethod(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'QRIS':
      return ServicePaymentMethod.qris;
    case 'BCA_VA':
    case 'VA_BCA':
      return ServicePaymentMethod.bcaVa;
    case 'MANDIRI_VA':
    case 'VA_MANDIRI':
      return ServicePaymentMethod.mandiriVa;
    case 'BRI_VA':
    case 'VA_BRI':
      return ServicePaymentMethod.briVa;
    case 'BNI_VA':
    case 'VA_BNI':
      return ServicePaymentMethod.bniVa;
    case 'PERMATA_VA':
    case 'VA_PERMATA':
      return ServicePaymentMethod.permataVa;
    case 'GOPAY':
      return ServicePaymentMethod.gopay;
    default:
      return null;
  }
}

ServiceOrderDiagnosis? mapDiagnosis(dynamic rawDiag, {String? workerName}) {
  final diag = asJasaMap(rawDiag);
  if (diag.isEmpty) return null;

  final workItems = asJasaList(diag['work_items']).map((w) {
    return ServiceOrderWorkItem(
      id: (w['id'] ?? '').toString(),
      title: (w['title'] ?? w['work_title'] ?? 'Pekerjaan Jasa').toString(),
      description: (w['description'] ?? '').toString(),
      price: asJasaInt(w['unit_price'] ?? w['unit_price_idr'] ?? w['price']),
      estimatedMinutes: asJasaInt(w['estimated_minutes'], 30),
      quantity: asJasaInt(w['qty'] ?? w['quantity'], 1),
    );
  }).toList(growable: false);

  final spareparts = asJasaList(diag['spareparts'] ?? diag['part_items']).map((p) {
    return ServiceOrderSparepartItem(
      id: (p['id'] ?? '').toString(),
      name: (p['name'] ?? p['part_name'] ?? 'Suku Cadang').toString(),
      sku: (p['sku'] ?? p['part_sku'] ?? 'PART').toString(),
      quantity: asJasaInt(p['qty'] ?? p['quantity'], 1),
      baseUnitPrice: asJasaInt(p['unit_price'] ?? p['unit_price_idr'] ?? p['price']),
      source: parseSparepartSource(p['source']?.toString()),
      specification: p['specification']?.toString(),
      linkedProductId: p['linked_product_id']?.toString(),
      notes: p['notes']?.toString(),
    );
  }).toList(growable: false);

  final recRaw = diag['recommended_actions'];
  final List<String> recommendations;
  if (recRaw is List) {
    recommendations = recRaw.map((e) => e.toString()).toList(growable: false);
  } else if (diag['recommended_action'] != null &&
      diag['recommended_action'].toString().trim().isNotEmpty) {
    recommendations = <String>[diag['recommended_action'].toString().trim()];
  } else {
    recommendations = const <String>[];
  }

  return ServiceOrderDiagnosis(
    version: asJasaInt(diag['version_no'] ?? diag['version'], 1),
    findings: (diag['findings_summary'] ?? diag['findings'] ?? '-').toString(),
    rootCause: (diag['root_cause'] ?? '-').toString(),
    recommendedActions: recommendations,
    damagePhotoLabels: (diag['diagnosis_photos'] is List &&
            (diag['diagnosis_photos'] as List).isNotEmpty)
        ? (diag['diagnosis_photos'] as List)
            .map((e) => e.toString())
            .toList(growable: false)
        : (diag['damage_photo_labels'] is List)
        ? (diag['damage_photo_labels'] as List)
            .map((e) => e.toString())
            .toList(growable: false)
        : const <String>[],
    workItems: workItems,
    spareparts: spareparts,
    workerName: workerName,
    rejectReason: diag['reject_reason']?.toString(),
  );
}

ServiceOrderProof? mapExecutionProof(
  dynamic rawExec, {
  String? orderStatus,
}) {
  final exec = asJasaMap(rawExec);
  if (exec.isEmpty) return null;
  final statusRaw =
      (exec['proof_review_status'] ?? exec['status'] ?? 'PENDING_REVIEW')
          .toString()
          .toUpperCase();
  final orderUpper = (orderStatus ?? '').trim().toUpperCase();
  final ProofReviewStatus proofStatus;
  if (statusRaw == 'VERIFIED' ||
      statusRaw == 'APPROVED' ||
      orderUpper == 'COMPLETED' ||
      orderUpper == 'COMPLETED_NORMAL' ||
      orderUpper == 'AUTO_COMPLETED_72H') {
    proofStatus = ProofReviewStatus.verified;
  } else if (statusRaw == 'REVISION_REQUESTED' || statusRaw == 'REJECTED') {
    proofStatus = ProofReviewStatus.revisionRequested;
  } else {
    proofStatus = ProofReviewStatus.pendingReview;
  }

  final rawTested = asJasaList(exec['tested_parameters']);
  final tested = rawTested.map((t) {
    return ProofTestedParameter(
      parameter: (t['parameter'] ?? t['label'] ?? 'Uji Fungsi').toString(),
      value: (t['actual_value'] ?? t['value'] ?? t['actual'] ?? 'Normal')
          .toString(),
      standard:
          (t['expected_value'] ?? t['standard'] ?? t['expected'] ?? 'Normal')
              .toString(),
      passed: (t['passed'] as bool?) ?? (t['is_pass'] as bool?) ?? true,
    );
  }).toList();

  final beforeLabels = <String>[
    if (exec['before_labels'] is List)
      ...(exec['before_labels'] as List).map((e) => e.toString()),
  ];
  final afterLabels = <String>[
    if (exec['after_labels'] is List)
      ...(exec['after_labels'] as List).map((e) => e.toString()),
  ];

  for (final ev in asJasaList(exec['evidences'])) {
    final evType = (ev['type'] ?? ev['evidence_type'] ?? '')
        .toString()
        .trim()
        .toUpperCase();
    final ref = (ev['url'] ?? ev['media_reference'] ?? '').toString().trim();
    if (ref.isEmpty) continue;
    if (evType == 'BEFORE') {
      beforeLabels.add(ref);
    } else if (evType == 'AFTER' || evType == 'OTHER') {
      afterLabels.add(ref);
    } else if (evType == 'TEST') {
      tested.add(
        ProofTestedParameter(
          parameter: 'Dokumentasi Uji',
          value: ref,
          standard: 'Terlampir',
          passed: true,
        ),
      );
    }
  }

  final readingSpecs = <({String key, String label, String standard})>[
    (key: 'voltage', label: 'Tegangan (V)', standard: '220V ±10%'),
    (key: 'current_ampere', label: 'Arus (A)', standard: 'Sesuai Spesifikasi'),
    (key: 'freon_psi', label: 'Tekanan Freon (PSI)', standard: 'Standar AC'),
    (key: 'output_temp', label: 'Suhu Output (°C)', standard: 'Normal'),
  ];
  for (final spec in readingSpecs) {
    final val = exec[spec.key]?.toString().trim() ?? '';
    if (val.isEmpty) continue;
    final exists = tested.any((t) => t.parameter == spec.label);
    if (!exists) {
      tested.add(
        ProofTestedParameter(
          parameter: spec.label,
          value: val,
          standard: spec.standard,
          passed: true,
        ),
      );
    }
  }

  final testResult = exec['test_result']?.toString().trim() ?? '';
  if (tested.isEmpty && testResult.isNotEmpty) {
    tested.add(
      ProofTestedParameter(
        parameter: 'Hasil Pengujian Unit',
        value: testResult,
        standard: 'Berfungsi Normal',
        passed: true,
      ),
    );
  }

  final summaryParts = <String>[
    if ((exec['summary']?.toString().trim() ?? '').isNotEmpty)
      exec['summary'].toString().trim(),
  ];
  final execNotes =
      (exec['execution_notes'] ?? exec['notes'] ?? exec['completion_notes'] ?? '')
          .toString()
          .trim();
  if (summaryParts.isEmpty && execNotes.isNotEmpty) {
    summaryParts.add(execNotes);
  }
  final summaryText = summaryParts.join('\n').trim();

  return ServiceOrderProof(
    summary: summaryText.isNotEmpty ? summaryText : 'Pekerjaan selesai',
    testedParameters: List<ProofTestedParameter>.unmodifiable(tested),
    beforeLabels: List<String>.unmodifiable(beforeLabels),
    afterLabels: List<String>.unmodifiable(afterLabels),
    sopChecked: (exec['sop_checked'] is List)
        ? (exec['sop_checked'] as List).map((e) => e.toString()).toList(growable: false)
        : const <String>[],
    status: proofStatus,
    revisionNotes: exec['revision_notes']?.toString(),
    notes: execNotes.isNotEmpty ? execNotes : null,
    customerSignedName: exec['customer_signed_name']?.toString(),
  );
}

ServiceOrderTimelineEvent mapTimelineEvent(Map<String, dynamic> raw, int index) {
  final occurredAt = asJasaDateTime(raw['occurred_at'] ?? raw['created_at']);
  final toStatusRaw = raw['to_status']?.toString();
  final sub = toStatusRaw != null && toStatusRaw.isNotEmpty
      ? parseServiceSubStatus(toStatusRaw)
      : null;
  final eventType = (raw['event_type'] ?? toStatusRaw ?? 'PEMBARUAN').toString();
  final metadata = asJasaMap(raw['metadata']);
  final explicitTitle = asJasaNonEmptyString(raw['title']);
  final explicitDescription =
      asJasaNonEmptyString(raw['description']) ??
      asJasaNonEmptyString(raw['notes']);

  final rawTitle = explicitTitle ?? sub?.labelId ?? CustomerFormatters.humanizeEventTitle(eventType);
  var title = CustomerFormatters.humanizeEventTitle(rawTitle);
  var description = explicitDescription != null && !RegExp(r'^[A-Z0-9_]+$').hasMatch(explicitDescription.trim())
      ? explicitDescription
      : CustomerFormatters.humanizeEventTitle(eventType);

  if (eventType == 'VISIT_DELAYED') {
    title = explicitTitle ?? 'Keterlambatan Kunjungan';
    if (explicitDescription == null) {
      final delayMinutes = asJasaNullableInt(metadata['delay_minutes']);
      final reason = asJasaNonEmptyString(metadata['reason']);
      if (delayMinutes != null && reason != null) {
        description =
            'Teknisi menginformasikan keterlambatan $delayMinutes menit: $reason';
      } else if (delayMinutes != null) {
        description =
            'Teknisi menginformasikan keterlambatan $delayMinutes menit';
      } else if (reason != null) {
        description = 'Teknisi menginformasikan keterlambatan: $reason';
      } else {
        description = 'Teknisi menginformasikan keterlambatan kunjungan';
      }
    }
  }

  return ServiceOrderTimelineEvent(
    id: (raw['id'] ?? raw['sequence_no'] ?? 'tl-$index').toString(),
    title: title,
    description: description,
    timestampLabel: (raw['timestamp_label']?.toString().isNotEmpty == true)
        ? raw['timestamp_label'].toString()
        : formatJasaTimestamp(occurredAt),
    actor: CustomerFormatters.actorLabel(
      (raw['actor_role'] ?? raw['actor'] ?? 'Sistem').toString(),
    ),
    subStatus: sub,
    isCompleted: (raw['is_completed'] as bool?) ?? true,
  );
}

ServiceOrderModel mapServiceOrder(Map<String, dynamic> raw) {
  final serviceSnap = asJasaMap(raw['service_snapshot']);
  final recipientSnap = asJasaMap(raw['recipient_snapshot']);
  final addrSnap = asJasaMap(raw['address_snapshot']);
  final workerMap = asJasaMap(raw['assigned_worker']);
  final workerMembership = asJasaMap(workerMap['membership_snapshot']);
  final symptomsRaw = raw['symptoms'] ?? raw['symptoms_json'];
  final symptomsMap = asJasaMap(symptomsRaw);
  final scheduleMap = asJasaMap(raw['schedule']);
  final visitMap = asJasaMap(raw['visit']);
  final obligations = asJasaList(raw['payment_obligations']);

  final rawCancelReason =
      (raw['cancel_reason_code'] ?? raw['cancel_reason'])?.toString();
  final rescheduleMap = asJasaMap(raw['reschedule_proposal']);
  final hasPendingReschedule =
      (rescheduleMap['status'] ?? '').toString().toUpperCase() == 'PENDING';
  final rawStatusStr = (raw['status'] ?? '').toString().trim();
  final rawStatusUpper = rawStatusStr.toUpperCase();
  const knownStatuses = <String>{
    'CREATED',
    'PENDING_DIAGNOSIS_PAYMENT',
    'DIAGNOSIS_PAYMENT_PENDING',
    'DIAGNOSIS_PENDING',
    'EXECUTION_FINISHED',
    'PAYMENT_PENDING',
    'EXECUTION_PAYMENT_PENDING',
    'EXECUTION_PENDING',
    'PAYMENT_OVERDUE',
    'PAID_WAITING_DISPATCH',
    'UNASSIGNED',
    'DISPATCHED_WAITING_ACCEPTANCE',
    'ASSIGNED_WAITING_WORKER',
    'ASSIGNED_PENDING',
    'WORKER_ASSIGNED',
    'WORKER_ACCEPTED',
    'RESCHEDULE_PROPOSED',
    'WORKER_ON_THE_WAY',
    'WORKER_OTW',
    'WORKER_ARRIVED',
    'DIAGNOSIS_IN_PROGRESS',
    'DIAGNOSING',
    'DIAGNOSIS_SUBMITTED',
    'WAITING_CUSTOMER_CONSENT',
    'IN_PERSON_CONSENT_RECORDED',
    'PRICE_APPROVED',
    'CONSENT_APPROVED',
    'DIAGNOSIS_APPROVED',
    'EXECUTION_IN_PROGRESS',
    'EXECUTING',
    'WORKER_FINISHED',
    'WORK_FINISHED',
    'PAID_WAITING_COMPLETION',
    'WAITING_WORKER_CLOSE_VISIT',
    'EXECUTION_PAID',
    'VISIT_CLOSED',
    'AWAITING_CUSTOMER_CONFIRMATION',
    'AUTO_COMPLETED_72H',
    'COMPLETED',
    'COMPLETED_NORMAL',
    'CANCELLED',
    'CANCELLED_BEFORE_OTW',
    'CANCELLED_DIAGNOSIS_UNPAID',
    'CANCELLED_PRICE_REJECTED',
    'CANCELLED_SPAREPART_UNAVAILABLE',
    'CANCELLED_REMOTE_TIMEOUT',
    'CANCELLED_OPERATIONAL_FAILURE',
    'CANCELLED_PROVIDER_REJECTED',
  };
  final hasUnknownStatus =
      rawStatusUpper.isNotEmpty && !knownStatuses.contains(rawStatusUpper);
  final parsedSubStatus = parseServiceSubStatus(
    rawStatusStr,
    cancelReasonCode: rawCancelReason,
  );
  final subStatus = (hasPendingReschedule &&
          (parsedSubStatus == ServiceOrderSubStatus.unassigned ||
              parsedSubStatus == ServiceOrderSubStatus.assignedPending ||
              parsedSubStatus == ServiceOrderSubStatus.workerAccepted))
      ? ServiceOrderSubStatus.rescheduleProposed
      : parsedSubStatus;
  final mainStatus = resolveMainStatus(subStatus, raw['status']?.toString());
  final workerId = asJasaNonEmptyString(
    workerMap['worker_id'] ??
        workerMap['user_id'] ??
        workerMap['id'] ??
        raw['worker_id'],
  );
  final workerName = asJasaNonEmptyString(
    workerMembership['name'] ??
        workerMembership['display_name'] ??
        workerMembership['full_name'] ??
        workerMembership['worker_name'] ??
        workerMap['worker_name'] ??
        workerMap['name'] ??
        workerMap['display_name'] ??
        raw['worker_name'],
  );

  final scheduledStart = asJasaDateTime(
    scheduleMap['start_at'] ?? raw['scheduled_start_at'],
  );
  final scheduleIsoDate =
      _formatIsoDateLocal(scheduledStart) ??
      asJasaNonEmptyString(raw['schedule_iso_date']);

  bool isObligationPaid(Map<String, dynamic> o) {
    final s = (o['state'] ?? o['status'] ?? '').toString().trim().toUpperCase();
    return s == 'PAID' || s == 'NOT_REQUIRED';
  }

  final hasDiagnosisObligation = obligations.any((o) {
    final p = o['purpose']?.toString().trim().toUpperCase() ?? '';
    return p == 'DIAGNOSIS' || p == 'DIAGNOSIS_FEE';
  });
  final surveyPaid = hasDiagnosisObligation
      ? obligations.any((o) {
          final p = o['purpose']?.toString().trim().toUpperCase() ?? '';
          return (p == 'DIAGNOSIS' || p == 'DIAGNOSIS_FEE') &&
              isObligationPaid(o);
        })
      : (rawStatusUpper != 'CREATED' &&
          rawStatusUpper != 'PENDING_DIAGNOSIS_PAYMENT' &&
          rawStatusUpper != 'DIAGNOSIS_PAYMENT_PENDING' &&
          rawStatusUpper != 'DIAGNOSIS_PENDING' &&
          subStatus != ServiceOrderSubStatus.diagnosisPending &&
          subStatus != ServiceOrderSubStatus.paymentOverdue);
  final execPaid =
      rawStatusUpper == 'EXECUTION_PAID' ||
      rawStatusUpper == 'VISIT_CLOSED' ||
      rawStatusUpper == 'AWAITING_CUSTOMER_CONFIRMATION' ||
      rawStatusUpper == 'AUTO_COMPLETED_72H' ||
      rawStatusUpper.startsWith('COMPLETED') ||
      obligations.any(
        (o) {
          final p = o['purpose']?.toString().trim().toUpperCase() ?? '';
          return (p == 'SERVICE_EXECUTION' || p == 'EXECUTION_FEE') &&
              isObligationPaid(o);
        },
      );

  String? activeMethod;
  DateTime? activePaymentDeadline;
  DateTime? executionPaidAt;
  for (final o in obligations) {
    final purpose = o['purpose']?.toString().trim().toUpperCase() ?? '';
    if ((purpose == 'SERVICE_EXECUTION' || purpose == 'EXECUTION_FEE') &&
        isObligationPaid(o)) {
      executionPaidAt ??= asJasaDateTime(o['paid_at']);
    }
    final directMethod = o['payment_method']?.toString();
    if (directMethod != null && directMethod.isNotEmpty) {
      activeMethod = directMethod;
    }
    final attempts = asJasaList(o['attempts']);
    for (final a in attempts) {
      if (a['is_current'] == true || activeMethod == null) {
        final am = (a['method'] ?? a['payment_method'])?.toString();
        if (am != null && am.isNotEmpty) activeMethod = am;
        final exp = asJasaDateTime(a['expires_at']);
        if (exp != null && !isObligationPaid(o)) activePaymentDeadline = exp;
      }
    }
    activePaymentDeadline ??=
        !isObligationPaid(o) ? asJasaDateTime(o['payment_due_at']) : null;
  }

  final executionMap = asJasaMap(raw['execution']);
  final finishedAt = asJasaDateTime(executionMap['finished_at']);
  final visitClosedAt = asJasaDateTime(visitMap['visit_closed_at']);
  DateTime? autoConfirmDeadline;
  if (execPaid && finishedAt != null && visitClosedAt != null) {
    var clockStart = finishedAt;
    if (visitClosedAt.isAfter(clockStart)) clockStart = visitClosedAt;
    if (executionPaidAt != null && executionPaidAt.isAfter(clockStart)) {
      clockStart = executionPaidAt;
    }
    autoConfirmDeadline = clockStart.add(const Duration(hours: 72));
  }

  final timelineRaw = asJasaList(raw['timeline']);
  final timeline = <ServiceOrderTimelineEvent>[];
  for (var i = 0; i < timelineRaw.length; i++) {
    timeline.add(mapTimelineEvent(timelineRaw[i], i));
  }

  final issuesRaw = asJasaList(raw['operational_issues']);
  String? activeIssueKind;
  String? activeIssueDesc;
  String? activeIssueReportedAt;
  if (issuesRaw.isNotEmpty) {
    final existingIds = timeline.map((e) => e.id).toSet();
    for (final issue in issuesRaw) {
      final issueId = (issue['id'] ?? issue['issue_no'] ?? '').toString();
      final kind = (issue['issue_kind'] ?? 'KENDALA').toString();
      final status = (issue['status'] ?? 'OPEN').toString();
      final desc = (issue['description'] ?? '').toString();
      final createdAt = asJasaDateTime(issue['created_at']);
      final reportedLabel = createdAt != null ? formatJasaTimestamp(createdAt) : '-';
      if (activeIssueKind == null && status.toUpperCase() == 'OPEN') {
        activeIssueKind = kind;
        activeIssueDesc = desc;
        activeIssueReportedAt = reportedLabel;
      }
      if (issueId.isEmpty || existingIds.contains('issue-$issueId')) continue;
      timeline.add(
        ServiceOrderTimelineEvent(
          id: 'issue-$issueId',
          title: 'Kendala pengerjaan',
          description: desc.isNotEmpty ? desc : 'Kendala sedang ditinjau mitra.',
          timestampLabel: reportedLabel,
          actor: CustomerFormatters.actorLabel(
            (issue['reported_by_role'] ?? 'WORKER').toString(),
          ),
          subStatus: subStatus,
          isCompleted: status.toUpperCase() == 'RESOLVED',
        ),
      );
    }
  }

  final warrantyCfg = asJasaMap(
    serviceSnap['warranty_config'] ??
        serviceSnap['warranty_policy'] ??
        raw['warranty_config'] ??
        raw['warranty_policy'],
  );
  final warrantyDays = asJasaNullableInt(
    warrantyCfg['duration_days'] ??
        warrantyCfg['warranty_days'] ??
        serviceSnap['warranty_days'] ??
        raw['warranty_days'],
  );

  final delayedAtDt = asJasaDateTime(visitMap['delayed_at']);
  final followUpRaw = raw['follow_up_draft'];

  return ServiceOrderModel(
    id: (raw['id'] ?? '').toString(),
    orderNumber: (raw['order_no'] ?? raw['order_number'] ?? raw['id'] ?? '').toString(),
    mainStatus: mainStatus,
    subStatus: subStatus,
    serviceId: (raw['service_offering_id'] ?? raw['service_id'] ?? '').toString(),
    serviceTitle:
        (serviceSnap['title'] ?? raw['service_title'] ?? 'Layanan Jasa SERVIO')
            .toString(),
    providerId: (raw['provider_org_id'] ?? raw['provider_id'] ?? '').toString(),
    providerName: (raw['provider_name'] ?? 'Mitra Penyedia SERVIO').toString(),
    customerId: asJasaNonEmptyString(raw['customer_id']),
    providerOwnerUserId: asJasaNonEmptyString(raw['provider_owner_user_id']),
    assignmentId: asJasaNonEmptyString(raw['assignment_id']),
    workerId: workerId,
    workerName: workerName,
    workerPhone: asJasaNonEmptyString(
      workerMap['phone'] ?? workerMembership['phone'] ?? raw['worker_phone'],
    ),
    brand: (symptomsMap['brand'] ?? raw['brand'] ?? 'Unit Pelanggan').toString(),
    issueDetails: (raw['complaint_text'] ?? raw['issue_details'] ?? '-').toString(),
    attachmentNames: asJasaStringList(raw['customer_media_refs']),
    symptoms: _extractSymptoms(symptomsRaw),
    addressStreet:
        (addrSnap['street_address'] ??
                addrSnap['address_line'] ??
                addrSnap['street'] ??
                addrSnap['addressLine'] ??
                raw['address_street'] ??
                'Alamat Layanan')
            .toString(),
    addressNotes:
        (addrSnap['notes'] ?? addrSnap['landmark'] ?? '').toString(),
    addressRtRw: asJasaNonEmptyString(addrSnap['rt_rw'] ?? addrSnap['rtRw']),
    addressVillage: asJasaNonEmptyString(
      addrSnap['village'] ?? addrSnap['subdistrict'],
    ),
    addressDistrict: asJasaNonEmptyString(addrSnap['district']),
    addressProvince: asJasaNonEmptyString(addrSnap['province']),
    addressPostalCode: asJasaNonEmptyString(
      addrSnap['postal_code'] ?? addrSnap['postalCode'],
    ),
    addressFull: asJasaNonEmptyString(
      addrSnap['full_address'] ?? addrSnap['fullAddress'],
    ),
    cityCode: (addrSnap['city_code'] ?? '').toString(),
    cityLabel: (addrSnap['city'] ?? addrSnap['city_name'] ?? 'Indonesia').toString(),
    destinationLat: asJasaDouble(addrSnap['latitude'] ?? addrSnap['lat']),
    destinationLng: asJasaDouble(addrSnap['longitude'] ?? addrSnap['lng']),
    scheduleMode: (raw['schedule_mode'] ?? 'SLOT').toString(),
    scheduledDateLabel: (raw['scheduled_date_label']?.toString().isNotEmpty == true)
        ? raw['scheduled_date_label'].toString()
        : formatJasaDate(scheduledStart),
    scheduledTimeLabel: (raw['scheduled_time_label']?.toString().isNotEmpty == true)
        ? raw['scheduled_time_label'].toString()
        : formatJasaTime(scheduledStart),
    scheduleIsoDate: scheduleIsoDate,
    proposedDateLabel: hasPendingReschedule
        ? formatJasaDate(asJasaDateTime(rescheduleMap['new_start_at']))
        : asJasaNonEmptyString(raw['proposed_date_label']),
    proposedTimeLabel: hasPendingReschedule
        ? '${formatJasaTime(asJasaDateTime(rescheduleMap['new_start_at']))} WIB'
        : asJasaNonEmptyString(raw['proposed_time_label']),
    rescheduleReason: hasPendingReschedule
        ? asJasaNonEmptyString(rescheduleMap['reason'])
        : asJasaNonEmptyString(raw['reschedule_reason']),
    surveyFee: asJasaInt(raw['diagnosis_fee_idr'] ?? raw['survey_fee']),
    platformFee: (() {
      final top = asJasaInt(raw['platform_fee_idr']);
      if (top > 0) return top;
      for (final o in obligations) {
        final p = (o['purpose'] ?? '').toString().trim().toUpperCase();
        if (p == 'SERVICE_EXECUTION' || p == 'EXECUTION_FEE') {
          final snap = asJasaMap(o['fee_snapshot']);
          final fee = asJasaInt(
            snap['customer_platform_fee_idr'] ??
                snap['customer_app_fee_idr'] ??
                asJasaMap(snap['policy_snapshot'])['customer_app_fee_amount'],
          );
          if (fee > 0) return fee;
        }
      }
      return 0;
    })(),
    platformFeePolicyName: (() {
      final direct = asJasaNonEmptyString(
        raw['platform_fee_policy_name'] ??
            raw['customer_app_fee_policy_name'] ??
            asJasaMap(raw['pricing_policy_snapshot'])[
                'customer_app_fee_policy_name'],
      );
      if (direct != null) return direct;
      for (final o in obligations) {
        final p = (o['purpose'] ?? '').toString().trim().toUpperCase();
        if (p == 'SERVICE_EXECUTION' || p == 'EXECUTION_FEE') {
          final snap = asJasaMap(o['fee_snapshot']);
          final policySnap = asJasaMap(snap['policy_snapshot']);
          final name = asJasaNonEmptyString(
            snap['policy_name'] ??
                policySnap['customer_app_fee_policy_name'],
          );
          if (name != null) return name;
        }
      }
      return null;
    })(),
    feeWorker: asJasaNullableInt(raw['fee_worker_idr'] ?? raw['worker_fee_idr']),
    paymentMethod: parseServicePaymentMethod(activeMethod),
    isSurveyPaid: surveyPaid,
    isExecutionPaid: execPaid,
    paymentDeadline: activePaymentDeadline,
    autoConfirmDeadline: autoConfirmDeadline,
    trackingActive: subStatus == ServiceOrderSubStatus.workerOtw ||
        subStatus == ServiceOrderSubStatus.workerArrived,
    trackingStatus: resolveTrackingStatus(
      raw['status']?.toString(),
      raw['tracking_status']?.toString(),
    ),
    trackingLat: asJasaDouble(visitMap['last_worker_lat']) ?? 0.0,
    trackingLng: asJasaDouble(visitMap['last_worker_lng']) ?? 0.0,
    trackingEtaMinutes: asJasaInt(visitMap['eta_minutes']),
    trackingDistanceKm: asJasaDouble(visitMap['distance_km']) ?? 0.0,
    delayMinutes: asJasaNullableInt(visitMap['delay_minutes']),
    delayReason: asJasaNonEmptyString(visitMap['delay_reason']),
    delayedAtLabel: delayedAtDt != null ? formatJasaTimestamp(delayedAtDt) : null,
    diagnosis: mapDiagnosis(raw['diagnosis'] ?? raw['latest_diagnosis'], workerName: workerName),
    proof: mapExecutionProof(
      raw['execution'],
      orderStatus: raw['status']?.toString(),
    ),
    timeline: timeline,
    customerName: asJasaNonEmptyString(
      recipientSnap['name'] ??
          recipientSnap['recipient_name'] ??
          raw['customer_name'],
    ),
    customerPhone: asJasaNonEmptyString(
      recipientSnap['phone'] ??
          recipientSnap['recipient_phone'] ??
          raw['customer_phone'],
    ),
    categoryName: asJasaNonEmptyString(serviceSnap['category_name']),
    subcategoryName: asJasaNonEmptyString(
      serviceSnap['subcategory_name'] ?? serviceSnap['subcategory'],
    ),
    serviceMode: asJasaNonEmptyString(serviceSnap['mode'] ?? raw['service_mode']),
    assignedAtLabel: asJasaNonEmptyString(raw['assigned_at_label']),
    responseDeadlineLabel: asJasaNonEmptyString(raw['response_deadline_label']),
    assignmentStatus: asJasaNonEmptyString(raw['assignment_status']),
    followUpDraft: followUpRaw is Map
        ? mapFollowUpDraft(asJasaMap(followUpRaw), orderRaw: raw)
        : null,
    providerDecisionStatus:
        asJasaNonEmptyString(raw['provider_decision_status']) ?? 'PENDING',
    warrantyDays: warrantyDays ?? 0,
    cancelReason: (raw['cancel_reason'] ?? raw['cancel_reason_code'])?.toString(),
    activeFieldIssueKind: activeIssueKind,
    activeFieldIssueDescription: activeIssueDesc,
    activeFieldIssueReportedAtLabel: activeIssueReportedAt,
    hasUnknownStatus: hasUnknownStatus,
    rawStatus: rawStatusStr.isNotEmpty ? rawStatusStr : null,
    updatedAt: asJasaDateTime(raw['updated_at'] ?? raw['created_at']),
  );
}

ServiceLogbookEntry mapLogbookEntry(Map<String, dynamic> raw) {
  final partsRaw = raw['parts_replaced'];
  final parts = partsRaw is List
      ? partsRaw.map((e) => e.toString()).toList(growable: false)
      : const <String>[];
  final orderId = (raw['order_id'] ?? raw['id'] ?? '').toString();
  final serviceId =
      (raw['linked_service_id'] ?? raw['service_offering_id'] ?? '').toString();

  return ServiceLogbookEntry(
    id: (raw['id'] ?? 'log-$orderId').toString(),
    orderId: orderId,
    dateLabel: (raw['completed_date_label'] ?? raw['date_label'] ?? '-').toString(),
    title: (raw['service_title'] ?? raw['title'] ?? 'Layanan Jasa SERVIO').toString(),
    assetName: (raw['asset_name'] ?? 'Unit Pelanggan').toString(),
    providerId: (raw['provider_org_id'] ?? raw['provider_id'] ?? '').toString(),
    providerName: (raw['provider_name'] ?? 'Mitra SERVIO').toString(),
    technicianName: (raw['technician_name'] ?? 'Teknisi SERVIO').toString(),
    linkedServiceId: serviceId,
    costIdr: asJasaInt(raw['total_cost_idr'] ?? raw['cost_idr']),
    partsReplaced: parts,
    technicianNotes: (raw['technician_notes'] ?? '').toString(),
    rebookOrderId: orderId,
  );
}
