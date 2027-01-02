import 'package:flutter/foundation.dart';
import 'package:url_launcher/url_launcher.dart';

/// Launches a hosted checkout payment URL (FluxPay or legacy DOKU) cleanly:
/// - On Web (`kIsWeb`): navigates in the same tab (`_self`) so iOS Safari and
///   Android Chrome popup blockers never block redirects fired after async API calls.
/// - On native Android/iOS: opens Custom Tabs / SFSafariViewController with external browser fallback.
Future<bool> launchHostedCheckoutUrl(String rawUrl) => launchDokuCheckoutUrl(rawUrl);

Future<bool> launchDokuCheckoutUrl(String rawUrl) async {
  final trimmed = rawUrl.trim();
  if (trimmed.isEmpty) return false;
  final uri = Uri.tryParse(trimmed);
  if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) {
    return false;
  }

  if (kIsWeb) {
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.platformDefault,
        webOnlyWindowName: '_self',
      );
      if (launched) return true;
    } catch (_) {
      // Fallback below
    }
    try {
      return await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
        webOnlyWindowName: '_self',
      );
    } catch (_) {
      return false;
    }
  }

  try {
    final launched = await launchUrl(
      uri,
      mode: LaunchMode.inAppBrowserView,
    );
    if (launched) return true;
  } catch (_) {
    // Fallback below to external browser if Chrome Custom Tabs / WebView is unavailable
  }

  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

