import '../models/spay_models.dart';

/// Synchronized payment status projection returned by Finance (`:8006`).
class FinancePaymentStatusDto {
  const FinancePaymentStatusDto({
    required this.paymentId,
    required this.status,
    required this.method,
    required this.channelCode,
    required this.amountIdr,
    required this.baseAmountIdr,
    required this.gatewayFeeIdr,
    required this.synced,
    this.syncMessage,
    this.qrString,
    this.qrUrl,
    this.vaNumber,
    this.billerCode,
    this.paymentUrl,
    this.providerReference,
    this.providerTransactionId,
    this.provider,
    this.gatewayEnv,
    this.feeBearer,
    this.netSettlementIdr,
    this.expiresAt,
    this.paidAt,
  });

  final String paymentId;
  final String status;
  final String method;
  final String channelCode;
  final int amountIdr;
  final int baseAmountIdr;
  final int gatewayFeeIdr;
  final bool synced;
  final String? syncMessage;
  final String? qrString;
  final String? qrUrl;
  final String? vaNumber;
  final String? billerCode;
  final String? paymentUrl;
  final String? providerReference;
  final String? providerTransactionId;
  final String? provider;
  final String? gatewayEnv;
  final String? feeBearer;
  final int? netSettlementIdr;
  final DateTime? expiresAt;
  final DateTime? paidAt;
}

/// Customer S-Pay refund-only wallet summary (`GET /spay/me`).
class SPayAccountSummaryDto {
  const SPayAccountSummaryDto({
    required this.accountId,
    required this.availableIdr,
    required this.withdrawalLockedIdr,
    required this.canWithdraw,
    required this.sourceLabel,
    required this.isWalletPaymentEnabled,
  });

  final String accountId;
  final int availableIdr;
  final int withdrawalLockedIdr;
  final bool canWithdraw;
  final String sourceLabel;
  final bool isWalletPaymentEnabled;
}

Map<String, dynamic> asFinanceMap(dynamic raw) {
  if (raw is Map<String, dynamic>) return raw;
  if (raw is Map) return Map<String, dynamic>.from(raw);
  return const <String, dynamic>{};
}

List<Map<String, dynamic>> asFinanceList(dynamic raw) {
  if (raw is! List) return const <Map<String, dynamic>>[];
  return raw
      .whereType<Map>()
      .map((item) => Map<String, dynamic>.from(item))
      .toList(growable: false);
}

int asFinanceInt(dynamic raw, [int fallback = 0]) {
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim()) ?? fallback;
  return fallback;
}

int? asFinanceNullableInt(dynamic raw) {
  if (raw == null) return null;
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim());
  return null;
}

int? _firstFinanceInt(List<dynamic> candidates) {
  for (final candidate in candidates) {
    final parsed = asFinanceNullableInt(candidate);
    if (parsed != null) return parsed;
  }
  return null;
}

DateTime? asFinanceDateTime(dynamic raw) {
  if (raw is DateTime) return raw;
  if (raw is String && raw.trim().isNotEmpty) {
    return DateTime.tryParse(raw.trim());
  }
  return null;
}

String formatFinanceDateLabel(dynamic rawLabel, dynamic rawIso) {
  final label = rawLabel?.toString().trim() ?? '';
  if (label.isNotEmpty) return label;
  final dt = asFinanceDateTime(rawIso);
  if (dt == null) return '-';
  final local = dt.toLocal();
  final d = local.day.toString().padLeft(2, '0');
  final m = local.month.toString().padLeft(2, '0');
  final h = local.hour.toString().padLeft(2, '0');
  final min = local.minute.toString().padLeft(2, '0');
  return '$d/$m/${local.year} $h:$min';
}

SupportedBank parseSupportedBank(String? code) {
  switch ((code ?? '').trim().toUpperCase()) {
    case 'MANDIRI':
      return SupportedBank.mandiri;
    case 'BRI':
      return SupportedBank.bri;
    case 'BNI':
      return SupportedBank.bni;
    case 'CIMB':
      return SupportedBank.cimb;
    case 'BSI':
      return SupportedBank.bsi;
    case 'PERMATA':
      return SupportedBank.permata;
    case 'BCA':
    default:
      return SupportedBank.bca;
  }
}

BankVerificationStatus parseBankVerificationStatus(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'VERIFIED':
      return BankVerificationStatus.verified;
    case 'REJECTED':
      return BankVerificationStatus.rejected;
    case 'PENDING':
    case 'PENDING_VERIFICATION':
    default:
      return BankVerificationStatus.pendingVerification;
  }
}

