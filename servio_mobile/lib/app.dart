import 'dart:async';
import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import 'core/constants/app_constants.dart';
import 'core/navigation/payment_deep_link_handler.dart';
import 'core/network/api_client.dart';
import 'core/network/token_storage.dart';
import 'core/router/app_router.dart';
import 'core/router/route_guards.dart';
import 'core/router/route_names.dart';
import 'core/router/url_strategy.dart';
import 'core/state/app_controller_registry.dart';
import 'core/state/app_session_controller.dart';
import 'core/theme/app_shadows.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'customer_ui/theme/customer_dimensions.dart';
import 'customer_ui/theme/customer_theme.dart';
import 'customer_ui/theme/customer_type_tokens.dart';
import 'features/account/screens/address_book_screen.dart';
import 'features/account/screens/contact_us_screen.dart';
import 'features/account/screens/customer_settings_screen.dart';
import 'features/account/screens/faq_screen.dart';
import 'features/account/screens/favorites_screen.dart';
import 'features/account/screens/how_it_works_screen.dart';
import 'features/account/screens/profile_detail_screen.dart';
import 'features/account/screens/recommendations_screen.dart';
import 'features/account/screens/security_screen.dart';
import 'features/account/screens/service_logbook_screen.dart';
import 'features/account/screens/support_hub_screen.dart';
import 'features/account/services/favorites_api_service.dart';
import 'features/after_sales/models/after_sales_enums.dart';
import 'features/after_sales/screens/my_reviews_hub_screen.dart';
import 'features/after_sales/screens/order_review_screen.dart';
import 'features/after_sales/screens/return_detail_screen.dart';
import 'features/after_sales/screens/return_eligibility_screen.dart';
import 'features/after_sales/screens/warranties_hub_screen.dart';
import 'features/after_sales/screens/warranty_detail_screen.dart';
import 'features/ai_diagnosis/screens/ai_discovery_tab.dart';
import 'features/ai_diagnosis/services/ai_api_service.dart';
import 'shared/layouts/focused_page_scaffold.dart';
import 'features/auth/models/app_user.dart';
import 'features/auth/screens/forgot_password_screen.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/auth/screens/register_customer_screen.dart';
import 'features/auth/screens/reset_password_screen.dart';
import 'features/bookings/screens/booking_wizard_screen.dart';
import 'features/bookings/screens/bookings_list_screen.dart';
import 'features/cart/screens/cart_screen.dart';
import 'features/chat/screens/chat_inbox_screen.dart';
import 'features/chat/screens/chat_room_screen.dart';
import 'features/checkout/screens/product_checkout_screen.dart';
import 'features/checkout/screens/product_payment_screen.dart';
import 'features/customer_home/screens/customer_phase1_shell_screen.dart';
import 'features/discovery/controllers/discovery_catalog_controller.dart';
import 'features/discovery/screens/categories_screen.dart';
import 'features/discovery/screens/category_detail_screen.dart';
import 'features/discovery/screens/merchant_storefront_screen.dart';
import 'features/discovery/screens/product_detail_screen.dart';
import 'features/discovery/screens/provider_storefront_screen.dart';
import 'features/discovery/screens/service_detail_screen.dart';
import 'features/discovery/screens/unified_search_screen.dart';
import 'features/notifications/screens/customer_notifications_screen.dart';
import 'features/onboarding/screens/onboarding_screen.dart';
import 'features/product_orders/screens/product_order_detail_screen.dart';
import 'features/product_orders/screens/shipment_tracking_screen.dart';
import 'features/service_orders/controllers/service_order_controller.dart';
import 'features/service_orders/models/order_hub_filters.dart';
import 'features/service_orders/screens/live_service_tracking_screen.dart';
import 'features/service_orders/screens/orders_hub_tab.dart';
import 'features/service_orders/screens/proof_review_screen.dart';
import 'features/service_orders/screens/quotation_review_screen.dart';
import 'features/service_orders/screens/service_completion_screen.dart';
import 'features/service_orders/screens/service_order_detail_screen.dart';
import 'features/service_orders/screens/service_payment_screen.dart';
import 'features/spay/screens/spay_wallet_screen.dart';
import 'features/splash/screens/splash_screen.dart';
import 'features/worker_dashboard/screens/worker_phase1_shell_screen.dart';
import 'features/worker_portal/models/worker_portal_enums.dart';
import 'features/worker_portal/screens/worker_guide_screen.dart';
import 'features/worker_portal/screens/worker_job_detail_screen.dart';
import 'features/worker_portal/screens/worker_notifications_screen.dart';

