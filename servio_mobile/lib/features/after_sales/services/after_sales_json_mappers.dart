import '../../../customer_ui/formatters/customer_formatters.dart';
import '../models/after_sales_models.dart';

Map<String, dynamic> asAsMap(dynamic raw) {
  if (raw is Map<String, dynamic>) return raw;
  if (raw is Map) return Map<String, dynamic>.from(raw);
  return const <String, dynamic>{};
}

List<Map<String, dynamic>> asAsList(dynamic raw) {
  if (raw is! List) return const <Map<String, dynamic>>[];
  return raw
      .whereType<Map>()
      .map((e) => Map<String, dynamic>.from(e))
      .toList(growable: false);
}

int asAsInt(dynamic raw, [int fallback = 0]) {
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim()) ?? fallback;
  return fallback;
}

List<String> asAsStringList(dynamic raw) {
  if (raw is! List) return const <String>[];
  return raw.map((e) => e.toString()).where((s) => s.trim().isNotEmpty).toList(growable: false);
}

String formatAsTimestamp(dynamic rawIso) {
  final str = rawIso?.toString().trim() ?? '';
  if (str.isEmpty) return '-';
  final dt = DateTime.tryParse(str);
  if (dt == null) return str;
  final local = dt.toLocal();
  final d = local.day.toString().padLeft(2, '0');
  final m = local.month.toString().padLeft(2, '0');
  final h = local.hour.toString().padLeft(2, '0');
  final min = local.minute.toString().padLeft(2, '0');
  return '$d/$m/${local.year} $h:$min';
}

AfterSalesCategory parseAsCategory(String? rawKind, {String? caseType}) {
  final kind = (rawKind ?? '').trim().toUpperCase();
  final type = (caseType ?? '').trim().toUpperCase();
  if (kind == 'SERVICE' || type == 'SERVICE_WARRANTY') {
    return AfterSalesCategory.service;
  }
  return AfterSalesCategory.product;
}

ClaimSolutionType parseSolutionType(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'REWORK':
      return ClaimSolutionType.rework;
    case 'REFUND':
      return ClaimSolutionType.refund;
    case 'REPLACEMENT':
    default:
      return ClaimSolutionType.replacement;
  }
}

AfterSalesMainStatus parseAsMainStatus(String? mainStatus, String? substate) {
  final sub = (substate ?? '').trim().toUpperCase();
  switch ((mainStatus ?? '').trim().toUpperCase()) {
    case 'SUBMITTED':
      return AfterSalesMainStatus.submitted;
    case 'UNDER_REVIEW':
      if (sub == 'AWAITING_CUSTOMER_INFO') {
        return AfterSalesMainStatus.awaitingCustomerInfo;
      }
      if (sub == 'AWAITING_CUSTOMER_CONSENT') {
        return AfterSalesMainStatus.awaitingCustomerConsent;
      }
      if (sub == 'AWAITING_RETURN_SHIPMENT' || sub == 'AWAITING_RETURN') {
        return AfterSalesMainStatus.awaitingReturn;
      }
      return AfterSalesMainStatus.underReview;
    case 'AWAITING_RETURN':
    case 'AWAITING_RETURN_SHIPMENT':
      return AfterSalesMainStatus.awaitingReturn;
    case 'ACTION_REQUIRED':
      if (sub == 'AWAITING_CUSTOMER_INFO') {
        return AfterSalesMainStatus.awaitingCustomerInfo;
      }
      if (sub == 'AWAITING_RETURN_SHIPMENT' || sub == 'AWAITING_RETURN') {
        return AfterSalesMainStatus.awaitingReturn;
      }
      return AfterSalesMainStatus.awaitingCustomerConsent;
    case 'APPROVED':
    case 'RESOLUTION_ACTIVE':
    case 'IN_RESOLUTION':
      return AfterSalesMainStatus.inResolution;
    case 'COMPLETED':
      return AfterSalesMainStatus.completed;
    case 'REJECTED':
      return AfterSalesMainStatus.rejected;
    case 'CANCELLED':
      return AfterSalesMainStatus.cancelled;
    default:
      return AfterSalesMainStatus.submitted;
  }
}

