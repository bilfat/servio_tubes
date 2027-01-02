import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../core/utils/distance_calculator.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/widgets/servio_count_badge.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/scrollable_empty_state.dart';
import '../../location/widgets/location_picker_sheet.dart';
import '../controllers/discovery_catalog_controller.dart';
import '../models/product_filter_models.dart';
import '../models/product_model.dart';
import '../models/storefront_model.dart';
import '../widgets/discovery_cart_action_button.dart';
import '../widgets/catalog_search_filter_bar.dart';
import '../widgets/discovery_filter_pill.dart';
import '../widgets/discovery_two_column_grid.dart';
import '../widgets/product_card.dart';
import '../widgets/product_filter_sheet.dart';
import '../widgets/selected_merchant_banner.dart';

/// Focused Products & Spareparts Catalog screen with 80 km radius & merchant filter (`CUST-06`).
class ProductsCatalogScreen extends StatefulWidget {
  const ProductsCatalogScreen({
    super.key,
    this.session,
    this.locationController,
    this.cartController,
    this.catalogController,
    this.initialMerchantId,
    this.initialCriteria,
    this.embeddedInShell = false,
    this.cartTargetKey,
    this.onOpenChat,
    this.chatUnreadCount = 0,
  });

  final AppSessionController? session;
  final LocationController? locationController;
  final CartController? cartController;
  final DiscoveryCatalogController? catalogController;
  final String? initialMerchantId;
  final ProductFilterCriteria? initialCriteria;
  final bool embeddedInShell;
  final GlobalKey? cartTargetKey;
  final VoidCallback? onOpenChat;
  final int chatUnreadCount;

  @override
  State<ProductsCatalogScreen> createState() => _ProductsCatalogScreenState();
}

class _ProductsCatalogScreenState extends State<ProductsCatalogScreen> {
  final TextEditingController _searchController = TextEditingController();
  final GlobalKey _standaloneCartKey = GlobalKey();
  AppSessionController? _ownedSession;
  LocationController? _ownedLocationController;
  CartController? _ownedCartController;
  late ProductFilterCriteria _criteria;
  String? _selectedMerchantId;
  String _query = '';
  Timer? _searchDebounce;
  List<ProductItemModel>? _remoteFilteredProducts;
  int _remoteFilterSeq = 0;
  late String _lastLocationSignature;
  bool _wasDetectingGps = false;

  AppSessionController get _session =>
      widget.session ?? (_ownedSession ??= AppSessionController());

  LocationController get _location =>
      widget.locationController ??
      (_ownedLocationController ??= LocationController());

  CartController get _cart =>
      widget.cartController ?? (_ownedCartController ??= CartController());

  String _locationSignature() {
    final loc = _location.activeLocation;
    return '${loc.latitude.toStringAsFixed(5)},'
        '${loc.longitude.toStringAsFixed(5)},'
        '${loc.cityCode},'
        '${loc.isGpsActive}';
  }