/// Root application widget wiring [ThemeController], [AppSessionController], and [AppRouter].
class ServioApp extends StatefulWidget {
  const ServioApp({
    super.key,
    this.themeController,
    this.sessionController,
    this.discoveryController,
    this.favoritesService,
    this.aiService,
    this.apiClient,
    this.tokenStorage,
    this.controllerRegistry,
    this.initialRouteUri,
  });

  final ThemeController? themeController;
  final AppSessionController? sessionController;
  final DiscoveryCatalogController? discoveryController;
  final FavoritesApiService? favoritesService;
  final AiApiService? aiService;
  final ApiClient? apiClient;
  final TokenStorage? tokenStorage;
  final AppControllerRegistry? controllerRegistry;
  final Uri? initialRouteUri;

  @override
  State<ServioApp> createState() => _ServioAppState();
}

class _ServioAppState extends State<ServioApp> {
  late final ThemeController _themeController;
  late final bool _ownsThemeController;
  late final AppControllerRegistry _reg;
  late final AppRouter _router;
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  late final PaymentDeepLinkCoordinator _deepLinkCoordinator;
  bool _consumedInitialRouteUri = false;

  @override
  void initState() {
    super.initState();
    _ownsThemeController = widget.themeController == null;
    _themeController = widget.themeController ?? ThemeController();
    _reg =
        (widget.controllerRegistry ??
              AppControllerRegistry(
                injectedSessionController: widget.sessionController,
                injectedDiscoveryController: widget.discoveryController,
                injectedFavoritesService: widget.favoritesService,
                injectedAiService: widget.aiService,
                injectedApiClient: widget.apiClient,
                injectedTokenStorage: widget.tokenStorage,
              ))
          ..init();

    if (_ownsThemeController) {
      _themeController.load();
    }

    _router = AppRouter(
      sessionController: _reg.sessionController,
      themeController: _themeController,
      builders: _buildRouteBuilders(),
    );

    _deepLinkCoordinator = PaymentDeepLinkCoordinator(
      onPaymentReturn: _handleDokuDeepLinkReturn,
    );
    unawaited(_deepLinkCoordinator.start());
  }

  Future<void> _handleDokuDeepLinkReturn(DokuCallbackPayload payload) async {
    if (payload.isServiceOrder) {
      if (payload.orderId.isNotEmpty) {
        await _reg.serviceOrderController.syncOrderPaymentRemote(
          payload.orderId,
        );
        _navigatorKey.currentState?.pushNamed(
          RouteNames.servicePayment(payload.orderId),
        );
      }
      return;
    }

    final checkoutId = payload.preferredOrderRef;
    if (checkoutId.isNotEmpty) {
      await _reg.productOrderController.verifyCheckoutPaymentRemote(checkoutId);
      _navigatorKey.currentState?.pushNamed(
        RouteNames.productPayment(checkoutId),
      );
    }
  }

  Uri? _consumeInitialRouteUri() {
    if (_consumedInitialRouteUri) return null;
    _consumedInitialRouteUri = true;
    return widget.initialRouteUri;
  }

  bool _hasActionableInitialRoute(Uri? uri) {
    if (uri == null) return false;
    if (parseDokuWebReturnUri(uri) != null) return true;
    final path = RouteNames.extractPath(uri.toString());
    return path.isNotEmpty &&
        path != '/' &&
        path != RouteNames.splash &&
        path != RouteNames.onboarding;
  }