SPayMovementType parseSPayMovementType(String? raw, {String? direction}) {
  final dir = (direction ?? '').trim().toUpperCase();
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'DEBIT_WITHDRAWAL':
    case 'WITHDRAWAL':
    case 'WITHDRAWAL_LOCK':
    case 'WITHDRAWAL_SUCCEEDED':
    case 'REFUND_MERCHANT_DEBIT':
      return SPayMovementType.debitWithdrawal;
    case 'CREDIT_REFUND':
    case 'REFUND_CREDIT':
    case 'WITHDRAWAL_UNLOCK':
    case 'MERCHANT_RELEASE':
      return SPayMovementType.creditRefund;
    default:
      if (dir == 'DEBIT' || dir == 'LOCK') {
        return SPayMovementType.debitWithdrawal;
      }
      return SPayMovementType.creditRefund;
  }
}

SPayRefundSource parseSPayRefundSource(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'AFTER_SALES_07':
    case 'WARRANTY_CLAIM':
      return SPayRefundSource.afterSales07;
    case 'ORDER_CANCELLATION':
    default:
      return SPayRefundSource.orderCancellation;
  }
}

SPayRefundStatus parseSPayRefundStatus(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'PROCESSING':
      return SPayRefundStatus.processing;
    case 'SUCCEEDED':
    case 'COMPLETED':
      return SPayRefundStatus.succeeded;
    case 'FAILED':
      return SPayRefundStatus.failed;
    case 'REVERSED':
      return SPayRefundStatus.reversed;
    case 'PENDING':
    default:
      return SPayRefundStatus.pending;
  }
}

WithdrawalStatus parseWithdrawalStatus(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'APPROVED':
      return WithdrawalStatus.approved;
    case 'PROCESSING':
      return WithdrawalStatus.processing;
    case 'SUCCEEDED':
    case 'COMPLETED':
    case 'PAID':
      return WithdrawalStatus.succeeded;
    case 'FAILED':
      return WithdrawalStatus.failed;
    case 'REJECTED':
      return WithdrawalStatus.rejected;
    case 'REQUESTED':
    case 'PENDING':
    default:
      return WithdrawalStatus.requested;
  }
}

FinancePaymentStatusDto mapFinancePaymentStatus(Map<String, dynamic> raw) {
  final instruction = asFinanceMap(raw['payment_instruction']);
  final resolvedPaymentUrl = (raw['payment_url'] ??
          raw['checkout_url'] ??
          instruction['payment_url'] ??
          instruction['checkout_url'] ??
          instruction['redirect_url'])
      ?.toString();
  return FinancePaymentStatusDto(
    paymentId: (raw['payment_id'] ?? raw['id'] ?? '').toString(),
    status: (raw['status'] ?? 'PENDING').toString().toUpperCase(),
    method: (raw['method'] ?? 'QRIS').toString().toUpperCase(),
    channelCode: (raw['channel_code'] ?? raw['method'] ?? 'QRIS')
        .toString()
        .toUpperCase(),
    amountIdr: asFinanceInt(raw['amount_idr']),
    baseAmountIdr: asFinanceInt(raw['base_amount_idr']),
    gatewayFeeIdr: asFinanceInt(raw['gateway_fee_idr']),
    synced: (raw['synced'] as bool?) ?? false,
    syncMessage: raw['sync_message']?.toString(),
    qrString: (instruction['qr_string'] ?? raw['qr_string'])?.toString(),
    qrUrl: (instruction['qr_url'] ?? raw['qr_url'])?.toString(),
    vaNumber:
        (instruction['bill_key'] ??
                instruction['va_number'] ??
                raw['va_number'])
            ?.toString(),
    billerCode: (instruction['biller_code'] ?? raw['biller_code'])?.toString(),
    paymentUrl: resolvedPaymentUrl,
    providerReference:
        (raw['provider_reference'] ?? instruction['invoice_number'] ?? instruction['reference_id'])?.toString(),
    providerTransactionId:
        (raw['provider_transaction_id'] ?? instruction['transaction_id'])?.toString(),
    provider: (raw['provider'] ?? instruction['gateway'])?.toString(),
    gatewayEnv: (raw['gateway_env'] ?? instruction['environment'])?.toString(),
    feeBearer: (raw['fee_bearer'] ?? instruction['fee_bearer'])?.toString(),
    netSettlementIdr: asFinanceNullableInt(raw['net_settlement_idr'] ?? instruction['net_amount_idr']),
    expiresAt: asFinanceDateTime(raw['expires_at'] ?? raw['expired_at']),
    paidAt: asFinanceDateTime(raw['paid_at']),
  );
}