  @override
  void initState() {
    super.initState();
    _selectedMerchantId = widget.initialMerchantId;
    _criteria =
        widget.initialCriteria ??
        (_selectedMerchantId != null
            ? const ProductFilterCriteria(withinRadiusOnly: false)
            : ProductFilterCriteria.empty);
    _lastLocationSignature = _locationSignature();
    _wasDetectingGps = _location.isDetectingGps;
    _location.addListener(_onLocationUpdated);
    final catalog = widget.catalogController;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (!_location.isGpsActive &&
          !_location.hasAttemptedAutoGps &&
          !_location.userManuallyPickedLocation &&
          !_location.isDetectingGps) {
        unawaited(_location.autoDetectGpsOnLaunch());
      }
      if (catalog != null &&
          catalog.useRemoteApi &&
          !catalog.isLoading &&
          catalog.errorMessage == null &&
          (!catalog.hasLoadedInitial || catalog.products.isEmpty)) {
        final active = _location.activeLocation;
        unawaited(
          catalog.loadInitialCatalog(
            lat: active.latitude,
            lng: active.longitude,
            cityCode: active.cityCode,
          ),
        );
      }
    });
  }

  void _onLocationUpdated() {
    if (!mounted) return;
    final nextSig = _locationSignature();
    final detecting = _location.isDetectingGps;
    final coordsChanged = nextSig != _lastLocationSignature;
    final detectingChanged = detecting != _wasDetectingGps;
    _lastLocationSignature = nextSig;
    _wasDetectingGps = detecting;
    if (!coordsChanged && !detectingChanged) return;
    setState(() {});
    if (coordsChanged) {
      final catalog = widget.catalogController;
      if (catalog != null && catalog.useRemoteApi) {
        unawaited(_refreshProductsCatalog());
      }
    }
  }

  @override
  void dispose() {
    _location.removeListener(_onLocationUpdated);
    _searchDebounce?.cancel();
    _searchController.dispose();
    _ownedSession?.dispose();
    _ownedLocationController?.dispose();
    _ownedCartController?.dispose();
    super.dispose();
  }

  double _distanceToCoords(double lat, double lng) {
    final active = _location.activeLocation;
    return DistanceCalculator.calculateKm(
      active.latitude,
      active.longitude,
      lat,
      lng,
    );
  }

  bool get _hasRemoteQueryOrFilter =>
      _query.trim().isNotEmpty ||
      _selectedMerchantId != null ||
      _criteria.hasActiveFilters;

  Future<void> _triggerRemoteProducts() async {
    final catalog = widget.catalogController;
    if (catalog == null || !catalog.useRemoteApi) return;
    final active = _location.activeLocation;
    final sortParam = switch (_criteria.sortBy) {
      ProductSortOption.nearest => null,
      ProductSortOption.priceAsc => 'price_asc',
      ProductSortOption.priceDesc => 'price_desc',
      ProductSortOption.ratingDesc => 'rating_desc',
    };
    final seq = ++_remoteFilterSeq;
    final hasFilter = _hasRemoteQueryOrFilter;
    final items = await catalog.loadProductsFiltered(
      search: _query.trim().isEmpty ? null : _query.trim(),
      categoryIds: _criteria.categoryIds.isEmpty
          ? null
          : _criteria.categoryIds.toList(growable: false),
      subcategoryIds: _criteria.subcategoryIds.isEmpty
          ? null
          : _criteria.subcategoryIds.toList(growable: false),
      brands: _criteria.brands.isEmpty
          ? null
          : _criteria.brands.toList(growable: false),
      priceMax: _criteria.maxPrice < ProductFilterCriteria.defaultMaxPrice
          ? _criteria.maxPrice.round()
          : null,
      merchantId: _selectedMerchantId,
      availability: _criteria.readyStockOnly ? 'IN_STOCK' : null,
      lat: active.latitude,
      lng: active.longitude,
      cityCode: active.cityCode,
      sort: sortParam,
    );
    if (!mounted || seq != _remoteFilterSeq) return;
    setState(() {
      _remoteFilteredProducts = hasFilter ? items : null;
    });
  }

  Future<void> _refreshProductsCatalog() async {
    final catalog = widget.catalogController;
    if (catalog == null || !catalog.useRemoteApi) return;
    final active = _location.activeLocation;
    if (!_hasRemoteQueryOrFilter) {
      if (mounted) {
        setState(() => _remoteFilteredProducts = null);
      }
      await catalog.loadInitialCatalog(
        lat: active.latitude,
        lng: active.longitude,
        cityCode: active.cityCode,
      );
      return;
    }
    if (catalog.categories.isEmpty) {
      await catalog.loadInitialCatalog(
        lat: active.latitude,
        lng: active.longitude,
        cityCode: active.cityCode,
      );
    }
    await _triggerRemoteProducts();
  }

  void _scheduleRemoteSearch() {
    final catalog = widget.catalogController;
    if (catalog == null || !catalog.useRemoteApi) return;
    _searchDebounce?.cancel();
    _searchDebounce = Timer(
      const Duration(milliseconds: 300),
      () => unawaited(_triggerRemoteProducts()),
    );
  }

  List<String>? get _availableBrands {
    final brands = widget.catalogController?.availableBrands;
    if (brands != null && brands.isNotEmpty) return brands;
    return null;
  }

  Future<void> _openFilterSheet() async {
    final resetCriteria = _selectedMerchantId != null
        ? const ProductFilterCriteria(withinRadiusOnly: false)
        : ProductFilterCriteria.empty;
    final next = await ProductFilterSheet.show(
      context,
      initialCriteria: _criteria,
      resetCriteria: resetCriteria,
      locationController: _location,
      categories: widget.catalogController?.productCategories,
      availableBrands: _availableBrands,
    );
    if (next != null && mounted) {
      setState(() => _criteria = next);
      unawaited(_triggerRemoteProducts());
    }
  }

  void _resetAll() {
    _searchDebounce?.cancel();
    _searchController.clear();
    setState(() {
      _query = '';
      _selectedMerchantId = null;
      _criteria = ProductFilterCriteria.empty;
      _remoteFilteredProducts = null;
    });
    unawaited(_triggerRemoteProducts());
  }

  void _addProductToCart(ProductItemModel product) {
    if (product.variants.isEmpty) return;
    final variant = product.variants.firstWhere(
      (v) => v.inStock,
      orElse: () => product.variants.first,
    );
    if (!variant.inStock) return;
    _cart.addItem(
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      variantName: variant.name,
      merchantId: product.merchantId,
      merchantName: product.merchantName,
      unitPrice: variant.price,
      stock: variant.stock,
      imageUrl: product.primaryImageUrl,
    );
    FloatingToast.show(
      context,
      message: '${product.title} ditambahkan ke keranjang',
      type: ToastType.success,
    );
  }

  void _updateCriteriaAndRefresh(ProductFilterCriteria next) {
    setState(() {
      _criteria = next;
      if (!_hasRemoteQueryOrFilter) {
        _remoteFilteredProducts = null;
      }
    });
    unawaited(_triggerRemoteProducts());
  }

  List<_ProductBadge> get _activeBadges {
    final items = <_ProductBadge>[];
    if (_criteria.sortBy != ProductSortOption.nearest) {
      items.add(
        _ProductBadge(
          label: _criteria.sortBy.label,
          onRemove: () => _updateCriteriaAndRefresh(
            _criteria.copyWith(sortBy: ProductSortOption.nearest),
          ),
        ),
      );
    }
    for (final catId in _criteria.categoryIds) {
      final cat = widget.catalogController?.findCategoryById(catId);
      if (cat != null) {
        items.add(
          _ProductBadge(
            label: cat.name,
            onRemove: () {
              final childSubs = cat.subcategories.map((s) => s.id);
              _updateCriteriaAndRefresh(
                _criteria.withoutCategory(catId, childSubs),
              );
            },
          ),
        );
      }
    }
    for (final subId in _criteria.subcategoryIds) {
      final sub = widget.catalogController?.findSubcategoryById(subId);
      if (sub != null) {
        items.add(
          _ProductBadge(
            label: sub.name,
            onRemove: () {
              final nextSubs = Set<String>.from(_criteria.subcategoryIds)
                ..remove(subId);
              _updateCriteriaAndRefresh(
                _criteria.copyWith(subcategoryIds: nextSubs),
              );
            },
          ),
        );
      }
    }
    for (final brand in _criteria.brands) {
      items.add(
        _ProductBadge(
          label: brand,
          onRemove: () {
            final next = Set<String>.from(_criteria.brands)..remove(brand);
            _updateCriteriaAndRefresh(_criteria.copyWith(brands: next));
          },
        ),
      );
    }
    if (_criteria.maxPrice < ProductFilterCriteria.defaultMaxPrice) {
      items.add(
        _ProductBadge(
          label: 'Maks ${CurrencyFormatter.formatIdr(_criteria.maxPrice)}',
          onRemove: () => _updateCriteriaAndRefresh(
            _criteria.copyWith(maxPrice: ProductFilterCriteria.defaultMaxPrice),
          ),
        ),
      );
    }
    if (_criteria.readyStockOnly) {
      items.add(
        _ProductBadge(
          label: 'Stok Tersedia',
          onRemove: () => _updateCriteriaAndRefresh(
            _criteria.copyWith(readyStockOnly: false),
          ),
        ),
      );
    }
    if (!_criteria.withinRadiusOnly) {
      items.add(
        _ProductBadge(
          label: 'Semua Jarak',
          onRemove: () => _updateCriteriaAndRefresh(
            _criteria.copyWith(withinRadiusOnly: true),
          ),
        ),
      );
    }
    return items;
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return AnimatedBuilder(
      animation: Listenable.merge([
        _location,
        _cart,
        if (widget.catalogController != null) widget.catalogController!,
      ]),
      builder: (context, _) {
        final catalog = widget.catalogController;
        final sourceProducts =
            (_remoteFilteredProducts != null && _hasRemoteQueryOrFilter)
            ? _remoteFilteredProducts
            : catalog?.products;
        final products = ProductsCatalogEngine.filterProducts(
          query: _query,
          merchantId: _selectedMerchantId,
          criteria: _criteria,
          distanceTo: (p) => _distanceToCoords(p.latitude, p.longitude),
          sourceProducts: sourceProducts,
          categories: catalog?.categories,
        );
        final effectiveCartTargetKey =
            widget.cartTargetKey ??
            (widget.embeddedInShell ? null : _standaloneCartKey);
        final matchedMerchants = _selectedMerchantId == null
            ? ProductsCatalogEngine.matchingMerchants(
                query: _query,
                withinRadiusOnly: _criteria.withinRadiusOnly,
                distanceTo: (m) => _distanceToCoords(m.latitude, m.longitude),
                sourceMerchants: catalog?.merchants,
              )
            : const <MerchantStorefrontModel>[];
        final selectedMerchant = _selectedMerchantId != null
            ? catalog?.findMerchantById(_selectedMerchantId!)
            : null;
        final activeBadges = _activeBadges;

        final content = Column(
          children: [
            Container(
              color: colors.surfaceCard,
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.sm,
                AppSpacing.lg,
                AppSpacing.sm,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.embeddedInShell) ...[
                    SafeArea(
                      bottom: false,
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Produk',
                              style: CustomerTypeTokens.heading2.copyWith(
                                color: context.customerColors.textPrimary,
                              ),
                            ),
                          ),
                          DiscoveryCartActionButton(
                            cartKey:
                                effectiveCartTargetKey ?? _standaloneCartKey,
                            count: _cart.totalItemCount,
                            onPressed: () => Navigator.of(
                              context,
                            ).pushNamed(RouteNames.cart),
                          ),
                          if (widget.onOpenChat != null)
                            IconButton(
                              onPressed: widget.onOpenChat,
                              tooltip: 'Chat',
                              constraints: const BoxConstraints(
                                minWidth: CustomerSizes.touchMin,
                                minHeight: CustomerSizes.touchMin,
                              ),
                              icon: Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  Icon(
                                    PhosphorIconsRegular.chatCircleText,
                                    size: 22,
                                    color: context.customerColors.textPrimary,
                                  ),
                                  if (widget.chatUnreadCount > 0)
                                    Positioned(
                                      top: -6,
                                      right: -8,
                                      child: ServioCountBadge(
                                        count: widget.chatUnreadCount,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                  ],
                  CatalogSearchFilterBar(
                    controller: _searchController,
                    hint: 'Cari produk atau suku cadang...',
                    activeFilterCount: _criteria.activeFilterCount,
                    filtersActive: _criteria.hasActiveFilters,
                    filterButtonKey: const ValueKey('products_filter_button'),
                    filterSemanticLabel: 'Buka filter produk',
                    onOpenFilter: _openFilterSheet,
                    onChanged: (value) {
                      setState(() {
                        _query = value;
                        if (!_hasRemoteQueryOrFilter) {
                          _remoteFilteredProducts = null;
                        }
                      });
                      _scheduleRemoteSearch();
                    },
                    onClear: () {
                      _searchDebounce?.cancel();
                      _searchController.clear();
                      setState(() {
                        _query = '';
                        if (!_hasRemoteQueryOrFilter) {
                          _remoteFilteredProducts = null;
                        }
                      });
                      unawaited(_triggerRemoteProducts());
                    },
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        DiscoveryFilterPill(
                          key: const ValueKey('products_location_pill'),
                          label:
                              '${_location.activeLocation.label}${_location.isGpsActive ? ' · GPS Aktif' : ''} · ${_criteria.withinRadiusOnly ? '80 km' : 'Semua'}',
                          icon: _location.isGpsActive
                              ? PhosphorIconsFill.navigationArrow
                              : PhosphorIconsRegular.mapPin,
                          selected: _location.isGpsActive,
                          onTap: () => LocationPickerSheet.show(
                            context,
                            locationController: _location,
                            isCustomer: !_session.isGuest,
                          ),
                        ),
                        if (!_location.isGpsActive) ...[
                          const SizedBox(width: AppSpacing.xs),
                          DiscoveryFilterPill(
                            key: const ValueKey('products_detect_gps_pill'),
                            label: _location.isDetectingGps
                                ? 'Mencari GPS...'
                                : 'Aktifkan GPS',
                            icon: PhosphorIconsRegular.crosshair,
                            selected: false,
                            onTap: _location.isDetectingGps
                                ? () {}
                                : () => unawaited(_location.detectGps()),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (activeBadges.isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.sm),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          for (final badge in activeBadges) ...[
                            DiscoveryFilterPill(
                              label: '${badge.label} ×',
                              selected: true,
                              onTap: badge.onRemove,
                            ),
                            const SizedBox(width: AppSpacing.xs),
                          ],
                          DiscoveryFilterPill(
                            label: 'Reset',
                            selected: false,
                            onTap: _resetAll,
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                onRefresh: _refreshProductsCatalog,
                child:
                    ((catalog?.isLoading ?? false) ||
                            (catalog?.isLoadingFiltered ?? false)) &&
                        products.isEmpty
                    ? ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: EdgeInsets.fromLTRB(
                          CustomerSpace.listMargin,
                          CustomerSpace.s3,
                          CustomerSpace.listMargin,
                          widget.embeddedInShell
                              ? CustomerSpace.bottomNavClearance(context)
                              : CustomerSpace.s8,
                        ),
                        children: [
                          for (var row = 0; row < 3; row++) ...[
                            if (row > 0)
                              const SizedBox(height: CustomerSpace.gridGutter),
                            Row(
                              children: [
                                Expanded(
                                  child: CustomerSkeletonBox(
                                    height: 224,
                                    borderRadius: CustomerRadius.mdAll,
                                  ),
                                ),
                                const SizedBox(width: CustomerSpace.gridGutter),
                                Expanded(
                                  child: CustomerSkeletonBox(
                                    height: 224,
                                    borderRadius: CustomerRadius.mdAll,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ],
                      )
                    : products.isEmpty
                    ? (catalog?.errorMessage != null &&
                              catalog!.products.isEmpty &&
                              !_hasRemoteQueryOrFilter
                          ? ScrollableEmptyState(
                              padding: EdgeInsets.only(
                                bottom: widget.embeddedInShell
                                    ? CustomerSpace.bottomNavClearance(context)
                                    : 0,
                              ),
                              title: 'Produk belum bisa dimuat',
                              message: CustomerFormatters.friendlyError(
                                catalog.errorMessage,
                                fallback:
                                    'Produk belum bisa dimuat. Coba lagi.',
                              ),
                              icon: PhosphorIconsRegular.wifiSlash,
                              actionLabel: 'Coba lagi',
                              onAction: () =>
                                  unawaited(_refreshProductsCatalog()),
                            )
                          : ScrollableEmptyState(
                              padding: EdgeInsets.only(
                                bottom: widget.embeddedInShell
                                    ? CustomerSpace.bottomNavClearance(context)
                                    : 0,
                              ),
                              title: 'Produk tidak ditemukan',
                              message: _hasRemoteQueryOrFilter
                                  ? 'Tidak ada produk dalam radius atau filter aktifmu.'
                                  : 'Belum ada produk yang tersedia saat ini.',
                              icon: PhosphorIconsRegular.package,
                              actionLabel: _hasRemoteQueryOrFilter
                                  ? 'Atur ulang filter'
                                  : 'Perbarui',
                              onAction: _hasRemoteQueryOrFilter
                                  ? _resetAll
                                  : () => unawaited(_refreshProductsCatalog()),
                            ))
                    : ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: EdgeInsets.fromLTRB(
                          CustomerSpace.listMargin,
                          CustomerSpace.s3,
                          CustomerSpace.listMargin,
                          widget.embeddedInShell
                              ? CustomerSpace.bottomNavClearance(context)
                              : CustomerSpace.s8,
                        ),
                        children: [
                          if (selectedMerchant != null) ...[
                            SelectedMerchantBanner(
                              merchant: selectedMerchant,
                              distanceKm: _distanceToCoords(
                                selectedMerchant.latitude,
                                selectedMerchant.longitude,
                              ),
                              onClear: () {
                                setState(() {
                                  _selectedMerchantId = null;
                                  _criteria = ProductFilterCriteria.empty;
                                  if (!_hasRemoteQueryOrFilter) {
                                    _remoteFilteredProducts = null;
                                  }
                                });
                                unawaited(_triggerRemoteProducts());
                              },
                              onOpenStorefront: () =>
                                  Navigator.of(context).pushNamed(
                                    RouteNames.merchantStorefront(
                                      selectedMerchant.id,
                                    ),
                                  ),
                            ),
                            const SizedBox(height: AppSpacing.md),
                          ] else if (matchedMerchants.isNotEmpty) ...[
                            Text(
                              _query.trim().isNotEmpty
                                  ? 'Toko yang Cocok (${matchedMerchants.length})'
                                  : 'Toko Terdekat',
                              style: AppTypography.tabularStyle(
                                textTheme.h3.copyWith(
                                  color: colors.textPrimary,
                                ),
                              ),
                            ),
                            const SizedBox(height: AppSpacing.sm),
                            SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: Row(
                                children: [
                                  for (
                                    var i = 0;
                                    i < matchedMerchants.length;
                                    i++
                                  ) ...[
                                    if (i > 0)
                                      const SizedBox(width: AppSpacing.sm),
                                    MatchedMerchantStripCard(
                                      merchant: matchedMerchants[i],
                                      distanceKm: _distanceToCoords(
                                        matchedMerchants[i].latitude,
                                        matchedMerchants[i].longitude,
                                      ),
                                      onTap: () =>
                                          Navigator.of(context).pushNamed(
                                            RouteNames.merchantStorefront(
                                              matchedMerchants[i].id,
                                            ),
                                          ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                            const SizedBox(height: AppSpacing.lg),
                          ],
                          Text(
                            'Menampilkan ${products.length} produk',
                            style: AppTypography.tabularStyle(
                              textTheme.caption.copyWith(
                                color: colors.textSecondary,
                              ),
                            ),
                          ),
                          const SizedBox(height: AppSpacing.sm),
                          DiscoveryTwoColumnGrid<ProductItemModel>(
                            entries: products,
                            itemBuilder: (product) => ProductCard(
                              key: ValueKey('product_card_${product.id}'),
                              product: product,
                              distanceKm: _distanceToCoords(
                                product.latitude,
                                product.longitude,
                              ),
                              cartTargetKey: effectiveCartTargetKey,
                              onTap: () => Navigator.of(
                                context,
                              ).pushNamed(RouteNames.productDetail(product.id)),
                              onAddToCart: () => _addProductToCart(product),
                              onMerchantTap: () =>
                                  Navigator.of(context).pushNamed(
                                    RouteNames.merchantStorefront(
                                      product.merchantId,
                                    ),
                                  ),
                            ),
                          ),
                        ],
                      ),
              ),
            ),
          ],
        );

        if (widget.embeddedInShell) {
          return Scaffold(backgroundColor: Colors.transparent, body: content);
        }

        return FocusedPageScaffold(
          title: 'Katalog Produk',
          subtitle:
              '${_location.activeLocation.label} · ${products.length} produk',
          actions: [
            DiscoveryCartActionButton(
              cartKey: _standaloneCartKey,
              count: _cart.totalItemCount,
              onPressed: () => Navigator.of(context).pushNamed(RouteNames.cart),
            ),
          ],
          body: content,
        );
      },
    );
  }
}

class _ProductBadge {
  const _ProductBadge({required this.label, required this.onRemove});

  final String label;
  final VoidCallback onRemove;
}