  Future<void> _handleDokuWebReturn(DokuCallbackPayload payload) async {
    final baseRoute = RouteGuards.resolveInitialRoute(_reg.sessionController);
    final navigator = _navigatorKey.currentState;
    if (navigator == null) return;

    if (baseRoute == RouteNames.login) {
      final target = payload.isServiceOrder && payload.orderId.isNotEmpty
          ? RouteNames.servicePayment(payload.orderId)
          : payload.preferredOrderRef.isNotEmpty
          ? RouteNames.productPayment(payload.preferredOrderRef)
          : RouteNames.customerHome;
      navigator.pushReplacementNamed(
        Uri(
          path: RouteNames.login,
          queryParameters: {'returnUrl': target},
        ).toString(),
      );
      return;
    }

    navigator.pushReplacementNamed(baseRoute);
    if (baseRoute == RouteNames.customerHome) {
      await _handleDokuDeepLinkReturn(payload);
    }
  }

  ServioRouteBuilders _buildRouteBuilders() {
    return ServioRouteBuilders(
      splash: (_, _) {
        final pendingUri = _consumeInitialRouteUri();
        final skipSplashDelay = _hasActionableInitialRoute(pendingUri);
        return SplashScreen(
          session: _reg.sessionController,
          minimumDisplayDuration: skipSplashDelay
              ? Duration.zero
              : const Duration(milliseconds: 1800),
          initialRouteUri: pendingUri,
          onDokuWebReturn: _handleDokuWebReturn,
        );
      },
      onboarding: (_, _) => OnboardingScreen(session: _reg.sessionController),
      login: (_, args) => LoginScreen(
        session: _reg.sessionController,
        returnUrl: args.queryParameters['returnUrl'],
      ),
      register: (_, args) => RegisterCustomerScreen(
        session: _reg.sessionController,
        returnUrl: args.queryParameters['returnUrl'],
      ),
      forgotPassword: (_, _) =>
          ForgotPasswordScreen(session: _reg.sessionController),
      customerHome: (_, _) => _buildCustomerShell(tabIndex: 0),
      workerDashboard: (_, _) => _buildWorkerShell(tabIndex: 0),
      extraBuilders: _buildExtraRoutes(),
      patternBuilders: _buildPatternRoutes(),
    );
  }

