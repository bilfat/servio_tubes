import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'app.dart';
import 'core/network/api_client.dart';
import 'core/network/token_storage.dart';
import 'core/router/url_strategy.dart';
import 'core/state/app_session_controller.dart';
import 'core/theme/theme_controller.dart';
import 'features/auth/services/auth_api_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  configureUrlStrategy();
  final themeController = ThemeController();
  await themeController.load();

  final tokenStorage = TokenStorage();
  late final AppSessionController sessionController;
  sessionController = AppSessionController(
    authService: AuthApiService(
      client: ApiClient(
        tokenStorage: tokenStorage,
        onUnauthorized: () => sessionController.handleUnauthorized(),
      ),
      tokenStorage: tokenStorage,
    ),
    tokenStorage: tokenStorage,
  );

  final initialRouteUri = kIsWeb
      ? Uri.tryParse(
          WidgetsBinding.instance.platformDispatcher.defaultRouteName,
        )
      : null;

  runApp(
    ServioApp(
      themeController: themeController,
      sessionController: sessionController,
      initialRouteUri: initialRouteUri,
    ),
  );
}
