import 'dart:convert';

import '../../../core/network/api_config.dart';
import '../../../core/state/cart_controller.dart';
import '../models/product_order_enums.dart';
import '../models/product_order_models.dart';
import '../../service_orders/models/product_order_summary_model.dart';

/// Active CE customer platform fee policy returned by Finance `:8006` and
/// embedded in `POST /api/v1/order-barang/checkout-quotes`.
class CustomerFeePolicyDto {
  const CustomerFeePolicyDto({
    required this.hasActivePolicy,
    required this.policyName,
    this.policySlug,
    this.versionNo,
    this.policyCode,
    this.feeType = 'FIXED',
    this.fixedAmountIdr,
    this.percentageRate,
    this.displayLabel,
    this.description,
  });

  final bool hasActivePolicy;
  final String policyName;
  final String? policySlug;
  final int? versionNo;
  final String? policyCode;
  final String feeType;
  final int? fixedAmountIdr;
  final double? percentageRate;
  final String? displayLabel;
  final String? description;

  /// Computes the fee amount in IDR for the given [itemsSubtotal].
  int computeFeeIdr(int itemsSubtotal) {
    if (feeType.toUpperCase() == 'PERCENTAGE') {
      final rate = percentageRate ?? 0;
      return ((itemsSubtotal * rate) / 100).round();
    }
    return fixedAmountIdr ?? 0;
  }

  /// Human-readable subtitle explaining the policy rule, matching web checkout.
  String get ruleSubtitle {
    if (description != null && description!.trim().isNotEmpty) {
      return description!.trim();
    }
    if (versionNo != null && versionNo! > 0) {
      return 'Aturan Kebijakan Platform (v$versionNo)';
    }
    return 'Ketentuan Tarif Platform';
  }
}

/// Quote response returned by `POST /api/v1/order-barang/checkout-quotes`.
class CheckoutQuoteDto {
  const CheckoutQuoteDto({
    required this.itemsSubtotalIdr,
    required this.shippingFeeIdr,
    required this.customerServiceFeeIdr,
    required this.customerTaxIdr,
    required this.totalAmountIdr,
    this.merchantQuotes = const <Map<String, dynamic>>[],
    this.customerFeePolicy,
    this.financeQuoteStatus,
  });

  final int itemsSubtotalIdr;
  final int shippingFeeIdr;
  final int customerServiceFeeIdr;
  final int customerTaxIdr;
  final int totalAmountIdr;
  final List<Map<String, dynamic>> merchantQuotes;
  final CustomerFeePolicyDto? customerFeePolicy;
  final String? financeQuoteStatus;

  /// Looks up the server quote breakdown for [merchantOrgId].
  Map<String, dynamic>? findMerchantQuote(String merchantOrgId) {
    for (final q in merchantQuotes) {
      final id = (q['merchant_org_id'] ?? q['merchant_id'] ?? '').toString();
      if (id == merchantOrgId) return q;
    }
    return null;
  }
}

CustomerFeePolicyDto? mapCustomerFeePolicy(Map<String, dynamic> raw) {
  if (raw.isEmpty) return null;
  final name = (raw['policy_name'] ?? raw['display_label'] ?? '').toString().trim();
  if (name.isEmpty && raw['has_active_policy'] != true) return null;
  return CustomerFeePolicyDto(
    hasActivePolicy: (raw['has_active_policy'] as bool?) ?? true,
    policyName: name.isEmpty ? 'Biaya Layanan Platform' : name,
    policySlug: raw['policy_slug']?.toString(),
    versionNo: raw['version_no'] == null ? null : asInt(raw['version_no']),
    policyCode: raw['policy_code']?.toString(),
    feeType: (raw['fee_type'] ?? 'FIXED').toString().toUpperCase(),
    fixedAmountIdr: raw['fixed_amount_idr'] == null
        ? null
        : asInt(raw['fixed_amount_idr']),
    percentageRate: raw['percentage_rate'] == null
        ? null
        : asDouble(raw['percentage_rate']),
    displayLabel: raw['display_label']?.toString(),
    description: raw['description']?.toString(),
  );
}

