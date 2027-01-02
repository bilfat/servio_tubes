part of 'service_order_controller.dart';

/// Remote API sync, payment obligation & lifecycle mutation helpers for [ServiceOrderController].
extension ServiceOrderRemoteOpsExtension on ServiceOrderController {
  /// Syncs customer `05B` service orders from `:8007` `GET /orders`.
  Future<void> syncOrdersFromRemote({bool silent = false}) {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return Future<void>.value();
    final inFlight = _syncOrdersInFlight;
    if (inFlight != null) return inFlight;

    final future = () async {
      _isSyncing = true;
      if (!silent) {
        _syncError = null;
      }
      _safeNotify();
      try {
        final fetched = await api.fetchOrders();
        final existingById = <String, ServiceOrderModel>{
          for (final existing in _orders) existing.id: existing,
        };
        final merged = fetched
            .map((ord) => _preserveReviewFields(ord, existingById[ord.id]))
            .toList(growable: false);
        _orders = List<ServiceOrderModel>.of(merged);
        for (final ord in merged) {
          ServiceOrderDocHelpers.upsertDocsFromOrder(
            quotations: _quotations,
            proofReviews: _proofReviews,
            order: ord,
          );
        }
        _syncError = null;
        _hasSyncedRemote = true;
      } catch (error) {
        if (!silent || !_hasSyncedRemote) {
          _syncError = error.toString();
        }
      } finally {
        _isSyncing = false;
        _syncOrdersInFlight = null;
        _safeNotify();
      }
    }();
    _syncOrdersInFlight = future;
    return future;
  }

