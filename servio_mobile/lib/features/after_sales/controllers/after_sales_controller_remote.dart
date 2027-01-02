part of 'after_sales_controller.dart';

/// Live `:8008` remote API synchronization helpers for [AfterSalesController].
extension AfterSalesRemoteSync on AfterSalesController {
  /// Syncs customer warranties, active cases/returns, and submitted reviews from `:8008`.
  Future<void> syncFromRemote() {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return Future<void>.value();
    final inFlight = _syncInFlight;
    if (inFlight != null) return inFlight;

    final future = () async {
      _isSyncing = true;
      _syncError = null;
      _safeNotify();
      String? firstError;
      var anySuccess = false;
      try {
        await Future.wait<void>([
          () async {
            try {
              final warranties = await api.fetchWarranties();
              _warranties = List<WarrantyCardModel>.of(warranties);
              anySuccess = true;
            } catch (error) {
              firstError ??= error.toString();
            }
          }(),
          () async {
            try {
              final casesAndReturns = await api.fetchCasesWithReturns();
              _cases = List<WarrantyClaimCaseModel>.of(casesAndReturns.cases);
              _returns = List<ReturnShipmentModel>.of(casesAndReturns.returns);
              anySuccess = true;
            } catch (error) {
              firstError ??= error.toString();
            }
          }(),
        ]);
        try {
          final reviews = await api.fetchMyReviews();
          _reviews = List<OrderReviewRecordModel>.of(reviews);
          anySuccess = true;
        } catch (error) {
          firstError ??= error.toString();
        }
        if (anySuccess) {
          _hasSyncedRemote = true;
        }
        _syncError = firstError;
      } finally {
        _isSyncing = false;
        _syncInFlight = null;
        _safeNotify();
      }
    }();
    _syncInFlight = future;
    return future;
  }

