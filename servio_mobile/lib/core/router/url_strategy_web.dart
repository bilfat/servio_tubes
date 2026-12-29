import 'package:flutter_web_plugins/url_strategy.dart';

/// Uses clean path URLs (`/login`, `/orders/123`, `/payments/doku-return`) on Flutter Web.
void configureUrlStrategy() {
  usePathUrlStrategy();
}
