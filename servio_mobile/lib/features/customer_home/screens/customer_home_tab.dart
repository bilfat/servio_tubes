import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/widgets/servio_count_badge.dart';
import '../../account/controllers/account_hub_controller.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../../discovery/controllers/discovery_catalog_controller.dart';
import '../../discovery/widgets/service_detail_sections.dart';
import '../../product_orders/controllers/product_order_controller.dart';
import '../../service_orders/controllers/service_order_controller.dart';
import '../../service_orders/models/service_order_models.dart';
import '../../spay/controllers/spay_wallet_controller.dart';
import '../widgets/home_catalog_feed.dart';
import '../widgets/home_domain_chips.dart';
import '../widgets/home_popular_services_carousel.dart';

/// Beranda (`L04`, `prompt.md` §5.3):
/// Search + Cart -> urgent order summary (if any) -> horizontal banner ->
/// 4-column service categories (max 2 rows) -> regular active order summary
/// (only if not already shown) -> Asisten SERVIO -> nearby services & products.
class CustomerHomeTab extends StatefulWidget {
  const CustomerHomeTab({
    super.key,
    required this.session,
    required this.locationController,
    required this.cartController,
    required this.onOpenAiTab,
    this.onOpenAiWithQuery,
    required this.onOpenOrdersTab,
    required this.onOpenLocationPicker,
    this.onOpenServicesTab,
    this.onOpenProductsTab,
    this.onOpenCart,
    this.serviceOrderController,
    this.productOrderController,
    this.spayWalletController,
    this.accountHubController,
    this.catalogController,
    this.afterSalesController,
    this.onActiveOrderTap,
    this.isFeedLoading = false,
    this.cartTargetKey,
  });

  final AppSessionController session;
  final LocationController locationController;
  final CartController cartController;
  final VoidCallback onOpenAiTab;
  final ValueChanged<String?>? onOpenAiWithQuery;
  final VoidCallback onOpenOrdersTab;
  final VoidCallback onOpenLocationPicker;
  final VoidCallback? onOpenServicesTab;
  final VoidCallback? onOpenProductsTab;
  final VoidCallback? onOpenCart;
  final ServiceOrderController? serviceOrderController;
  final ProductOrderController? productOrderController;
  final SPayWalletController? spayWalletController;
  final AccountHubController? accountHubController;
  final DiscoveryCatalogController? catalogController;
  final AfterSalesController? afterSalesController;
  final ValueChanged<ServiceOrderModel>? onActiveOrderTap;
  final bool isFeedLoading;
  final GlobalKey? cartTargetKey;

  @override
  State<CustomerHomeTab> createState() => _CustomerHomeTabState();
}

class _CustomerHomeTabState extends State<CustomerHomeTab> {
  bool _isRefreshing = false;

  Future<void> _handleRefresh() async {
    setState(() => _isRefreshing = true);
    final catalog = widget.catalogController;
    if (catalog != null && catalog.useRemoteApi) {
      final loc = widget.locationController.activeLocation;
      await catalog.refreshCatalog(
        lat: loc.latitude,
        lng: loc.longitude,
        cityCode: loc.cityCode,
      );
    }
    if (mounted) {
      setState(() => _isRefreshing = false);
    }
  }

  void _pushNamed(String routeName, {Object? arguments}) {
    Navigator.of(context).pushNamed(routeName, arguments: arguments);
  }