  /// Uploads a real photo/video evidence file via `:8008` `POST /media`.
  Future<String?> uploadMediaRemote({
    List<int>? fileBytes,
    String? filePath,
    required String fileName,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final res = await api.uploadMedia(
        fileBytes: fileBytes,
        filePath: filePath,
        fileName: fileName,
      );
      if (res.url.isEmpty) {
        _syncError = 'Server tidak mengembalikan URL bukti yang valid.';
        _safeNotify();
        return null;
      }
      _uploadedMediaMeta[res.url] = (
        contentType: res.contentType,
        sizeBytes: res.sizeBytes,
      );
      _syncError = null;
      return res.url;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  Map<String, dynamic> _buildEvidencePayload(String ref) {
    final meta = _uploadedMediaMeta[ref];
    return <String, dynamic>{
      'media_ref': ref,
      if (meta != null) 'content_type': meta.contentType,
      if (meta != null) 'size_bytes': meta.sizeBytes,
    };
  }

  /// Submits a warranty claim to `:8008` `POST /cases`, falling back to offline mode.
  Future<WarrantyClaimCaseModel?> submitWarrantyClaimRemote({
    required String warrantyId,
    required int claimedQuantity,
    required String selectedReason,
    required String description,
    required ClaimSolutionType chosenSolution,
    List<String> evidencePhotos = const <String>[],
    String? requestedSchedule,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return submitWarrantyClaim(
        warrantyId: warrantyId,
        claimedQuantity: claimedQuantity,
        selectedReason: selectedReason,
        description: description,
        chosenSolution: chosenSolution,
        evidencePhotos: evidencePhotos,
        requestedSchedule: requestedSchedule,
      );
    }

    final wIdx = _warranties.indexWhere((w) => w.id == warrantyId);
    if (wIdx < 0) return null;
    final warranty = _warranties[wIdx];
    final isService = warranty.category == AfterSalesCategory.service;
    try {
      final created = await api.submitCase(
        sourceOrderKind: isService ? 'SERVICE' : 'GOODS',
        sourceOrderId: warranty.orderId,
        caseType: isService ? 'SERVICE_WARRANTY' : 'GOODS_WARRANTY',
        initialSolution: chosenSolution.code,
        reasonCode: selectedReason,
        description: description.trim(),
        entitlementId: warranty.id,
        ownerOrgId: warranty.partnerId.isEmpty ? null : warranty.partnerId,
        ownerOrgType: isService ? 'PROVIDER' : 'MERCHANT',
        evidenceData: evidencePhotos
            .take(4)
            .map(_buildEvidencePayload)
            .toList(growable: false),
        requestedSchedule: isService && chosenSolution == ClaimSolutionType.rework
            ? requestedSchedule
            : null,
      );
      _warranties[wIdx] = warranty.copyWith(hasClaimHistory: true);
      _upsertRemoteCase(created);
      _syncError = null;
      _safeNotify();
      return created;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Submits a standalone product return (`GOODS_RETURN`) via `:8008` `POST /cases`.
  Future<WarrantyClaimCaseModel?> submitReturnCaseRemote({
    required String orderId,
    required String orderItemId,
    required int quantity,
    required ClaimSolutionType chosenSolution,
    required String reasonCode,
    required String description,
    List<String> evidencePhotos = const <String>[],
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final created = await api.submitCase(
        sourceOrderKind: 'GOODS',
        sourceOrderId: orderId,
        caseType: 'GOODS_RETURN',
        initialSolution: chosenSolution.code,
        reasonCode: reasonCode,
        description: description.trim(),
        items: <Map<String, dynamic>>[
          <String, dynamic>{
            'order_item_id': orderItemId,
            'quantity': quantity < 1 ? 1 : quantity,
          },
        ],
        evidenceData: evidencePhotos
            .take(4)
            .map(_buildEvidencePayload)
            .toList(growable: false),
      );
      _upsertRemoteCase(created);
      await syncFromRemote();
      return created;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Attaches extra evidence via `:8008` `POST /cases/{id}/evidence`.
  Future<WarrantyClaimCaseModel?> addAdditionalEvidenceRemote(
    String caseId, {
    required String note,
    String? photoLabel,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return addAdditionalEvidence(caseId, note: note, photoLabel: photoLabel);
    }
    try {
      final meta = photoLabel != null
          ? _uploadedMediaMeta[photoLabel.trim()]
          : null;
      await api.addEvidence(
        caseId: caseId,
        mediaRef: photoLabel?.trim().isNotEmpty == true
            ? photoLabel!.trim()
            : 'note://${Uri.encodeComponent(note.trim())}',
        contentType: meta?.contentType ?? 'image/jpeg',
        sizeBytes: meta?.sizeBytes ?? 0,
      );
      final updated = await api.fetchCaseDetail(caseId);
      _upsertRemoteCase(updated);
      _syncError = null;
      _safeNotify();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Resubmits case for partner review via `:8008` `POST /cases/{id}/resubmit`.
  Future<WarrantyClaimCaseModel?> resubmitAfterEvidenceRemote(
    String caseId, {
    String? notes,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return resubmitAfterEvidence(caseId, notes: notes);
    }
    try {
      final updated = await api.resubmitCase(caseId: caseId, notes: notes);
      _upsertRemoteCase(updated);
      _syncError = null;
      _safeNotify();
      await syncFromRemote();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Submits customer approval for paid additional warranty work (`POST /cases/{id}/evidence`)
  /// matching web `customerApprovePaidWork`.
  Future<WarrantyClaimCaseModel?> approvePaidWorkQuoteRemote(
    String caseId,
  ) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return approvePaidWorkQuote(caseId);
    }
    try {
      await api.addEvidence(
        caseId: caseId,
        mediaRef: 'PAID_WORK_APPROVED_BY_CUSTOMER',
        contentType: 'text/plain',
        sizeBytes: 32,
      );
      final updated = await api.fetchCaseDetail(caseId);
      final approved = updated.paidWorkQuote != null
          ? updated.copyWith(
              paidWorkQuote: updated.paidWorkQuote!.copyWith(
                customerApproved: true,
              ),
            )
          : updated;
      _upsertRemoteCase(approved);
      _syncError = null;
      _safeNotify();
      return approved;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Sends Accept/Decline consent via `:8008` `POST /cases/{id}/solutions/{proposalId}/decision`.
  Future<WarrantyClaimCaseModel?> decideSolutionProposalRemote(
    String caseId, {
    required bool accept,
    String? reason,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return decideSolutionProposal(caseId, accept: accept, reason: reason);
    }
    final idx = _cases.indexWhere((c) => c.id == caseId);
    var proposalId = idx >= 0 ? _cases[idx].proposal?.id : null;
    try {
      if (proposalId == null || proposalId.isEmpty) {
        final detail = await api.fetchCaseDetail(caseId);
        _upsertRemoteCase(detail);
        proposalId = detail.proposal?.id;
      }
      if (proposalId == null || proposalId.isEmpty) {
        _syncError = 'Proposal solusi alternatif tidak ditemukan pada kasus ini.';
        _safeNotify();
        return null;
      }
      final updated = await api.submitConsent(
        caseId: caseId,
        proposalId: proposalId,
        decision: accept ? 'ACCEPT' : 'DECLINE',
        reason: reason,
      );
      _upsertRemoteCase(updated);
      _syncError = null;
      _safeNotify();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Escalates overdue or rejected claim via `:8008` `POST /cases/{id}/report-issue`.
  Future<WarrantyClaimCaseModel?> escalateOrReportRejectedClaimRemote(
    String caseId, {
    required String reason,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return escalateOrReportRejectedClaim(caseId, reason: reason);
    }
    try {
      final updated = await api.reportIssue(caseId: caseId, reason: reason);
      _upsertRemoteCase(updated);
      _syncError = null;
      _safeNotify();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Submits return shipment tracking via `:8008` `POST /cases/{id}/return-shipment`.
  Future<WarrantyClaimCaseModel?> submitReturnShippingRemote(
    String caseId, {
    required String courierName,
    String trackingNumber = '',
    int claimedFee = 0,
    String? shippingReceiptRef,
    String? feeProofRef,
    String? customerNotes,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return submitReturnShipping(
        caseId,
        courierName: courierName,
        trackingNumber: trackingNumber,
        claimedFee: claimedFee,
        shippingReceiptRef: shippingReceiptRef,
        feeProofRef: feeProofRef,
        customerNotes: customerNotes,
      );
    }
    try {
      final updated = await api.submitReturnShipment(
        caseId: caseId,
        courierName: courierName,
        trackingNumber: trackingNumber,
        shippingFeePaidIdr: claimedFee,
        shippingReceiptRef: shippingReceiptRef,
        feePaymentProofRef: feeProofRef,
        customerNotes: customerNotes,
      );
      _upsertRemoteCase(updated);
      await syncFromRemote();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Responds to a provider schedule revision via `:8008` `POST /cases/{id}/schedule-response`.
  Future<WarrantyClaimCaseModel?> respondScheduleRemote(
    String caseId, {
    required String decision,
    String? selectedSchedule,
    String? requestedSchedule,
    String? reason,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return respondSchedule(
        caseId,
        decision: decision,
        selectedSchedule: selectedSchedule,
        requestedSchedule: requestedSchedule,
        reason: reason,
      );
    }
    try {
      final updated = await api.respondSchedule(
        caseId: caseId,
        decision: decision,
        selectedSchedule: selectedSchedule,
        requestedSchedule: requestedSchedule,
        reason: reason,
      );
      _upsertRemoteCase(updated);
      _syncError = null;
      _safeNotify();
      await syncFromRemote();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Confirms case resolution completion via `:8008` `POST /cases/{id}/confirm-completion`.
  Future<WarrantyClaimCaseModel?> confirmCaseCompletionRemote(String caseId) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return confirmCaseCompletion(caseId);
    }
    try {
      final updated = await api.confirmCompletion(caseId: caseId);
      _upsertRemoteCase(updated);
      _syncError = null;
      _safeNotify();
      return updated;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Submits a warranty claim directly by order metadata when cached card lookup isn't required.
  Future<WarrantyClaimCaseModel?> submitDirectWarrantyCaseRemote({
    required String orderId,
    required bool isService,
    required String title,
    required String partnerId,
    required String reasonCode,
    required String description,
    required ClaimSolutionType chosenSolution,
    String? entitlementId,
    String? orderItemId,
    int claimedQuantity = 1,
    List<String> evidencePhotos = const <String>[],
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final created = await api.submitCase(
        sourceOrderKind: isService ? 'SERVICE' : 'GOODS',
        sourceOrderId: orderId,
        caseType: isService ? 'SERVICE_WARRANTY' : 'GOODS_WARRANTY',
        initialSolution: chosenSolution.code,
        reasonCode: reasonCode,
        description: description.trim(),
        entitlementId: (entitlementId != null && entitlementId.trim().isNotEmpty)
            ? entitlementId.trim()
            : null,
        ownerOrgId: partnerId.trim().isEmpty ? null : partnerId.trim(),
        ownerOrgType: isService ? 'PROVIDER' : 'MERCHANT',
        items: (orderItemId != null && orderItemId.trim().isNotEmpty)
            ? <Map<String, dynamic>>[
                <String, dynamic>{
                  'order_item_id': orderItemId.trim(),
                  'quantity': claimedQuantity < 1 ? 1 : claimedQuantity,
                  'catalog_snapshot': <String, dynamic>{'title': title},
                },
              ]
            : const <Map<String, dynamic>>[],
        evidenceData: evidencePhotos
            .take(4)
            .map(_buildEvidencePayload)
            .toList(growable: false),
      );
      _upsertRemoteCase(created);
      await syncFromRemote();
      return created;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Submits a permanent 1x multi-target review via `:8008` `POST /reviews`.
  Future<OrderReviewRecordModel?> submitOrderReviewRemote({
    required String orderId,
    bool? isService,
    String? sourceItemId,
    String? partnerId,
    String? workerId,
    required int itemRating,
    required int partnerRating,
    int technicianRating = 0,
    List<String> tags = const <String>[],
    String comment = '',
    String partnerComment = '',
    String technicianComment = '',
    List<String> photoLabels = const <String>[],
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return submitOrderReview(
        orderId: orderId,
        itemRating: itemRating,
        partnerRating: partnerRating,
        technicianRating: technicianRating,
        tags: tags,
        comment: comment,
        photoLabels: photoLabels,
      );
    }
    final resolvedIsService = isService ?? !orderId.startsWith('prd-');
    final resolvedItemId =
        (sourceItemId != null && sourceItemId.trim().isNotEmpty)
        ? sourceItemId.trim()
        : orderId;
    final resolvedPartnerId =
        (partnerId != null && partnerId.trim().isNotEmpty)
        ? partnerId.trim()
        : orderId;
    final resolvedWorkerId = workerId?.trim() ?? '';
    final itemText = [
      if (tags.isNotEmpty) tags.join(', '),
      if (comment.trim().isNotEmpty) comment.trim(),
    ].join(' — ');
    try {
      final ratings = <Map<String, dynamic>>[
        <String, dynamic>{
          'target_type': resolvedIsService ? 'SERVICE' : 'PRODUCT',
          'target_id': resolvedItemId,
          'rating': itemRating.clamp(1, 5),
          if (itemText.isNotEmpty) 'text': itemText,
          if (tags.isNotEmpty) 'tags': tags,
          if (photoLabels.isNotEmpty) 'media_refs': photoLabels.take(3).toList(),
        },
        <String, dynamic>{
          'target_type': resolvedIsService ? 'PROVIDER' : 'MERCHANT',
          'target_id': resolvedPartnerId,
          'rating': partnerRating.clamp(1, 5),
          if (partnerComment.trim().isNotEmpty) 'text': partnerComment.trim(),
        },
        if (resolvedIsService &&
            resolvedWorkerId.isNotEmpty &&
            technicianRating > 0)
          <String, dynamic>{
            'target_type': 'WORKER',
            'target_id': resolvedWorkerId,
            'rating': technicianRating.clamp(1, 5),
            if (technicianComment.trim().isNotEmpty)
              'text': technicianComment.trim(),
          },
      ];
      final submitted = await api.submitReview(
        sourceKind: resolvedIsService ? 'SERVICE' : 'GOODS',
        sourceOrderId: orderId,
        ratings: ratings,
      );
      _upsertRemoteReview(submitted);
      _syncError = null;
      _safeNotify();
      return submitted;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  void _upsertRemoteCase(WarrantyClaimCaseModel c) {
    final idx = _cases.indexWhere((existing) => existing.id == c.id);
    if (idx >= 0) {
      _cases[idx] = c;
    } else {
      _cases.insert(0, c);
    }
  }

  void _upsertRemoteReview(OrderReviewRecordModel rev) {
    final idx = _reviews.indexWhere((existing) => existing.orderId == rev.orderId);
    if (idx >= 0) {
      _reviews[idx] = rev;
    } else {
      _reviews.insert(0, rev);
    }
  }
}