  /// Refreshes a single `05B` order detail from `:8007` `GET /orders/{id}`.
  Future<ServiceOrderModel?> syncOrderDetailRemote(
    String orderId, {
    bool allowCachedOnError = true,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return findOrderById(orderId);
    try {
      final detail = await api.fetchOrderDetail(orderId);
      _upsertOrder(detail);
      _syncError = null;
      _safeNotify();
      return detail;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return allowCachedOnError ? findOrderById(orderId) : null;
    }
  }

  /// Refreshes tracking status & timeline from `:8007` `GET /orders/{id}/timeline`.
  Future<ServiceOrderModel?> syncOrderTimelineRemote(String orderId) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return refreshTrackingTelemetry(orderId);
    }
    try {
      final tl = await api.fetchOrderTimeline(orderId);
      final idx = _indexOfOrder(orderId);
      final updatedAtLabel = DateFormatter.formatTimeWib(DateTime.now());
      if (idx >= 0) {
        final next = _orders[idx].copyWith(
          trackingStatus: tl.trackingStatus,
          trackingActive: tl.trackingStatus != TrackingStatus.inactive,
          trackingLastUpdatedLabel: updatedAtLabel,
          timeline: tl.events,
        );
        _orders[idx] = next;
        _syncError = null;
        _safeNotify();
        return next;
      }
      final detail = await syncOrderDetailRemote(orderId);
      return detail?.copyWith(
        trackingStatus: tl.trackingStatus,
        trackingLastUpdatedLabel: updatedAtLabel,
        timeline: tl.events,
      );
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return findOrderById(orderId);
    }
  }

  Map<String, dynamic>? _findPendingObligation(
    List<Map<String, dynamic>> obligations,
  ) {
    for (final obl in obligations) {
      final state = (obl['state'] ?? obl['status'] ?? '')
          .toString()
          .trim()
          .toUpperCase();
      if (state != 'PAID' && state != 'NOT_REQUIRED') {
        return obl;
      }
    }
    return null;
  }

  String? _extractFinancePaymentId(
    Map<String, dynamic>? obl, {
    Map<String, dynamic>? switched,
  }) {
    final switchedId =
        (switched?['payment_id'] ?? switched?['finance_payment_id'])
            ?.toString();
    if (switchedId != null && switchedId.isNotEmpty) return switchedId;
    final direct =
        (obl?['active_finance_payment_id'] ?? obl?['finance_payment_id'])
            ?.toString();
    if (direct != null && direct.isNotEmpty) return direct;
    final attempts = asJasaList(obl?['attempts']);
    for (final att in attempts) {
      if (att['is_current'] == true) {
        final fid = att['finance_payment_id']?.toString();
        if (fid != null && fid.isNotEmpty) return fid;
      }
    }
    return attempts.isNotEmpty
        ? attempts.last['finance_payment_id']?.toString()
        : null;
  }

  /// Loads active payment instructions & gateway VA/QR details for [orderId].
  Future<ServicePaymentMeta?> syncPaymentDetailsRemote(
    String orderId, {
    ServicePaymentMethod? switchToMethod,
    String? switchToMethodCode,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    _syncError = null;
    try {
      final resolvedOrderId = findOrderById(orderId)?.id ?? orderId.trim();
      final obligations = await api.fetchOrderPayments(resolvedOrderId);
      final pending = _findPendingObligation(obligations);
      if (pending == null) return null;

      final oblId = pending['id']?.toString();
      final state = (pending['state'] ?? pending['status'] ?? '')
          .toString()
          .trim()
          .toUpperCase();
      final attempts = asJasaList(pending['attempts']);
      final currentAttempt = attempts.cast<Map<String, dynamic>?>().firstWhere(
        (a) => a?['is_current'] == true,
        orElse: () => attempts.isNotEmpty ? attempts.last : null,
      );
      final currentMethodStr =
          (pending['payment_method'] ?? currentAttempt?['method'])?.toString();

      final initialFinanceId = _extractFinancePaymentId(pending);
      final currentMethod = parseServicePaymentMethod(currentMethodStr);

      final existingPaymentUrl =
          (pending['payment_url'] ??
                  pending['checkout_url'] ??
                  currentAttempt?['payment_url'] ??
                  currentAttempt?['checkout_url'])
              ?.toString();
      final missingCheckoutUrl =
          existingPaymentUrl == null || existingPaymentUrl.trim().isEmpty;

      final requestedMethodCode = switchToMethodCode?.trim().toUpperCase();
      final shouldSwitchByCode =
          requestedMethodCode != null && requestedMethodCode.isNotEmpty;
      final currentMethodUpper = currentMethodStr?.trim().toUpperCase() ?? '';
      Map<String, dynamic>? switched;
      if (oblId != null &&
          oblId.isNotEmpty &&
          ((shouldSwitchByCode &&
                  (currentMethodUpper != requestedMethodCode ||
                      initialFinanceId == null ||
                      initialFinanceId.isEmpty ||
                      missingCheckoutUrl)) ||
              (!shouldSwitchByCode &&
                  switchToMethod != null &&
                  (currentMethod != switchToMethod ||
                      initialFinanceId == null ||
                      initialFinanceId.isEmpty ||
                      missingCheckoutUrl)))) {
        switched = await api.switchPaymentMethod(
          orderId: resolvedOrderId,
          obligationId: oblId,
          paymentMethod: shouldSwitchByCode
              ? requestedMethodCode
              : switchToMethod!.code,
        );
      }

      final financeId = _extractFinancePaymentId(pending, switched: switched);
      final instruction = asJasaMap(switched?['payment_instruction']);
      String? vaNumber =
          (instruction['bill_key'] ??
                  instruction['va_number'] ??
                  switched?['va_number'])
              ?.toString();
      String? billerCode =
          (instruction['biller_code'] ?? switched?['biller_code'])?.toString();
      String? qrString = (instruction['qr_string'] ?? switched?['qr_string'])
          ?.toString();
      String? qrUrl = (instruction['qr_url'] ?? switched?['qr_url'])
          ?.toString();
      String? paymentUrl =
          (switched?['payment_url'] ??
                  switched?['checkout_url'] ??
                  instruction['payment_url'] ??
                  instruction['checkout_url'] ??
                  instruction['redirect_url'])
              ?.toString();
      String? providerReference =
          (switched?['provider_reference'] ??
                  instruction['invoice_number'] ??
                  currentAttempt?['finance_invoice_ref'])
              ?.toString();
      int? baseAmountIdr = asJasaNullableInt(
        switched?['base_amount_idr'] ??
            currentAttempt?['amount_due_idr'] ??
            pending['amount_due_idr'],
      );
      int? gatewayFeeIdr = asJasaNullableInt(switched?['gateway_fee_idr']);
      int? amountIdr = asJasaNullableInt(switched?['amount_idr']);
      DateTime? expiresAt = asJasaDateTime(
        switched?['expires_at'] ??
            currentAttempt?['expires_at'] ??
            pending['payment_due_at'],
      );
      var parsedMethod = parseServicePaymentMethod(
        (switched?['method'] ?? switched?['channel_code'] ?? currentMethodStr)
            ?.toString(),
      );

      if (_financeApiService != null &&
          financeId != null &&
          financeId.isNotEmpty) {
        try {
          final dto = await _financeApiService.fetchPayment(financeId);
          vaNumber = dto.vaNumber ?? vaNumber;
          billerCode = dto.billerCode ?? billerCode;
          qrString = dto.qrString ?? qrString;
          qrUrl = dto.qrUrl ?? qrUrl;
          paymentUrl = dto.paymentUrl ?? paymentUrl;
          providerReference = dto.providerReference ?? providerReference;
          baseAmountIdr = dto.baseAmountIdr > 0
              ? dto.baseAmountIdr
              : baseAmountIdr;
          gatewayFeeIdr = dto.gatewayFeeIdr;
          amountIdr = dto.amountIdr > 0 ? dto.amountIdr : amountIdr;
          expiresAt = dto.expiresAt ?? expiresAt;
          parsedMethod =
              parseServicePaymentMethod(dto.channelCode) ??
              parseServicePaymentMethod(dto.method) ??
              parsedMethod;
        } catch (_) {
          // Best-effort instruction enrichment.
        }
      }

      final meta = (
        obligationId: oblId,
        financePaymentId: financeId,
        vaNumber: vaNumber,
        billerCode: billerCode,
        qrString: qrString,
        qrUrl: qrUrl,
        paymentUrl: paymentUrl,
        providerReference: providerReference,
        baseAmountIdr: baseAmountIdr,
        gatewayFeeIdr: gatewayFeeIdr,
        amountIdr: amountIdr,
        expiresAt: expiresAt,
        method: switchToMethod ?? parsedMethod,
        isOverdue: state == 'OVERDUE' || state == 'EXPIRED',
      );
      _paymentMetaByOrder[resolvedOrderId] = meta;
      _syncError = null;
      _safeNotify();
      return meta;
    } catch (error) {
      _syncError = ApiException.formatUserMessage(error);
      _safeNotify();
      return null;
    }
  }

  /// Requests a replacement execution payment invoice via `:8007` `POST /orders/{id}/payments/retry`.
  Future<ServiceOrderModel?> retryPaymentRemote(String orderId) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    _syncError = null;
    try {
      final resolvedOrderId = findOrderById(orderId)?.id ?? orderId.trim();
      await api.retryPayment(resolvedOrderId);
      await syncPaymentDetailsRemote(resolvedOrderId);
      return await syncOrderDetailRemote(resolvedOrderId);
    } catch (error) {
      _syncError = ApiException.formatUserMessage(error);
      _safeNotify();
      return null;
    }
  }

  /// Syncs payment status for an order via `:8007 /payments` & `:8006 /sync-status`.
  Future<ServiceOrderModel?> syncOrderPaymentRemote(
    String orderId, {
    ServicePaymentMethod? method,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return method == null
          ? findOrderById(orderId)
          : payOrder(orderId, method: method);
    }
    _syncError = null;
    try {
      final resolvedOrderId = findOrderById(orderId)?.id ?? orderId.trim();
      final meta = await syncPaymentDetailsRemote(
        resolvedOrderId,
        switchToMethod: method,
      );
      final financeId = meta?.financePaymentId;
      if (_financeApiService != null &&
          financeId != null &&
          financeId.isNotEmpty) {
        final dto = await _financeApiService.syncPaymentStatus(financeId);
        _paymentMetaByOrder[resolvedOrderId] = (
          obligationId: meta?.obligationId,
          financePaymentId: financeId,
          vaNumber: dto.vaNumber ?? meta?.vaNumber,
          billerCode: dto.billerCode ?? meta?.billerCode,
          qrString: dto.qrString ?? meta?.qrString,
          qrUrl: dto.qrUrl ?? meta?.qrUrl,
          paymentUrl: dto.paymentUrl ?? meta?.paymentUrl,
          providerReference: dto.providerReference ?? meta?.providerReference,
          baseAmountIdr: dto.baseAmountIdr > 0
              ? dto.baseAmountIdr
              : meta?.baseAmountIdr,
          gatewayFeeIdr: dto.gatewayFeeIdr,
          amountIdr: dto.amountIdr > 0 ? dto.amountIdr : meta?.amountIdr,
          expiresAt: dto.expiresAt ?? meta?.expiresAt,
          method: method ?? meta?.method,
          isOverdue: meta?.isOverdue ?? false,
        );
      }
      return await syncOrderDetailRemote(resolvedOrderId);
    } catch (error) {
      _syncError = ApiException.formatUserMessage(error);
      _safeNotify();
      return null;
    }
  }

  /// Uploads a customer complaint photo/video via `:8007/media`.
  Future<String?> uploadCustomerMediaRemote({
    List<int>? fileBytes,
    String? filePath,
    required String fileName,
    String purpose = 'COMPLAINT',
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final url = await api.uploadCustomerMedia(
        fileBytes: fileBytes,
        filePath: filePath,
        fileName: fileName,
        purpose: purpose,
      );
      if (url.trim().isEmpty) {
        _syncError = 'Server tidak mengembalikan URL media yang valid.';
        _safeNotify();
        return null;
      }
      _syncError = null;
      return url.trim();
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Creates a new `05B` booking via `:8007` `POST /orders`.
  Future<ServiceOrderModel?> createBookingRemote({
    required String serviceOfferingId,
    required String addressId,
    required DateTime scheduledStartAt,
    DateTime? scheduledEndAt,
    required String complaintText,
    Map<String, dynamic>? symptomsJson,
    List<String>? customerMediaRefs,
    ServicePaymentMethod? paymentMethod,
    String? paymentMethodOverride,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final created = await api.createBooking(
        serviceOfferingId: serviceOfferingId,
        addressId: addressId,
        scheduledStartAt: scheduledStartAt,
        scheduledEndAt: scheduledEndAt,
        complaintText: complaintText,
        symptomsJson: symptomsJson,
        customerMediaRefs: customerMediaRefs,
        paymentMethod: paymentMethodOverride ?? paymentMethod?.code,
      );
      _upsertOrder(created);
      _syncError = null;
      _safeNotify();
      return created;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Submits diagnosis/quotation consent (`APPROVED` or `REJECTED`) to `:8007`.
  Future<ServiceOrderModel?> submitConsentRemote({
    required String orderId,
    required String decision,
    String? notes,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      await api.submitConsent(
        orderId: orderId,
        decision: decision,
        notes: notes,
      );
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Customer accepts or rejects pending reschedule proposal via `:8007`.
  Future<ServiceOrderModel?> respondRescheduleRemote({
    required String orderId,
    required String decision,
    String? notes,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      await api.respondReschedule(
        orderId: orderId,
        decision: decision,
        notes: notes,
      );
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Customer updates sparepart source directly on backend (decision A5).
  Future<ServiceOrderModel?> updateDiagnosisPartSourceRemote({
    required String orderId,
    required String partId,
    required String source,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      await api.updateDiagnosisPartSource(
        orderId: orderId,
        partId: partId,
        source: source,
      );
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Customer requests diagnosis revision directly back to technician (decision A4).
  Future<ServiceOrderModel?> requestDiagnosisRevisionRemote({
    required String orderId,
    required String notes,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      await api.requestDiagnosisRevision(orderId: orderId, notes: notes);
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Customer requests execution proof revision directly back to technician (decision A4).
  Future<ServiceOrderModel?> requestProofRevisionRemote({
    required String orderId,
    required String notes,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      await api.requestProofRevision(orderId: orderId, notes: notes);
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Completes work and releases payment funds via `:8007` `POST /orders/{id}/complete`.
  Future<ServiceOrderModel?> completeOrderRemote(String orderId) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return confirmCompletion(orderId);
    try {
      await api.completeOrder(orderId);
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Cancels an active service order via `:8007` `POST /orders/{id}/cancel`.
  Future<ServiceOrderModel?> cancelOrderRemote(
    String orderId, {
    required String reason,
    String reasonCode = 'CUSTOMER_REQUESTED',
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return cancelOrder(orderId, reason: reason);
    }
    try {
      await api.cancelOrder(
        orderId,
        reasonCode: reasonCode,
        reasonText: reason,
      );
      return await syncOrderDetailRemote(orderId);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Raises a post-visit issue/rework request via `:8007` `POST /orders/{id}/issues`.
  Future<bool> raiseIssueRemote({
    required String orderId,
    required String issueKind,
    required String description,
    List<String>? evidenceRefs,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return false;
    try {
      await api.raiseIssue(
        orderId: orderId,
        issueKind: issueKind,
        description: description,
        evidenceRefs: evidenceRefs,
      );
      await syncOrderDetailRemote(orderId);
      return true;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return false;
    }
  }
}
