import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../features/account/controllers/account_hub_controller.dart';
import '../../features/account/services/favorites_api_service.dart';
import '../../features/after_sales/controllers/after_sales_controller.dart';
import '../../features/after_sales/services/after_sales_api_service.dart';
import '../../features/ai_diagnosis/controllers/ai_diagnosis_controller.dart';
import '../../features/ai_diagnosis/services/ai_api_service.dart';
import '../../features/auth/models/app_user.dart';
import '../../features/auth/services/auth_api_service.dart';
import '../../features/chat/controllers/chat_controller.dart';
import '../../features/chat/services/chat_api_service.dart';
import '../../features/chat/services/reverb_socket_client.dart';
import '../../features/discovery/controllers/discovery_catalog_controller.dart';
import '../../features/discovery/services/discovery_api_service.dart';
import '../../features/location/services/address_api_service.dart';
import '../../features/notifications/controllers/customer_notification_controller.dart';
import '../../features/notifications/services/notifications_api_service.dart';
import '../../features/product_orders/controllers/product_order_controller.dart';
import '../../features/product_orders/services/order_barang_api_service.dart';
import '../../features/service_orders/controllers/service_order_controller.dart';
import '../../features/service_orders/services/order_jasa_api_service.dart';
import '../../features/spay/controllers/spay_wallet_controller.dart';
import '../../features/spay/services/finance_api_service.dart';
import '../../features/worker_portal/controllers/worker_notification_controller.dart';
import '../../features/worker_portal/controllers/worker_portal_controller.dart';
import '../../features/worker_portal/services/worker_identity_api_service.dart';
import '../../features/worker_portal/services/worker_location_sync_helper.dart';
import '../network/api_client.dart';
import '../network/api_config.dart';
import '../network/api_exception.dart';
import '../network/token_storage.dart';
import 'app_session_controller.dart';
import 'cart_controller.dart';
import 'location_controller.dart';

