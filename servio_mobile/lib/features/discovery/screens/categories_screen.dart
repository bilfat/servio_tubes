import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../controllers/discovery_catalog_controller.dart';
import '../models/category_domain_model.dart';
import '../widgets/category_group_card.dart';
import '../widgets/discovery_domain_filter_strip.dart';
import '../widgets/discovery_filter_pill.dart';

/// Focused Categories Directory screen showing all 6 Big Domains + JASA & PRODUK (`CUST-03`).
class CategoriesScreen extends StatefulWidget {
  const CategoriesScreen({
    super.key,
    this.initialMasterCode = 'JASA',
    this.initialDomainId,
    this.catalogController,
  });

  final String initialMasterCode;
  final String? initialDomainId;
  final DiscoveryCatalogController? catalogController;

  @override
  State<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends State<CategoriesScreen> {
  late String _selectedMasterCode;
  String? _selectedDomainId;

  @override
  void initState() {
    super.initState();
    _selectedMasterCode =
        widget.initialMasterCode.toUpperCase() == 'PRODUK' ? 'PRODUK' : 'JASA';
    _selectedDomainId = widget.initialDomainId;
    final catalog = widget.catalogController;
    if (catalog != null &&
        catalog.useRemoteApi &&
        !catalog.isLoading &&
        catalog.errorMessage == null &&
        (!catalog.hasLoadedInitial || catalog.categories.isEmpty)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        unawaited(catalog.loadInitialCatalog());
      });
    }
  }

  List<ServiceCategoryModel> get _visibleCategories {
    final base =
        widget.catalogController?.categoriesForMaster(_selectedMasterCode) ??
        const <ServiceCategoryModel>[];
    if (_selectedDomainId == null) return base;
    return base
        .where((c) => c.domainId == _selectedDomainId)
        .toList(growable: false);
  }

  void _openCategoryDetail(
    ServiceCategoryModel category, {
    String? subcategoryId,
  }) {
    final baseRoute = RouteNames.categoryDetail(category.id);
    final target = subcategoryId == null
        ? baseRoute
        : Uri(
            path: baseRoute,
            queryParameters: {'subcategory': subcategoryId},
          ).toString();
    Navigator.of(context).pushNamed(target);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: Listenable.merge([
        if (widget.catalogController != null) widget.catalogController!,
      ]),
      builder: (context, _) {
        final categories = _visibleCategories;
        final serviceCatsCount =
            widget.catalogController?.serviceCategories.length ?? 0;
        final productCatsCount =
            widget.catalogController?.productCategories.length ?? 0;

        return FocusedPageScaffold(
      title: 'Semua Kategori',
      subtitle: 'Pilih kategori jasa atau produk',
      actions: [
        IconButton(
          onPressed: () => Navigator.of(context).pushNamed(RouteNames.search),
          constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
          tooltip: 'Cari',
          icon: Icon(
            PhosphorIconsRegular.magnifyingGlass,
            size: 20,
            color: colors.textPrimary,
          ),
        ),
      ],
      body: RefreshIndicator(
        onRefresh: () =>
            widget.catalogController?.loadInitialCatalog() ?? Future.value(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          _AiShortcutBanner(
            onTap: () =>
                Navigator.of(context).pushNamed(RouteNames.smartDiscovery),
          ),
          const SizedBox(height: AppSpacing.lg),
          Text(
            'Bidang Layanan',
            style: textTheme.h3.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.sm),
          DiscoveryDomainFilterStrip(
            keyPrefix: 'categories_domain',
            selectedDomainId: _selectedDomainId,
            onDomainSelected: (domainId) =>
                setState(() => _selectedDomainId = domainId),
          ),
          const SizedBox(height: AppSpacing.md),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              DiscoveryFilterPill(
                key: const ValueKey('categories_master_jasa'),
                label: 'Jasa',
                icon: PhosphorIconsRegular.wrench,
                domainId: 'repair',
                trailingBadge: '$serviceCatsCount',
                selected: _selectedMasterCode == 'JASA',
                onTap: () => setState(() => _selectedMasterCode = 'JASA'),
              ),
              DiscoveryFilterPill(
                key: const ValueKey('categories_master_produk'),
                label: 'Produk',
                icon: PhosphorIconsRegular.package,
                domainId: 'sparepart',
                trailingBadge: '$productCatsCount',
                selected: _selectedMasterCode == 'PRODUK',
                onTap: () => setState(() => _selectedMasterCode = 'PRODUK'),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.lg),
          if (categories.isEmpty)
            CustomerEmptyState(
              icon: PhosphorIconsRegular.squaresFour,
              title: widget.catalogController?.errorMessage != null
                  ? 'Kategori belum bisa dimuat'
                  : 'Belum ada kategori di pilihan ini',
              message:
                  widget.catalogController?.errorMessage ??
                  'Coba pilih bidang layanan lain atau tampilkan semua.',
              actionLabel: widget.catalogController?.errorMessage != null
                  ? 'Perbarui'
                  : 'Tampilkan Semua',
              onAction: () {
                if (widget.catalogController?.errorMessage != null) {
                  unawaited(
                    widget.catalogController!.loadInitialCatalog(),
                  );
                } else {
                  setState(() => _selectedDomainId = null);
                }
              },
            )
          else
            for (var i = 0; i < categories.length; i++) ...[
              if (i > 0) const SizedBox(height: AppSpacing.md),
              CategoryGroupCard(
                category: categories[i],
                onTap: () => _openCategoryDetail(categories[i]),
                onSubcategoryTap: (sub) => _openCategoryDetail(
                  categories[i],
                  subcategoryId: sub.id,
                ),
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

class _AiShortcutBanner extends StatelessWidget {
  const _AiShortcutBanner({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return Container(
      decoration: BoxDecoration(
        gradient: c.softGradient,
        borderRadius: CustomerRadius.lgAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Material(
        type: MaterialType.transparency,
        borderRadius: CustomerRadius.lgAll,
        child: InkWell(
          onTap: onTap,
          borderRadius: CustomerRadius.lgAll,
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.s4),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: c.surfaceDefault,
                    borderRadius: CustomerRadius.mdAll,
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
                        'Asisten SERVIO',
                        style: CustomerTypeTokens.heading3.copyWith(
                          color: c.textPrimary,
                        ),
                      ),
                      Text(
                        'Ceritakan masalah di rumahmu agar kami bantu sarankan layanan atau produk',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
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