SPayAccountSummaryDto mapSPayAccountSummary(Map<String, dynamic> raw) {
  return SPayAccountSummaryDto(
    accountId: (raw['account_id'] ?? raw['id'] ?? '').toString(),
    availableIdr: asFinanceInt(raw['available_idr']),
    withdrawalLockedIdr: asFinanceInt(raw['withdrawal_locked_idr']),
    canWithdraw: (raw['can_withdraw'] as bool?) ?? true,
    sourceLabel: (raw['source_label'] ?? 'REFUND_ONLY').toString(),
    isWalletPaymentEnabled: (raw['is_wallet_payment_enabled'] as bool?) ?? false,
  );
}

SPayMovementItem mapSPayMovement(Map<String, dynamic> raw) {
  final rawType = (raw['movement_type'] ?? '').toString().trim().toUpperCase();
  final rawDirection = raw['direction']?.toString().trim().toUpperCase();
  final defaultTitle = switch (rawType) {
    'REFUND_CREDIT' || 'CREDIT_REFUND' => 'Pengembalian dana masuk S-Pay',
    'WITHDRAWAL_LOCK' => 'Dana ditahan untuk penarikan',
    'WITHDRAWAL_SUCCEEDED' => 'Penarikan dana berhasil',
    'WITHDRAWAL_UNLOCK' => 'Dana penarikan dikembalikan',
    'MERCHANT_RELEASE' => 'Pelepasan dana penjualan',
    'REFUND_MERCHANT_DEBIT' => 'Penyesuaian pengembalian dana',
    _ => 'Mutasi S-Pay',
  };
  final parsedAmount = _firstFinanceInt([raw['amount_idr'], raw['amount']]);
  final parsedBalanceAfter = _firstFinanceInt([
    raw['available_after_idr'],
    raw['balance_after_idr'],
    raw['balance_after'],
  ]);
  final sourceId = raw['source_id']?.toString().trim();
  final sourceType = raw['source_type']?.toString().trim();
  return SPayMovementItem(
    id: (raw['id'] ?? '').toString(),
    type: parseSPayMovementType(rawType, direction: rawDirection),
    amount: parsedAmount ?? 0,
    isAmountMissing: parsedAmount == null,
    balanceAfter: parsedBalanceAfter ?? 0,
    isBalanceAfterMissing: parsedBalanceAfter == null,
    title: (raw['title'] ?? raw['description'] ?? defaultTitle).toString(),
    referenceCode: (raw['reference_code'] ??
            raw['reference_number'] ??
            ((sourceId != null && sourceId.isNotEmpty) ? sourceId : null) ??
            raw['id'] ??
            '-')
        .toString(),
    createdAtLabel: formatFinanceDateLabel(raw['created_at_label'], raw['created_at']),
    sourceType: (sourceType != null && sourceType.isNotEmpty) ? sourceType : null,
    sourceId: (sourceId != null && sourceId.isNotEmpty) ? sourceId : null,
    direction: (rawDirection != null && rawDirection.isNotEmpty) ? rawDirection : null,
    rawMovementType: rawType.isNotEmpty ? rawType : null,
  );
}

