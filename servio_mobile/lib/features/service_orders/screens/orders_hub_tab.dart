import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_motion.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../after_sales/controllers/after_sales_controller.dart';
import '../../product_orders/controllers/product_order_controller.dart';
import '../controllers/service_order_controller.dart';
import '../models/product_order_summary_model.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';
import '../widgets/order_status_tabs.dart';
import '../widgets/orders_guest_gate_card.dart';
import '../widgets/product_order_card.dart';
import '../widgets/service_order_card.dart';

/// Unified identity key `(domain, id)` preventing collisions when service and
/// product orders share the same ID (`prompt.md` §3.2, U10).
@immutable
class _MergedOrderEntry {
  const _MergedOrderEntry.service(this.serviceOrder)
    : productOrder = null,
      isService = true;

  const _MergedOrderEntry.product(this.productOrder)
    : serviceOrder = null,
      isService = false;

  final ServiceOrderModel? serviceOrder;
  final ProductOrderSummaryModel? productOrder;
  final bool isService;

  String get compositeKey =>
      isService ? 'svc:${serviceOrder!.id}' : 'prd:${productOrder!.id}';

  DateTime? get sortTimestamp {
    if (isService) return serviceOrder!.updatedAt;
    return productOrder!.createdAt;
  }
}

/// Complete `Pesanan` Hub (`L19`, `/orders`) unifying **Semua · Jasa · Produk**
/// with one status filter (`prompt.md` §§3.2, 5.2, A08, U08–U10).
class OrdersHubTab extends StatefulWidget {
  const OrdersHubTab({
    super.key,
    required this.session,
    this.serviceOrderController,
    this.productOrderController,
    this.afterSalesController,
    this.initialDomain = OrderHubDomain.all,
    this.initialServiceTab,
    this.initialProductTab,
    this.initialStatusFilter = UnifiedOrderStatusFilter.all,
    this.showScaffoldAppBar = false,
    this.lockDomain = false,
    this.onBackToHomeTap,
  });

  final AppSessionController session;
  final ServiceOrderController? serviceOrderController;
  final ProductOrderController? productOrderController;
  final AfterSalesController? afterSalesController;
  final OrderHubDomain initialDomain;
  final ServiceOrderHubTab? initialServiceTab;
  final ProductOrderStatus? initialProductTab;
  final UnifiedOrderStatusFilter initialStatusFilter;
  final bool showScaffoldAppBar;
  final bool lockDomain;
  final VoidCallback? onBackToHomeTap;

  @override
  State<OrdersHubTab> createState() => _OrdersHubTabState();
}

class _OrdersHubTabState extends State<OrdersHubTab> {
  ServiceOrderController? _ownedController;
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocusNode = FocusNode();
  late OrderHubDomain _domain;
  late UnifiedOrderStatusFilter _statusFilter;
  bool _searchExpanded = false;
  String _searchQuery = '';
  bool _isRefreshing = false;

  ServiceOrderController get _controller =>
      widget.serviceOrderController ??
      (_ownedController ??= ServiceOrderController());

  AfterSalesController? get _resolvedAfterSales =>
      widget.afterSalesController ??
      widget.productOrderController?.afterSalesController;