  Map<String, ServioRouteBuilder> _buildExtraRoutes() {
    return {
      RouteNames.loginAlias: (_, args) => LoginScreen(
        session: _reg.sessionController,
        returnUrl: args.queryParameters['returnUrl'],
      ),
      RouteNames.registerAlias: (_, args) => RegisterCustomerScreen(
        session: _reg.sessionController,
        returnUrl: args.queryParameters['returnUrl'],
      ),
      RouteNames.resetPassword: (_, args) => ResetPasswordScreen(
        session: _reg.sessionController,
        token: args.queryParameters['token'],
        email: args.queryParameters['email'],
      ),
      '/payments/doku-return': (_, args) => _DokuWebReturnScreen(
        queryParameters: args.queryParameters,
        onResolveReturn: _handleDokuWebReturn,
      ),
      RouteNames.smartDiscovery: (ctx, args) => FocusedPageScaffold(
        title: 'Asisten SERVIO',
        actions: [
          IconButton(
            tooltip: 'Percakapan Baru',
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            onPressed: _reg.aiController.startNewConsultation,
            icon: const Icon(
              PhosphorIconsRegular.arrowCounterClockwise,
              size: 20,
            ),
          ),
        ],
        body: AiDiscoveryTab(
          session: _reg.sessionController,
          controller: _reg.aiController,
          catalogController: _reg.discoveryController,
          compactMode: true,
          initialQuery:
              args.queryParameters['q'] ??
              (args.extra is String ? args.extra as String : null),
          onBackToHome: () => Navigator.of(ctx).maybePop(),
        ),
      ),
      RouteNames.customerOrders: (_, args) {
        final domainParam = args.queryParameters['domain'];
        final isLocked = args.queryParameters['locked'] == '1';
        final initialDomain = switch (domainParam) {
          'product' => OrderHubDomain.product,
          'service' => OrderHubDomain.service,
          _ => OrderHubDomain.all,
        };
        if (!isLocked && domainParam == null) {
          return _buildCustomerShell(
            tabIndex: 3,
            initialOrdersDomain: initialDomain,
          );
        }
        return OrdersHubTab(
          showScaffoldAppBar: true,
          session: _reg.sessionController,
          serviceOrderController: _reg.serviceOrderController,
          productOrderController: _reg.productOrderController,
          afterSalesController: _reg.afterSalesController,
          initialDomain: initialDomain,
          lockDomain: isLocked,
        );
      },
      RouteNames.reviews: (_, args) => MyReviewsHubScreen(
        afterSalesController: _reg.afterSalesController,
        productOrderController: _reg.productOrderController,
        serviceOrderController: _reg.serviceOrderController,
        initialTabIndex: args.queryParameters['tab'] == 'submitted' ? 1 : 0,
      ),
      RouteNames.notifications: (_, _) => CustomerNotificationsScreen(
        showScaffoldAppBar: true,
        session: _reg.sessionController,
        controller: _reg.notificationController,
      ),
      RouteNames.customerAccount: (_, _) => _buildCustomerShell(tabIndex: 4),
      RouteNames.customerSettings: (ctx, _) => CustomerSettingsScreen(
        session: _reg.sessionController,
        themeController: _themeController,
        onLogout: () => _handleCustomerLogout(ctx),
      ),
      RouteNames.workerJobs: (_, args) => _buildWorkerShell(
        tabIndex: 1,
        initialJobsTab: WorkerJobTab.fromQueryParam(
          args.queryParameters['tab'],
        ),
      ),
      RouteNames.workerChat: (_, args) =>
          _buildWorkerShell(tabIndex: 2, chatParams: args.queryParameters),
      RouteNames.workerReviews: (_, _) => _buildWorkerShell(tabIndex: 5),
      RouteNames.workerProfile: (_, _) => _buildWorkerShell(tabIndex: 4),
      RouteNames.workerGuide: (_, _) => const WorkerGuideScreen(),
      RouteNames.workerNotifications: (_, _) =>
          WorkerNotificationsScreen(controller: _reg.workerNotifController),
      RouteNames.categories: (_, args) => CategoriesScreen(
        initialDomainId: args.queryParameters['domain'],
        catalogController: _reg.discoveryController,
      ),
      RouteNames.services: (_, _) => _buildCustomerShell(tabIndex: 1),
      RouteNames.products: (_, args) => _buildCustomerShell(
        tabIndex: 2,
        initialMerchantId: args.queryParameters['merchantId'],
      ),
      RouteNames.search: (_, args) => UnifiedSearchScreen(
        initialQuery: args.queryParameters['q'],
        initialCategory: args.queryParameters['category'],
        session: _reg.sessionController,
        locationController: _reg.locationController,
        cartController: _reg.cartController,
        catalogController: _reg.discoveryController,
      ),
      RouteNames.bookings: (_, _) => BookingsListScreen(
        serviceOrderController: _reg.serviceOrderController,
      ),
      RouteNames.bookingsNew: (_, args) => _buildBookingWizard(args),
      RouteNames.cart: (_, _) => CartScreen(
        cartController: _reg.cartController,
        session: _reg.sessionController,
      ),
      RouteNames.checkoutProducts: (_, args) => ProductCheckoutScreen(
        cartController: _reg.cartController,
        locationController: _reg.locationController,
        session: _reg.sessionController,
        productOrderController: _reg.productOrderController,
        selectedItemKeys: args.queryParameters['items'],
        buyNowItem: args.extra is Map<String, dynamic>
            ? args.extra as Map<String, dynamic>
            : (args.extra is Map
                  ? Map<String, dynamic>.from(args.extra as Map)
                  : null),
      ),
      RouteNames.spay: (_, _) => SPayWalletScreen(
        controller: _reg.spayWalletController,
        productOrderController: _reg.productOrderController,
        serviceOrderController: _reg.serviceOrderController,
      ),
      RouteNames.chat: (_, args) => ChatInboxScreen(
        controller: _reg.chatController,
        catalogController: _reg.discoveryController,
        initialQueryParams: _mergeChatQueryParams(args),
      ),
      RouteNames.warranties: (_, args) {
        final initialTab = switch (args.queryParameters['tab']) {
          'submissions' => 1,
          'refund' => 2,
          'history' => 3,
          _ => 0,
        };
        final domain = args.queryParameters['domain']?.toLowerCase();
        final initialCategory = domain == 'service'
            ? AfterSalesCategory.service
            : AfterSalesCategory.product;
        final lockCategory =
            args.queryParameters['locked'] == '1' &&
            (domain == 'service' || domain == 'product');
        return WarrantiesHubScreen(
          controller: _reg.afterSalesController,
          initialTab: initialTab,
          initialCategory: initialCategory,
          lockCategory: lockCategory,
        );
      },
      RouteNames.returns: (_, _) => WarrantiesHubScreen(
        controller: _reg.afterSalesController,
        initialTab: 2,
      ),
      RouteNames.returnsNew: (_, args) => ReturnEligibilityScreen(
        controller: _reg.afterSalesController,
        initialOrderId: args.queryParameters['orderId'],
      ),
      RouteNames.history: (_, _) =>
          ServiceLogbookScreen(controller: _reg.accountHubController),
      RouteNames.favorites: (_, _) =>
          FavoritesScreen(controller: _reg.accountHubController),
      RouteNames.recommendations: (_, _) =>
          RecommendationsScreen(controller: _reg.accountHubController),
      RouteNames.customerProfile: (_, _) => ProfileDetailScreen(
        session: _reg.sessionController,
        locationController: _reg.locationController,
      ),
      RouteNames.profileAddresses: (_, args) => AddressBookScreen(
        session: _reg.sessionController,
        locationController: _reg.locationController,
        selectAndReturn: args.queryParameters['select'] == '1',
      ),
      RouteNames.security: (ctx, _) => SecurityScreen(
        session: _reg.sessionController,
        accountController: _reg.accountHubController,
        onLoggedOutAll: () =>
            _handleCustomerLogout(ctx, skipRemoteLogout: true),
      ),
      RouteNames.support: (_, _) => const SupportHubScreen(),
      RouteNames.howItWorks: (_, _) => const HowItWorksScreen(),
      RouteNames.faq: (_, _) => const FaqScreen(),
      RouteNames.contact: (_, _) =>
          ContactUsScreen(controller: _reg.accountHubController),
    };
  }