Map<String, dynamic> asJsonMap(dynamic raw) {
  if (raw is Map<String, dynamic>) {
    return raw;
  }
  if (raw is Map) {
    return Map<String, dynamic>.from(raw);
  }
  return const <String, dynamic>{};
}

List<Map<String, dynamic>> asJsonMapList(dynamic raw) {
  if (raw is! List) {
    return const <Map<String, dynamic>>[];
  }
  return raw
      .whereType<Map>()
      .map((item) => Map<String, dynamic>.from(item))
      .toList(growable: false);
}

int asInt(dynamic raw, [int fallback = 0]) {
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim()) ?? fallback;
  return fallback;
}

double asDouble(dynamic raw, [double fallback = 0]) {
  if (raw is double) return raw;
  if (raw is num) return raw.toDouble();
  if (raw is String) return double.tryParse(raw.trim()) ?? fallback;
  return fallback;
}

DateTime? asDateTime(dynamic raw) {
  if (raw is DateTime) return raw;
  if (raw is String && raw.trim().isNotEmpty) {
    return DateTime.tryParse(raw.trim());
  }
  return null;
}

String formatReadableTimestamp(DateTime? dt) {
  if (dt == null) return '';
  final local = dt.toLocal();
  final d = local.day.toString().padLeft(2, '0');
  final m = local.month.toString().padLeft(2, '0');
  final h = local.hour.toString().padLeft(2, '0');
  final min = local.minute.toString().padLeft(2, '0');
  return '$d/$m/${local.year} $h:$min';
}

CanonicalOrderStatus parseCanonicalOrderStatus(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'CREATED':
      return CanonicalOrderStatus.created;
    case 'PAYMENT_PENDING':
      return CanonicalOrderStatus.paymentPending;
    case 'CONFIRMED':
      return CanonicalOrderStatus.confirmed;
    case 'PROCESSING':
      return CanonicalOrderStatus.processing;
    case 'PACKED':
      return CanonicalOrderStatus.packed;
    case 'DELIVERING':
      return CanonicalOrderStatus.delivering;
    case 'DELIVERED':
      return CanonicalOrderStatus.delivered;
    case 'COMPLETED':
      return CanonicalOrderStatus.completed;
    case 'CANCELLED':
      return CanonicalOrderStatus.cancelled;
    default:
      return CanonicalOrderStatus.paymentPending;
  }
}

CheckoutPaymentStatus parseCheckoutPaymentStatus(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'PAID':
    case 'SUCCEEDED':
      return CheckoutPaymentStatus.paid;
    case 'EXPIRED':
      return CheckoutPaymentStatus.expired;
    case 'CANCELLED':
      return CheckoutPaymentStatus.cancelled;
    case 'FAILED':
      return CheckoutPaymentStatus.failed;
    case 'PENDING':
    default:
      return CheckoutPaymentStatus.pending;
  }
}

ProductPaymentChannel parseProductPaymentChannel(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'VA_BCA':
    case 'BCA_VA':
      return ProductPaymentChannel.vaBca;
    case 'VA_MANDIRI':
    case 'MANDIRI_VA':
      return ProductPaymentChannel.vaMandiri;
    case 'VA_BRI':
    case 'BRI_VA':
      return ProductPaymentChannel.vaBri;
    case 'VA_BNI':
    case 'BNI_VA':
      return ProductPaymentChannel.vaBni;
    case 'VA_PERMATA':
    case 'PERMATA_VA':
      return ProductPaymentChannel.vaPermata;
    case 'QRIS':
    default:
      return ProductPaymentChannel.qris;
  }
}

DeliveryCourierOption parseDeliveryCourier(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'GOSEND':
    case 'GO_SEND':
    case 'THIRD_PARTY':
      return DeliveryCourierOption.gosend;
    case 'MERCHANT_DELIVERY':
    case 'KURIR_TOKO':
    case 'MERCHANT':
    default:
      return DeliveryCourierOption.merchantDelivery;
  }
}

String? _firstNonEmptyString(Iterable<dynamic> candidates) {
  for (final raw in candidates) {
    if (raw == null) continue;
    final text = raw.toString().trim();
    if (text.isNotEmpty && text.toLowerCase() != 'null') {
      return text;
    }
  }
  return null;
}