ReturnShipmentStatus parseReturnShipmentStatus(String? rawMain, Map<String, dynamic> rawCase) {
  final inspection = asAsMap(rawCase['return_inspection']);
  final receipt = asAsMap(rawCase['return_receipt']);
  final shipment = asAsMap(rawCase['return_shipment']);
  final status = (rawMain ?? '').trim().toUpperCase();
  if (status == 'COMPLETED') return ReturnShipmentStatus.resolved;
  if (status == 'REJECTED') return ReturnShipmentStatus.rejected;
  if (inspection.isNotEmpty) return ReturnShipmentStatus.inspection;
  if (receipt.isNotEmpty) return ReturnShipmentStatus.itemReceived;
  if (shipment.isNotEmpty) return ReturnShipmentStatus.returnShipped;
  if (status == 'AWAITING_RETURN' ||
      status == 'AWAITING_RETURN_SHIPMENT' ||
      status == 'ACTION_REQUIRED') {
    return ReturnShipmentStatus.waitingReturn;
  }
  if (status == 'IN_RESOLUTION' ||
      status == 'APPROVED' ||
      status == 'RESOLUTION_ACTIVE') {
    return ReturnShipmentStatus.approved;
  }
  return ReturnShipmentStatus.requested;
}

WarrantyCardModel mapWarrantyEntitlement(Map<String, dynamic> raw) {
  final category = parseAsCategory(raw['source_kind']?.toString());
  final remainingDays = asAsInt(raw['remaining_days']);
  final expiresAt = raw['expires_at']?.toString();
  final statusUpper = (raw['status'] ?? 'ACTIVE').toString().toUpperCase();
  final hasClaimHistory =
      (raw['has_active_case'] as bool?) ??
      (asAsInt(raw['claimed_quantity']) > 0);
  final isActive =
      (raw['is_active'] as bool?) ??
      (statusUpper == 'ACTIVE' && remainingDays >= 0);

  final durationRaw = raw['snapshot_duration_days'];
  final parsedDuration = durationRaw != null ? asAsInt(durationRaw, 0) : 0;
  final durationDays = parsedDuration > 0 ? parsedDuration : 30;
  final validLabel = expiresAt != null && expiresAt.isNotEmpty
      ? 'Berlaku s/d ${formatAsTimestamp(expiresAt)} (${CustomerFormatters.daysLabel(remainingDays)})'
      : 'Berlaku ${CustomerFormatters.daysLabel(durationDays)}';

  return WarrantyCardModel(
    id: (raw['id'] ?? '').toString(),
    orderId: (raw['order_id'] ?? '').toString(),
    orderNumber: (raw['order_number'] ?? raw['order_id'] ?? '-').toString(),
    title: (raw['item_title'] ?? raw['snapshot_name'] ?? 'Garansi SERVIO').toString(),
    partnerId: (raw['owner_org_id'] ?? '').toString(),
    partnerName: (raw['organization_name'] ?? raw['owner_org_id'] ?? 'Mitra SERVIO').toString(),
    category: category,
    validUntilLabel: validLabel,
    remainingDays: remainingDays,
    totalDurationDays: parsedDuration > 0 ? parsedDuration : null,
    quantity: asAsInt(raw['quantity'], 1),
    termsSummary: (raw['snapshot_name'] ?? 'Perlindungan Garansi Resmi SERVIO').toString(),
    isActive: isActive,
    hasClaimHistory: hasClaimHistory,
    orderedAtLabel: formatAsTimestamp(raw['ordered_at']),
    completedAtLabel: formatAsTimestamp(raw['source_completed_at']),
    coverageItems: asAsStringList(raw['snapshot_coverage']),
    exclusionItems: asAsStringList(raw['snapshot_exclusion']),
    itemImageLabel: raw['item_image_url']?.toString(),
    hasPreviousRejectedClaim: (raw['has_rejected_claim'] as bool?) ?? false,
    previousRejectionReason: raw['last_rejected_reason']?.toString(),
  );
}

