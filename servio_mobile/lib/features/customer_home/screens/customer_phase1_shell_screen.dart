import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/router/route_names.dart';
import '../../../core/router/url_strategy.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../customer_ui/components/commerce/customer_warranty_metrics.dart';
import '../../../customer_ui/theme/customer_dimensions.dart';
import '../../../customer_ui/theme/customer_theme.dart';
import '../../../customer_ui/theme/customer_type_tokens.dart';
import '../../../shared/layouts/customer_shell_scaffold.dart';
import '../../../shared/widgets/servio_count_badge.dart';
import '../../account/controllers/account_hub_controller.dart';
import '../../account/screens/customer_account_hub_tab.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../../ai_diagnosis/controllers/ai_diagnosis_controller.dart';
import '../../ai_diagnosis/screens/ai_discovery_tab.dart';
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
import '../../spay/controllers/spay_wallet_controller.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';
import 'customer_home_tab.dart';

/// Persistent 5-tab Customer shell integrating Super-Home, Location, Cart, and Theme Switcher.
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

  @override
  State<CustomerPhase1ShellScreen> createState() =>
      _CustomerPhase1ShellScreenState();
}

class _CustomerPhase1ShellScreenState extends State<CustomerPhase1ShellScreen> {
  final GlobalKey _homeCartHeaderKey = GlobalKey();
  final GlobalKey _productsCartHeaderKey = GlobalKey();
  late int _currentIndex;
  String? _pendingAiQuery;
  ThemeController? _ownedThemeController;
  LocationController? _ownedLocationController;
  CartController? _ownedCartController;
  AiDiagnosisController? _ownedAiController;
  ServiceOrderController? _ownedServiceOrderController;
  SPayWalletController? _ownedSPayWalletController;
  CustomerNotificationController? _ownedNotificationController;
  ChatController? _ownedChatController;
  AfterSalesController? _ownedAfterSalesController;
  AccountHubController? _ownedAccountHubController;

  ThemeController get _themeController =>
      widget.themeController ?? (_ownedThemeController ??= ThemeController());

  LocationController get _locationController =>
      widget.locationController ??
      (_ownedLocationController ??= LocationController());

  CartController get _cartController =>
      widget.cartController ?? (_ownedCartController ??= CartController());

  AiDiagnosisController get _aiController =>
      widget.aiController ?? (_ownedAiController ??= AiDiagnosisController());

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
    _pendingAiQuery = widget.initialAiQuery;
  }

  @override
  void dispose() {
    _ownedThemeController?.dispose();
    _ownedLocationController?.dispose();
    _ownedCartController?.dispose();
    _ownedAiController?.dispose();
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
    if (index == 0 || index == 3) {
      if (_serviceOrderController.hasRemoteSupport) {
        unawaited(_serviceOrderController.syncOrdersFromRemote());
      }
      if (widget.productOrderController?.hasRemoteSupport == true) {
        unawaited(widget.productOrderController!.syncOrdersFromRemote());
      }
      if (_spayWalletController.hasRemoteSupport) {
        unawaited(_spayWalletController.refreshWalletRemote());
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
      if (_notificationController.hasSyncedRemote) {
        unawaited(_notificationController.syncRemote());
      }
      if (_chatController.hasRemoteSupport) {
        unawaited(_chatController.syncInboxRemote(silent: true));
      }
    }
  }

  void _navigateToHomeTab() {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      navigator.popUntil((route) => route.isFirst);
      return;
    }
    setState(() {
      _pendingAiQuery = null;
      _currentIndex = 0;
    });
  }

  Future<void> _openLocationPicker() {
    return LocationPickerSheet.show(
      context,
      locationController: _locationController,
      isCustomer: !widget.session.isGuest,
    );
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
        final activeOrdersCount = isGuest
            ? 0
            : _serviceOrderController.orders
                      .where((o) => !o.subStatus.isTerminal)
                      .length +
                  productSummaries
                      .where(
                        (p) =>
                            p.status != ProductOrderStatus.selesai &&
                            p.status != ProductOrderStatus.batal &&
                            p.status != ProductOrderStatus.penilaian,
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
            spayWalletController: _spayWalletController,
            accountHubController: _accountHubController,
            catalogController: widget.catalogController,
            afterSalesController: _afterSalesController,
            cartTargetKey: _homeCartHeaderKey,
            onOpenAiTab: () => setState(() => _currentIndex = 2),
            onOpenAiWithQuery: (query) => setState(() {
              _pendingAiQuery = query;
              _currentIndex = 2;
            }),
            onOpenOrdersTab: () =>
                Navigator.of(context).pushNamed(RouteNames.customerOrders),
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
            onOpenCart: () =>
                Navigator.of(context).pushNamed(RouteNames.cart),
            onOpenChat: () =>
                Navigator.of(context).pushNamed(RouteNames.chat),
            cartCount: _cartController.totalItemCount,
            chatUnreadCount: isGuest ? 0 : _chatController.totalUnreadCount,
          ),
          AiDiscoveryTab(
            session: widget.session,
            controller: _aiController,
            catalogController: widget.catalogController,
            initialQuery: _pendingAiQuery,
            onInitialQueryConsumed: () {
              if (mounted && _pendingAiQuery != null) {
                setState(() => _pendingAiQuery = null);
              }
            },
            onBackToHome: _navigateToHomeTab,
          ),
          ProductsCatalogScreen(
            embeddedInShell: true,
            session: widget.session,
            locationController: _locationController,
            cartController: _cartController,
            catalogController: widget.catalogController,
            cartTargetKey: _productsCartHeaderKey,
            onOpenChat: () =>
                Navigator.of(context).pushNamed(RouteNames.chat),
            chatUnreadCount: isGuest ? 0 : _chatController.totalUnreadCount,
          ),
          CustomerAccountHubTab(
            session: widget.session,
            themeController: _themeController,
            accountController: _accountHubController,
            unreadNotifCount: isGuest ? 0 : _notificationController.unreadCount,
            cartCount: _cartController.totalItemCount,
            chatUnreadCount: isGuest ? 0 : _chatController.totalUnreadCount,
            onOpenOrdersTab: () =>
                Navigator.of(context).pushNamed(RouteNames.customerOrders),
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
                            p.status != ProductOrderStatus.batal,
                      )
                      .length,
            serviceOrderCount: isGuest
                ? 0
                : _serviceOrderController.orders
                      .where((o) => !o.subStatus.isTerminal)
                      .length,
            onLogin: () => Navigator.of(context).pushNamed(RouteNames.login),
            onRegister: () =>
                Navigator.of(context).pushNamed(RouteNames.register),
            onLogout: _logout,
            unpaidCount: isGuest
                ? 0
                : _serviceOrderController.orders
                          .where(ServiceOrderHubTab.belumBayar.matches)
                          .length +
                      productSummaries
                          .where(
                            (p) => p.status == ProductOrderStatus.belumBayar,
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

        final body = IndexedStack(
          index: _currentIndex,
          children: tabs,
        );

        return CustomerShellScaffold(
          currentIndex: _currentIndex,
          onTabTap: (index) {
            if (index == 0 && Navigator.of(context).canPop()) {
              _navigateToHomeTab();
              _refreshOnTabSelected(0);
              return;
            }
            setState(() {
              if (index != 2) {
                _pendingAiQuery = null;
              }
              _currentIndex = index;
            });
            _refreshOnTabSelected(index);
          },
          navItems: CustomerShellScaffold.defaultNavItems(
            activeOrdersCount: activeOrdersCount,
            unreadNotifCount: isGuest ? 0 : _notificationController.unreadCount,
            accountActionDot: isGuest,
          ),
          topHeader: _currentIndex == 0
              ? _CustomerHomeTopBar(
                  locationLabel: activeLocation.label,
                  cartCount: _cartController.totalItemCount,
                  chatUnreadCount: isGuest
                      ? 0
                      : _chatController.totalUnreadCount,
                  cartIconKey: _homeCartHeaderKey,
                  onLocationTap: _openLocationPicker,
                  onCartTap: () =>
                      Navigator.of(context).pushNamed(RouteNames.cart),
                  onChatTap: () =>
                      Navigator.of(context).pushNamed(RouteNames.chat),
                )
              : null,
          body: body,
        );
      },
    );
  }
}