String? _resolveProductImageUrl(dynamic rawImg) {
  final clean = _firstNonEmptyString([rawImg]);
  if (clean == null || clean == '/brand/logo.png') return null;
  if (clean.toLowerCase().startsWith('data:image/')) return clean;
  return ApiConfig.resolveMediaUrl(
    clean,
    baseUrl: ApiConfig.productBaseUrl,
  );
}

String _formatDeliveryEventTitle(Map<String, dynamic> event) {
  final explicit = _firstNonEmptyString([event['title']]);
  if (explicit != null) return explicit;
  final eventType = _firstNonEmptyString([
    event['event_type'],
    event['status'],
  ]);
  if (eventType == null) return 'Pembaruan Pengiriman';
  switch (eventType.toUpperCase()) {
    case 'PACKAGE_PICKED_UP':
    case 'DISPATCHED':
      return 'Paket Diserahkan ke Kurir';
    case 'DELIVERED_TO_RECIPIENT':
    case 'DELIVERED':
      return 'Paket Telah Diterima';
    case 'DELIVERY_RETRY_INITIATED':
    case 'RETRY_INITIATED':
      return 'Pengiriman Ulang Dijadwalkan';
    case 'DELIVERY_FAILED':
    case 'FAILED':
      return 'Kendala Pengiriman Tercatat';
    case 'READY_FOR_DELIVERY':
      return 'Siap Diserahkan ke Kurir';
    default:
      final words = eventType
          .toLowerCase()
          .split('_')
          .where((w) => w.isNotEmpty)
          .map((w) => '${w[0].toUpperCase()}${w.substring(1)}')
          .join(' ');
      return words.isEmpty ? 'Pembaruan Pengiriman' : words;
  }
}

bool _looksLikeMediaSource(String value) {
  final trimmed = value.trim();
  if (trimmed.isEmpty) return false;
  final lower = trimmed.toLowerCase();
  return lower.startsWith('data:image/') ||
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      trimmed.startsWith('/');
}

({String? proofType, String? notes, String? photoUrl}) _parsePodReference(
  Map<String, dynamic> delivery,
  Map<String, dynamic> raw,
) {
  String? proofType = _firstNonEmptyString([
    delivery['proof_type'],
    delivery['proofType'],
  ]);
  String? notes = _firstNonEmptyString([
    delivery['delivered_notes'],
    delivery['deliveredNotes'],
    delivery['delivery_notes'],
    delivery['notes'],
    raw['delivery_notes'],
  ]);
  String? photoUrl = _firstNonEmptyString([
    delivery['proof_photo_url'],
    delivery['proofPhotoUrl'],
    delivery['photo_url'],
    delivery['image_url'],
    raw['proof_photo_url'],
  ]);

  final rawProof = _firstNonEmptyString([
    delivery['proof_reference'],
    raw['proof_reference'],
  ]);
  if (rawProof != null) {
    if (rawProof.startsWith('{') && rawProof.endsWith('}')) {
      try {
        final decoded = jsonDecode(rawProof);
        if (decoded is Map) {
          proofType =
              _firstNonEmptyString([
                decoded['proof_type'],
                decoded['proofType'],
              ]) ??
              proofType;
          notes =
              _firstNonEmptyString([
                decoded['notes'],
                decoded['deliveredNotes'],
                decoded['delivered_notes'],
              ]) ??
              notes;
          photoUrl =
              _firstNonEmptyString([
                decoded['photo_url'],
                decoded['proofPhotoUrl'],
                decoded['proof_photo_url'],
                decoded['image_url'],
                decoded['imageUrl'],
              ]) ??
              photoUrl;
        }
      } catch (_) {
        // Ignore malformed JSON rather than showing raw JSON to users.
      }
    } else if (_looksLikeMediaSource(rawProof)) {
      photoUrl ??= rawProof;
    } else if (rawProof.contains(': ')) {
      final sepIdx = rawProof.indexOf(': ');
      proofType ??= rawProof.substring(0, sepIdx).trim();
      final rest = rawProof.substring(sepIdx + 2).trim();
      if (rest.isNotEmpty) {
        if (_looksLikeMediaSource(rest)) {
          photoUrl ??= rest;
        } else {
          notes ??= rest;
        }
      }
    } else {
      notes ??= rawProof;
    }
  }

  return (proofType: proofType, notes: notes, photoUrl: photoUrl);
}