WarrantyClaimCaseModel mapAfterSalesCase(Map<String, dynamic> raw) {
  final items = asAsList(raw['items']);
  final firstItem = items.isNotEmpty ? items.first : const <String, dynamic>{};
  final catalogSnap = asAsMap(firstItem['catalog_snapshot']);
  final latestProp = asAsMap(raw['latest_proposal']);
  final proposals = asAsList(raw['proposals']);
  final propMap = latestProp.isNotEmpty
      ? latestProp
      : (proposals.isNotEmpty ? proposals.first : const <String, dynamic>{});
  final returnShip = asAsMap(raw['return_shipment']);
  final returnInstr = asAsMap(raw['return_instruction']);
  final resolution = asAsMap(raw['resolution']);
  final shippingExp = asAsMap(raw['shipping_expenses']);
  final warrantyJobMap = asAsMap(raw['warranty_job']);
  final externalRefs = asAsList(raw['external_refs']).isNotEmpty
      ? asAsList(raw['external_refs'])
      : asAsList(raw['externalRefs']);
  final eventsList = asAsList(raw['events']);

  final evidencePhotos = asAsList(raw['evidence'])
      .map((e) => (e['media_ref'] ?? '').toString())
      .where((s) => s.isNotEmpty)
      .toList(growable: false);

  final timelineSteps = eventsList.map((ev) {
    final rawNote = (ev['reason'] ?? '').toString().trim();
    return ClaimTimelineStep(
      title: CustomerFormatters.humanizeEventTitle(
        (ev['event_type'] ?? 'Pembaruan klaim').toString(),
      ),
      actorLabel: CustomerFormatters.actorLabel(
        (ev['actor_kind'] ?? 'Sistem').toString(),
      ),
      timestampLabel: formatAsTimestamp(ev['occurred_at'] ?? ev['created_at']),
      note: rawNote.isNotEmpty && !RegExp(r'^[A-Z0-9_]+$').hasMatch(rawNote)
          ? rawNote
          : '-',
      isCompleted: true,
    );
  }).toList(growable: false);

  SolutionProposalModel? proposal;
  if (propMap.isNotEmpty && propMap['id'] != null) {
    proposal = SolutionProposalModel(
      id: propMap['id'].toString(),
      proposedSolution: parseSolutionType(propMap['solution_code']?.toString()),
      partnerNote: (propMap['reason'] ?? propMap['partner_note'] ?? '-').toString(),
      proposedAmountIdr: asAsInt(propMap['proposed_amount_idr']),
      customerDecision: propMap['customer_decision']?.toString(),
    );
  }

  PhysicalReturnInfoModel? physicalReturn;
  if (returnInstr.isNotEmpty || shippingExp.isNotEmpty) {
    final rawReqReturn = returnInstr['requires_physical_return'];
    final requiresPhysical = rawReqReturn is bool
        ? rawReqReturn
        : (rawReqReturn?.toString().toLowerCase() != 'false' &&
              rawReqReturn?.toString() != '0');
    physicalReturn = PhysicalReturnInfoModel(
      requiresPhysicalReturn: requiresPhysical,
      returnWaivedNote: returnInstr['no_return_reason']?.toString(),
      returnAddress: returnInstr['return_address']?.toString(),
      recipientName: returnInstr['recipient_name']?.toString(),
      recipientPhone: returnInstr['recipient_phone']?.toString(),
      packagingInstructions: returnInstr['packaging_instructions']?.toString(),
      shippingFeePayer:
          (returnInstr['shipping_fee_payer'] ?? 'MERCHANT').toString(),
      shippingExpenses: shippingExp.isEmpty
          ? null
          : ShippingExpensesModel(
              initialShippingIdr: asAsInt(shippingExp['initial_shipping_idr']),
              returnShippingIdr: asAsInt(shippingExp['return_shipping_idr']),
              replacementShippingIdr: asAsInt(shippingExp['replacement_shipping_idr']),
              returnShippingStatus:
                  (shippingExp['return_shipping_status'] ?? 'DITANGGUNG_PENJUAL').toString(),
            ),
    );
  }

  final itemQty = items.fold<int>(
    0,
    (sum, item) => sum + asAsInt(item['quantity_requested'], 1),
  );
  final itemTitle =
      (catalogSnap['title'] ?? catalogSnap['name'] ?? raw['case_type'] ?? 'Kasus Purnajual')
          .toString();

  final warrantyRef = externalRefs.cast<Map<String, dynamic>?>().firstWhere(
        (r) => (r?['purpose'] ?? '').toString().trim().toUpperCase() == 'WARRANTY_JOB',
        orElse: () => null,
      );
  final agreedSolution = (raw['agreed_solution'] ?? '').toString().trim().toUpperCase();
  final resolutionSolution = (resolution['solution_code'] ?? '').toString().trim().toUpperCase();
  final isReworkCase = warrantyJobMap.isNotEmpty ||
      agreedSolution == 'REWORK' ||
      resolutionSolution == 'REWORK' ||
      warrantyRef != null;

  ReworkJobTrackerModel? reworkJobInfo;
  if (isReworkCase) {
    final acceptEvent = eventsList.cast<Map<String, dynamic>?>().firstWhere(
          (ev) {
            final t = (ev?['event_type'] ?? '').toString().trim().toUpperCase();
            return t == 'DECISION_ACCEPT_INITIAL' || t == 'ACCEPT_INITIAL';
          },
          orElse: () => null,
        );
    final acceptReason = (acceptEvent?['reason'] ?? raw['reject_reason'] ?? '').toString();
    var extractedWorker =
        (warrantyJobMap['worker_name'] ?? 'Teknisi Resmi Mitra').toString();
    var extractedSchedule =
        (raw['agreed_schedule'] ??
                warrantyJobMap['scheduled_date'] ??
                raw['requested_schedule'] ??
                'Sesuai jadwal perbaikan garansi')
            .toString();
    var extractedNotes = (warrantyJobMap['notes'] ?? '').toString().trim();

    if (acceptReason.contains('dijadwalkan pada')) {
      final match = RegExp(
        r'dijadwalkan pada (.*?)\s*\((.*?)\)(?:\.\s*Catatan:\s*(.*))?',
        caseSensitive: false,
      ).firstMatch(acceptReason);
      if (match != null) {
        final sched = match.group(1)?.trim() ?? '';
        final wrk = match.group(2)?.trim() ?? '';
        final note = match.group(3)?.trim() ?? '';
        if (sched.isNotEmpty) extractedSchedule = sched;
        if (wrk.isNotEmpty) extractedWorker = wrk;
        if (extractedNotes.isEmpty && note.isNotEmpty && note != '-') {
          extractedNotes = note;
        }
      }
    }

    final extStatus = (warrantyJobMap['operational_status'] ??
            warrantyJobMap['status'] ??
            warrantyRef?['external_status'] ??
            '')
        .toString()
        .trim()
        .toUpperCase();
    final mainStatusUpper = (raw['main_status'] ?? '').toString().trim().toUpperCase();
    final mappedStatus = (extStatus == 'DONE' ||
            extStatus == 'COMPLETED' ||
            mainStatusUpper == 'COMPLETED')
        ? 'DONE'
        : (extStatus == 'IN_PROGRESS' ||
                extStatus == 'OTW' ||
                extStatus == 'ACCEPTED')
            ? extStatus
            : 'ASSIGNED';

    String? rawEvidence;
    final fromWarrantyJob =
        (warrantyJobMap['completion_evidence'] ?? '').toString().trim();
    final fromResolution =
        (resolution['evidence_ref'] ?? resolution['completion_evidence_ref'] ?? '')
            .toString()
            .trim();
    if (fromWarrantyJob.isNotEmpty) {
      rawEvidence = fromWarrantyJob;
    } else if (fromResolution.isNotEmpty) {
      rawEvidence = fromResolution;
    } else {
      for (final ev in eventsList) {
        final evType = (ev['event_type'] ?? '').toString().trim().toUpperCase();
        final dataJson = asAsMap(ev['data_json']);
        final evEvidence =
            (dataJson['completion_evidence'] ?? dataJson['evidence_ref'] ?? '')
                .toString()
                .trim();
        if (evEvidence.isNotEmpty &&
            (evType == 'EXTERNAL_STATUS_UPDATED' || evType.contains('COMPLETE') || true)) {
          rawEvidence = evEvidence;
          break;
        }
      }
    }

    String? completionPhotoRef;
    String? completionNote = extractedNotes.isNotEmpty ? extractedNotes : null;
    if (rawEvidence != null && rawEvidence.isNotEmpty) {
      final parsed = _parseReworkEvidence(rawEvidence);
      if (parsed.$1 != null) {
        completionPhotoRef = parsed.$1;
      }
      if (parsed.$2 != null &&
          parsed.$2!.isNotEmpty &&
          parsed.$2 != 'CUSTOMER_VERIFIED_COMPLETION') {
        completionNote = parsed.$2;
      }
    }

    reworkJobInfo = ReworkJobTrackerModel(
      status: mappedStatus,
      schedule: extractedSchedule,
      technicianName: extractedWorker,
      technicianPhone:
          (warrantyJobMap['worker_phone'] ?? '+62 819-6677-889').toString(),
      completionNote: completionNote,
      completionPhotoRef: completionPhotoRef,
      jobTitle:
          (warrantyJobMap['job_title'] ?? 'Klaim Garansi — $itemTitle').toString(),
    );
  }

  final mappedMainStatus = parseAsMainStatus(
    raw['main_status']?.toString(),
    raw['substate']?.toString(),
  );
  final responseStateUpper = (raw['response_state'] ?? '').toString().toUpperCase();
  final resolvedSlaOverdue =
      !mappedMainStatus.isTerminal && responseStateUpper == 'OVERDUE';
  final resolvedSlaLabel = switch (mappedMainStatus) {
    AfterSalesMainStatus.completed => 'Penanganan klaim selesai',
    AfterSalesMainStatus.rejected => 'Pengajuan klaim ditolak',
    AfterSalesMainStatus.cancelled => 'Pengajuan klaim dibatalkan',
    AfterSalesMainStatus.inResolution => 'Sedang ditangani mitra',
    AfterSalesMainStatus.awaitingCustomerInfo => 'Menunggu kelengkapan bukti darimu',
    AfterSalesMainStatus.awaitingCustomerConsent => 'Menunggu keputusanmu',
    AfterSalesMainStatus.awaitingReturn => 'Menunggu pengiriman barang retur',
    AfterSalesMainStatus.submitted || AfterSalesMainStatus.underReview =>
      resolvedSlaOverdue
          ? 'Melewati batas waktu tanggapan 72 jam'
          : 'Menunggu tanggapan mitra',
  };

  // Map separate Finance refund linkage when backend provides external_refs or resolution amount.
  final refundRef = externalRefs.cast<Map<String, dynamic>?>().firstWhere(
        (r) => (r?['purpose'] ?? '').toString().trim().toUpperCase() == 'REFUND_DECISION',
        orElse: () => null,
      );
  final rawRefundAmount = resolution['refund_amount_idr'];
  final refundExtStatus = (refundRef?['external_status'] ?? '').toString().trim().toUpperCase();
  final isRefundSolution = parseSolutionType(
        (raw['agreed_solution'] ?? raw['initial_solution'])?.toString(),
      ) ==
      ClaimSolutionType.refund;
  RefundBreakdownModel? mappedRefundBreakdown;
  if (refundRef != null || (isRefundSolution && rawRefundAmount != null)) {
    final totalRefund = asAsInt(rawRefundAmount ?? catalogSnap['unit_price_idr']);
    final stepIdx = switch (refundExtStatus) {
      'SUCCEEDED' || 'COMPLETED' => 2,
      'PROCESSING' || 'PENDING' => 1,
      _ => mappedMainStatus == AfterSalesMainStatus.completed ? 1 : 0,
    };
    final note = switch (refundExtStatus) {
      'SUCCEEDED' || 'COMPLETED' => 'Pengembalian dana sudah masuk S-Pay.',
      'PROCESSING' => 'Pengembalian dana sedang diproses ke S-Pay.',
      'PENDING' => 'Pengembalian dana menunggu diproses.',
      'FAILED' => 'Pengembalian dana gagal. Silakan hubungi bantuan.',
      _ => mappedMainStatus == AfterSalesMainStatus.completed
          ? 'Klaim selesai. Cek status pengembalian dana di S-Pay.'
          : 'Status dana terpisah dari status klaim.',
    };
    mappedRefundBreakdown = RefundBreakdownModel(
      productAmountIdr: asAsInt(catalogSnap['unit_price_idr']),
      approvedShippingAmountIdr: asAsInt(shippingExp['return_shipping_idr']),
      totalRefundIdr: totalRefund,
      refundReference: (refundRef?['external_id'] ?? raw['case_number'] ?? '-').toString(),
      statusNote: note,
      stepIndex: stepIdx,
    );
  }

  // Map replacement shipment when backend includes replacement_shipment or REPLACEMENT_FULFILLMENT ref.
  final repShipRaw = asAsMap(raw['replacement_shipment']);
  ReplacementShipmentModel? mappedReplacement;
  if (repShipRaw.isNotEmpty) {
    mappedReplacement = ReplacementShipmentModel(
      courierName: (repShipRaw['courier_name'] ?? 'Kurir toko').toString(),
      trackingNumber: repShipRaw['waybill_number']?.toString() ??
          repShipRaw['tracking_number']?.toString(),
      shippingStatus: (repShipRaw['status'] ?? repShipRaw['shipping_status'] ?? 'PREPARING')
          .toString()
          .toUpperCase(),
      dispatchedAtLabel: repShipRaw['shipped_at'] != null
          ? formatAsTimestamp(repShipRaw['shipped_at'])
          : null,
    );
  }

  final rawRequestedSchedule = raw['requested_schedule']?.toString().trim();
  final rawAgreedSchedule = raw['agreed_schedule']?.toString().trim();
  final rawScheduleStatus = raw['schedule_status']?.toString().trim().toUpperCase();
  final rawScheduleRevisionNote = raw['schedule_revision_note']?.toString().trim();
  final mappedSuggestedSchedules = asAsStringList(raw['suggested_schedules']);

  return WarrantyClaimCaseModel(
    id: (raw['id'] ?? '').toString(),
    caseNumber: (raw['case_number'] ?? raw['id'] ?? '-').toString(),
    warrantyId: raw['entitlement_id']?.toString(),
    orderId: (raw['source_order_id'] ?? '').toString(),
    orderNumber: (raw['source_order_number'] ?? raw['source_order_id'] ?? '-').toString(),
    itemTitle: itemTitle,
    partnerName: (raw['organization_name'] ?? raw['owner_org_id'] ?? 'Mitra SERVIO').toString(),
    category: parseAsCategory(
      raw['source_order_kind']?.toString(),
      caseType: raw['case_type']?.toString(),
    ),
    status: mappedMainStatus,
    chosenSolution: parseSolutionType(
      (raw['agreed_solution'] ?? raw['initial_solution'])?.toString(),
    ),
    selectedReason: (raw['reason_code'] ?? '-').toString(),
    description: (raw['description'] ?? '-').toString(),
    claimedQuantity: itemQty > 0 ? itemQty : 1,
    claimAmountIdr: asAsInt(resolution['refund_amount_idr'] ?? catalogSnap['unit_price_idr']),
    isSlaOverdue: resolvedSlaOverdue,
    slaCountdownLabel: rawScheduleStatus == 'REVISION_REQUESTED'
        ? 'Penyedia menyarankan opsi jadwal perbaikan baru'
        : resolvedSlaLabel,
    escalatedToSupport:
        (raw['support_ticket_ref'] ?? '').toString().trim().isNotEmpty,
    supportReportReason: raw['support_ticket_ref']?.toString(),
    rejectionReason: raw['reject_reason']?.toString(),
    evidencePhotos: evidencePhotos,
    timelineSteps: timelineSteps,
    proposal: proposal,
    returnCourierName: returnShip['courier_name']?.toString(),
    returnTrackingNumber: returnShip['tracking_number']?.toString(),
    returnClaimedFee: asAsInt(returnShip['shipping_fee_paid_idr']),
    returnShippingReceiptRef: returnShip['shipping_receipt_ref']?.toString(),
    returnFeeProofRef: returnShip['fee_payment_proof_ref']?.toString(),
    returnCustomerNotes: returnShip['customer_notes']?.toString(),
    reworkJobInfo: reworkJobInfo,
    physicalReturnInfo: physicalReturn,
    refundBreakdown: mappedRefundBreakdown,
    replacementShipment: mappedReplacement,
    requestedSchedule: (rawRequestedSchedule != null && rawRequestedSchedule.isNotEmpty)
        ? rawRequestedSchedule
        : null,
    agreedSchedule: (rawAgreedSchedule != null && rawAgreedSchedule.isNotEmpty)
        ? rawAgreedSchedule
        : null,
    suggestedSchedules: mappedSuggestedSchedules,
    scheduleStatus: (rawScheduleStatus != null && rawScheduleStatus.isNotEmpty)
        ? rawScheduleStatus
        : null,
    scheduleRevisionNote:
        (rawScheduleRevisionNote != null && rawScheduleRevisionNote.isNotEmpty)
        ? rawScheduleRevisionNote
        : null,
  );
}

