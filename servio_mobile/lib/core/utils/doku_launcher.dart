import 'package:flutter/foundation.dart';
import 'package:url_launcher/url_launcher.dart';

/// Launches a hosted checkout payment URL (FluxPay or legacy DOKU) cleanly in
/// Custom Tabs / SFSafariViewController on mobile or browser tab on web,
/// without exposing any gateway secrets to the client.
Future<bool> launchHostedCheckoutUrl(String rawUrl) => launchDokuCheckoutUrl(rawUrl);

Future<bool> launchDokuCheckoutUrl(String rawUrl) async {
  final trimmed = rawUrl.trim();
  if (trimmed.isEmpty) return false;
  final uri = Uri.tryParse(trimmed);
  if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) {
    return false;
  }

  try {
    final launched = await launchUrl(
      uri,
      mode: kIsWeb
          ? LaunchMode.platformDefault
          : LaunchMode.inAppBrowserView,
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

