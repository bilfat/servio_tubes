import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/utils/distance_calculator.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../features/discovery/controllers/discovery_catalog_controller.dart';
import '../../../features/discovery/models/product_model.dart';
import '../../../features/discovery/models/service_model.dart';
import '../../../features/discovery/models/storefront_model.dart';
import '../../../features/discovery/widgets/discovery_two_column_grid.dart';
import '../../../features/discovery/widgets/product_card.dart';
import '../../../features/discovery/widgets/provider_card.dart';
import '../../../features/discovery/widgets/service_card.dart';
import '../../../shared/widgets/floating_toast.dart';

/// Feed tab segments inside [HomeCatalogFeed].
enum HomeFeedTab {
  services,
  products,
  providers;

  String get label => switch (this) {
    HomeFeedTab.services => 'Jasa Terdekat',
    HomeFeedTab.products => 'Produk',
    HomeFeedTab.providers => 'Mitra',
  };
}

/// Distance-sorted Beranda catalog feed (`L04`) with honest loading/error/empty states.
class HomeCatalogFeed extends StatefulWidget {
  const HomeCatalogFeed({
    super.key,
    required this.locationController,
    required this.cartController,
    required this.onServiceTap,
    required this.onProductTap,
    required this.onProviderTap,
    required this.onProviderBookTap,
    required this.onMerchantTap,
    required this.onViewAllTap,
    required this.onChangeLocationTap,
    this.isLoading = false,
    this.cartTargetKey,
    this.catalogController,
    this.onRetry,
  });

  final LocationController locationController;
  final CartController cartController;
  final ValueChanged<ServiceItemModel> onServiceTap;
  final ValueChanged<ProductItemModel> onProductTap;
  final ValueChanged<ProviderStorefrontModel> onProviderTap;
  final ValueChanged<ProviderStorefrontModel> onProviderBookTap;
  final ValueChanged<String> onMerchantTap;
  final ValueChanged<HomeFeedTab> onViewAllTap;
  final VoidCallback onChangeLocationTap;
  final bool isLoading;
  final GlobalKey? cartTargetKey;
  final DiscoveryCatalogController? catalogController;
  final VoidCallback? onRetry;

  @override
  State<HomeCatalogFeed> createState() => _HomeCatalogFeedState();
}

class _HomeCatalogFeedState extends State<HomeCatalogFeed> {
  HomeFeedTab _selectedTab = HomeFeedTab.services;

  List<({T item, double distanceKm})> _nearestEntries<T>(
    List<T> source,
    ActiveLocation loc,
    double Function(T item) latitudeOf,
    double Function(T item) longitudeOf,
    int limit,
  ) {
    final items = source
        .map(
          (entry) => (
            item: entry,
            distanceKm: DistanceCalculator.calculateKm(
              loc.latitude,
              loc.longitude,
              latitudeOf(entry),
              longitudeOf(entry),
            ),
          ),
        )
        .where((entry) => entry.distanceKm <= AppConstants.maxCoverageRadiusKm)
        .toList();
    items.sort((a, b) => a.distanceKm.compareTo(b.distanceKm));
    return items.take(limit).toList(growable: false);
  }

