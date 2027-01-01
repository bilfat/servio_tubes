import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Parsed deep-link metadata from `servio://payment-callback?...`.
/// Never carries trusted payment success state; only identifiers to verify with backend.
@immutable
class DokuCallbackPayload {
  const DokuCallbackPayload({
    required this.paymentId,
    required this.invoice,
    required this.orderDomain,
    required this.orderId,
    required this.checkoutGroupId,
  });

  final String paymentId;
  final String invoice;
  final String orderDomain;
  final String orderId;
  final String checkoutGroupId;

  bool get isServiceOrder => orderDomain == 'SERVICE';
  String get preferredOrderRef =>
      checkoutGroupId.isNotEmpty ? checkoutGroupId : orderId;
}

/// Parses native `servio://payment-callback?...` callback URIs.
/// Never carries trusted payment success state; only identifiers to verify with backend.
DokuCallbackPayload? parseDokuCallbackUri(Uri? uri) {
  if (uri == null) return null;
  if (uri.scheme.toLowerCase() != 'servio') return null;
  if (uri.host.toLowerCase() != 'payment-callback') return null;
  return _payloadFromQuery(uri.queryParameters);
}

/// Parses browser redirect URIs returning to `/payments/return?...` or legacy `/payments/doku-return?...` on Flutter Web.
/// Requires at least one payment or order identifier in query parameters.
DokuCallbackPayload? parseDokuWebReturnUri(Uri? uri) {
  if (uri == null) return null;
  final normalizedPath = uri.path.replaceAll(RegExp(r'/+$'), '');
  if (normalizedPath != '/payments/return' &&
      normalizedPath != '/payments/doku-return') {
    return null;
  }
  final payload = _payloadFromQuery(uri.queryParameters);
  if (payload.paymentId.isEmpty &&
      payload.orderId.isEmpty &&
      payload.checkoutGroupId.isEmpty) {
    return null;
  }
  return payload;
}

DokuCallbackPayload _payloadFromQuery(Map<String, String> qp) {
  return DokuCallbackPayload(
    paymentId: (qp['payment_id'] ?? '').trim(),
    invoice: (qp['invoice'] ?? qp['reference_id'] ?? qp['trx_id'] ?? '').trim(),
    orderDomain: (qp['order_domain'] ?? 'PRODUCT').trim().toUpperCase(),
    orderId: (qp['order_id'] ?? '').trim(),
    checkoutGroupId: (qp['checkout_group_id'] ?? '').trim(),
  );
}

/// Bridges Android MainActivity deep-link intents (`servio://payment-callback`)
/// into Flutter so the app immediately verifies payment truth with Servio backend.
class PaymentDeepLinkCoordinator {
  PaymentDeepLinkCoordinator({
    MethodChannel? channel,
    required Future<void> Function(DokuCallbackPayload payload) onPaymentReturn,
  }) : _channel = channel ?? const MethodChannel('id.servio.mobile/deep_link'),
       _onPaymentReturn = onPaymentReturn;

  final MethodChannel _channel;
  final Future<void> Function(DokuCallbackPayload payload) _onPaymentReturn;
  bool _started = false;

  Future<void> start() async {
    if (_started || kIsWeb) return;
    _started = true;

    _channel.setMethodCallHandler((call) async {
      if (call.method == 'onDeepLink') {
        final raw = call.arguments?.toString();
        await _handleRawUri(raw);
      }
    });

    try {
      final initial = await _channel.invokeMethod<String>('getInitialDeepLink');
      await _handleRawUri(initial);
    } catch (_) {
      // Ignore if running on widget tests or unsupported platforms
    }
  }

  Future<void> _handleRawUri(String? rawUri) async {
    if (rawUri == null || rawUri.trim().isEmpty) return;
    final parsed = parseDokuCallbackUri(Uri.tryParse(rawUri.trim()));
    if (parsed == null) return;
    await _onPaymentReturn(parsed);
  }

  void dispose() {
    if (!kIsWeb && _started) {
      _channel.setMethodCallHandler(null);
    }
    _started = false;
  }
}

