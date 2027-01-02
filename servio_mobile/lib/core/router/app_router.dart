import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';
import 'package:servio_mobile/core/router/route_guards.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/theme/app_spacing.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/core/theme/app_typography.dart';
import 'package:servio_mobile/core/theme/theme_controller.dart';
import 'package:servio_mobile/shared/layouts/focused_page_scaffold.dart';

/// Parsed route arguments passed to [ServioRouteBuilder] callbacks.
class RouteArguments {
  const RouteArguments({
    required this.routeName,
    this.queryParameters = const <String, String>{},
    this.pathParameters = const <String, String>{},
    this.extra,
  });

  final String routeName;
  final Map<String, String> queryParameters;
  final Map<String, String> pathParameters;
  final Object? extra;
}

/// Callback signature for constructing a screen widget for a matched route.
typedef ServioRouteBuilder =
    Widget Function(BuildContext context, RouteArguments args);

/// Pattern-based route matcher entry supporting `:param` path segments.
class ServioPatternRoute {
  const ServioPatternRoute({required this.pattern, required this.builder});

  final String pattern;
  final ServioRouteBuilder builder;

  /// Attempts to match [path] against [pattern], returning extracted params or `null`.
  Map<String, String>? match(String path) {
    final patternSegments = _normalizeSegments(pattern);
    final pathSegments = _normalizeSegments(path);
    if (patternSegments.length != pathSegments.length) {
      return null;
    }

    final params = <String, String>{};
    for (var i = 0; i < patternSegments.length; i++) {
      final pSeg = patternSegments[i];
      final actualSeg = pathSegments[i];
      if (pSeg.startsWith(':') && pSeg.length > 1) {
        if (actualSeg.isEmpty) return null;
        params[pSeg.substring(1)] = Uri.decodeComponent(actualSeg);
      } else if (pSeg != actualSeg) {
        return null;
      }
    }
    return Map<String, String>.unmodifiable(params);
  }

  static List<String> _normalizeSegments(String rawPath) {
    return rawPath
        .split('/')
        .where((segment) => segment.isNotEmpty)
        .toList(growable: false);
  }
}

/// Pluggable route builder registry allowing Tasks 5 & 6 to wire real screens cleanly.
class ServioRouteBuilders {
  const ServioRouteBuilders({
    this.splash,
    this.onboarding,
    this.login,
    this.register,
    this.forgotPassword,
    this.customerHome,
    this.workerDashboard,
    this.extraBuilders = const <String, ServioRouteBuilder>{},
    this.patternBuilders = const <ServioPatternRoute>[],
  });

  final ServioRouteBuilder? splash;
  final ServioRouteBuilder? onboarding;
  final ServioRouteBuilder? login;
  final ServioRouteBuilder? register;
  final ServioRouteBuilder? forgotPassword;
  final ServioRouteBuilder? customerHome;
  final ServioRouteBuilder? workerDashboard;
  final Map<String, ServioRouteBuilder> extraBuilders;
  final List<ServioPatternRoute> patternBuilders;

  /// Resolves a registered builder and extracted path parameters for [path].
  ({ServioRouteBuilder builder, Map<String, String> pathParameters})?
  resolveMatch(String path) {
    final direct = switch (path) {
      RouteNames.splash => splash,
      RouteNames.onboarding => onboarding,
      RouteNames.login => login,
      RouteNames.register => register,
      RouteNames.forgotPassword => forgotPassword,
      RouteNames.customerHome || RouteNames.customerShell => customerHome,
      RouteNames.workerDashboard || RouteNames.workerShell => workerDashboard,
      _ => extraBuilders[path],
    };

    if (direct != null) {
      return (builder: direct, pathParameters: const <String, String>{});
    }

    for (final entry in patternBuilders) {
      final matchedParams = entry.match(path);
      if (matchedParams != null) {
        return (builder: entry.builder, pathParameters: matchedParams);
      }
    }

    return null;
  }

  /// Resolves a registered builder for [path], or returns `null` if not yet wired.
  ServioRouteBuilder? resolve(String path) => resolveMatch(path)?.builder;
}

/// Central Navigator route generator enforcing [RouteGuards] and bottom-bar rules.
class AppRouter {
  AppRouter({
    required this.sessionController,
    this.themeController,
    this.builders = const ServioRouteBuilders(),
  });

  final AppSessionController sessionController;
  final ThemeController? themeController;
  final ServioRouteBuilders builders;

  /// Generates a [MaterialPageRoute] after applying role-based [RouteGuards].
  Route<dynamic> onGenerateRoute(RouteSettings settings) {
    final rawName = settings.name ?? RouteNames.splash;
    final parsedUri = Uri.tryParse(rawName);
    final requestedPath = RouteNames.extractPath(rawName);
    final redirectPath = RouteGuards.resolveRedirect(
      targetRoute: requestedPath,
      role: sessionController.currentRole,
    );

    final effectivePath = redirectPath ?? requestedPath;
    final trimmedRaw = rawName.trim();
    final queryParameters = redirectPath == null
        ? (parsedUri?.queryParameters ?? const <String, String>{})
        : redirectPath == RouteNames.login
        ? <String, String>{
            'returnUrl': trimmedRaw.isNotEmpty ? trimmedRaw : requestedPath,
          }
        : <String, String>{'returnUrl': requestedPath};

    final matched = builders.resolveMatch(effectivePath);
    final args = RouteArguments(
      routeName: effectivePath,
      queryParameters: queryParameters,
      pathParameters: matched?.pathParameters ?? const <String, String>{},
      extra: settings.arguments,
    );

    final builder = matched?.builder;
    return PageRouteBuilder<dynamic>(
      settings: RouteSettings(
        name: effectivePath,
        arguments: settings.arguments,
      ),
      transitionDuration: const Duration(milliseconds: 220),
      reverseTransitionDuration: const Duration(milliseconds: 180),
      pageBuilder: (context, _, _) {
        if (builder != null) {
          return builder(context, args);
        }
        return _RoutePlaceholderScreen(routePath: effectivePath);
      },
      transitionsBuilder: (context, animation, _, child) {
        if (effectivePath == RouteNames.splash ||
            MediaQuery.disableAnimationsOf(context)) {
          return child;
        }
        final curved = CurvedAnimation(
          parent: animation,
          curve: Curves.easeOutCubic,
        );
        return FadeTransition(
          opacity: curved,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: const Offset(0.0, 0.03),
              end: Offset.zero,
            ).animate(curved),
            child: child,
          ),
        );
      },
    );
  }
}

class _RoutePlaceholderScreen extends StatelessWidget {
  const _RoutePlaceholderScreen({required this.routePath});

  final String routePath;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return FocusedPageScaffold(
      title: 'Halaman tidak ditemukan',
      body: Center(
        child: Padding(
          padding: AppSpacing.cardPadding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  color: colors.sky,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  PhosphorIconsRegular.compass,
                  size: 32,
                  color: colors.primaryInk,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              Text(
                'Tautan ini belum tersedia.',
                textAlign: TextAlign.center,
                style: context.servioText.h3.copyWith(
                  color: colors.textPrimary,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              FilledButton(
                onPressed: () => FocusedPageScaffold.popOrFallback(context),
                child: const Text('Kembali'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