  @override
  void initState() {
    super.initState();
    _domain = widget.initialDomain;
    _statusFilter = _resolveInitialStatusFilter();
    _resolvedAfterSales?.addListener(_onAfterSalesChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || widget.session.isGuest) return;
      unawaited(_syncOrdersAndReviews());
    });
  }

  void _onAfterSalesChanged() {
    final afterSales = _resolvedAfterSales;
    if (afterSales == null || afterSales.reviews.isEmpty) return;
    _controller.applyRemoteReviews(afterSales.reviews);
    widget.productOrderController?.applyRemoteReviews(afterSales.reviews);
  }

  UnifiedOrderStatusFilter _resolveInitialStatusFilter() {
    if (widget.initialStatusFilter != UnifiedOrderStatusFilter.all) {
      return widget.initialStatusFilter;
    }
    if (widget.initialServiceTab != null) {
      return switch (widget.initialServiceTab!) {
        ServiceOrderHubTab.belumBayar => UnifiedOrderStatusFilter.needsAction,
        ServiceOrderHubTab.menungguJadwal ||
        ServiceOrderHubTab.berlangsung => UnifiedOrderStatusFilter.inProgress,
        ServiceOrderHubTab.selesai ||
        ServiceOrderHubTab.penilaian => UnifiedOrderStatusFilter.completed,
        ServiceOrderHubTab.batal => UnifiedOrderStatusFilter.cancelled,
      };
    }
    if (widget.initialProductTab != null) {
      return switch (widget.initialProductTab!) {
        ProductOrderStatus.belumBayar ||
        ProductOrderStatus.tiba => UnifiedOrderStatusFilter.needsAction,
        ProductOrderStatus.diproses ||
        ProductOrderStatus.dikirim => UnifiedOrderStatusFilter.inProgress,
        ProductOrderStatus.selesai ||
        ProductOrderStatus.penilaian => UnifiedOrderStatusFilter.completed,
        ProductOrderStatus.batal => UnifiedOrderStatusFilter.cancelled,
      };
    }
    return UnifiedOrderStatusFilter.all;
  }

  Future<void> _syncOrdersAndReviews({
    bool onlyService = false,
    bool onlyProduct = false,
  }) async {
    final afterSales = _resolvedAfterSales;
    final futures = <Future<void>>[
      if (!onlyProduct && _controller.hasRemoteSupport)
        _controller.syncOrdersFromRemote(),
      if (!onlyService &&
          (widget.productOrderController?.hasRemoteSupport ?? false))
        widget.productOrderController!.syncOrdersFromRemote(),
      if (!onlyService &&
          !onlyProduct &&
          afterSales != null &&
          afterSales.hasRemoteSupport)
        afterSales.syncFromRemote(),
    ];
    if (futures.isNotEmpty) {
      await Future.wait(futures);
    }
    if (afterSales != null && afterSales.reviews.isNotEmpty) {
      _controller.applyRemoteReviews(afterSales.reviews);
      widget.productOrderController?.applyRemoteReviews(afterSales.reviews);
    }
  }

  @override
  void dispose() {
    _resolvedAfterSales?.removeListener(_onAfterSalesChanged);
    _searchController.dispose();
    _searchFocusNode.dispose();
    _ownedController?.dispose();
    super.dispose();
  }

  Future<void> _triggerRefresh({
    bool onlyService = false,
    bool onlyProduct = false,
  }) async {
    if (_isRefreshing) return;
    AppMotion.lightHaptic();
    setState(() => _isRefreshing = true);
    await _syncOrdersAndReviews(
      onlyService: onlyService,
      onlyProduct: onlyProduct,
    );
    if (!mounted) return;
    setState(() => _isRefreshing = false);
  }

  void _toggleSearch() {
    setState(() {
      if (_searchExpanded) {
        _searchExpanded = false;
        _searchQuery = '';
        _searchController.clear();
        _searchFocusNode.unfocus();
      } else {
        _searchExpanded = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _searchFocusNode.requestFocus();
        });
      }
    });
  }

  void _clearSearch() {
    _searchController.clear();
    setState(() => _searchQuery = '');
  }

  bool _matchesServiceFilter(ServiceOrderModel order) {
    final view = CustomerStatusMapper.serviceOrder(order);
    final isOverdue = order.isPaymentExpired;
    final matchesStatus = switch (_statusFilter) {
      UnifiedOrderStatusFilter.all => true,
      UnifiedOrderStatusFilter.needsAction => !isOverdue && view.needsAction,
      UnifiedOrderStatusFilter.inProgress =>
        !isOverdue &&
            (order.mainStatus == ServiceOrderMainStatus.scheduled ||
                order.mainStatus == ServiceOrderMainStatus.inProgress ||
                order.mainStatus == ServiceOrderMainStatus.pendingPayment),
      UnifiedOrderStatusFilter.completed =>
        order.mainStatus == ServiceOrderMainStatus.completed,
      UnifiedOrderStatusFilter.cancelled =>
        isOverdue ||
            order.mainStatus == ServiceOrderMainStatus.cancelled ||
            order.providerDecisionStatus.toUpperCase() == 'REJECTED',
    };
    if (!matchesStatus) return false;
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return order.orderNumber.toLowerCase().contains(q) ||
        order.id.toLowerCase().contains(q) ||
        order.serviceTitle.toLowerCase().contains(q) ||
        order.providerName.toLowerCase().contains(q) ||
        (order.workerName?.toLowerCase().contains(q) ?? false) ||
        order.brand.toLowerCase().contains(q);
  }

  bool _matchesProductFilter(ProductOrderSummaryModel order) {
    final isExpired = order.isPaymentExpired;
    final view = CustomerStatusMapper.productHubStatus(
      order.status,
      isReviewed: order.isReviewed,
      isPaymentExpired: isExpired,
    );
    final matchesStatus = switch (_statusFilter) {
      UnifiedOrderStatusFilter.all => true,
      UnifiedOrderStatusFilter.needsAction => !isExpired && view.needsAction,
      UnifiedOrderStatusFilter.inProgress =>
        !isExpired &&
            (order.status == ProductOrderStatus.belumBayar ||
                order.status == ProductOrderStatus.diproses ||
                order.status == ProductOrderStatus.dikirim ||
                order.status == ProductOrderStatus.tiba),
      UnifiedOrderStatusFilter.completed =>
        order.status == ProductOrderStatus.selesai ||
            order.status == ProductOrderStatus.penilaian,
      UnifiedOrderStatusFilter.cancelled =>
        isExpired || order.status == ProductOrderStatus.batal,
    };
    if (!matchesStatus) return false;
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return order.orderNumber.toLowerCase().contains(q) ||
        order.id.toLowerCase().contains(q) ||
        order.merchantName.toLowerCase().contains(q) ||
        order.trackingCode.toLowerCase().contains(q) ||
        order.courierName.toLowerCase().contains(q) ||
        order.items.any(
          (it) =>
              it.title.toLowerCase().contains(q) ||
              it.variantName.toLowerCase().contains(q),
        );
  }

  List<_MergedOrderEntry> _buildMergedEntries({
    required List<ServiceOrderModel> serviceOrders,
    required List<ProductOrderSummaryModel> productOrders,
  }) {
    final seen = <String>{};
    final result = <_MergedOrderEntry>[];

    if (_domain == OrderHubDomain.all || _domain == OrderHubDomain.service) {
      for (final o in serviceOrders) {
        if (!_matchesServiceFilter(o)) continue;
        final entry = _MergedOrderEntry.service(o);
        if (seen.add(entry.compositeKey)) result.add(entry);
      }
    }
    if (_domain == OrderHubDomain.all || _domain == OrderHubDomain.product) {
      for (final p in productOrders) {
        if (!_matchesProductFilter(p)) continue;
        final entry = _MergedOrderEntry.product(p);
        if (seen.add(entry.compositeKey)) result.add(entry);
      }
    }

    // Stable merge ordering when both domains are active: newest timestamp first,
    // preserving original relative order on ties (U10).
    if (_domain == OrderHubDomain.all) {
      final indexed = result.asMap().entries.toList(growable: false);
      indexed.sort((a, b) {
        final ta = a.value.sortTimestamp;
        final tb = b.value.sortTimestamp;
        if (ta != null && tb != null) {
          final cmp = tb.compareTo(ta);
          if (cmp != 0) return cmp;
        }
        if (ta == null && tb != null) return 1;
        if (ta != null && tb == null) return -1;
        return a.value.compositeKey.compareTo(b.value.compositeKey);
      });
      return indexed.map((e) => e.value).toList(growable: false);
    }
    return result;
  }

  void _handleProductAction(
    BuildContext context,
    ProductOrderSummaryModel summary,
  ) {
    final controller = widget.productOrderController;
    final view = CustomerStatusMapper.productHubStatus(
      summary.status,
      isReviewed: summary.isReviewed,
    );
    final isCompleted =
        summary.status == ProductOrderStatus.selesai ||
        summary.status == ProductOrderStatus.penilaian;
    if (isCompleted && !summary.isReviewed) {
      Navigator.of(context).pushNamed(RouteNames.orderReview(summary.id));
      return;
    }
    if (isCompleted && summary.isReviewed) {
      final firstProductId = summary.items.isNotEmpty
          ? summary.items.first.productId.trim()
          : '';
      Navigator.of(context).pushNamed(
        firstProductId.isNotEmpty
            ? RouteNames.productDetail(firstProductId)
            : RouteNames.products,
      );
      return;
    }
    if (controller == null) {
      Navigator.of(
        context,
      ).pushNamed(RouteNames.productOrderDetail(summary.id));
      return;
    }
    final full = controller.findOrderById(summary.id);
    if (full == null) {
      Navigator.of(
        context,
      ).pushNamed(RouteNames.productOrderDetail(summary.id));
      return;
    }
    if (summary.status == ProductOrderStatus.belumBayar &&
        !summary.isPaymentExpired) {
      Navigator.of(
        context,
      ).pushNamed(RouteNames.productPayment(full.checkoutGroupId));
      return;
    }
    if (summary.status == ProductOrderStatus.tiba &&
        view.cardActionLabel != null) {
      // Open order detail so user reviews consequences before confirming receipt.
      Navigator.of(context).pushNamed(RouteNames.productOrderDetail(full.id));
      return;
    }
    Navigator.of(context).pushNamed(RouteNames.productOrderDetail(full.id));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    final content = ListenableBuilder(
      listenable: Listenable.merge([
        widget.session,
        _controller,
        if (widget.productOrderController != null)
          widget.productOrderController!,
        if (_resolvedAfterSales != null) _resolvedAfterSales!,
      ]),
      builder: (context, _) {
        if (widget.session.isGuest) {
          return ListView(
            padding: EdgeInsets.fromLTRB(
              CustomerSpace.listMargin,
              CustomerSpace.s4,
              CustomerSpace.listMargin,
              widget.showScaffoldAppBar
                  ? CustomerSpace.s8
                  : CustomerSpace.bottomNavClearance(context),
            ),
            children: [
              if (!widget.showScaffoldAppBar)
                Text(
                  'Pesanan',
                  style: CustomerTypeTokens.heading2.copyWith(
                    color: c.textPrimary,
                  ),
                ),
              OrdersGuestGateCard(
                onLoginTap: () => Navigator.of(context).pushNamed(
                  RouteNames.authDestination(
                    RouteNames.login,
                    RouteNames.customerOrders,
                  ),
                ),
                onRegisterTap: () => Navigator.of(context).pushNamed(
                  RouteNames.authDestination(
                    RouteNames.register,
                    RouteNames.customerOrders,
                  ),
                ),
                onBackToHomeTap: widget.onBackToHomeTap ??
                    () => Navigator.of(context).pushNamedAndRemoveUntil(
                      RouteNames.customerHome,
                      (_) => false,
                    ),
              ),
            ],
          );
        }

        final serviceOrders = _controller.orders;
        final productOrders =
            widget.productOrderController?.orderSummaries ??
            _controller.productOrders;
        final serviceError = _controller.syncError;
        final productError = widget.productOrderController?.syncError;
        final showServiceError =
            serviceError != null &&
            serviceError.trim().isNotEmpty &&
            (_domain == OrderHubDomain.all ||
                _domain == OrderHubDomain.service);
        final showProductError =
            productError != null &&
            productError.trim().isNotEmpty &&
            (_domain == OrderHubDomain.all ||
                _domain == OrderHubDomain.product);

        final entries = _buildMergedEntries(
          serviceOrders: serviceOrders,
          productOrders: productOrders,
        );

        final isInitialLoading =
            (_controller.isSyncing ||
                (widget.productOrderController?.isSyncing ?? false)) &&
            serviceOrders.isEmpty &&
            productOrders.isEmpty;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (!widget.showScaffoldAppBar)
              _OrdersTopHeader(
                searchExpanded: _searchExpanded,
                onToggleSearch: _toggleSearch,
                isRefreshing: _isRefreshing,
                onRefresh: _triggerRefresh,
              ),
            if (_searchExpanded ||
                widget.showScaffoldAppBar && _searchQuery.isNotEmpty)
              ColoredBox(
                color: c.surfaceDefault,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(
                    CustomerSpace.listMargin,
                    CustomerSpace.s1,
                    CustomerSpace.listMargin,
                    CustomerSpace.s2,
                  ),
                  child: TextField(
                    key: const Key('orders_hub_search_field'),
                    controller: _searchController,
                    focusNode: _searchFocusNode,
                    textInputAction: TextInputAction.search,
                    onChanged: (val) => setState(() => _searchQuery = val),
                    decoration: InputDecoration(
                      hintText:
                          'Cari layanan, produk, toko, atau nomor pesanan',
                      isDense: true,
                      prefixIcon: Icon(
                        PhosphorIconsRegular.magnifyingGlass,
                        size: 20,
                        color: c.textMuted,
                      ),
                      suffixIcon: _searchQuery.trim().isEmpty
                          ? null
                          : IconButton(
                              onPressed: _clearSearch,
                              tooltip: 'Hapus pencarian',
                              icon: Icon(
                                PhosphorIconsRegular.x,
                                size: 18,
                                color: c.textSecondary,
                              ),
                            ),
                    ),
                  ),
                ),
              ),
            OrderStatusTabs(
              domain: _domain,
              showDomainSwitcher: !widget.lockDomain,
              onDomainChanged: (next) => setState(() => _domain = next),
              statusFilter: _statusFilter,
              onStatusFilterChanged: (next) =>
                  setState(() => _statusFilter = next),
            ),
            if (_isRefreshing) const LinearProgressIndicator(minHeight: 2),
            if (showServiceError)
              _PartialSourceBanner(
                sourceLabel: 'pesanan jasa',
                onRetry: () => _triggerRefresh(onlyService: true),
              ),
            if (showProductError)
              _PartialSourceBanner(
                sourceLabel: 'pesanan produk',
                onRetry: () => _triggerRefresh(onlyProduct: true),
              ),
            Expanded(
              child: ColoredBox(
                color: c.surfacePage,
                child: RefreshIndicator(
                  onRefresh: _triggerRefresh,
                  child: isInitialLoading
                      ? const _OrdersLoadingSkeleton()
                      : entries.isEmpty
                      ? _buildEmptyState(
                          context,
                          hasPartialError: showServiceError || showProductError,
                        )
                      : ListView.separated(
                          physics: const AlwaysScrollableScrollPhysics(),
                          cacheExtent: 600,
                          padding: EdgeInsets.fromLTRB(
                            CustomerSpace.listMargin,
                            CustomerSpace.s3,
                            CustomerSpace.listMargin,
                            widget.showScaffoldAppBar
                                ? CustomerSpace.s8
                                : CustomerSpace.bottomNavClearance(context),
                          ),
                          itemCount: entries.length,
                          separatorBuilder: (_, _) =>
                              const SizedBox(height: CustomerSpace.s2 + 2),
                          itemBuilder: (context, index) {
                            final entry = entries[index];
                            if (entry.isService) {
                              return ServiceOrderCard(
                                key: ValueKey(entry.compositeKey),
                                order: entry.serviceOrder!,
                              );
                            }
                            final summary = entry.productOrder!;
                            return ProductOrderCard(
                              key: ValueKey(entry.compositeKey),
                              order: summary,
                              onTap: () => Navigator.of(context).pushNamed(
                                RouteNames.productOrderDetail(summary.id),
                              ),
                              onQuickAction: () =>
                                  _handleProductAction(context, summary),
                            );
                          },
                        ),
                ),
              ),
            ),
          ],
        );
      },
    );

    if (widget.showScaffoldAppBar) {
      final pageTitle = widget.lockDomain
          ? (_domain == OrderHubDomain.product
                ? 'Pesanan Produk'
                : 'Pesanan Jasa')
          : 'Pesanan Saya';
      return FocusedPageScaffold(
        title: pageTitle,
        actions: [
          IconButton(
            onPressed: _toggleSearch,
            tooltip: _searchExpanded ? 'Tutup pencarian' : 'Cari pesanan',
            constraints: const BoxConstraints(
              minWidth: CustomerSizes.touchMin,
              minHeight: CustomerSizes.touchMin,
            ),
            icon: Icon(
              _searchExpanded
                  ? PhosphorIconsRegular.x
                  : PhosphorIconsRegular.magnifyingGlass,
              size: 22,
            ),
          ),
          IconButton(
            onPressed: _isRefreshing ? null : _triggerRefresh,
            tooltip: 'Perbarui daftar pesanan',
            constraints: const BoxConstraints(
              minWidth: CustomerSizes.touchMin,
              minHeight: CustomerSizes.touchMin,
            ),
            icon: const Icon(PhosphorIconsRegular.arrowsClockwise, size: 22),
          ),
        ],
        body: content,
      );
    }

    return ColoredBox(
      color: c.surfaceDefault,
      child: SafeArea(bottom: false, child: content),
    );
  }

  Widget _buildEmptyState(
    BuildContext context, {
    required bool hasPartialError,
  }) {
    final hasSearch = _searchQuery.trim().isNotEmpty;
    final hasFilter = _statusFilter != UnifiedOrderStatusFilter.all;
    final isProduct = _domain == OrderHubDomain.product;

    final String title;
    final String message;
    final String? actionLabel;
    VoidCallback? onAction;

    if (hasPartialError) {
      title = 'Sebagian data gagal dimuat';
      message = 'Coba perbarui lagi untuk melihat seluruh pesananmu.';
      actionLabel = 'Coba lagi';
      onAction = _triggerRefresh;
    } else if (hasSearch || hasFilter) {
      title = 'Pesanan tidak ditemukan';
      message = hasSearch
          ? 'Tidak ada pesanan yang cocok dengan "${_searchQuery.trim()}".'
          : 'Tidak ada pesanan pada filter "${_statusFilter.labelId}".';
      actionLabel = 'Hapus filter';
      onAction = () => setState(() {
        _statusFilter = UnifiedOrderStatusFilter.all;
        _searchQuery = '';
        _searchController.clear();
      });
    } else {
      title = isProduct ? 'Belum ada pesanan produk' : 'Belum ada pesanan';
      message = isProduct
          ? 'Produk atau suku cadang yang kamu beli akan muncul di sini.'
          : 'Pesanan jasa dan produkmu akan muncul di sini.';
      actionLabel = isProduct ? 'Jelajahi produk' : 'Cari jasa';
      onAction = () => Navigator.of(
        context,
      ).pushNamed(isProduct ? RouteNames.products : RouteNames.services);
    }

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        CustomerSpace.listMargin,
        CustomerSpace.s6,
        CustomerSpace.listMargin,
        CustomerSpace.s8,
      ),
      children: [
        EmptyStateView(
          icon: hasSearch || hasFilter
              ? PhosphorIconsRegular.magnifyingGlass
              : isProduct
              ? PhosphorIconsRegular.package
              : PhosphorIconsRegular.receipt,
          title: title,
          message: message,
          actionLabel: actionLabel,
          onAction: onAction,
        ),
      ],
    );
  }
}