(String?, String?) _parseReworkEvidence(String raw) {
  final trimmed = raw.trim();
  if (trimmed.isEmpty) return (null, null);
  bool isMediaRef(String s) {
    final lower = s.toLowerCase();
    return lower.startsWith('http://') ||
        lower.startsWith('https://') ||
        lower.startsWith('/storage/') ||
        lower.startsWith('/api/') ||
        lower.startsWith('data:image/');
  }

  if (trimmed.contains(' | ')) {
    final parts = trimmed.split(' | ');
    final candidate = parts.first.trim();
    if (isMediaRef(candidate)) {
      final rest = parts.sublist(1).join(' | ').trim();
      return (candidate, rest.isEmpty ? null : rest);
    }
  }
  if (isMediaRef(trimmed)) {
    return (trimmed, null);
  }
  return (null, trimmed);
}

ReturnShipmentModel? mapCaseToReturnShipment(Map<String, dynamic> rawCase) {
  if ((rawCase['case_type'] ?? '').toString().toUpperCase() != 'GOODS_RETURN' &&
      asAsMap(rawCase['return_shipment']).isEmpty &&
      asAsMap(rawCase['return_instruction']).isEmpty) {
    return null;
  }
  final mappedCase = mapAfterSalesCase(rawCase);
  final instr = asAsMap(rawCase['return_instruction']);
  return ReturnShipmentModel(
    id: mappedCase.id,
    returnNumber: mappedCase.caseNumber,
    orderId: mappedCase.orderId,
    orderNumber: mappedCase.orderNumber,
    itemTitle: mappedCase.itemTitle,
    status: parseReturnShipmentStatus(rawCase['main_status']?.toString(), rawCase),
    warehouseAddress: (instr['return_address'] ?? 'Gudang Mitra SERVIO').toString(),
    refundAmount: mappedCase.claimAmountIdr,
    qcSummary: mappedCase.description,
    courierName: mappedCase.returnCourierName,
    trackingNumber: mappedCase.returnTrackingNumber,
    reason: mappedCase.selectedReason,
    description: mappedCase.description,
    claimedFee: mappedCase.returnClaimedFee,
    shippingReceiptRef: mappedCase.returnShippingReceiptRef,
    feeProofRef: mappedCase.returnFeeProofRef,
    customerNotes: mappedCase.returnCustomerNotes,
    rejectionReason: mappedCase.rejectionReason,
    resolutionType: mappedCase.chosenSolution.code,
    shippingExpenses: mappedCase.physicalReturnInfo?.shippingExpenses,
  );
}

