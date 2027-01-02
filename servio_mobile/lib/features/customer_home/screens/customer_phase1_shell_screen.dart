import 'dart:async';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/router/url_strategy.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/customer_shell_scaffold.dart';
import '../../../shared/widgets/servio_count_badge.dart';
import '../../account/controllers/account_hub_controller.dart';
import '../../account/screens/customer_account_hub_tab.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../../ai_diagnosis/controllers/ai_diagnosis_controller.dart';
import '../../chat/controllers/chat_controller.dart';
import '../../discovery/controllers/discovery_catalog_controller.dart';
import '../../discovery/screens/products_catalog_screen.dart';
import '../../discovery/screens/services_catalog_screen.dart';
import '../../location/widgets/location_picker_sheet.dart';
import '../../notifications/controllers/customer_notification_controller.dart';
import '../../product_orders/controllers/product_order_controller.dart';
import '../../service_orders/controllers/service_order_controller.dart';
import '../../service_orders/models/order_hub_filters.dart';
import '../../service_orders/models/product_order_summary_model.dart';
import '../../service_orders/models/service_order_enums.dart';
import '../../service_orders/screens/orders_hub_tab.dart';
import '../../spay/controllers/spay_wallet_controller.dart';
import 'customer_home_tab.dart';

/// Persistent 5-tab Customer shell implementing `prompt.md` §3.1:
/// **Beranda | Jasa | Produk | Pesanan | Akun**.
class CustomerPhase1ShellScreen extends StatefulWidget {
  const CustomerPhase1ShellScreen({
    super.key,
    required this.session,
    this.themeController,
    this.locationController,
    this.cartController,
    this.aiController,
    this.serviceOrderController,
    this.productOrderController,
    this.spayWalletController,
    this.notificationController,
    this.chatController,
    this.afterSalesController,
    this.accountHubController,
    this.catalogController,
    this.initialTabIndex = 0,
    this.initialAiQuery,
    this.initialMerchantId,
    this.initialOrdersDomain = OrderHubDomain.all,
  });

  final AppSessionController session;
  final ThemeController? themeController;
  final LocationController? locationController;
  final CartController? cartController;
  final AiDiagnosisController? aiController;
  final ServiceOrderController? serviceOrderController;
  final ProductOrderController? productOrderController;
  final SPayWalletController? spayWalletController;
  final CustomerNotificationController? notificationController;
  final ChatController? chatController;
  final AfterSalesController? afterSalesController;
  final AccountHubController? accountHubController;
  final DiscoveryCatalogController? catalogController;
  final int initialTabIndex;
  final String? initialAiQuery;
  final String? initialMerchantId;
  final OrderHubDomain initialOrdersDomain;

  @override
  State<CustomerPhase1ShellScreen> createState() =>
      _CustomerPhase1ShellScreenState();
}

class _CustomerPhase1ShellScreenState extends State<CustomerPhase1ShellScreen> {
  final GlobalKey _homeCartHeaderKey = GlobalKey();
  final GlobalKey _productsCartHeaderKey = GlobalKey();
  late int _currentIndex;
  late bool _wasGuest;
  String? _gpsPromptMessage;
  bool _gpsPromptServiceDisabled = false;
  bool _gpsPromptDeniedForever = false;
  ThemeController? _ownedThemeController;
  LocationController? _ownedLocationController;
  CartController? _ownedCartController;
  ServiceOrderController? _ownedServiceOrderController;
  SPayWalletController? _ownedSPayWalletController;
  CustomerNotificationController? _ownedNotificationController;
  ChatController? _ownedChatController;
  AfterSalesController? _ownedAfterSalesController;
  AccountHubController? _ownedAccountHubController;
  final Map<int, DateTime> _lastTabRefreshAt = <int, DateTime>{};

  ThemeController get _themeController =>
      widget.themeController ?? (_ownedThemeController ??= ThemeController());

  LocationController get _locationController =>
      widget.locationController ??
      (_ownedLocationController ??= LocationController());

