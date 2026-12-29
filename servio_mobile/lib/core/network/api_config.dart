import 'package:flutter/foundation.dart';

/// Runtime base URL configuration for SERVIO microservices.
///
/// Defaults to the hosted EthioDeploy microservice gateway and Vercel AI/Web
/// deployment. Supports switching back to local multi-port services via
/// `--dart-define=SERVIO_HOST=127.0.0.1` (or `10.0.2.2`), switching gateway root
/// via `--dart-define=SERVIO_GATEWAY_URL=...`, or overriding individual endpoints
/// via per-service `--dart-define=SERVIO_*_URL=...` flags.
class ApiConfig {
  const ApiConfig._();

  static const String defaultGatewayUrl =
      'https://servio-tubes.ethiodeploy.app';
  static const String defaultWebBaseUrl = 'https://servio-tubes.vercel.app';

  static const String _envHost = String.fromEnvironment(
    'SERVIO_HOST',
    defaultValue: '',
  );
  static const String _envGatewayUrl = String.fromEnvironment(
    'SERVIO_GATEWAY_URL',
    defaultValue: '',
  );

  static const String _envIdentityUrl = String.fromEnvironment(
    'SERVIO_IDENTITY_URL',
    defaultValue: '',
  );
  static const String _envCategoryUrl = String.fromEnvironment(
    'SERVIO_CATEGORY_URL',
    defaultValue: '',
  );
  static const String _envProductUrl = String.fromEnvironment(
    'SERVIO_PRODUCT_URL',
    defaultValue: '',
  );
  static const String _envServiceUrl = String.fromEnvironment(
    'SERVIO_SERVICE_URL',
    defaultValue: '',
  );
  static const String _envOrderBarangUrl = String.fromEnvironment(
    'SERVIO_ORDER_BARANG_URL',
    defaultValue: '',
  );
  static const String _envFinanceUrl = String.fromEnvironment(
    'SERVIO_FINANCE_URL',
    defaultValue: '',
  );
  static const String _envOrderJasaUrl = String.fromEnvironment(
    'SERVIO_ORDER_JASA_URL',
    defaultValue: '',
  );
  static const String _envAfterSalesUrl = String.fromEnvironment(
    'SERVIO_AFTER_SALES_URL',
    defaultValue: '',
  );
  static const String _envChatUrl = String.fromEnvironment(
    'SERVIO_CHAT_URL',
    defaultValue: '',
  );
  static const String _envNotificationUrl = String.fromEnvironment(
    'SERVIO_NOTIFICATION_URL',
    defaultValue: '',
  );
  static const String _envWebUrl = String.fromEnvironment(
    'SERVIO_WEB_URL',
    defaultValue: '',
  );
  static const String _envAiUrl = String.fromEnvironment(
    'SERVIO_AI_URL',
    defaultValue: '',
  );
  static const String _envReverbWsUrl = String.fromEnvironment(
    'SERVIO_REVERB_WS_URL',
    defaultValue: '',
  );
  static const String _envReverbAppKey = String.fromEnvironment(
    'SERVIO_REVERB_APP_KEY',
    defaultValue: 'servio-chat-key-2026',
  );

  /// Default host resolved for the active runtime platform.
  static String get defaultHost => resolveHost(
    isWeb: kIsWeb,
    targetPlatform: defaultTargetPlatform,
    hostOverride: _envHost,
  );

  /// Resolves the backend host from platform flags and optional override.
  static String resolveHost({
    required bool isWeb,
    bool? isAndroid,
    TargetPlatform? targetPlatform,
    String hostOverride = '',
  }) {
    final trimmedOverride = hostOverride.trim();
    if (trimmedOverride.isNotEmpty) {
      return trimmedOverride;
    }
    if (isWeb) {
      return '127.0.0.1';
    }
    final resolvedIsAndroid =
        isAndroid ?? (targetPlatform == TargetPlatform.android);
    if (resolvedIsAndroid) {
      return '10.0.2.2';
    }
    return '127.0.0.1';
  }

  /// Builds a versioned `/api/v1` base URL for a service port.
  static String buildBaseUrl(
    int port, {
    String? host,
    String overrideUrl = '',
  }) {
    final trimmedOverride = overrideUrl.trim();
    if (trimmedOverride.isNotEmpty) {
      return trimmedOverride.replaceFirst(RegExp(r'/+$'), '');
    }
    final resolvedHost = (host != null && host.trim().isNotEmpty)
        ? host.trim()
        : defaultHost;
    return 'http://$resolvedHost:$port/api/v1';
  }