OrderReviewRecordModel mapReviewSubmission(Map<String, dynamic> raw) {
  final sourceKind = (raw['source_kind'] ?? 'GOODS').toString().toUpperCase();
  final orderId = (raw['source_order_id'] ?? raw['order_id'] ?? '').toString();
  final entries = asAsList(raw['entries']);

  int itemRating = 0;
  int partnerRating = 0;
  int techRating = 0;
  String? techName;
  String comment = '';
  String? reply;
  String? replyAt;
  final mediaRefs = <String>[];

  for (final e in entries) {
    final targetType = (e['target_type'] ?? '').toString().toUpperCase();
    final rating = asAsInt(e['rating']);
    final text = (e['text'] ?? e['review_text'] ?? e['comment'] ?? '')
        .toString()
        .trim();
    if (comment.isEmpty && text.isNotEmpty) {
      comment = text;
    }
    final rawMedia = e['media_refs'];
    if (rawMedia is List) {
      for (final m in rawMedia) {
        final s = m?.toString().trim() ?? '';
        if (s.isNotEmpty && !mediaRefs.contains(s)) {
          mediaRefs.add(s);
        }
      }
    }
    if (reply == null && e['reply'] is Map) {
      final replyMap = e['reply'] as Map;
      final rText = (replyMap['text'] ?? replyMap['reply_text'] ?? '')
          .toString()
          .trim();
      if (rText.isNotEmpty) {
        reply = rText;
        final rawReplyAt = replyMap['updated_at'] ?? replyMap['created_at'];
        final formattedReplyAt = formatAsTimestamp(rawReplyAt);
        if (formattedReplyAt.isNotEmpty) replyAt = formattedReplyAt;
      }
    }
    if (targetType == 'PRODUCT' || targetType == 'SERVICE') {
      itemRating = rating;
    } else if (targetType == 'MERCHANT' || targetType == 'PROVIDER') {
      partnerRating = rating;
    } else if (targetType == 'WORKER') {
      techRating = rating;
      final wName = (e['worker_name'] ?? e['target_name'] ?? '')
          .toString()
          .trim();
      if (wName.isNotEmpty) techName = wName;
    }
  }

  return OrderReviewRecordModel(
    orderId: orderId,
    orderNumber: (raw['order_number'] ?? '#$orderId').toString(),
    title: (raw['title'] ?? 'Pesanan Selesai SERVIO').toString(),
    partnerName: (raw['partner_name'] ?? 'Mitra Resmi SERVIO').toString(),
    technicianName: techRating > 0 ? (techName ?? 'Teknisi SERVIO') : null,
    isServiceOrder: sourceKind == 'SERVICE',
    isSubmitted: entries.isNotEmpty || raw['submitted_at'] != null,
    itemRating: itemRating,
    partnerRating: partnerRating,
    technicianRating: techRating,
    comment: comment,
    photoLabels: mediaRefs,
    partnerReply: reply,
    partnerReplyAtLabel: replyAt,
    orderedAtLabel: formatAsTimestamp(raw['ordered_at'] ?? raw['created_at']),
    submittedAtLabel: formatAsTimestamp(raw['submitted_at'] ?? raw['created_at']),
  );
}