  CartController get _cartController =>
      widget.cartController ?? (_ownedCartController ??= CartController());

  ServiceOrderController get _serviceOrderController =>
      widget.serviceOrderController ??
      (_ownedServiceOrderController ??= ServiceOrderController());

  SPayWalletController get _spayWalletController =>
      widget.spayWalletController ??
      (_ownedSPayWalletController ??= SPayWalletController());

  CustomerNotificationController get _notificationController =>
      widget.notificationController ??
      (_ownedNotificationController ??= CustomerNotificationController());

  ChatController get _chatController =>
      widget.chatController ?? (_ownedChatController ??= ChatController());

  AfterSalesController get _afterSalesController =>
      widget.afterSalesController ??
      (_ownedAfterSalesController ??= AfterSalesController(
        spayWalletController: _spayWalletController,
      ));

  AccountHubController get _accountHubController =>
      widget.accountHubController ??
      (_ownedAccountHubController ??= AccountHubController());

  @override
  void initState() {
    super.initState();
    _currentIndex = widget.initialTabIndex.clamp(0, 4);
    _wasGuest = widget.session.isGuest;
    widget.session.addListener(_onSessionChanged);
    _locationController.addListener(_onLocationChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(_runAutoGpsOnLaunch());
    });
  }

  void _onSessionChanged() {
    if (!mounted) return;
    final isNowGuest = widget.session.isGuest;
    if (_wasGuest && !isNowGuest && !widget.session.isWorker) {
      _wasGuest = false;
      _locationController.prepareAutoGpsOnLogin();
      unawaited(_runAutoGpsOnLaunch());
    } else {
      _wasGuest = isNowGuest;
    }
  }

  void _onLocationChanged() {
    if (!mounted) return;
    if (_locationController.isGpsActive && _gpsPromptMessage != null) {
      setState(() {
        _gpsPromptMessage = null;
        _gpsPromptServiceDisabled = false;
        _gpsPromptDeniedForever = false;
      });
    }
  }

  Future<void> _runAutoGpsOnLaunch() async {
    final res = await _locationController.autoDetectGpsOnLaunch();
    if (!mounted || res == null) return;
    if (res.success) {
      final active = _locationController.activeLocation;
      setState(() => _gpsPromptMessage = null);
      if (widget.catalogController?.useRemoteApi == true) {
        unawaited(
          widget.catalogController!.loadInitialCatalog(
            lat: active.latitude,
            lng: active.longitude,
            cityCode: active.cityCode,
          ),
        );
      }
      return;
    }
    setState(() {
      _gpsPromptMessage = res.message;
      _gpsPromptServiceDisabled = res.serviceDisabled;
      _gpsPromptDeniedForever = res.permissionDeniedForever;
    });
  }

  Future<void> _handleOpenGpsSettingsFromBanner() async {
    if (_gpsPromptDeniedForever) {
      await Geolocator.openAppSettings();
    } else {
      await Geolocator.openLocationSettings();
    }
  }

  @override
  void dispose() {
    widget.session.removeListener(_onSessionChanged);
    _locationController.removeListener(_onLocationChanged);
    _ownedThemeController?.dispose();
    _ownedLocationController?.dispose();
    _ownedCartController?.dispose();
    _ownedServiceOrderController?.dispose();
    _ownedSPayWalletController?.dispose();
    _ownedNotificationController?.dispose();
    _ownedChatController?.dispose();
    _ownedAfterSalesController?.dispose();
    _ownedAccountHubController?.dispose();
    super.dispose();
  }

  Future<void> _logout() async {
    _cartController.clear();
    _serviceOrderController.resetForLogout();
    widget.productOrderController?.resetForLogout();
    _spayWalletController.resetForLogout();
    _notificationController.resetForLogout();
    _chatController.resetForLogout();
    _afterSalesController.resetForLogout();
    _accountHubController.resetForLogout();
    await widget.session.logout();
    if (!mounted) return;
    replaceBrowserPath(RouteNames.login);
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil(RouteNames.login, (_) => false);
  }

  void _refreshOnTabSelected(int index) {
    if (widget.session.isGuest || !widget.session.isLiveAuth) return;
    if (index != 0 && index != 3 && index != 4) return;
    final now = DateTime.now();
    final last = _lastTabRefreshAt[index];
    if (last != null && now.difference(last) < const Duration(seconds: 5)) {
      return;
    }
    _lastTabRefreshAt[index] = now;

    if (index == 0) {
      if (_serviceOrderController.hasRemoteSupport) {
        unawaited(_serviceOrderController.syncOrdersFromRemote(silent: true));
      }
      if (widget.productOrderController?.hasRemoteSupport == true) {
        unawaited(
          widget.productOrderController!.syncOrdersFromRemote(silent: true),
        );
      }
      if (_notificationController.hasSyncedRemote) {
        unawaited(_notificationController.syncRemote());
      }
      if (_chatController.hasRemoteSupport) {
        unawaited(_chatController.syncInboxRemote(silent: true));
      }
      return;
    }

    if (index == 3) {
      if (_serviceOrderController.hasRemoteSupport) {
        unawaited(_serviceOrderController.syncOrdersFromRemote());
      }
      if (widget.productOrderController?.hasRemoteSupport == true) {
        unawaited(widget.productOrderController!.syncOrdersFromRemote());
      }
      if (_afterSalesController.hasRemoteSupport) {
        unawaited(
          _afterSalesController.syncFromRemote().then((_) {
            if (!mounted) return;
            _serviceOrderController.applyRemoteReviews(
              _afterSalesController.reviews,
            );
            widget.productOrderController?.applyRemoteReviews(
              _afterSalesController.reviews,
            );
          }),
        );
      }
      return;
    }

    // Tab 4 (Akun): refresh wallet & after-sales, plus orders only if not yet loaded.
    if (_spayWalletController.hasRemoteSupport) {
      unawaited(_spayWalletController.refreshWalletRemote());
    }
    if (_afterSalesController.hasRemoteSupport) {
      unawaited(_afterSalesController.syncFromRemote());
    }
    if (_serviceOrderController.hasRemoteSupport &&
        !_serviceOrderController.hasSyncedRemote) {
      unawaited(_serviceOrderController.syncOrdersFromRemote(silent: true));
    }
    if (widget.productOrderController?.hasRemoteSupport == true &&
        !widget.productOrderController!.hasSyncedRemote) {
      unawaited(
        widget.productOrderController!.syncOrdersFromRemote(silent: true),
      );
    }
  }

  void _navigateToHomeTab() {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      navigator.popUntil((route) => route.isFirst);
      return;
    }
    setState(() => _currentIndex = 0);
  }

  Future<void> _openLocationPicker() {
    return LocationPickerSheet.show(
      context,
      locationController: _locationController,
      isCustomer: !widget.session.isGuest,
    );
  }

  void _openAssistant([String? query]) {
    final trimmed = query?.trim() ?? '';
    final route = trimmed.isNotEmpty
        ? Uri(
            path: RouteNames.smartDiscovery,
            queryParameters: {'q': trimmed},
          ).toString()
        : RouteNames.smartDiscovery;
    Navigator.of(context).pushNamed(route);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        widget.session,
        _locationController,
        _cartController,
        _serviceOrderController,
        _spayWalletController,
        _notificationController,
        _chatController,
        _afterSalesController,
        _accountHubController,
        if (widget.productOrderController != null)
          widget.productOrderController!,
      ]),
      builder: (context, _) {
        final isGuest = widget.session.isGuest;
        final activeLocation = _locationController.activeLocation;
        final productSummaries =
            widget.productOrderController?.orderSummaries ??
            _serviceOrderController.productOrders;
        final activeOrdersNeedsAction = isGuest
            ? 0
            : _serviceOrderController.orders
                      .where(
                        (o) => CustomerStatusMapper.serviceOrder(o).needsAction,
                      )
                      .length +
                  productSummaries
                      .where(
                        (p) => CustomerStatusMapper.productHubStatus(
                          p.status,
                          isReviewed: p.isReviewed,
                          isPaymentExpired: p.isPaymentExpired,
                        ).needsAction,
                      )
                      .length;

        final activeWarrantyCount = isGuest
            ? 0
            : CustomerWarrantyMetrics.activeCount(_afterSalesController);
        final activeClaimCount = isGuest
            ? 0
            : CustomerWarrantyMetrics.activeClaimCount(_afterSalesController);

        final tabs = <Widget>[
          CustomerHomeTab(
            session: widget.session,
            locationController: _locationController,
            cartController: _cartController,
            serviceOrderController: _serviceOrderController,
            productOrderController: widget.productOrderController,
            spayWalletController: _spayWalletController,
            accountHubController: _accountHubController,
            catalogController: widget.catalogController,
            afterSalesController: _afterSalesController,
            cartTargetKey: _homeCartHeaderKey,
            onOpenAiTab: () => _openAssistant(),
            onOpenAiWithQuery: (query) => _openAssistant(query),
            onOpenOrdersTab: () => setState(() => _currentIndex = 3),
            onOpenServicesTab: () => setState(() => _currentIndex = 1),
            onOpenProductsTab: () => setState(() => _currentIndex = 2),
            onOpenCart: () => Navigator.of(context).pushNamed(RouteNames.cart),
            onActiveOrderTap: (order) {
              final targetRoute =
                  (order.trackingActive ||
                      order.subStatus == ServiceOrderSubStatus.workerOtw)
                  ? RouteNames.trackingService(order.id)
                  : order.mainStatus == ServiceOrderMainStatus.pendingPayment
                  ? RouteNames.servicePayment(order.id)
                  : RouteNames.orderDetail(order.id);
              Navigator.of(context).pushNamed(targetRoute);
            },
            onOpenLocationPicker: _openLocationPicker,
          ),
          ServicesCatalogScreen(
            embeddedInShell: true,
            session: widget.session,
            locationController: _locationController,
            catalogController: widget.catalogController,
            onOpenCart: () => Navigator.of(context).pushNamed(RouteNames.cart),
            onOpenChat: () => Navigator.of(context).pushNamed(RouteNames.chat),
            cartCount: _cartController.totalItemCount,
            chatUnreadCount: isGuest ? 0 : _chatController.totalUnreadCount,
          ),
          ProductsCatalogScreen(
            initialMerchantId: widget.initialMerchantId,
            embeddedInShell: true,
            session: widget.session,
            locationController: _locationController,
            cartController: _cartController,
            catalogController: widget.catalogController,
            cartTargetKey: _productsCartHeaderKey,
            onOpenChat: () => Navigator.of(context).pushNamed(RouteNames.chat),
            chatUnreadCount: isGuest ? 0 : _chatController.totalUnreadCount,
          ),
          OrdersHubTab(
            session: widget.session,
            serviceOrderController: _serviceOrderController,
            productOrderController: widget.productOrderController,
            afterSalesController: _afterSalesController,
            initialDomain: widget.initialOrdersDomain,
            onBackToHomeTap: () => setState(() => _currentIndex = 0),
          ),
          CustomerAccountHubTab(
            session: widget.session,
            themeController: _themeController,
            accountController: _accountHubController,
            unreadNotifCount: isGuest ? 0 : _notificationController.unreadCount,
            cartCount: _cartController.totalItemCount,
            chatUnreadCount: isGuest ? 0 : _chatController.totalUnreadCount,
            onOpenOrdersTab: () => setState(() => _currentIndex = 3),
            onProductOrdersTap: () => Navigator.of(context).pushNamed(
              RouteNames.customerOrdersWith(domain: 'product', locked: true),
            ),
            onServiceOrdersTap: () => Navigator.of(context).pushNamed(
              RouteNames.customerOrdersWith(domain: 'service', locked: true),
            ),
            productOrderCount: isGuest
                ? 0
                : productSummaries
                      .where(
                        (p) =>
                            p.status != ProductOrderStatus.selesai &&
                            p.status != ProductOrderStatus.batal &&
                            !p.isPaymentExpired,
                      )
                      .length,
            serviceOrderCount: isGuest
                ? 0
                : _serviceOrderController.orders
                      .where(
                        (o) => !o.subStatus.isTerminal && !o.isPaymentExpired,
                      )
                      .length,
            onLogin: () => Navigator.of(context).pushNamed(
              RouteNames.authDestination(
                RouteNames.login,
                RouteNames.customerAccount,
              ),
            ),
            onRegister: () => Navigator.of(context).pushNamed(
              RouteNames.authDestination(
                RouteNames.register,
                RouteNames.customerAccount,
              ),
            ),
            onLogout: _logout,
            unpaidCount: isGuest
                ? 0
                : _serviceOrderController.orders
                          .where(ServiceOrderHubTab.belumBayar.matches)
                          .length +
                      productSummaries
                          .where(
                            (p) =>
                                p.status == ProductOrderStatus.belumBayar &&
                                !p.isPaymentExpired,
                          )
                          .length,
            processingCount: isGuest
                ? 0
                : productSummaries
                      .where((p) => p.status == ProductOrderStatus.diproses)
                      .length,
            activeDeliveryCount: isGuest
                ? 0
                : _serviceOrderController.orders
                          .where(ServiceOrderHubTab.berlangsung.matches)
                          .length +
                      productSummaries
                          .where((p) => p.status == ProductOrderStatus.dikirim)
                          .length,
            reviewCount: isGuest
                ? 0
                : _serviceOrderController.orders
                          .where(
                            (o) =>
                                o.mainStatus ==
                                    ServiceOrderMainStatus.completed &&
                                !o.isReviewed,
                          )
                          .length +
                      productSummaries
                          .where(
                            (p) =>
                                (p.status == ProductOrderStatus.selesai ||
                                    p.status == ProductOrderStatus.penilaian) &&
                                !p.isReviewed,
                          )
                          .length,
            warrantyCount: activeWarrantyCount,
            activeClaimCount: activeClaimCount,
          ),
        ];

        return CustomerShellScaffold(
          currentIndex: _currentIndex,
          activeOrdersCount: activeOrdersNeedsAction,
          onAssistantTap: () => _openAssistant(),
          onTabTap: (index) {
            if (index == 0 && Navigator.of(context).canPop()) {
              _navigateToHomeTab();
              _refreshOnTabSelected(0);
              return;
            }
            setState(() => _currentIndex = index);
            _refreshOnTabSelected(index);
          },
          navItems: CustomerShellScaffold.defaultNavItems(
            activeOrdersCount: activeOrdersNeedsAction,
            unreadNotifCount: isGuest ? 0 : _notificationController.unreadCount,
          ),
          topHeader: _currentIndex == 0
              ? _CustomerHomeTopBar(
                  locationLabel: activeLocation.label,
                  chatUnreadCount: isGuest
                      ? 0
                      : _chatController.totalUnreadCount,
                  notifUnreadCount: isGuest
                      ? 0
                      : _notificationController.unreadCount,
                  onLocationTap: _openLocationPicker,
                  onChatTap: () =>
                      Navigator.of(context).pushNamed(RouteNames.chat),
                  onNotifTap: () =>
                      Navigator.of(context).pushNamed(RouteNames.notifications),
                )
              : null,
          body: Column(
            children: [
              if (_gpsPromptMessage != null && !_locationController.isGpsActive)
                Material(
                  color: context.customerColors.statusWarning.background,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: CustomerSpace.listMargin,
                      vertical: 8,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          PhosphorIconsFill.mapPin,
                          size: 16,
                          color: context.customerColors.statusWarning.foreground,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            _gpsPromptMessage!,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: context.customerColors.textPrimary,
                            ),
                          ),
                        ),
                        if (_gpsPromptServiceDisabled ||
                            _gpsPromptDeniedForever)
                          TextButton(
                            onPressed: _handleOpenGpsSettingsFromBanner,
                            child: Text(
                              _gpsPromptDeniedForever
                                  ? 'Pengaturan'
                                  : 'Aktifkan GPS',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: context.customerColors.brandDeepBlue,
                              ),
                            ),
                          )
                        else
                          TextButton(
                            onPressed: _openLocationPicker,
                            child: Text(
                              'Pilih Kota',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: context.customerColors.brandDeepBlue,
                              ),
                            ),
                          ),
                        IconButton(
                          tooltip: 'Tutup',
                          visualDensity: VisualDensity.compact,
                          onPressed: () =>
                              setState(() => _gpsPromptMessage = null),
                          icon: Icon(
                            PhosphorIconsRegular.x,
                            size: 16,
                            color: context.customerColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              Expanded(
                child: IndexedStack(index: _currentIndex, children: tabs),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Clean Beranda header: Location (left), Messages & Notifications (right)
/// per `prompt.md` §5.3 L04. Cart lives alongside the search bar inside Beranda.
class _CustomerHomeTopBar extends StatelessWidget {
  const _CustomerHomeTopBar({
    required this.locationLabel,
    required this.chatUnreadCount,
    required this.notifUnreadCount,
    required this.onLocationTap,
    required this.onChatTap,
    required this.onNotifTap,
  });

  final String locationLabel;
  final int chatUnreadCount;
  final int notifUnreadCount;
  final VoidCallback onLocationTap;
  final VoidCallback onChatTap;
  final VoidCallback onNotifTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final hasLocation = locationLabel.trim().isNotEmpty;

    return ColoredBox(
      color: c.surfaceDefault,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            CustomerSpace.listMargin,
            CustomerSpace.s2,
            CustomerSpace.s1,
            CustomerSpace.s1,
          ),
          child: Row(
            children: [
              Image.asset(
                'assets/images/logo_servio.png',
                width: 26,
                height: 26,
                fit: BoxFit.contain,
                semanticLabel: 'SERVIO',
                errorBuilder: (_, _, _) => Icon(
                  PhosphorIconsFill.house,
                  size: 22,
                  color: c.brandDeepBlue,
                ),
              ),
              const SizedBox(width: CustomerSpace.s2),
              Expanded(
                child: Semantics(
                  button: true,
                  label: hasLocation
                      ? 'Lokasi saat ini: $locationLabel. Ketuk untuk ubah.'
                      : 'Pilih lokasi',
                  excludeSemantics: true,
                  child: InkWell(
                    onTap: onLocationTap,
                    borderRadius: CustomerRadius.mdAll,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            PhosphorIconsFill.mapPin,
                            size: 16,
                            color: c.brandDeepBlue,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              hasLocation ? locationLabel : 'Pilih lokasi',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: CustomerTypeTokens.bodyMedium.copyWith(
                                color: c.textPrimary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          const SizedBox(width: 2),
                          Icon(
                            PhosphorIconsRegular.caretDown,
                            size: 14,
                            color: c.textSecondary,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              _HomeHeaderAction(
                icon: PhosphorIconsRegular.chatCircleText,
                count: chatUnreadCount,
                tooltip: 'Pesan',
                onTap: onChatTap,
              ),
              _HomeHeaderAction(
                icon: PhosphorIconsRegular.bell,
                count: notifUnreadCount,
                tooltip: 'Notifikasi',
                onTap: onNotifTap,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HomeHeaderAction extends StatelessWidget {
  const _HomeHeaderAction({
    required this.icon,
    required this.count,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final int count;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return IconButton(
      onPressed: onTap,
      tooltip: tooltip,
      constraints: const BoxConstraints(
        minWidth: CustomerSizes.touchMin,
        minHeight: CustomerSizes.touchMin,
      ),
      icon: Stack(
        clipBehavior: Clip.none,
        children: [
          Icon(icon, size: 22, color: c.textPrimary),
          if (count > 0)
            Positioned(
              top: -6,
              right: -8,
              child: ServioCountBadge(count: count),
            ),
        ],
      ),
    );
  }
}