({CartLineItem item, String backendItemId}) mapSingleCartItem(
  Map<String, dynamic> raw, {
  String fallbackMerchantId = '',
  String fallbackMerchantName = 'Toko Mitra SERVIO',
}) {
  final merchantId = (raw['merchant_org_id'] ?? raw['merchant_id'] ?? fallbackMerchantId)
      .toString();
  final merchantName =
      (raw['merchant_name'] ?? fallbackMerchantName).toString().trim();
  final stock = asInt(raw['stock_qty'] ?? raw['stock'], 99);
  final rawImageUrl =
      (raw['image_url'] ?? raw['product_image_url'] ?? raw['thumbnail'])
          ?.toString();
  final resolvedImageUrl = ApiConfig.resolveMediaUrl(
    rawImageUrl,
    baseUrl: ApiConfig.productBaseUrl,
  );
  final item = CartLineItem(
    productId: (raw['product_id'] ?? '').toString(),
    variantId: (raw['variant_id'] ?? raw['product_variant_id'] ?? 'default')
        .toString(),
    title: (raw['product_title'] ?? raw['name'] ?? raw['title'] ?? 'Produk SERVIO')
        .toString(),
    variantName: (raw['variant_name'] ?? 'Default').toString(),
    merchantId: merchantId,
    merchantName: merchantName.isEmpty ? 'Toko Mitra SERVIO' : merchantName,
    unitPrice: asInt(raw['unit_price_idr'] ?? raw['unit_price']),
    stock: stock <= 0 ? 1 : stock,
    quantity: asInt(raw['quantity'], 1),
    selected: (raw['selected'] as bool?) ?? true,
    imageUrl: resolvedImageUrl,
    relatedServiceId: raw['related_service_id']?.toString(),
    relatedServiceTitle: raw['related_service_title']?.toString(),
  );
  return (
    item: item,
    backendItemId: (raw['id'] ?? '').toString(),
  );
}

List<({CartLineItem item, String backendItemId})> mapCartEnvelope(dynamic rawData) {
  final dataMap = asJsonMap(rawData);
  final rawGroups = asJsonMapList(dataMap['groups']);
  final groups = rawGroups.isNotEmpty
      ? rawGroups
      : asJsonMapList(dataMap['merchants']);
  if (groups.isNotEmpty) {
    final result = <({CartLineItem item, String backendItemId})>[];
    for (final group in groups) {
      final merchantId = (group['merchant_org_id'] ?? group['merchant_id'] ?? '').toString();
      final merchantName = (group['merchant_name'] ?? 'Toko Mitra SERVIO').toString();
      for (final rawItem in asJsonMapList(group['items'])) {
        result.add(
          mapSingleCartItem(
            rawItem,
            fallbackMerchantId: merchantId,
            fallbackMerchantName: merchantName,
          ),
        );
      }
    }
    return result;
  }

  final directItems = asJsonMapList(dataMap['items'] ?? rawData);
  return directItems
      .map((item) => mapSingleCartItem(item))
      .toList(growable: false);
}

CheckoutQuoteDto mapCheckoutQuote(Map<String, dynamic> raw) {
  final merchantQuotes = asJsonMapList(
    raw['merchants'] ?? raw['merchant_orders'] ?? raw['merchant_quotes'],
  );
  final rawPolicy = asJsonMap(raw['customer_fee_policy']);
  final policy = mapCustomerFeePolicy(rawPolicy);
  final itemsSubtotal = asInt(
    raw['total_products_subtotal_idr'] ??
        raw['product_subtotal_idr'] ??
        raw['items_subtotal_idr'],
  );
  final shippingFee = asInt(
    raw['total_shipping_fee_idr'] ??
        raw['shipping_total_idr'] ??
        raw['shipping_fee_idr'],
  );
  final serviceFee = asInt(
    raw['customer_app_fee_idr'] ?? raw['customer_service_fee_idr'],
  );
  final tax = asInt(raw['tax_idr'] ?? raw['customer_tax_idr']);
  final total = asInt(
    raw['customer_grand_total_idr'] ??
        raw['estimated_grand_total_idr'] ??
        raw['customer_total_idr'] ??
        raw['total_amount_idr'],
    itemsSubtotal + shippingFee + serviceFee + tax,
  );
  return CheckoutQuoteDto(
    itemsSubtotalIdr: itemsSubtotal,
    shippingFeeIdr: shippingFee,
    customerServiceFeeIdr: serviceFee,
    customerTaxIdr: tax,
    totalAmountIdr: total,
    merchantQuotes: merchantQuotes,
    customerFeePolicy: policy,
    financeQuoteStatus: raw['finance_quote_status']?.toString(),
  );
}