  /// Resolves a microservice `/api/v1` base URL using:
  /// 1. Explicit per-service [overrideUrl] (`SERVIO_*_URL`)
  /// 2. Explicit [gatewayOverride] (`SERVIO_GATEWAY_URL`) + `/<serviceSlug>/api/v1`
  /// 3. Explicit [hostOverride] (`SERVIO_HOST`) -> `http://<host>:<localPort>/api/v1`
  /// 4. Hosted EthioDeploy [defaultGatewayUrl] + `/<serviceSlug>/api/v1`
  static String resolveServiceBaseUrl(
    String serviceSlug, {
    required int localPort,
    String overrideUrl = '',
    String hostOverride = _envHost,
    String gatewayOverride = _envGatewayUrl,
  }) {
    final trimmedOverride = overrideUrl.trim();
    if (trimmedOverride.isNotEmpty) {
      return trimmedOverride.replaceFirst(RegExp(r'/+$'), '');
    }
    final trimmedGateway = gatewayOverride.trim();
    if (trimmedGateway.isNotEmpty) {
      final cleanGateway = trimmedGateway.replaceFirst(RegExp(r'/+$'), '');
      return '$cleanGateway/$serviceSlug/api/v1';
    }
    final trimmedHost = hostOverride.trim();
    if (trimmedHost.isNotEmpty) {
      return 'http://$trimmedHost:$localPort/api/v1';
    }
    return '$defaultGatewayUrl/$serviceSlug/api/v1';
  }

  static String get identityBaseUrl => resolveServiceBaseUrl(
    'identity-service',
    localPort: 8001,
    overrideUrl: _envIdentityUrl,
  );

  static String get categoryBaseUrl => resolveServiceBaseUrl(
    'category-service',
    localPort: 8002,
    overrideUrl: _envCategoryUrl,
  );

  static String get productBaseUrl => resolveServiceBaseUrl(
    'product-service',
    localPort: 8003,
    overrideUrl: _envProductUrl,
  );

  static String get serviceBaseUrl => resolveServiceBaseUrl(
    'service-service',
    localPort: 8004,
    overrideUrl: _envServiceUrl,
  );

  static String get orderBarangBaseUrl => resolveServiceBaseUrl(
    'order-barang-service',
    localPort: 8005,
    overrideUrl: _envOrderBarangUrl,
  );

  static String get financeBaseUrl => resolveServiceBaseUrl(
    'finance-service',
    localPort: 8006,
    overrideUrl: _envFinanceUrl,
  );

  /// CORS-safe Finance proxy URL for gateway QRIS images (used on Web fallback).
  static String financeQrImageUrl(String paymentId) =>
      '$financeBaseUrl/finance/payments/${Uri.encodeComponent(paymentId.trim())}/qr-image';

  static String get orderJasaBaseUrl => resolveServiceBaseUrl(
    'order-jasa-service',
    localPort: 8007,
    overrideUrl: _envOrderJasaUrl,
  );

  static String get afterSalesBaseUrl => resolveServiceBaseUrl(
    'after-sales-service',
    localPort: 8008,
    overrideUrl: _envAfterSalesUrl,
  );

  static String get chatBaseUrl => resolveServiceBaseUrl(
    'chat-service',
    localPort: 8009,
    overrideUrl: _envChatUrl,
  );

  static String get notificationBaseUrl => resolveServiceBaseUrl(
    'notification-service',
    localPort: 8010,
    overrideUrl: _envNotificationUrl,
  );

  static String resolveReverbWsUrl({
    String overrideUrl = _envReverbWsUrl,
    String hostOverride = _envHost,
    String appKey = _envReverbAppKey,
    String gatewayOverride = _envGatewayUrl,
  }) {
    final trimmedOverride = overrideUrl.trim();
    if (trimmedOverride.isNotEmpty) {
      return trimmedOverride;
    }
    final trimmedHost = hostOverride.trim();
    if (trimmedHost.isNotEmpty) {
      return 'ws://$trimmedHost:8089/app/$appKey?protocol=7&client=dart&version=1.0&flash=false';
    }
    final effectiveGateway = gatewayOverride.trim().isNotEmpty
        ? gatewayOverride.trim()
        : defaultGatewayUrl;
    final gatewayUri = Uri.tryParse(effectiveGateway);
    if (gatewayUri != null && gatewayUri.hasScheme && gatewayUri.host.isNotEmpty) {
      final wsScheme = gatewayUri.scheme.toLowerCase() == 'https' ? 'wss' : 'ws';
      final portSuffix = gatewayUri.hasPort ? ':${gatewayUri.port}' : '';
      final basePath = gatewayUri.path.replaceFirst(RegExp(r'/+$'), '');
      return '$wsScheme://${gatewayUri.host}$portSuffix$basePath/app/$appKey?protocol=7&client=dart&version=1.0&flash=false';
    }
    return '';
  }