/// Centralizes lifecycle, live session sync, and logout reset for [ServioApp] controllers.
class AppControllerRegistry with WidgetsBindingObserver {
  AppControllerRegistry({
    AppSessionController? injectedSessionController,
    DiscoveryCatalogController? injectedDiscoveryController,
    FavoritesApiService? injectedFavoritesService,
    AiApiService? injectedAiService,
    ApiClient? injectedApiClient,
    TokenStorage? injectedTokenStorage,
    LocationController? injectedLocationController,
    CartController? injectedCartController,
    AiDiagnosisController? injectedAiController,
    ServiceOrderController? injectedServiceOrderController,
    SPayWalletController? injectedSpayWalletController,
    AfterSalesController? injectedAfterSalesController,
    ProductOrderController? injectedProductOrderController,
    CustomerNotificationController? injectedNotificationController,
    ChatController? injectedChatController,
    AccountHubController? injectedAccountHubController,
    WorkerPortalController? injectedWorkerPortalController,
    WorkerNotificationController? injectedWorkerNotificationController,
    ChatController? injectedWorkerChatController,
  }) : _ownsSessionController = injectedSessionController == null,
       _ownsDiscoveryController = injectedDiscoveryController == null,
       _ownsFavoritesService = injectedFavoritesService == null,
       _ownsAiService = injectedAiService == null,
       _ownsApiClient = injectedApiClient == null {
    tokenStorage = injectedTokenStorage ?? TokenStorage();
    apiClient =
        injectedApiClient ??
        ApiClient(
          tokenStorage: tokenStorage,
          onUnauthorizedUri: _handleApiUnauthorized,
        );
    sessionController =
        injectedSessionController ??
        AppSessionController(
          authService: AuthApiService(
            client: apiClient,
            tokenStorage: tokenStorage,
          ),
          tokenStorage: tokenStorage,
        );
    _wasAuthenticated = sessionController.isAuthenticated;

    favoritesService =
        injectedFavoritesService ?? FavoritesApiService(client: apiClient);
    aiService = injectedAiService ?? AiApiService(tokenStorage: tokenStorage);
    orderBarangService = OrderBarangApiService(client: apiClient);
    financeService = FinanceApiService(client: apiClient);
    orderJasaService = OrderJasaApiService(client: apiClient);
    workerIdentityService = WorkerIdentityApiService(client: apiClient);
    workerLocationHelper = WorkerLocationSyncHelper(
      workerIdentityApi: workerIdentityService,
      orderJasaApi: orderJasaService,
    );
    afterSalesService = AfterSalesApiService(client: apiClient);
    notificationService = NotificationsApiService(client: apiClient);
    chatService = ChatApiService(client: apiClient);
    reverbClient = ReverbSocketClient();
    discoveryController =
        injectedDiscoveryController ??
        DiscoveryCatalogController(
          apiService: DiscoveryApiService(tokenStorage: tokenStorage),
          useRemoteApi: sessionController.isLiveAuth,
        );

    locationController =
        injectedLocationController ??
        LocationController(
          addressService: AddressApiService(
            client: apiClient,
            tokenStorage: tokenStorage,
          ),
          canUseRemote: () => hasLiveSession,
        );
    cartController =
        injectedCartController ??
        CartController(
          apiService: orderBarangService,
          canUseRemote: () => hasLiveSession,
        );
    aiController =
        injectedAiController ??
        AiDiagnosisController(
          aiService: aiService,
          canUseRemote: () => hasLiveSession,
          customerIdProvider: () => sessionController.currentUser?.id,
        );
    serviceOrderController =
        injectedServiceOrderController ??
        ServiceOrderController(
          apiService: orderJasaService,
          financeApiService: financeService,
          canUseRemote: () => hasLiveSession,
        );
    spayWalletController =
        injectedSpayWalletController ??
        SPayWalletController(
          apiService: financeService,
          canUseRemote: () => hasLiveSession,
        );
    afterSalesController =
        injectedAfterSalesController ??
        AfterSalesController(
          spayWalletController: spayWalletController,
          apiService: afterSalesService,
          canUseRemote: () => hasLiveSession,
        );
    productOrderController =
        injectedProductOrderController ??
        ProductOrderController(
          spayWalletController: spayWalletController,
          afterSalesController: afterSalesController,
          apiService: orderBarangService,
          financeApiService: financeService,
          canUseRemote: () => hasLiveSession,
        );
    notificationController =
        injectedNotificationController ??
        CustomerNotificationController(
          apiService: notificationService,
          canUseRemote: () => hasLiveSession,
        );
    chatController =
        injectedChatController ??
        ChatController(
          apiService: chatService,
          reverbClient: reverbClient,
          canUseRemote: () => hasLiveSession,
          currentUserIdProvider: () => sessionController.currentUser?.id,
        );
    accountHubController =
        injectedAccountHubController ??
        AccountHubController(
          authService: sessionController.authService,
          aiService: aiService,
          favoritesService: favoritesService,
          orderJasaApiService: orderJasaService,
          canUseRemote: () => hasLiveSession,
        );
    workerPortalController =
        injectedWorkerPortalController ??
        WorkerPortalController(
          orderJasaApi: orderJasaService,
          workerIdentityApi: workerIdentityService,
          afterSalesApi: afterSalesService,
          locationHelper: workerLocationHelper,
          canUseRemote: () => hasLiveSession && sessionController.isWorker,
          organizationNameProvider: () =>
              sessionController.currentUser?.organizationName,
        );
    workerNotifController =
        injectedWorkerNotificationController ??
        WorkerNotificationController(
          apiService: notificationService,
          canUseRemote: () => hasLiveSession,
        );
    workerChatController =
        injectedWorkerChatController ??
        ChatController(
          apiService: chatService,
          reverbClient: reverbClient,
          canUseRemote: () => hasLiveSession,
          currentUserIdProvider: () => sessionController.currentUser?.id,
        );
  }

  final bool _ownsSessionController;
  final bool _ownsDiscoveryController;
  final bool _ownsFavoritesService;
  final bool _ownsAiService;
  final bool _ownsApiClient;

  late final TokenStorage tokenStorage;
  late final ApiClient apiClient;
  late final AppSessionController sessionController;
  late final DiscoveryCatalogController discoveryController;
  late final FavoritesApiService favoritesService;
  late final AiApiService aiService;
  late final OrderBarangApiService orderBarangService;
  late final FinanceApiService financeService;
  late final OrderJasaApiService orderJasaService;
  late final WorkerIdentityApiService workerIdentityService;
  late final WorkerLocationSyncHelper workerLocationHelper;
  late final AfterSalesApiService afterSalesService;
  late final NotificationsApiService notificationService;
  late final ChatApiService chatService;
  late final ReverbSocketClient reverbClient;
  late final LocationController locationController;
  late final CartController cartController;
  late final AiDiagnosisController aiController;
  late final ServiceOrderController serviceOrderController;
  late final SPayWalletController spayWalletController;
  late final AfterSalesController afterSalesController;
  late final ProductOrderController productOrderController;
  late final CustomerNotificationController notificationController;
  late final ChatController chatController;
  late final AccountHubController accountHubController;
  late final WorkerPortalController workerPortalController;
  late final WorkerNotificationController workerNotifController;
  late final ChatController workerChatController;