  void _handleAddToCart(ProductItemModel product) {
    if (product.variants.isEmpty) return;
    final variant = product.variants.firstWhere(
      (v) => v.inStock,
      orElse: () => product.variants.first,
    );
    if (!variant.inStock) return;

    widget.cartController.addItem(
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

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        widget.locationController,
        if (widget.catalogController != null) widget.catalogController!,
      ]),
      builder: (context, _) {
        final loc = widget.locationController.activeLocation;
        final tabIndex = HomeFeedTab.values.indexOf(_selectedTab);

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CustomerSectionHeader(
              title: 'Rekomendasi terdekat',
              actionLabel: 'Lihat semua',
              onAction: () => widget.onViewAllTap(_selectedTab),
            ),
            const SizedBox(height: CustomerSpace.s1),
            ClipRRect(
              borderRadius: CustomerRadius.mdAll,
              child: CustomerUnderlineTabs(
                selectedIndex: tabIndex,
                onChanged: (idx) =>
                    setState(() => _selectedTab = HomeFeedTab.values[idx]),
                items: [
                  for (final tab in HomeFeedTab.values)
                    CustomerUnderlineTabItem(label: tab.label),
                ],
              ),
            ),
            const SizedBox(height: CustomerSpace.s3),
            if (widget.isLoading)
              const _FeedLoadingSkeleton()
            else
              _buildActiveFeedBody(loc),
          ],
        );
      },
    );
  }

  Widget _buildLoadError(String rawError) {
    final c = context.customerColors;
    return Container(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: CustomerErrorState(
        title: 'Rekomendasi belum bisa dimuat',
        message: CustomerFormatters.friendlyError(
          rawError,
          fallback: 'Periksa koneksi internetmu, lalu coba lagi.',
        ),
        retryLabel: 'Coba lagi',
        onRetry: widget.onRetry,
      ),
    );
  }

  Widget _buildActiveFeedBody(ActiveLocation loc) {
    final catalog = widget.catalogController;
    final catalogError = catalog?.errorMessage;

    switch (_selectedTab) {
      case HomeFeedTab.services:
        final allServices = catalog?.services ?? const <ServiceItemModel>[];
        if (allServices.isEmpty &&
            catalogError != null &&
            catalogError.trim().isNotEmpty) {
          return _buildLoadError(catalogError);
        }
        final services = _nearestEntries<ServiceItemModel>(
          allServices,
          loc,
          (s) => s.latitude,
          (s) => s.longitude,
          6,
        );
        if (services.isEmpty) {
          return _OutOfCoverageEmpty(onChangeLocation: widget.onChangeLocationTap);
        }
        return DiscoveryTwoColumnGrid<({ServiceItemModel item, double distanceKm})>(
          entries: services,
          itemBuilder: (entry) => ServiceCard(
            service: entry.item,
            distanceKm: entry.distanceKm,
            onTap: () => widget.onServiceTap(entry.item),
            onProviderTap: () => widget.onProviderTap(
              catalog?.findProviderById(entry.item.providerId) ??
                  ProviderStorefrontModel(
                    id: entry.item.providerId,
                    name: entry.item.providerName,
                    avatarInitials: entry.item.providerName.isNotEmpty
                        ? entry.item.providerName[0].toUpperCase()
                        : 'M',
                    cityCode: entry.item.supportedCities.isNotEmpty
                        ? entry.item.supportedCities.first
                        : loc.cityCode,
                    city: entry.item.providerCity,
                    address: entry.item.providerCity,
                    operatingHours: '08:00 - 17:00 WIB',
                    rating: entry.item.rating,
                    reviewCount: entry.item.completedJobs,
                    completedJobs: entry.item.completedJobs,
                    workRadiusKm: 25,
                    latitude: entry.item.latitude,
                    longitude: entry.item.longitude,
                    specialties: <String>[entry.item.domainId],
                    phoneDisplay: '-',
                    description: entry.item.description,
                    domainIds: <String>[entry.item.domainId],
                  ),
            ),
          ),
        );
      case HomeFeedTab.products:
        final allProducts = catalog?.products ?? const <ProductItemModel>[];
        if (allProducts.isEmpty &&
            catalogError != null &&
            catalogError.trim().isNotEmpty) {
          return _buildLoadError(catalogError);
        }
        final products = _nearestEntries<ProductItemModel>(
          allProducts,
          loc,
          (p) => p.latitude,
          (p) => p.longitude,
          6,
        );
        if (products.isEmpty) {
          return _OutOfCoverageEmpty(onChangeLocation: widget.onChangeLocationTap);
        }
        return DiscoveryTwoColumnGrid<({ProductItemModel item, double distanceKm})>(
          entries: products,
          itemBuilder: (entry) => ProductCard(
            key: ValueKey('home_product_${entry.item.id}'),
            product: entry.item,
            distanceKm: entry.distanceKm,
            cartTargetKey: widget.cartTargetKey,
            onTap: () => widget.onProductTap(entry.item),
            onAddToCart: () => _handleAddToCart(entry.item),
            onMerchantTap: () => widget.onMerchantTap(entry.item.merchantId),
          ),
        );
      case HomeFeedTab.providers:
        final allProviders =
            catalog?.providers ?? const <ProviderStorefrontModel>[];
        if (allProviders.isEmpty &&
            catalogError != null &&
            catalogError.trim().isNotEmpty) {
          return _buildLoadError(catalogError);
        }
        final providers = _nearestEntries<ProviderStorefrontModel>(
          allProviders,
          loc,
          (p) => p.latitude,
          (p) => p.longitude,
          4,
        );
        if (providers.isEmpty) {
          return _OutOfCoverageEmpty(onChangeLocation: widget.onChangeLocationTap);
        }
        return Column(
          children: [
            for (var i = 0; i < providers.length; i++) ...[
              if (i > 0) const SizedBox(height: CustomerSpace.s3),
              ProviderCard(
                provider: providers[i].item,
                distanceKm: providers[i].distanceKm,
                onViewProfile: () => widget.onProviderTap(providers[i].item),
                onBook: () => widget.onProviderBookTap(providers[i].item),
              ),
            ],
          ],
        );
    }
  }
}

class _FeedLoadingSkeleton extends StatelessWidget {
  const _FeedLoadingSkeleton();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: CustomerSkeletonBox(
                height: 200,
                borderRadius: CustomerRadius.mdAll,
              ),
            ),
            const SizedBox(width: CustomerSpace.gridGutter),
            Expanded(
              child: CustomerSkeletonBox(
                height: 200,
                borderRadius: CustomerRadius.mdAll,
              ),
            ),
          ],
        ),
        const SizedBox(height: CustomerSpace.gridGutter),
        Row(
          children: [
            Expanded(
              child: CustomerSkeletonBox(
                height: 200,
                borderRadius: CustomerRadius.mdAll,
              ),
            ),
            const SizedBox(width: CustomerSpace.gridGutter),
            Expanded(
              child: CustomerSkeletonBox(
                height: 200,
                borderRadius: CustomerRadius.mdAll,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _OutOfCoverageEmpty extends StatelessWidget {
  const _OutOfCoverageEmpty({required this.onChangeLocation});

  final VoidCallback onChangeLocation;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Container(
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: CustomerEmptyState(
        icon: PhosphorIconsRegular.mapPinLine,
        title: 'Belum ada layanan di sekitarmu',
        message: 'Pilih lokasi lain untuk melihat jasa dan produk terdekat.',
        actionLabel: 'Ganti lokasi',
        onAction: onChangeLocation,
      ),
    );
  }
}