CheckoutGroupModel mapCheckoutGroup(Map<String, dynamic> raw) {
  final now = DateTime.now();
  final createdAt = asDateTime(raw['created_at']) ?? now;
  final checkoutDeadline =
      asDateTime(raw['checkout_deadline_at'] ?? raw['checkout_deadline']) ??
      createdAt.add(const Duration(minutes: 15));
  final channelDeadline =
      asDateTime(raw['channel_deadline_at'] ?? raw['channel_deadline']) ??
      createdAt.add(const Duration(minutes: 30));
  final ordersList = asJsonMapList(raw['orders'] ?? raw['merchant_orders']);
  final orderIds = ordersList
      .map((o) => (o['id'] ?? '').toString())
      .where((id) => id.isNotEmpty)
      .toList(growable: false);
  final ordersSubtotalSum = ordersList.fold<int>(
    0,
    (sum, o) => sum + asInt(o['product_subtotal_idr'] ?? o['items_subtotal_idr']),
  );
  final ordersShippingSum = ordersList.fold<int>(
    0,
    (sum, o) => sum + asInt(o['shipping_customer_idr'] ?? o['shipping_fee_idr']),
  );
  final ordersAppFeeSum = ordersList.fold<int>(
    0,
    (sum, o) =>
        sum +
        asInt(
          o['app_fee_allocated_idr'] ??
              o['customer_app_fee_idr'] ??
              o['customer_service_fee_idr'],
        ),
  );
  final ordersTaxSum = ordersList.fold<int>(
    0,
    (sum, o) =>
        sum +
        asInt(
          o['customer_tax_allocated_idr'] ?? o['customer_tax_idr'] ?? o['tax_idr'],
        ),
  );
  final rawItemsSubtotal = asInt(
    raw['items_subtotal_idr'] ??
        raw['product_subtotal_idr'] ??
        raw['total_products_subtotal_idr'],
  );
  final rawShippingFee = asInt(
    raw['shipping_total_idr'] ??
        raw['total_shipping_fee_idr'] ??
        raw['shipping_fee_idr'],
  );
  final rawServiceFee = asInt(
    raw['customer_app_fee_idr'] ?? raw['customer_service_fee_idr'],
  );
  final rawTax = asInt(raw['customer_tax_idr'] ?? raw['tax_idr']);
  final addr = asJsonMap(raw['address_snapshot']);

  return CheckoutGroupModel(
    id: (raw['id'] ?? raw['checkout_group_id'] ?? '').toString(),
    checkoutNumber: (raw['checkout_group_number'] ??
            raw['checkout_number'] ??
            raw['id'] ??
            '')
        .toString(),
    paymentStatus: parseCheckoutPaymentStatus(
      (raw['payment_status_projection'] ?? raw['payment_status'])?.toString(),
    ),
    paymentChannel: parseProductPaymentChannel(
      (raw['payment_method'] ?? raw['payment_channel'])?.toString(),
    ),
    createdAt: createdAt,
    checkoutDeadline: checkoutDeadline,
    channelDeadline: channelDeadline,
    orderIds: orderIds.isNotEmpty
        ? orderIds
        : (raw['order_ids'] is List
            ? (raw['order_ids'] as List).map((e) => e.toString()).toList(growable: false)
            : const <String>[]),
    itemsSubtotal: rawItemsSubtotal > 0 ? rawItemsSubtotal : ordersSubtotalSum,
    shippingFee: rawShippingFee > 0 ? rawShippingFee : ordersShippingSum,
    customerServiceFee: rawServiceFee > 0 ? rawServiceFee : ordersAppFeeSum,
    customerPaymentFee: asInt(
      raw['customer_payment_fee_idr'] ?? raw['gateway_fee_idr'],
    ),
    customerTax: rawTax > 0 ? rawTax : ordersTaxSum,
    totalAmount: asInt(
      raw['customer_total_idr'] ??
          raw['customer_grand_total_idr'] ??
          raw['total_amount_idr'],
    ),
    recipientName: () {
      final rawName = (addr['recipient_name'] ?? raw['recipient_name'] ?? '')
          .toString()
          .trim();
      return rawName.isNotEmpty ? rawName : 'Pelanggan';
    }(),
    recipientPhone: (addr['phone'] ?? raw['recipient_phone'] ?? '-').toString(),
    addressStreet: (addr['street_address'] ??
            addr['address_line'] ??
            raw['address_street'] ??
            'Alamat Utama')
        .toString(),
    cityLabel: (addr['city_name'] ?? addr['city'] ?? raw['city_label'] ?? 'Indonesia')
        .toString(),
    cancelReason: raw['cancel_reason']?.toString(),
  );
}