  bool hasLiveSession = false;
  bool _wasAuthenticated = false;
  String? _syncedUserId;
  Future<void>? _unauthorizedVerification;
  Timer? _foregroundSyncTimer;
  bool _resumeSyncInFlight = false;
  DateTime? _lastResumeSyncAt;
  bool _observerAttached = false;

  Future<void> _handleApiUnauthorized(Uri uri) async {
    if (!sessionController.isAuthenticated || !sessionController.isLiveAuth) {
      return;
    }
    final identityUri = Uri.tryParse(ApiConfig.identityBaseUrl);
    final normalizedIdentityBasePath =
        identityUri?.path.replaceFirst(RegExp(r'/+$'), '') ?? '';
    final isIdentityAuthEndpoint =
        identityUri != null &&
        uri.host == identityUri.host &&
        uri.port == identityUri.port &&
        uri.path.startsWith('$normalizedIdentityBasePath/auth');
    if (isIdentityAuthEndpoint) {
      await sessionController.handleUnauthorized();
      return;
    }

    final inFlight = _unauthorizedVerification;
    if (inFlight != null) {
      await inFlight;
      return;
    }

    final future = () async {
      final token = await tokenStorage.readToken();
      if (token == null || token.isEmpty) {
        await sessionController.handleUnauthorized();
        return;
      }
      final probeClient = ApiClient(
        tokenStorage: tokenStorage,
        timeout: const Duration(seconds: 12),
      );
      try {
        final probeAuth = AuthApiService(
          client: probeClient,
          tokenStorage: tokenStorage,
        );
        final user = await probeAuth.fetchMe();
        if (user.role == ServioRole.guest) {
          await sessionController.handleUnauthorized();
        }
      } on ApiException catch (e) {
        if (e.isUnauthorized) {
          await sessionController.handleUnauthorized();
        }
      } catch (_) {
        // Keep active session when identity check encounters transient errors.
      } finally {
        probeClient.close();
        _unauthorizedVerification = null;
      }
    }();

    _unauthorizedVerification = future;
    await future;
  }

  Future<void> _runSyncStep(Future<void> Function() task) async {
    try {
      await task();
    } catch (_) {
      // Individual controllers retain error state; avoid failing sibling waves.
    }
  }

  /// Attaches session listeners and starts initial live catalog/session sync.
  void init() {
    sessionController.addListener(_onSessionChanged);
    try {
      WidgetsBinding.instance.addObserver(this);
      _observerAttached = true;
    } catch (_) {
      // Safe when initialized in pure Dart unit tests without WidgetsBinding.
    }
    _foregroundSyncTimer?.cancel();
    _foregroundSyncTimer = Timer.periodic(
      const Duration(seconds: 45),
      (_) => unawaited(refreshOnResume()),
    );
    hasLiveSession =
        sessionController.isLiveAuth &&
        sessionController.isAuthenticated &&
        sessionController.hasLiveSessionToken;
    if (sessionController.isLiveAuth && discoveryController.useRemoteApi) {
      final active = locationController.activeLocation;
      unawaited(
        Future<void>.microtask(
          () => discoveryController.loadInitialCatalog(
            lat: active.latitude,
            lng: active.longitude,
            cityCode: active.cityCode,
          ),
        ),
      );
      if (!sessionController.isWorker) {
        unawaited(
          Future<void>.microtask(() async {
            final res = await locationController.autoDetectGpsOnLaunch();
            if (res != null && res.success) {
              final gpsLoc = locationController.activeLocation;
              await discoveryController.loadInitialCatalog(
                lat: gpsLoc.latitude,
                lng: gpsLoc.longitude,
                cityCode: gpsLoc.cityCode,
              );
            }
          }),
        );
      }
    }
    if (sessionController.isAuthenticated) {
      unawaited(refreshLiveSessionSync());
    }
  }