SPayRefundItem mapSPayRefund(Map<String, dynamic> raw) {
  final creditedRaw = asFinanceNullableInt(raw['credited_amount_idr']);
  final grossRaw = _firstFinanceInt([
    raw['gross_refund_amount_idr'],
    raw['requested_amount_idr'],
  ]);
  final netRaw = _firstFinanceInt([
    raw['customer_net_refund_idr'],
    if (creditedRaw != null && creditedRaw > 0) creditedRaw,
    grossRaw,
    raw['refund_amount_idr'],
    raw['amount_idr'],
    raw['amount'],
  ]);
  final sourceKind = raw['source_kind']?.toString().trim();
  final rawSource = (raw['decision_source'] ?? raw['source'] ?? raw['refund_reason_scope'])
      ?.toString();
  final orderId = (raw['merchant_order_id'] ?? raw['order_id'])?.toString().trim();
  final caseId = raw['case_id']?.toString().trim();
  final claimId = (raw['warranty_claim_id'] ?? caseId)?.toString().trim();
  final defaultTitle = (sourceKind ?? '').toUpperCase() == 'JASA_05B'
      ? 'Pengembalian dana pesanan jasa'
      : 'Pengembalian dana pesanan';
  return SPayRefundItem(
    id: (raw['id'] ?? '').toString(),
    referenceNumber: (raw['reference_number'] ??
            raw['source_event_id'] ??
            raw['id'] ??
            '-')
        .toString(),
    source: parseSPayRefundSource(rawSource),
    status: parseSPayRefundStatus(raw['status']?.toString()),
    amount: netRaw ?? 0,
    isAmountMissing: netRaw == null,
    grossAmountIdr: grossRaw,
    creditedAmountIdr: creditedRaw,
    sourceKind: (sourceKind != null && sourceKind.isNotEmpty) ? sourceKind : null,
    paymentId: raw['payment_id']?.toString(),
    title: (raw['title'] ?? defaultTitle).toString(),
    orderId: (orderId != null && orderId.isNotEmpty) ? orderId : null,
    warrantyClaimId: (claimId != null && claimId.isNotEmpty) ? claimId : null,
    caseId: (caseId != null && caseId.isNotEmpty) ? caseId : null,
    productSubtotalIdr: asFinanceNullableInt(raw['product_subtotal_idr']),
    shippingCustomerIdr: asFinanceNullableInt(raw['shipping_customer_idr']),
    appFeeAllocatedIdr: asFinanceNullableInt(raw['app_fee_allocated_idr']),
    createdAtLabel: formatFinanceDateLabel(raw['created_at_label'], raw['created_at']),
    fundedAtLabel: raw['funded_at_label']?.toString() ??
        (raw['funded_at'] != null ? formatFinanceDateLabel(null, raw['funded_at']) : null),
    creditedAtLabel: raw['credited_at_label']?.toString() ??
        (raw['credited_at'] != null ? formatFinanceDateLabel(null, raw['credited_at']) : null),
  );
}

BankDestinationModel mapBankDestination(Map<String, dynamic> raw) {
  final last4 = (raw['account_last4'] ?? '').toString().trim();
  final rawAccount = (raw['account_number'] ?? '').toString().trim();
  final resolvedAccount = rawAccount.isNotEmpty
      ? rawAccount
      : (last4.isNotEmpty ? '000000$last4' : '0000');

  return BankDestinationModel(
    id: (raw['id'] ?? '').toString(),
    bank: parseSupportedBank(raw['bank_code']?.toString()),
    accountNumber: resolvedAccount,
    accountHolderName:
        (raw['account_holder_name'] ??
                raw['account_holder_name_masked'] ??
                'Pemilik Rekening')
            .toString(),
    verificationStatus: parseBankVerificationStatus(
      raw['verification_status']?.toString(),
    ),
  );
}

WithdrawalRequestModel mapWithdrawalRequest(
  Map<String, dynamic> raw, {
  String fallbackBankDestinationId = '',
  String fallbackBankLabel = 'Bank',
  String fallbackMaskedAccount = '••••',
  String fallbackAccountHolderName = '-',
}) {
  final id = (raw['withdrawal_id'] ?? raw['id'] ?? '').toString();
  final bank = asFinanceMap(raw['bank_destination']);
  final last4 = (bank['account_last4'] ?? '').toString();
  final masked = raw['masked_account_number']?.toString() ??
      (last4.isNotEmpty ? '•••• $last4' : fallbackMaskedAccount);

  return WithdrawalRequestModel(
    id: id,
    referenceNumber: (raw['reference_number'] ?? id).toString(),
    bankDestinationId: (raw['bank_destination_id'] ?? bank['id'] ?? fallbackBankDestinationId)
        .toString(),
    bankLabel: (raw['bank_label'] ?? bank['bank_code'] ?? fallbackBankLabel)
        .toString(),
    maskedAccountNumber: masked,
    accountHolderName:
        (raw['account_holder_name'] ??
                bank['account_holder_name_masked'] ??
                fallbackAccountHolderName)
            .toString(),
    grossAmount: asFinanceInt(raw['requested_amount_idr'] ?? raw['gross_amount']),
    transferFee: asFinanceInt(raw['transfer_fee_idr'] ?? raw['transfer_fee']),
    netAmount: asFinanceInt(raw['net_to_bank_idr'] ?? raw['net_amount']),
    status: parseWithdrawalStatus(raw['status']?.toString()),
    createdAtLabel: formatFinanceDateLabel(raw['created_at_label'], raw['created_at']),
  );
}