ProductOrderModel mapProductOrder(Map<String, dynamic> raw) {
  final delivery = asJsonMap(raw['delivery'] ?? raw['shipment']);
  final recipient = asJsonMap(raw['recipient_snapshot'] ?? raw['recipient']);
  final address = asJsonMap(raw['address_snapshot'] ?? raw['address']);
  final shipSnap = asJsonMap(raw['shipping_snapshot']);
  final merchantSnap = asJsonMap(raw['merchant_display_snapshot']);
  final createdAt = asDateTime(raw['created_at']) ?? DateTime.now();

  final courier = parseDeliveryCourier(
    _firstNonEmptyString([
      delivery['courier_method'],
      delivery['courierMethod'],
      delivery['courier_code'],
      delivery['provider'],
      raw['courier_method'],
      raw['courier_code'],
      shipSnap['distance_method'],
    ]),
  );

  final items = asJsonMapList(raw['items']).map((item) {
    final itemId = item['id']?.toString().trim();
    final productSnap = asJsonMap(item['product_snapshot']);
    final variantSnap = asJsonMap(item['variant_snapshot']);
    final imageUrl = _resolveProductImageUrl(
      _firstNonEmptyString([
        item['product_image_ref'],
        productSnap['primary_image_url'],
        productSnap['image_url'],
        item['image_url'],
        item['product_image_url'],
        variantSnap['image_url'],
        item['thumbnailUrl'],
        item['thumbnail'],
      ]),
    );
    return ProductOrderLineSummary(
      productId: (item['product_id'] ?? productSnap['product_id'] ?? '').toString(),
      title: (item['product_title'] ??
              item['product_name'] ??
              item['name'] ??
              productSnap['name'] ??
              item['title'] ??
              'Produk')
          .toString(),
      variantName: (item['variant_name'] ??
              item['variantName'] ??
              variantSnap['name'] ??
              productSnap['variant_name'] ??
              'Default')
          .toString(),
      quantity: asInt(item['quantity'], 1),
      unitPrice: asInt(
        item['unit_price_idr'] ??
            variantSnap['price_idr'] ??
            item['unit_price'],
      ),
      orderItemId: (itemId != null && itemId.isNotEmpty) ? itemId : null,
      imageUrl: imageUrl,
    );
  }).toList(growable: false);

  final cityLabel =
      _firstNonEmptyString([
        address['city_name'],
        address['city'],
        raw['city_label'],
      ]) ??
      'Indonesia';

  final checkpoints = asJsonMapList(delivery['events'] ?? delivery['checkpoints'])
      .map((event) {
        final occurredAt = asDateTime(event['occurred_at'] ?? event['created_at']);
        final payload = asJsonMap(event['event_payload']);
        final location =
            _firstNonEmptyString([
              event['location'],
              payload['note'],
              payload['location'],
              courier.label,
            ]) ??
            cityLabel;
        return ShipmentCheckpoint(
          title: _formatDeliveryEventTitle(event),
          location: location,
          timestampLabel: (event['timestamp_label']?.toString().isNotEmpty == true)
              ? event['timestamp_label'].toString()
              : formatReadableTimestamp(occurredAt),
          isCompleted: (event['is_completed'] as bool?) ?? true,
        );
      })
      .toList(growable: false);

  final failedAttempts = asJsonMapList(delivery['attempts'] ?? delivery['failed_attempts']).map((att) {
    final attemptedAt = asDateTime(att['attempted_at'] ?? att['created_at']);
    return DeliveryAttemptModel(
      attemptNumber: asInt(att['attempt_no'] ?? att['attempt_number'], 1),
      dateLabel: _firstNonEmptyString([
            att['date_label'],
            formatReadableTimestamp(attemptedAt),
          ]) ??
          '-',
      reason: _firstNonEmptyString([
            att['failure_reason_code'],
            att['failed_reason_code'],
            att['reason'],
          ]) ??
          'Kendala pengiriman',
      note: _firstNonEmptyString([att['note']]),
    );
  }).toList(growable: false);

  final parsedPod = _parsePodReference(delivery, raw);
  final podRecipient =
      _firstNonEmptyString([
        delivery['recipient_name'],
        delivery['recipientReceivedBy'],
        delivery['deliveredToName'],
        recipient['recipient_name'],
        address['recipient_name'],
        raw['recipient_name'],
      ]) ??
      'Pelanggan';
  final deliveredAtDt = asDateTime(
    delivery['delivered_at'] ?? raw['delivered_at'],
  );
  final hasPodData =
      deliveredAtDt != null ||
      parsedPod.photoUrl != null ||
      parsedPod.proofType != null ||
      parsedPod.notes != null ||
      _firstNonEmptyString([delivery['recipient_name']]) != null;

  PodEvidence? pod;
  if (hasPodData) {
    final deliveredLabel = deliveredAtDt != null
        ? formatReadableTimestamp(deliveredAtDt)
        : 'Terkonfirmasi';
    final photoUrl = parsedPod.photoUrl;
    final resolvedPhotoUrl = (photoUrl != null && !photoUrl.toLowerCase().startsWith('data:image/'))
        ? (ApiConfig.resolveMediaUrl(photoUrl, baseUrl: ApiConfig.orderBarangBaseUrl) ?? photoUrl)
        : photoUrl;
    pod = PodEvidence(
      recipientName: podRecipient,
      proofType: parsedPod.proofType ?? 'Foto Serah Terima Paket',
      notes: parsedPod.notes ?? 'Paket telah diterima oleh penerima.',
      deliveredAtLabel: deliveredLabel,
      photos: (resolvedPhotoUrl != null && resolvedPhotoUrl.trim().isNotEmpty)
          ? <PodPhotoItem>[
              PodPhotoItem(
                id: 'pod-${raw['id'] ?? 'delivery'}',
                label: parsedPod.proofType ?? 'Foto Serah Terima Paket',
                caption: parsedPod.notes ?? 'Bukti Serah Terima (POD)',
                capturedAtLabel: deliveredLabel,
                photoUrl: resolvedPhotoUrl.trim(),
              ),
            ]
          : const <PodPhotoItem>[],
    );
  }

  final rawDriverName = _firstNonEmptyString([
    delivery['courier_name'],
    delivery['courierName'],
    delivery['courier_name_ciphertext'],
    delivery['driver_name'],
    raw['courier_name'],
  ]);
  final rawDriverPhone = _firstNonEmptyString([
    delivery['courier_phone'],
    delivery['courierPhone'],
    delivery['courier_phone_ciphertext'],
    delivery['driver_phone'],
    raw['courier_phone'],
  ]);
  final rawTrackingCode = _firstNonEmptyString([
    delivery['booking_reference'],
    delivery['tracking_number'],
    delivery['tracking_reference'],
    delivery['tracking_code'],
    raw['tracking_code'],
  ]);
  final rawTrackingUrl = _firstNonEmptyString([
    delivery['tracking_url'],
    delivery['trackingUrl'],
    raw['tracking_url'],
  ]);
  final rawDeliveryNotes = _firstNonEmptyString([
    delivery['notes'],
    delivery['delivery_notes'],
    delivery['deliveryNotes'],
  ]);

  final streetParts = <String>[
    if (_firstNonEmptyString([
          address['street_address'],
          address['address_line'],
          address['street'],
          raw['address_street'],
        ])
        case final s?)
      s,
    if (_firstNonEmptyString([address['subdistrict']]) case final sub?) sub,
    if (_firstNonEmptyString([address['district']]) case final dist?) dist,
  ];

  return ProductOrderModel(
    id: (raw['id'] ?? '').toString(),
    orderNumber: (raw['order_number'] ?? raw['order_no'] ?? raw['id'] ?? '').toString(),
    checkoutGroupId: (raw['checkout_group_id'] ?? '').toString(),
    canonicalStatus: parseCanonicalOrderStatus(raw['status']?.toString()),
    paymentStatus: parseCheckoutPaymentStatus(
      (raw['payment_status_projection'] ?? raw['payment_status'])?.toString(),
    ),
    paymentChannel: parseProductPaymentChannel(
      (raw['payment_method'] ?? raw['payment_channel'])?.toString(),
    ),
    createdAt: createdAt,
    paymentDeadline: asDateTime(raw['payment_deadline_at'] ?? raw['payment_deadline']),
    deliveredAt: deliveredAtDt,
    orderedAtLabel: (raw['ordered_at_label']?.toString().isNotEmpty == true)
        ? raw['ordered_at_label'].toString()
        : formatReadableTimestamp(createdAt),
    merchantId: (raw['merchant_org_id'] ?? raw['merchant_id'] ?? '').toString(),
    merchantName: _firstNonEmptyString([
          raw['merchant_name'],
          merchantSnap['store_name'],
          merchantSnap['name'],
        ]) ??
        'Toko Mitra SERVIO',
    courier: courier,
    courierDriverName: rawDriverName,
    courierDriverPhone: rawDriverPhone,
    trackingCode: rawTrackingCode ?? '-',
    trackingUrl: rawTrackingUrl,
    deliveryNotes: rawDeliveryNotes,
    shipmentId: (delivery['id'] ?? raw['shipment_id'] ?? raw['id'] ?? '').toString(),
    failedAttempts: failedAttempts,
    distanceKm: asDouble(
      delivery['distance_km'] ?? shipSnap['distance_km'] ?? raw['distance_km'],
    ),
    recipientName: _firstNonEmptyString([
          recipient['recipient_name'],
          address['recipient_name'],
          raw['recipient_name'],
        ]) ??
        'Pelanggan',
    recipientPhone: _firstNonEmptyString([
          recipient['recipient_phone'],
          recipient['phone'],
          address['recipient_phone'],
          address['phone'],
          raw['recipient_phone'],
        ]) ??
        '-',
    addressStreet: streetParts.isNotEmpty
        ? streetParts.join(', ')
        : 'Alamat Pengiriman',
    cityLabel: cityLabel,
    merchantNote: _firstNonEmptyString([
      recipient['notes'],
      address['notes'],
      raw['merchant_note'],
      raw['notes'],
    ]),
    items: items,
    itemsSubtotal: asInt(
      raw['product_subtotal_idr'] ?? raw['items_subtotal_idr'],
    ),
    shippingFee: asInt(
      raw['shipping_customer_idr'] ?? raw['shipping_fee_idr'],
    ),
    customerServiceFee: asInt(
      raw['app_fee_allocated_idr'] ??
          raw['customer_app_fee_idr'] ??
          raw['customer_service_fee_idr'],
    ),
    customerPaymentFee: asInt(
      raw['customer_payment_fee_idr'] ?? raw['gateway_fee_idr'],
    ),
    customerTax: asInt(
      raw['customer_tax_allocated_idr'] ??
          raw['customer_tax_idr'] ??
          raw['tax_idr'],
    ),
    totalAmount: asInt(raw['customer_total_idr'] ?? raw['total_amount_idr']),
    refundStatus: raw['refund_status']?.toString(),
    refundAmount: raw['refund_amount_idr'] == null ? null : asInt(raw['refund_amount_idr']),
    pod: pod,
    checkpoints: checkpoints,
    cancellationRequestPending:
        (raw['cancellation_request_pending'] as bool?) ??
        (raw['active_cancellation_request_id'] != null),
    cancellationSlaNote: raw['cancellation_sla_note']?.toString(),
    cancelReason: _firstNonEmptyString([
      raw['cancel_reason'],
      raw['cancel_reason_code'],
    ]),
  );
}