  void _onSessionChanged() {
    if (!sessionController.isAuthenticated) {
      if (_wasAuthenticated) {
        _wasAuthenticated = false;
        resetForLogout();
      }
      return;
    }
    _wasAuthenticated = true;
    hasLiveSession =
        sessionController.isLiveAuth &&
        sessionController.isAuthenticated &&
        sessionController.hasLiveSessionToken;
    unawaited(refreshLiveSessionSync());
  }

  /// Syncs remote addresses, device sessions, favorites, and recommendations on live login.
  Future<void> refreshLiveSessionSync() async {
    hasLiveSession =
        sessionController.isLiveAuth &&
        sessionController.isAuthenticated &&
        sessionController.hasLiveSessionToken;
    final token = await tokenStorage.readToken();
    final nextLive =
        sessionController.isLiveAuth &&
        sessionController.isAuthenticated &&
        token != null &&
        token.isNotEmpty;
    hasLiveSession = nextLive;
    final uid = sessionController.currentUser?.id;
    if (nextLive && uid != null && _syncedUserId != uid) {
      _syncedUserId = uid;
      if (sessionController.isWorker) {
        await Future.wait(
          [
            workerPortalController.syncRemote,
            workerNotifController.syncRemote,
            workerChatController.syncInboxRemote,
          ].map(_runSyncStep),
        );
        return;
      }
      // Ensure customer GPS auto-detection runs upon login and is not clobbered by saved addresses.
      locationController.prepareAutoGpsOnLogin();
      unawaited(
        locationController.autoDetectGpsOnLaunch().then((res) {
          if (res != null &&
              res.success &&
              discoveryController.useRemoteApi &&
              sessionController.isAuthenticated &&
              !sessionController.isWorker) {
            final active = locationController.activeLocation;
            return discoveryController.loadInitialCatalog(
              lat: active.latitude,
              lng: active.longitude,
              cityCode: active.cityCode,
            );
          }
          return null;
        }),
      );
      // Sync only data visible on Home/header/orders in paced waves to avoid
      // saturating shared PHP-FPM workers behind the microservice gateway.
      final waves = <List<Future<void> Function()>>[
        [
          locationController.syncAddressesFromBackend,
          cartController.syncFromRemote,
          serviceOrderController.syncOrdersFromRemote,
        ],
        [
          productOrderController.syncOrdersFromRemote,
          notificationController.syncRemote,
          chatController.syncInboxRemote,
        ],
        [
          spayWalletController.refreshWalletRemote,
          afterSalesController.syncFromRemote,
        ],
      ];
      for (final wave in waves) {
        if (!sessionController.isAuthenticated || _syncedUserId != uid) {
          return;
        }
        await Future.wait(wave.map(_runSyncStep));
      }
    }
  }

  /// Refreshes active session data on foreground resume or periodic foreground tick.
  Future<void> refreshOnResume({bool force = false}) async {
    if (_resumeSyncInFlight) return;
    if (!sessionController.isLiveAuth || !sessionController.isAuthenticated) {
      return;
    }
    try {
      final lifecycle = WidgetsBinding.instance.lifecycleState;
      if (lifecycle != null && lifecycle != AppLifecycleState.resumed) {
        return;
      }
    } catch (_) {
      // Safe outside Flutter widget binding.
    }
    final token = await tokenStorage.readToken();
    final nextLive =
        sessionController.isLiveAuth &&
        sessionController.isAuthenticated &&
        token != null &&
        token.isNotEmpty;
    hasLiveSession = nextLive;
    if (!nextLive) return;

    final now = DateTime.now();
    if (!force &&
        _lastResumeSyncAt != null &&
        now.difference(_lastResumeSyncAt!) < const Duration(seconds: 4)) {
      return;
    }
    _lastResumeSyncAt = now;
    _resumeSyncInFlight = true;
    try {
      if (sessionController.isWorker) {
        await Future.wait(
          [
            workerPortalController.syncRemote,
            workerNotifController.syncRemote,
            () => workerChatController.syncInboxRemote(silent: true),
          ].map(_runSyncStep),
        );
        return;
      }

      final waves = <List<Future<void> Function()>>[
        [
          () => serviceOrderController.syncOrdersFromRemote(silent: true),
          () => productOrderController.syncOrdersFromRemote(silent: true),
          cartController.syncFromRemote,
        ],
        [
          notificationController.syncRemote,
          () => chatController.syncInboxRemote(silent: true),
        ],
        [
          afterSalesController.syncFromRemote,
          spayWalletController.refreshWalletRemote,
        ],
      ];
      for (final wave in waves) {
        if (!sessionController.isAuthenticated) return;
        await Future.wait(wave.map(_runSyncStep));
      }
    } finally {
      _resumeSyncInFlight = false;
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(refreshOnResume());
    }
  }