  static String get reverbWsUrl => resolveReverbWsUrl();

  static String get webBaseUrl {
    final trimmedOverride = _envWebUrl.trim();
    if (trimmedOverride.isNotEmpty) {
      return trimmedOverride.replaceFirst(RegExp(r'/+$'), '');
    }
    final trimmedHost = _envHost.trim();
    if (trimmedHost.isNotEmpty) {
      return 'http://$trimmedHost:3000';
    }
    return defaultWebBaseUrl;
  }

  static String get aiBaseUrl {
    final trimmedOverride = _envAiUrl.trim();
    if (trimmedOverride.isNotEmpty) {
      return trimmedOverride.replaceFirst(RegExp(r'/+$'), '');
    }
    return '$webBaseUrl/api/ai';
  }

  /// Returns current browser origin (`https://host[:port]`) when running on
  /// Flutter Web so DOKU Checkout redirects back to the hosted Web origin.
  static String? resolveWebPaymentCallbackUrl() {
    if (!kIsWeb) return null;
    final base = Uri.base;
    final scheme = base.scheme.toLowerCase();
    if ((scheme == 'https' || scheme == 'http') && base.host.isNotEmpty) {
      return base.origin;
    }
    return null;
  }

  /// Extracts the service root (`scheme://host[:port][/service-prefix]`) from [baseUrl]
  /// by stripping trailing `/api/...` route suffixes so gateway-prefixed media
  /// endpoints resolve under the right microservice prefix.
  static String resolveServiceOrigin(String baseUrl) {
    final trimmed = baseUrl.trim();
    if (trimmed.isEmpty) {
      return '';
    }
    final uri = Uri.tryParse(trimmed);
    if (uri == null || !uri.hasScheme || uri.host.isEmpty) {
      return trimmed.replaceFirst(RegExp(r'/+$'), '');
    }
    final portSuffix = uri.hasPort ? ':${uri.port}' : '';
    final origin = '${uri.scheme}://${uri.host}$portSuffix';
    var path = uri.path.replaceFirst(RegExp(r'/+$'), '');
    if (path.isEmpty) {
      return origin;
    }
    final apiMatch = RegExp(
      r'^(.*?)/api(?:/.*)?$',
      caseSensitive: false,
    ).firstMatch(path);
    if (apiMatch != null) {
      path = apiMatch.group(1) ?? '';
    }
    return path.isEmpty ? origin : '$origin$path';
  }

  /// Resolves relative `/api/...` or `/storage/...` paths against [baseUrl]'s service root
  /// while leaving `http://`, `https://`, and non-path asset keys untouched.
  static String? resolveMediaUrl(
    String? rawUrl, {
    required String baseUrl,
  }) {
    if (rawUrl == null) {
      return null;
    }
    final trimmed = rawUrl.trim();
    if (trimmed.isEmpty) {
      return null;
    }
    final lower = trimmed.toLowerCase();
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      final serviceRoot = resolveServiceOrigin(baseUrl);
      if (serviceRoot.isEmpty) {
        return trimmed;
      }
      final rootUri = Uri.tryParse(serviceRoot);
      final prefixPath =
          rootUri?.path.replaceFirst(RegExp(r'/+$'), '') ?? '';
      if (prefixPath.isNotEmpty &&
          (trimmed == prefixPath || trimmed.startsWith('$prefixPath/'))) {
        final portSuffix =
            (rootUri != null && rootUri.hasPort) ? ':${rootUri.port}' : '';
        return rootUri != null &&
                rootUri.hasScheme &&
                rootUri.host.isNotEmpty
            ? '${rootUri.scheme}://${rootUri.host}$portSuffix$trimmed'
            : trimmed;
      }
      return '$serviceRoot$trimmed';
    }
    return trimmed;
  }
}