  static ({ServiceOrderModel? urgent, ServiceOrderModel? regular})
  _resolveOrders(List<ServiceOrderModel> orders) {
    ServiceOrderModel? urgent;
    ServiceOrderModel? regular;
    for (final order in orders) {
      if (order.subStatus.isTerminal || order.isPaymentExpired) continue;
      final view = CustomerStatusMapper.serviceOrder(order);
      if (view.needsAction && urgent == null) {
        urgent = order;
      } else if (!view.needsAction && regular == null) {
        regular = order;
      }
      if (urgent != null && regular != null) break;
    }
    return (urgent: urgent, regular: regular);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        widget.session,
        widget.cartController,
        if (widget.catalogController != null) widget.catalogController!,
        if (widget.serviceOrderController != null)
          widget.serviceOrderController!,
        if (widget.spayWalletController != null) widget.spayWalletController!,
        if (widget.afterSalesController != null) widget.afterSalesController!,
      ]),
      builder: (context, _) {
        final c = context.customerColors;
        final isGuest = widget.session.isGuest;
        final picked = !isGuest && widget.serviceOrderController != null
            ? _resolveOrders(widget.serviceOrderController!.orders)
            : (urgent: null, regular: null);
        final urgentOrder = picked.urgent;
        final regularOrder = urgentOrder == null ? picked.regular : null;
        final cartCount = widget.cartController.totalItemCount;

        return ColoredBox(
          color: c.surfacePage,
          child: RefreshIndicator(
            onRefresh: _handleRefresh,
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                CustomerSpace.listMargin,
                CustomerSpace.s2,
                CustomerSpace.listMargin,
                CustomerSpace.bottomNavClearance(context),
              ),
              children: [
                // 1. Search bar with cart icon (`prompt.md` §5.3 L04)
                Row(
                  children: [
                    Expanded(
                      child: CustomerSearchField(
                        key: const ValueKey('home_global_search'),
                        hint: 'Cari jasa, produk, atau mitra...',
                        onTap: () => _pushNamed(RouteNames.search),
                      ),
                    ),
                    const SizedBox(width: CustomerSpace.s2),
                    KeyedSubtree(
                      key: widget.cartTargetKey,
                      child: Material(
                        color: c.surfaceDefault,
                        borderRadius: CustomerRadius.mdAll,
                        child: Container(
                          decoration: BoxDecoration(
                            borderRadius: CustomerRadius.mdAll,
                            border: Border.all(color: c.lineSubtle),
                          ),
                          child: IconButton(
                            onPressed:
                                widget.onOpenCart ??
                                () => _pushNamed(RouteNames.cart),
                            tooltip: 'Keranjang',
                            constraints: const BoxConstraints(
                              minWidth: CustomerSizes.touchMin,
                              minHeight: CustomerSizes.touchMin,
                            ),
                            icon: Stack(
                              clipBehavior: Clip.none,
                              children: [
                                Icon(
                                  PhosphorIconsRegular.shoppingCartSimple,
                                  size: 22,
                                  color: c.textPrimary,
                                ),
                                if (cartCount > 0)
                                  Positioned(
                                    top: -6,
                                    right: -8,
                                    child: ServioCountBadge(count: cartCount),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                // 2. Urgent order summary when action is required (never duplicated below)
                if (urgentOrder != null) ...[
                  const SizedBox(height: CustomerSpace.s3),
                  _ActiveOrderSummaryStrip(
                    order: urgentOrder,
                    isUrgent: true,
                    onTap: () {
                      if (widget.onActiveOrderTap != null) {
                        widget.onActiveOrderTap!(urgentOrder);
                      } else {
                        widget.onOpenOrdersTab();
                      }
                    },
                  ),
                ],
                // 3. Horizontal banner
                const SizedBox(height: CustomerSpace.s3),
                CustomerEditorialBanner(
                  title: 'Rawat rumah lebih tenang',
                  subtitle:
                      'Pilih jasa perbaikan dan suku cadang sesuai kebutuhan.',
                  ctaLabel: 'Lihat jasa',
                  assetImagePath: 'assets/images/onboarding_1.jpg',
                  onTap:
                      widget.onOpenServicesTab ??
                      () => _pushNamed(RouteNames.services),
                ),
                // 4. Service categories: 4 columns × max 2 rows
                const SizedBox(height: CustomerSpace.s4),
                CustomerSectionHeader(
                  title: 'Kategori jasa',
                  actionLabel: 'Semua',
                  onAction: () => _pushNamed(RouteNames.categories),
                ),
                const SizedBox(height: CustomerSpace.s2),
                HomeDomainChips(
                  catalogController: widget.catalogController,
                  onDomainTap: (domain) =>
                      _pushNamed(RouteNames.searchWith(category: domain.id)),
                  onProductsTap:
                      widget.onOpenProductsTab ??
                      () => _pushNamed(RouteNames.products),
                  onAllCategoriesTap: () => _pushNamed(RouteNames.categories),
                ),
                // 5. Regular active order summary only when no urgent card is shown
                if (regularOrder != null) ...[
                  const SizedBox(height: CustomerSpace.s4),
                  _ActiveOrderSummaryStrip(
                    order: regularOrder,
                    isUrgent: false,
                    onTap: () {
                      if (widget.onActiveOrderTap != null) {
                        widget.onActiveOrderTap!(regularOrder);
                      } else {
                        widget.onOpenOrdersTab();
                      }
                    },
                  ),
                ],
                // 6. Asisten SERVIO entry card
                const SizedBox(height: CustomerSpace.s4),
                _HomeAssistantStrip(onTap: widget.onOpenAiTab),
                // 7. Popular services + nearby catalog feed
                const SizedBox(height: CustomerSpace.s5),
                HomePopularServicesCarousel(
                  services: widget.catalogController?.services ?? const [],
                  isLoading: widget.catalogController?.isLoading ?? false,
                  onServiceTap: (service) =>
                      _pushNamed(RouteNames.serviceDetail(service.id)),
                  onViewAllTap:
                      widget.onOpenServicesTab ??
                      () => _pushNamed(RouteNames.services),
                ),
                const SizedBox(height: CustomerSpace.s5),
                HomeCatalogFeed(
                  locationController: widget.locationController,
                  cartController: widget.cartController,
                  catalogController: widget.catalogController,
                  isLoading:
                      widget.isFeedLoading ||
                      _isRefreshing ||
                      (widget.catalogController?.isLoading ?? false),
                  cartTargetKey: widget.cartTargetKey,
                  onServiceTap: (service) =>
                      _pushNamed(RouteNames.serviceDetail(service.id)),
                  onProductTap: (product) =>
                      _pushNamed(RouteNames.productDetail(product.id)),
                  onProviderTap: (provider) =>
                      _pushNamed(RouteNames.providerStorefront(provider.id)),
                  onProviderBookTap: (provider) {
                    if (!widget.session.isAuthenticated ||
                        widget.session.isGuest) {
                      showGuestBookingGateSheet(
                        context,
                        subtitle: 'Penyedia jasa: ${provider.name}',
                      );
                      return;
                    }
                    _pushNamed(
                      RouteNames.bookingsNewWith(providerId: provider.id),
                    );
                  },
                  onMerchantTap: (merchantId) =>
                      _pushNamed(RouteNames.merchantStorefront(merchantId)),
                  onViewAllTap: (tab) => switch (tab) {
                    HomeFeedTab.services =>
                      (widget.onOpenServicesTab ??
                          () => _pushNamed(RouteNames.services))(),
                    HomeFeedTab.products =>
                      (widget.onOpenProductsTab ??
                          () => _pushNamed(RouteNames.products))(),
                    HomeFeedTab.providers => _pushNamed(
                      RouteNames.searchWith(category: 'providers'),
                    ),
                  },
                  onChangeLocationTap: widget.onOpenLocationPicker,
                ),
                if (isGuest) ...[
                  const SizedBox(height: CustomerSpace.s5),
                  _GuestHomeCtaStrip(
                    onLoginTap: () => _pushNamed(RouteNames.login),
                    onRegisterTap: () => _pushNamed(RouteNames.register),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}

class _ActiveOrderSummaryStrip extends StatelessWidget {
  const _ActiveOrderSummaryStrip({
    required this.order,
    required this.isUrgent,
    required this.onTap,
  });

  final ServiceOrderModel order;
  final bool isUrgent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final view = CustomerStatusMapper.serviceOrder(order);
    final palette = view.palette(c);

    return Material(
      color: isUrgent ? c.statusWarning.background : c.surfaceDefault,
      borderRadius: CustomerRadius.mdAll,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(
            color: isUrgent
                ? c.statusWarning.accent.withValues(alpha: 0.45)
                : c.lineSubtle,
          ),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: CustomerRadius.mdAll,
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.cardPad),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: palette.background,
                    borderRadius: CustomerRadius.smAll,
                  ),
                  child: Icon(view.icon, size: 20, color: palette.foreground),
                ),
                const SizedBox(width: CustomerSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        view.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: palette.foreground,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        order.serviceTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.bodyMedium.copyWith(
                          color: c.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: CustomerSpace.s2),
                Icon(
                  PhosphorIconsRegular.caretRight,
                  size: 18,
                  color: c.textSecondary,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _HomeAssistantStrip extends StatelessWidget {
  const _HomeAssistantStrip({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Material(
      color: c.surfaceIvory,
      borderRadius: CustomerRadius.mdAll,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: CustomerRadius.mdAll,
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.cardPad),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: c.surfaceDefault,
                    shape: BoxShape.circle,
                    border: Border.all(color: c.lineSubtle),
                  ),
                  child: Icon(
                    PhosphorIconsFill.sparkle,
                    size: 20,
                    color: c.brandDeepBlue,
                  ),
                ),
                const SizedBox(width: CustomerSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Asisten SERVIO',
                        style: CustomerTypeTokens.title.copyWith(
                          color: c.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Ceritakan masalah rumahmu untuk arahan awal.',
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                Icon(
                  PhosphorIconsRegular.caretRight,
                  size: 18,
                  color: c.brandDeepBlue,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _GuestHomeCtaStrip extends StatelessWidget {
  const _GuestHomeCtaStrip({
    required this.onLoginTap,
    required this.onRegisterTap,
  });

  final VoidCallback onLoginTap;
  final VoidCallback onRegisterTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Container(
      padding: const EdgeInsets.all(CustomerSpace.s4),
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Simpan alamat, pesanan, dan garansimu',
            style: CustomerTypeTokens.title.copyWith(color: c.textPrimary),
          ),
          const SizedBox(height: CustomerSpace.s1),
          Text(
            'Masuk untuk memesan jasa, membeli produk, dan mengelola klaim.',
            style: CustomerTypeTokens.caption.copyWith(color: c.textSecondary),
          ),
          const SizedBox(height: CustomerSpace.s3),
          Row(
            children: [
              Expanded(
                child: CustomerPrimaryButton(
                  label: 'Masuk',
                  onPressed: onLoginTap,
                ),
              ),
              const SizedBox(width: CustomerSpace.s3),
              Expanded(
                child: CustomerSecondaryButton(
                  label: 'Daftar',
                  onPressed: onRegisterTap,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