class _OrdersTopHeader extends StatelessWidget {
  const _OrdersTopHeader({
    required this.searchExpanded,
    required this.onToggleSearch,
    required this.isRefreshing,
    required this.onRefresh,
  });

  final bool searchExpanded;
  final VoidCallback onToggleSearch;
  final bool isRefreshing;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return ColoredBox(
      color: c.surfaceDefault,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          CustomerSpace.s4,
          CustomerSpace.s2,
          CustomerSpace.s1,
          CustomerSpace.s1,
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                'Pesanan Saya',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: CustomerTypeTokens.heading2.copyWith(
                  color: c.textPrimary,
                ),
              ),
            ),
            IconButton(
              onPressed: onToggleSearch,
              tooltip: searchExpanded ? 'Tutup pencarian' : 'Cari pesanan',
              constraints: const BoxConstraints(
                minWidth: CustomerSizes.touchMin,
                minHeight: CustomerSizes.touchMin,
              ),
              icon: Icon(
                searchExpanded
                    ? PhosphorIconsRegular.x
                    : PhosphorIconsRegular.magnifyingGlass,
                size: 22,
                color: c.textPrimary,
              ),
            ),
            IconButton(
              onPressed: isRefreshing ? null : onRefresh,
              tooltip: 'Perbarui daftar pesanan',
              constraints: const BoxConstraints(
                minWidth: CustomerSizes.touchMin,
                minHeight: CustomerSizes.touchMin,
              ),
              icon: Icon(
                PhosphorIconsRegular.arrowsClockwise,
                size: 21,
                color: c.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PartialSourceBanner extends StatelessWidget {
  const _PartialSourceBanner({
    required this.sourceLabel,
    required this.onRetry,
  });

  final String sourceLabel;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Container(
      margin: const EdgeInsets.fromLTRB(
        CustomerSpace.listMargin,
        CustomerSpace.s2,
        CustomerSpace.listMargin,
        0,
      ),
      padding: const EdgeInsets.symmetric(
        horizontal: CustomerSpace.s3,
        vertical: CustomerSpace.s2,
      ),
      decoration: BoxDecoration(
        color: c.statusWarning.background,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(
          color: c.statusWarning.accent.withValues(alpha: 0.4),
        ),
      ),
      child: Row(
        children: [
          Icon(
            PhosphorIconsRegular.warningCircle,
            size: 18,
            color: c.statusWarning.foreground,
          ),
          const SizedBox(width: CustomerSpace.s2),
          Expanded(
            child: Text(
              'Gagal memuat $sourceLabel. Hasil di bawah mungkin belum lengkap.',
              style: CustomerTypeTokens.caption.copyWith(color: c.textPrimary),
            ),
          ),
          TextButton(onPressed: onRetry, child: const Text('Coba lagi')),
        ],
      ),
    );
  }
}

class _OrdersLoadingSkeleton extends StatelessWidget {
  const _OrdersLoadingSkeleton();

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return ListView.separated(
      padding: const EdgeInsets.all(CustomerSpace.listMargin),
      itemCount: 3,
      separatorBuilder: (_, _) => const SizedBox(height: CustomerSpace.s2 + 2),
      itemBuilder: (_, _) => Container(
        padding: const EdgeInsets.all(CustomerSpace.cardPad),
        decoration: BoxDecoration(
          color: c.surfaceDefault,
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              height: 14,
              width: 140,
              decoration: BoxDecoration(
                color: c.surfaceSubtle,
                borderRadius: CustomerRadius.xsAll,
              ),
            ),
            const SizedBox(height: CustomerSpace.s3),
            Row(
              children: [
                Container(
                  width: 68,
                  height: 68,
                  decoration: BoxDecoration(
                    color: c.surfaceSubtle,
                    borderRadius: CustomerRadius.smAll,
                  ),
                ),
                const SizedBox(width: CustomerSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        height: 16,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          color: c.surfaceSubtle,
                          borderRadius: CustomerRadius.xsAll,
                        ),
                      ),
                      const SizedBox(height: CustomerSpace.s2),
                      Container(
                        height: 12,
                        width: 160,
                        decoration: BoxDecoration(
                          color: c.surfaceSubtle,
                          borderRadius: CustomerRadius.xsAll,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
