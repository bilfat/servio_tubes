import 'package:flutter_web_plugins/flutter_web_plugins.dart';

/// Uses clean path URLs (`/login`, `/orders/123`, `/payments/doku-return`) on Flutter Web.
void configureUrlStrategy() {
  usePathUrlStrategy();
}

/// Replaces the browser address bar path without triggering a full page reload.
void replaceBrowserPath(String path) {
  final normalized = path.trim();
  if (normalized.isEmpty) return;
  try {
    BrowserPlatformLocation().replaceState(null, '', normalized);
  } catch (_) {
    // Ignore if platform location API is unavailable.
  }
}