/// Clean Beranda header with official logo, active location, cart & chat (`DESIGN.md` §3.4).
class _CustomerHomeTopBar extends StatelessWidget {
  const _CustomerHomeTopBar({
    required this.locationLabel,
    required this.cartCount,
    required this.chatUnreadCount,
    required this.cartIconKey,
    required this.onLocationTap,
    required this.onCartTap,
    required this.onChatTap,
  });

  final String locationLabel;
  final int cartCount;
  final int chatUnreadCount;
  final GlobalKey cartIconKey;
  final VoidCallback onLocationTap;
  final VoidCallback onCartTap;
  final VoidCallback onChatTap;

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
            CustomerSpace.s4,
            CustomerSpace.s2,
            CustomerSpace.s2,
            CustomerSpace.s1,
          ),
          child: Row(
            children: [
              Image.asset(
                'assets/images/logo_servio.png',
                width: 28,
                height: 28,
                fit: BoxFit.contain,
                semanticLabel: 'Logo SERVIO',
                errorBuilder: (_, _, _) => Icon(
                  PhosphorIconsFill.house,
                  size: 24,
                  color: c.brandDeepBlue,
                ),
              ),
              const SizedBox(width: CustomerSpace.s2),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'SERVIO',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: CustomerTypeTokens.title.copyWith(
                        color: c.brandDeepBlue,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.2,
                      ),
                    ),
                    InkWell(
                      onTap: onLocationTap,
                      borderRadius: CustomerRadius.fullAll,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 2),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              PhosphorIconsFill.mapPin,
                              size: 13,
                              color: c.brandDeepBlue,
                            ),
                            const SizedBox(width: 3),
                            Flexible(
                              child: Text(
                                hasLocation ? locationLabel : 'Pilih Lokasi',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: CustomerTypeTokens.caption.copyWith(
                                  color: c.textSecondary,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                            Icon(
                              PhosphorIconsRegular.caretDown,
                              size: 13,
                              color: c.textSecondary,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              KeyedSubtree(
                key: cartIconKey,
                child: _HomeHeaderAction(
                  icon: PhosphorIconsRegular.shoppingCartSimple,
                  count: cartCount,
                  tooltip: 'Keranjang',
                  onTap: onCartTap,
                ),
              ),
              _HomeHeaderAction(
                icon: PhosphorIconsRegular.chatCircleText,
                count: chatUnreadCount,
                tooltip: 'Chat',
                onTap: onChatTap,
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
          Icon(icon, size: 23, color: c.textPrimary),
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