  /// Resolves booking wizard seed fields supporting live & deep-link IDs cleanly.
  ({
    String? serviceId,
    String? providerId,
    String? cityCode,
    String? rebookOrderId,
  })
  resolveBookingSeed({
    required Map<String, String> query,
    required Object? extra,
  }) {
    final extraMap = extra is Map ? extra : null;
    var serviceId =
        _nonEmpty(query['serviceId']) ??
        _nonEmpty(extraMap?['serviceId']?.toString());
    var providerId =
        _nonEmpty(query['providerId']) ??
        _nonEmpty(extraMap?['providerId']?.toString());
    final cityCode =
        _nonEmpty(query['cityCode']) ??
        _nonEmpty(query['city']) ??
        _nonEmpty(extraMap?['cityCode']?.toString()) ??
        _nonEmpty(extraMap?['city']?.toString());
    var rebookOrderId =
        _nonEmpty(query['rebookOrderId']) ??
        _nonEmpty(query['rebook']) ??
        _nonEmpty(extraMap?['rebookOrderId']?.toString()) ??
        _nonEmpty(extraMap?['rebook']?.toString());

    if (extra is String && extra.trim().isNotEmpty) {
      final rawExtra = extra.trim();
      if (discoveryController.findServiceById(rawExtra) != null) {
        serviceId ??= rawExtra;
      } else if (discoveryController.findProviderById(rawExtra) != null ||
          rawExtra.startsWith('prv-')) {
        providerId ??= rawExtra;
      } else if (rawExtra.startsWith('ord-')) {
        rebookOrderId ??= rawExtra;
      } else {
        serviceId ??= rawExtra;
      }
    }

    return (
      serviceId: serviceId,
      providerId: providerId,
      cityCode: cityCode,
      rebookOrderId: rebookOrderId,
    );
  }

  static String? _nonEmpty(String? value) {
    final trimmed = value?.trim();
    if (trimmed == null || trimmed.isEmpty) return null;
    return trimmed;
  }

  /// Clears authenticated customer caches and resets state for logout.
  void resetForLogout() {
    hasLiveSession = false;
    _syncedUserId = null;
    _lastResumeSyncAt = null;
    cartController.resetForLogout();
    locationController.resetToDefault();
    serviceOrderController.resetForLogout();
    productOrderController.resetForLogout();
    spayWalletController.resetForLogout();
    notificationController.resetForLogout();
    workerPortalController.resetForLogout();
    workerNotifController.resetForLogout();
    chatController.resetForLogout();
    workerChatController.resetForLogout();
    afterSalesController.resetForLogout();
    accountHubController.resetForLogout();
  }

  /// Disposes owned controllers and HTTP clients cleanly.
  void dispose() {
    _foregroundSyncTimer?.cancel();
    _foregroundSyncTimer = null;
    if (_observerAttached) {
      _observerAttached = false;
      try {
        WidgetsBinding.instance.removeObserver(this);
      } catch (_) {}
    }
    sessionController.removeListener(_onSessionChanged);
    if (_ownsApiClient) {
      apiClient.close();
    }
    if (_ownsFavoritesService) {
      favoritesService.close();
    }
    if (_ownsAiService) {
      aiService.close();
    }
    if (_ownsDiscoveryController) {
      discoveryController.dispose();
    }
    unawaited(reverbClient.dispose());
    unawaited(workerLocationHelper.dispose());
    locationController.dispose();
    cartController.dispose();
    aiController.dispose();
    serviceOrderController.dispose();
    productOrderController.dispose();
    spayWalletController.dispose();
    notificationController.dispose();
    chatController.dispose();
    afterSalesController.dispose();
    accountHubController.dispose();
    workerPortalController.dispose();
    workerNotifController.dispose();
    workerChatController.dispose();
    if (_ownsSessionController) {
      sessionController.dispose();
    }
  }
}