  List<ServioPatternRoute> _buildPatternRoutes() {
    return [
      ServioPatternRoute(
        pattern: '/worker/jobs/:jobId',
        builder: (_, args) => WorkerJobDetailScreen(
          jobId: args.pathParameters['jobId'] ?? '',
          controller: _reg.workerPortalController,
          chatController: _reg.workerChatController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/chat/:id',
        builder: (_, args) => ChatRoomScreen(
          conversationId: args.pathParameters['id'] ?? '',
          controller: _reg.chatController,
          catalogController: _reg.discoveryController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/warranties/:id',
        builder: (_, args) => WarrantyDetailScreen(
          warrantyId: args.pathParameters['id'] ?? '',
          controller: _reg.afterSalesController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/returns/:id',
        builder: (_, args) => ReturnDetailScreen(
          returnId: args.pathParameters['id'] ?? '',
          controller: _reg.afterSalesController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/reviews/:id',
        builder: (_, args) => OrderReviewScreen(
          orderId: args.pathParameters['id'] ?? '',
          controller: _reg.afterSalesController,
          productOrderController: _reg.productOrderController,
          serviceOrderController: _reg.serviceOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/payments/products/:paymentId',
        builder: (_, args) => ProductPaymentScreen(
          paymentId: args.pathParameters['paymentId'] ?? '',
          productOrderController: _reg.productOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/orders/products/:orderId',
        builder: (_, args) => ProductOrderDetailScreen(
          orderId: args.pathParameters['orderId'] ?? '',
          productOrderController: _reg.productOrderController,
          afterSalesController: _reg.afterSalesController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/tracking/shipment/:shipmentId',
        builder: (_, args) => ShipmentTrackingScreen(
          shipmentId: args.pathParameters['shipmentId'] ?? '',
          productOrderController: _reg.productOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/bookings/:id',
        builder: (_, args) => ServiceOrderDetailScreen(
          orderId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
          afterSalesController: _reg.afterSalesController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/orders/:id',
        builder: (_, args) => ServiceOrderDetailScreen(
          orderId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
          afterSalesController: _reg.afterSalesController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/tracking/service/:id',
        builder: (_, args) => LiveServiceTrackingScreen(
          orderId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/quotations/:id',
        builder: (_, args) => QuotationReviewScreen(
          quotationId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/proof/:id',
        builder: (_, args) => ProofReviewScreen(
          orderId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/completion/:id',
        builder: (_, args) => ServiceCompletionScreen(
          orderId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
          afterSalesController: _reg.afterSalesController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/payments/:id',
        builder: (_, args) => ServicePaymentScreen(
          paymentId: args.pathParameters['id'] ?? '',
          serviceOrderController: _reg.serviceOrderController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/categories/:id',
        builder: (_, args) => CategoryDetailScreen(
          categoryId: args.pathParameters['id'] ?? '',
          initialSubcategoryId:
              args.queryParameters['subcategory'] ??
              args.queryParameters['sub'],
          locationController: _reg.locationController,
          cartController: _reg.cartController,
          catalogController: _reg.discoveryController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/services/:id',
        builder: (ctx, args) {
          final id = args.pathParameters['id'] ?? '';
          return ServiceDetailScreen(
            serviceId: id,
            initialCityCode: args.queryParameters['city'],
            session: _reg.sessionController,
            locationController: _reg.locationController,
            cartController: _reg.cartController,
            catalogController: _reg.discoveryController,
            accountController: _reg.accountHubController,
            onRequireAuth: () =>
                _pushLoginWithReturn(ctx, RouteNames.serviceDetail(id)),
          );
        },
      ),
      ServioPatternRoute(
        pattern: '/products/:id',
        builder: (ctx, args) {
          final id = args.pathParameters['id'] ?? '';
          return ProductDetailScreen(
            productId: id,
            session: _reg.sessionController,
            locationController: _reg.locationController,
            cartController: _reg.cartController,
            catalogController: _reg.discoveryController,
            accountController: _reg.accountHubController,
            onRequireAuth: () =>
                _pushLoginWithReturn(ctx, RouteNames.productDetail(id)),
          );
        },
      ),
      ServioPatternRoute(
        pattern: '/providers/:id/storefront',
        builder: (_, args) => ProviderStorefrontScreen(
          providerId: args.pathParameters['id'] ?? '',
          session: _reg.sessionController,
          locationController: _reg.locationController,
          catalogController: _reg.discoveryController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/providers/:id',
        builder: (_, args) => ProviderStorefrontScreen(
          providerId: args.pathParameters['id'] ?? '',
          session: _reg.sessionController,
          locationController: _reg.locationController,
          catalogController: _reg.discoveryController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/merchants/:id/storefront',
        builder: (_, args) => MerchantStorefrontScreen(
          merchantId: args.pathParameters['id'] ?? '',
          session: _reg.sessionController,
          locationController: _reg.locationController,
          cartController: _reg.cartController,
          catalogController: _reg.discoveryController,
        ),
      ),
      ServioPatternRoute(
        pattern: '/merchants/:id',
        builder: (_, args) => MerchantStorefrontScreen(
          merchantId: args.pathParameters['id'] ?? '',
          session: _reg.sessionController,
          locationController: _reg.locationController,
          cartController: _reg.cartController,
          catalogController: _reg.discoveryController,
        ),
      ),
    ];
  }

  Map<String, String> _mergeChatQueryParams(RouteArguments args) {
    final merged = Map<String, String>.from(args.queryParameters);
    final extra = args.extra;
    if (extra is String && extra.trim().isNotEmpty) {
      merged.putIfAbsent('partnerId', () => extra.trim());
    } else if (extra is Map) {
      for (final entry in extra.entries) {
        final key = entry.key.toString().trim();
        final value = entry.value?.toString().trim();
        if (key.isNotEmpty && value != null && value.isNotEmpty) {
          merged.putIfAbsent(key, () => value);
        }
      }
    }
    if (!merged.containsKey('partnerId') &&
        merged.containsKey('organizationId')) {
      merged['partnerId'] = merged['organizationId']!;
    }
    if (!merged.containsKey('partnerName') && merged.containsKey('target')) {
      merged['partnerName'] = merged['target']!;
    }
    return merged;
  }

  void _pushLoginWithReturn(BuildContext context, String returnUrl) {
    Navigator.of(context).pushNamed(
      Uri(
        path: RouteNames.login,
        queryParameters: {'returnUrl': returnUrl},
      ).toString(),
    );
  }

  BookingWizardScreen _buildBookingWizard(RouteArguments args) {
    final seed = _reg.resolveBookingSeed(
      query: args.queryParameters,
      extra: args.extra,
    );
    return BookingWizardScreen(
      serviceOrderController: _reg.serviceOrderController,
      locationController: _reg.locationController,
      catalogController: _reg.discoveryController,
      serviceId: seed.serviceId,
      providerId: seed.providerId,
      cityCode: seed.cityCode,
      rebookOrderId: seed.rebookOrderId,
    );
  }

  Future<void> _handleCustomerLogout(
    BuildContext context, {
    bool skipRemoteLogout = false,
  }) async {
    final navigator = Navigator.of(context);
    _reg.resetForLogout();
    if (!skipRemoteLogout) {
      await _reg.sessionController.logout();
    }
    if (!mounted) return;
    replaceBrowserPath(RouteNames.login);
    navigator.pushNamedAndRemoveUntil(RouteNames.login, (_) => false);
  }

  CustomerPhase1ShellScreen _buildCustomerShell({
    String? initialMerchantId,
    required int tabIndex,
    String? initialAiQuery,
    OrderHubDomain initialOrdersDomain = OrderHubDomain.all,
  }) {
    return CustomerPhase1ShellScreen(
      initialMerchantId: initialMerchantId,
      session: _reg.sessionController,
      themeController: _themeController,
      locationController: _reg.locationController,
      cartController: _reg.cartController,
      aiController: _reg.aiController,
      serviceOrderController: _reg.serviceOrderController,
      productOrderController: _reg.productOrderController,
      spayWalletController: _reg.spayWalletController,
      notificationController: _reg.notificationController,
      chatController: _reg.chatController,
      afterSalesController: _reg.afterSalesController,
      accountHubController: _reg.accountHubController,
      catalogController: _reg.discoveryController,
      initialTabIndex: tabIndex,
      initialAiQuery: initialAiQuery,
      initialOrdersDomain: initialOrdersDomain,
    );
  }

  WorkerPhase1ShellScreen _buildWorkerShell({
    required int tabIndex,
    WorkerJobTab initialJobsTab = WorkerJobTab.incoming,
    Map<String, String>? chatParams,
  }) {
    return WorkerPhase1ShellScreen(
      session: _reg.sessionController,
      themeController: _themeController,
      workerController: _reg.workerPortalController,
      notificationController: _reg.workerNotifController,
      chatController: _reg.workerChatController,
      initialTabIndex: tabIndex,
      initialJobsTab: initialJobsTab,
      initialChatParams: chatParams,
    );
  }

  @override
  void dispose() {
    _deepLinkCoordinator.dispose();
    _reg.dispose();
    if (_ownsThemeController) {
      _themeController.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _themeController,
      builder: (context, _) {
        return MaterialApp(
          navigatorKey: _navigatorKey,
          title: AppConstants.brandName,
          debugShowCheckedModeBanner: false,
          scrollBehavior: const _ServioWebScrollBehavior(),
          theme: AppTheme.light(),
          darkTheme: AppTheme.dark(),
          themeMode: _themeController.themeMode,
          initialRoute: RouteNames.splash,
          onGenerateRoute: (settings) {
            final route = _router.onGenerateRoute(settings);
            final requestedPath = RouteNames.extractPath(settings.name);
            final effectivePath = RouteNames.extractPath(route.settings.name);
            final shouldWrapCustomerTheme =
                !RouteGuards.isWorkerRoute(requestedPath) &&
                !RouteGuards.isWorkerRoute(effectivePath) &&
                (_reg.sessionController.currentRole == ServioRole.customer ||
                    _reg.sessionController.currentRole == ServioRole.guest);
            if (!shouldWrapCustomerTheme) {
              return route;
            }
            if (route is PageRouteBuilder<dynamic>) {
              return PageRouteBuilder<dynamic>(
                settings: route.settings,
                transitionDuration: route.transitionDuration,
                reverseTransitionDuration: route.reverseTransitionDuration,
                pageBuilder: (ctx, anim, secAnim) => CustomerThemeScope(
                  child: route.pageBuilder(ctx, anim, secAnim),
                ),
                transitionsBuilder: route.transitionsBuilder,
              );
            }
            return route;
          },
          builder: (context, child) {
            if (!kIsWeb || child == null) {
              return child ?? const SizedBox.shrink();
            }
            return _ServioResponsiveWebViewport(child: child);
          },
        );
      },
    );
  }
}

class _ServioWebScrollBehavior extends MaterialScrollBehavior {
  const _ServioWebScrollBehavior();

  @override
  Set<PointerDeviceKind> get dragDevices => const {
    PointerDeviceKind.touch,
    PointerDeviceKind.mouse,
    PointerDeviceKind.trackpad,
    PointerDeviceKind.stylus,
    PointerDeviceKind.unknown,
  };
}

class _ServioResponsiveWebViewport extends StatelessWidget {
  const _ServioResponsiveWebViewport({required this.child});

  final Widget child;

  static const double _desktopBreakpointWidth = 960;
  static const double _maxShellWidth = 960;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth <= _desktopBreakpointWidth) {
          return child;
        }
        final theme = Theme.of(context);
        final mq = MediaQuery.of(context);
        return ColoredBox(
          color: theme.colorScheme.surfaceContainerLow,
          child: Center(
            child: Container(
              width: _maxShellWidth,
              height: constraints.maxHeight,
              decoration: BoxDecoration(
                color: theme.scaffoldBackgroundColor,
                border: Border.symmetric(
                  vertical: BorderSide(color: theme.colorScheme.outline),
                ),
                boxShadow: AppShadows.lg(theme.brightness == Brightness.dark),
              ),
              clipBehavior: Clip.antiAlias,
              child: MediaQuery(
                data: mq.copyWith(size: Size(_maxShellWidth, mq.size.height)),
                child: child,
              ),
            ),
          ),
        );
      },
    );
  }
}

class _DokuWebReturnScreen extends StatefulWidget {
  const _DokuWebReturnScreen({
    required this.queryParameters,
    required this.onResolveReturn,
  });

  final Map<String, String> queryParameters;
  final Future<void> Function(DokuCallbackPayload payload) onResolveReturn;

  @override
  State<_DokuWebReturnScreen> createState() => _DokuWebReturnScreenState();
}

class _DokuWebReturnScreenState extends State<_DokuWebReturnScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final payload = parseDokuWebReturnUri(
        Uri(
          path: '/payments/doku-return',
          queryParameters: widget.queryParameters,
        ),
      );
      if (payload != null) {
        unawaited(widget.onResolveReturn(payload));
      } else {
        Navigator.of(context).pushReplacementNamed(RouteNames.customerHome);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Scaffold(
      backgroundColor: c.surfacePage,
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.s6),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox(
                  width: 36,
                  height: 36,
                  child: CircularProgressIndicator(
                    strokeWidth: 3,
                    color: c.actionPrimary,
                  ),
                ),
                const SizedBox(height: CustomerSpace.s4),
                Text(
                  'Sedang memeriksa status pembayaran...',
                  textAlign: TextAlign.center,
                  style: CustomerTypeTokens.heading3.copyWith(
                    color: c.textPrimary,
                  ),
                ),
                const SizedBox(height: CustomerSpace.s2),
                Text(
                  'Mohon tunggu sebentar, jangan tutup halaman ini.',
                  textAlign: TextAlign.center,
                  style: CustomerTypeTokens.body.copyWith(
                    color: c.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
