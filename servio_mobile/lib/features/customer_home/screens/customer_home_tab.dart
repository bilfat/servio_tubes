import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../account/controllers/account_hub_controller.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../../discovery/controllers/discovery_catalog_controller.dart';
import '../../discovery/widgets/service_detail_sections.dart';
import '../../service_orders/controllers/service_order_controller.dart';
import '../../service_orders/models/service_order_enums.dart';
import '../../service_orders/models/service_order_models.dart';
import '../../spay/controllers/spay_wallet_controller.dart';
import '../widgets/home_catalog_feed.dart';
import '../widgets/home_domain_chips.dart';
import '../widgets/home_popular_services_carousel.dart';

/// Marketplace-first Beranda (`HOME-01`, `DESIGN.md` v1.0).
///
/// Order: single global search -> actionable order alert (if any) -> editorial
/// banner -> 4 compact shortcuts -> categories -> AI hint -> featured jasa ->
/// catalog feed -> compact S-Pay refund & warranty info at the bottom.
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
    this.serviceOrderController,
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
  final ServiceOrderController? serviceOrderController;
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
  final GlobalKey _catalogSectionKey = GlobalKey();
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

  static ServiceOrderModel? _resolveActionableOrder(
    List<ServiceOrderModel> orders,
  ) {
    ServiceOrderModel? best;
    var bestPriority = 999;

    for (final order in orders) {
      if (order.subStatus.isTerminal) continue;
      final priority = switch (order.subStatus) {
        ServiceOrderSubStatus.waitingCustomerConsent ||
        ServiceOrderSubStatus.awaitingCustomerConfirmation ||
        ServiceOrderSubStatus.rescheduleProposed => 0,
        ServiceOrderSubStatus.diagnosisPending ||
        ServiceOrderSubStatus.executionPending ||
        ServiceOrderSubStatus.paymentOverdue => 1,
        ServiceOrderSubStatus.workerOtw ||
        ServiceOrderSubStatus.executing ||
        ServiceOrderSubStatus.diagnosing => 2,
        _ => 3,
      };
      if (priority < bestPriority) {
        best = order;
        bestPriority = priority;
      }
    }
    return best;
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        widget.session,
        if (widget.catalogController != null) widget.catalogController!,
        if (widget.serviceOrderController != null)
          widget.serviceOrderController!,
        if (widget.spayWalletController != null) widget.spayWalletController!,
        if (widget.afterSalesController != null) widget.afterSalesController!,
      ]),
      builder: (context, _) {
        final c = context.customerColors;
        final isGuest = widget.session.isGuest;
        final margin = CustomerSpace.pageMargin(
          MediaQuery.sizeOf(context).width,
        );
        final activeOrder = !isGuest && widget.serviceOrderController != null
            ? _resolveActionableOrder(widget.serviceOrderController!.orders)
            : null;
        final activeWarrantyCount = isGuest
            ? 0
            : CustomerWarrantyMetrics.activeCount(widget.afterSalesController);
        final spayBalance = widget.spayWalletController?.availableBalance ?? 0;

        return ColoredBox(
          color: c.surfaceDefault,
          child: RefreshIndicator(
            onRefresh: _handleRefresh,
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                margin,
                CustomerSpace.s2,
                margin,
                CustomerSpace.s6,
              ),
              children: [
                CustomerSearchField(
                  key: const ValueKey('home_global_search'),
                  hint: 'Cari jasa atau produk...',
                  onTap: () => _pushNamed(RouteNames.search),
                ),
                if (activeOrder != null) ...[
                  const SizedBox(height: CustomerSpace.s4),
                  _ActionableOrderTile(
                    order: activeOrder,
                    onTap: () {
                      if (widget.onActiveOrderTap != null) {
                        widget.onActiveOrderTap!(activeOrder);
                      } else {
                        widget.onOpenOrdersTab();
                      }
                    },
                  ),
                ],
                const SizedBox(height: CustomerSpace.s4),
                CustomerEditorialBanner(
                  title: 'Rawat rumah tanpa repot',
                  subtitle: 'Pilih jasa perbaikan dan produk sesuai kebutuhanmu.',
                  ctaLabel: 'Lihat Jasa',
                  assetImagePath: 'assets/images/onboarding_1.jpg',
                  onTap: () => _pushNamed(RouteNames.services),
                ),
                const SizedBox(height: CustomerSpace.s5),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: CustomerShortcutTile(
                        label: 'Jasa',
                        icon: PhosphorIconsRegular.wrench,
                        backgroundColor: c.surfaceSky,
                        iconColor: c.brandDeepBlue,
                        onTap: () => _pushNamed(RouteNames.services),
                      ),
                    ),
                    Expanded(
                      child: CustomerShortcutTile(
                        label: 'Produk',
                        icon: PhosphorIconsRegular.shoppingBag,
                        backgroundColor: c.surfaceIvory,
                        iconColor: c.statusWarning.foreground,
                        onTap: () => _pushNamed(RouteNames.products),
                      ),
                    ),
                    Expanded(
                      child: CustomerShortcutTile(
                        label: 'Garansi',
                        icon: PhosphorIconsRegular.shieldCheck,
                        backgroundColor: c.statusSuccess.background,
                        iconColor: c.statusSuccess.foreground,
                        badgeCount: activeWarrantyCount,
                        onTap: () => _pushNamed(RouteNames.warranties),
                      ),
                    ),
                    Expanded(
                      child: CustomerShortcutTile(
                        label: 'Pesanan',
                        icon: PhosphorIconsRegular.clipboardText,
                        backgroundColor: c.surfaceRose,
                        iconColor: c.textAccent,
                        onTap: widget.onOpenOrdersTab,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: CustomerSpace.s5),
                CustomerSectionHeader(
                  title: 'Kategori',
                  actionLabel: 'Semua',
                  onAction: () => _pushNamed(RouteNames.categories),
                ),
                const SizedBox(height: CustomerSpace.s2),
                HomeDomainChips(
                  catalogController: widget.catalogController,
                  onDomainTap: (domain) =>
                      _pushNamed(RouteNames.searchWith(category: domain.id)),
                  onProductsTap: () => _pushNamed(RouteNames.products),
                  onAllCategoriesTap: () => _pushNamed(RouteNames.categories),
                ),
                const SizedBox(height: CustomerSpace.s5),
                _HomeAiPromptStrip(onTap: widget.onOpenAiTab),
                const SizedBox(height: CustomerSpace.s5),
                HomePopularServicesCarousel(
                  services: widget.catalogController?.services ?? const [],
                  isLoading: widget.catalogController?.isLoading ?? false,
                  onServiceTap: (service) =>
                      _pushNamed(RouteNames.serviceDetail(service.id)),
                  onViewAllTap: () => _pushNamed(RouteNames.services),
                ),
                const SizedBox(height: CustomerSpace.s5),
                Container(
                  key: _catalogSectionKey,
                  child: HomeCatalogFeed(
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
                          subtitle: 'Mitra Jasa: ${provider.name}',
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
                      HomeFeedTab.services => _pushNamed(RouteNames.services),
                      HomeFeedTab.products => _pushNamed(RouteNames.products),
                      HomeFeedTab.providers => _pushNamed(
                        RouteNames.searchWith(category: 'providers'),
                      ),
                    },
                    onChangeLocationTap: widget.onOpenLocationPicker,
                  ),
                ),
                const SizedBox(height: CustomerSpace.s6),
                if (isGuest)
                  _GuestHomeCtaStrip(
                    onLoginTap: () => _pushNamed(RouteNames.login),
                    onRegisterTap: () => _pushNamed(RouteNames.register),
                  )
                else
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: CustomerCompactInfoTile(
                          key: const ValueKey('home_spay_compact_tile'),
                          label: 'S-Pay Refund',
                          value: CustomerFormatters.rupiah(spayBalance),
                          caption: 'Saldo pengembalian dana',
                          icon: PhosphorIconsRegular.wallet,
                          backgroundColor: c.surfaceSky,
                          accentColor: c.brandDeepBlue,
                          onTap: () => _pushNamed(RouteNames.spay),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.md),
                      Expanded(
                        child: CustomerCompactInfoTile(
                          key: const ValueKey('home_active_warranty_card'),
                          label: 'Garansi Aktif',
                          value: '$activeWarrantyCount aktif',
                          caption: activeWarrantyCount > 0
                              ? 'Lihat perlindunganmu'
                              : 'Belum ada garansi',
                          icon: PhosphorIconsRegular.shieldCheck,
                          backgroundColor: c.surfaceIvory,
                          accentColor: c.statusSuccess.foreground,
                          onTap: () => _pushNamed(RouteNames.warranties),
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _ActionableOrderTile extends StatelessWidget {
  const _ActionableOrderTile({required this.order, required this.onTap});

  final ServiceOrderModel order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final view = CustomerStatusMapper.serviceSubStatus(order.subStatus);
    final palette = view.palette(c);

    return Material(
      color: c.surfaceIvory,
      borderRadius: CustomerRadius.lgAll,
      child: InkWell(
        onTap: onTap,
        borderRadius: CustomerRadius.lgAll,
        child: Padding(
          padding: const EdgeInsets.all(CustomerSpace.s3),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: palette.background,
                  borderRadius: CustomerRadius.mdAll,
                ),
                child: Icon(view.icon, size: 20, color: palette.foreground),
              ),
              const SizedBox(width: CustomerSpace.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CustomerStatusBadge.fromView(view, compact: true),
                    const SizedBox(height: 4),
                    Text(
                      order.serviceTitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: CustomerTypeTokens.bodyMedium.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (view.nextActionLabel != null)
                      Text(
                        view.nextActionLabel!,
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.textLink,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                ),
              ),
              Icon(
                PhosphorIconsRegular.caretRight,
                size: 18,
                color: c.textSecondary,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HomeAiPromptStrip extends StatelessWidget {
  const _HomeAiPromptStrip({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Material(
      borderRadius: CustomerRadius.lgAll,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Ink(
          decoration: BoxDecoration(
            gradient: c.softGradient,
            borderRadius: CustomerRadius.lgAll,
          ),
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.s4),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: c.surfaceDefault,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    PhosphorIconsFill.sparkle,
                    size: 22,
                    color: c.brandDeepBlue,
                  ),
                ),
                const SizedBox(width: CustomerSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Ada masalah di rumahmu?',
                        style: CustomerTypeTokens.title.copyWith(
                          color: c.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Ceritakan lewat Analisis AI untuk saran awal dan rekomendasi.',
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
        color: c.surfacePage,
        borderRadius: CustomerRadius.lgAll,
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
            'Masuk untuk memesan jasa, membeli produk, dan menggunakan Analisis AI.',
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
