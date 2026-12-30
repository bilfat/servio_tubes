import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../product_orders/controllers/product_order_controller.dart';
import '../../product_orders/models/product_order_enums.dart';
import '../../service_orders/controllers/service_order_controller.dart';
import '../../service_orders/models/service_order_enums.dart';
import '../controllers/after_sales_controller.dart';
import '../models/after_sales_models.dart';
import '../widgets/review_shared_widgets.dart';

enum _ReviewDomainFilter {
  all,
  product,
  service;

  String get label => switch (this) {
    all => 'Semua',
    product => 'Barang',
    service => 'Jasa',
  };
}

class _ReviewCandidateItem {
  const _ReviewCandidateItem({
    required this.orderId,
    required this.orderNumber,
    required this.isService,
    required this.partnerName,
    required this.catalogTitle,
    required this.dateLabel,
    this.imageUrl,
    this.subtitle,
  });

  final String orderId;
  final String orderNumber;
  final bool isService;
  final String partnerName;
  final String catalogTitle;
  final String dateLabel;
  final String? imageUrl;
  final String? subtitle;
}

class _SubmittedReviewView {
  const _SubmittedReviewView({
    required this.record,
    required this.catalogTitle,
    required this.partnerName,
    required this.orderNumber,
    this.imageUrl,
  });

  final OrderReviewRecordModel record;
  final String catalogTitle;
  final String partnerName;
  final String orderNumber;
  final String? imageUrl;
}

/// Shopee-style unified `Penilaian Saya` hub (`/reviews`) combining Goods (`05A`) and Services (`05B`).
class MyReviewsHubScreen extends StatefulWidget {
  const MyReviewsHubScreen({
    super.key,
    this.afterSalesController,
    this.productOrderController,
    this.serviceOrderController,
    this.initialTabIndex = 0,
  });

  final AfterSalesController? afterSalesController;
  final ProductOrderController? productOrderController;
  final ServiceOrderController? serviceOrderController;
  final int initialTabIndex;

  @override
  State<MyReviewsHubScreen> createState() => _MyReviewsHubScreenState();
}

class _MyReviewsHubScreenState extends State<MyReviewsHubScreen>
    with SingleTickerProviderStateMixin {
  AfterSalesController? _ownedAfterSales;
  late final TabController _tabController;
  _ReviewDomainFilter _domainFilter = _ReviewDomainFilter.all;
  bool _isRefreshing = false;

  AfterSalesController get _afterSales =>
      widget.afterSalesController ??
      (_ownedAfterSales ??= AfterSalesController());

  @override
  void initState() {
    super.initState();
    _tabController = TabController(
      length: 2,
      vsync: this,
      initialIndex: widget.initialTabIndex.clamp(0, 1),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_syncAll());
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    _ownedAfterSales?.dispose();
    super.dispose();
  }

  Future<void> _syncAll() async {
    if (_isRefreshing) return;
    setState(() => _isRefreshing = true);
    try {
      await Future.wait([
        if (_afterSales.hasRemoteSupport) _afterSales.syncFromRemote(),
        if (widget.productOrderController?.hasRemoteSupport ?? false)
          widget.productOrderController!.syncOrdersFromRemote(),
        if (widget.serviceOrderController?.hasRemoteSupport ?? false)
          widget.serviceOrderController!.syncOrdersFromRemote(),
      ]);
      if (_afterSales.reviews.isNotEmpty) {
        widget.productOrderController?.applyRemoteReviews(_afterSales.reviews);
        widget.serviceOrderController?.applyRemoteReviews(_afterSales.reviews);
      }
    } finally {
      if (mounted) setState(() => _isRefreshing = false);
    }
  }

  List<_ReviewCandidateItem> _collectUnreviewed() {
    final reviewedIds = <String>{
      for (final r in _afterSales.reviews)
        if (r.isSubmitted && r.orderId.isNotEmpty) r.orderId,
    };
    final items = <_ReviewCandidateItem>[];

    final productOrders = widget.productOrderController?.orders ?? const [];
    for (final order in productOrders) {
      if (order.canonicalStatus != CanonicalOrderStatus.completed) continue;
      if (order.isReviewed || reviewedIds.contains(order.id)) continue;
      final firstItem = order.items.isNotEmpty ? order.items.first : null;
      items.add(
        _ReviewCandidateItem(
          orderId: order.id,
          orderNumber: order.orderNumber,
          isService: false,
          partnerName: order.merchantName,
          catalogTitle: firstItem?.title ?? 'Pembelian Produk SERVIO',
          subtitle: firstItem != null
              ? (order.items.length > 1
                    ? '${firstItem.variantName} · +${order.items.length - 1} produk lainnya'
                    : '${firstItem.variantName} · ${firstItem.quantity}x')
              : null,
          dateLabel: order.orderedAtLabel,
          imageUrl: firstItem?.imageUrl,
        ),
      );
    }

    final serviceOrders = widget.serviceOrderController?.orders ?? const [];
    for (final order in serviceOrders) {
      if (order.mainStatus != ServiceOrderMainStatus.completed) continue;
      if (order.isReviewed || reviewedIds.contains(order.id)) continue;
      items.add(
        _ReviewCandidateItem(
          orderId: order.id,
          orderNumber: order.orderNumber,
          isService: true,
          partnerName: order.providerName,
          catalogTitle: order.serviceTitle,
          subtitle: order.workerName != null && order.workerName!.isNotEmpty
              ? 'Teknisi: ${order.workerName}'
              : order.subcategoryName ?? order.categoryName,
          dateLabel: order.createdAtLabel,
          imageUrl: order.serviceThumbnailLabel,
        ),
      );
    }

    return items;
  }

  List<_SubmittedReviewView> _collectSubmitted() {
    final views = <_SubmittedReviewView>[];
    final seenIds = <String>{};

    for (final rec in _afterSales.reviews) {
      if (!rec.isSubmitted) continue;
      seenIds.add(rec.orderId);
      if (rec.isServiceOrder) {
        final order = widget.serviceOrderController?.findOrderById(rec.orderId);
        views.add(
          _SubmittedReviewView(
            record: rec,
            catalogTitle: order?.serviceTitle ?? rec.title,
            partnerName: order?.providerName ?? rec.partnerName,
            orderNumber: order?.orderNumber ?? rec.orderNumber,
            imageUrl: order?.serviceThumbnailLabel,
          ),
        );
      } else {
        final order = widget.productOrderController?.findOrderById(rec.orderId);
        final firstItem =
            (order != null && order.items.isNotEmpty) ? order.items.first : null;
        views.add(
          _SubmittedReviewView(
            record: rec,
            catalogTitle: firstItem?.title ?? rec.title,
            partnerName: order?.merchantName ?? rec.partnerName,
            orderNumber: order?.orderNumber ?? rec.orderNumber,
            imageUrl: firstItem?.imageUrl,
          ),
        );
      }
    }

    // Include locally reviewed orders not yet present in remote list.
    for (final order in widget.productOrderController?.orders ?? const []) {
      if (!order.isReviewed || seenIds.contains(order.id)) continue;
      final firstItem = order.items.isNotEmpty ? order.items.first : null;
      views.add(
        _SubmittedReviewView(
          record: OrderReviewRecordModel(
            orderId: order.id,
            orderNumber: order.orderNumber,
            title: firstItem?.title ?? 'Pembelian Produk',
            partnerName: order.merchantName,
            isServiceOrder: false,
            isSubmitted: true,
            itemRating: order.customerRating ?? 0,
            partnerRating: order.customerMerchantRating ?? order.customerRating ?? 0,
            selectedTags: order.customerReviewTags,
            comment: order.customerReview ?? '',
            photoLabels: order.customerReviewPhotos,
            partnerReply: order.partnerReviewReply,
            partnerReplyAtLabel: order.partnerReviewReplyAtLabel,
            orderedAtLabel: order.orderedAtLabel,
            submittedAtLabel: order.customerReviewedAtLabel ?? '',
          ),
          catalogTitle: firstItem?.title ?? 'Pembelian Produk',
          partnerName: order.merchantName,
          orderNumber: order.orderNumber,
          imageUrl: firstItem?.imageUrl,
        ),
      );
    }

    for (final order in widget.serviceOrderController?.orders ?? const []) {
      if (!order.isReviewed || seenIds.contains(order.id)) continue;
      views.add(
        _SubmittedReviewView(
          record: OrderReviewRecordModel(
            orderId: order.id,
            orderNumber: order.orderNumber,
            title: order.serviceTitle,
            partnerName: order.providerName,
            technicianName: order.workerName,
            isServiceOrder: true,
            isSubmitted: true,
            itemRating: order.customerRating ?? 0,
            partnerRating: order.customerProviderRating ?? order.customerRating ?? 0,
            technicianRating: order.customerWorkerRating ?? 0,
            selectedTags: order.customerReviewTags,
            comment: order.customerReview ?? '',
            photoLabels: order.customerReviewPhotos,
            partnerReply: order.partnerReviewReply,
            orderedAtLabel: order.createdAtLabel,
            submittedAtLabel: order.customerReviewedAtLabel ?? '',
          ),
          catalogTitle: order.serviceTitle,
          partnerName: order.providerName,
          orderNumber: order.orderNumber,
          imageUrl: order.serviceThumbnailLabel,
        ),
      );
    }

    return views;
  }

  bool _matchesDomain(bool isService) => switch (_domainFilter) {
    _ReviewDomainFilter.all => true,
    _ReviewDomainFilter.product => !isService,
    _ReviewDomainFilter.service => isService,
  };

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: Listenable.merge([
        _afterSales,
        if (widget.productOrderController != null)
          widget.productOrderController!,
        if (widget.serviceOrderController != null)
          widget.serviceOrderController!,
      ]),
      builder: (context, _) {
        final allUnreviewed = _collectUnreviewed();
        final allSubmitted = _collectSubmitted();
        final unreviewed = allUnreviewed
            .where((item) => _matchesDomain(item.isService))
            .toList(growable: false);
        final submitted = allSubmitted
            .where((item) => _matchesDomain(item.record.isServiceOrder))
            .toList(growable: false);

        return FocusedPageScaffold(
          title: 'Penilaian Saya',
          subtitle: '${allSubmitted.length} ulasan · ${allUnreviewed.length} menunggu dinilai',
          body: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Material(
                color: colors.surfaceCard,
                child: TabBar(
                  controller: _tabController,
                  labelColor: colors.primaryBright,
                  unselectedLabelColor: colors.textSecondary,
                  indicatorColor: colors.primaryBright,
                  indicatorWeight: 2.5,
                  labelStyle: textTheme.bodySecondary.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                  tabs: [
                    Tab(text: 'Belum Dinilai (${allUnreviewed.length})'),
                    Tab(text: 'Penilaian Saya (${allSubmitted.length})'),
                  ],
                ),
              ),
              Divider(height: 1, color: colors.border),
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.lg,
                  AppSpacing.sm,
                  AppSpacing.lg,
                  AppSpacing.xs,
                ),
                child: Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  children: [
                    for (final filter in _ReviewDomainFilter.values)
                      _DomainChip(
                        label: filter.label,
                        selected: _domainFilter == filter,
                        onTap: () {
                          AppMotion.selectionHaptic();
                          setState(() => _domainFilter = filter);
                        },
                      ),
                  ],
                ),
              ),
              Expanded(
                child: TabBarView(
                  controller: _tabController,
                  children: [
                    RefreshIndicator(
                      onRefresh: _syncAll,
                      child: unreviewed.isEmpty
                          ? ListView(
                              padding: const EdgeInsets.all(AppSpacing.lg),
                              children: [
                                EmptyStateView(
                                  icon: PhosphorIconsRegular.star,
                                  title: 'Semua Pesanan Sudah Dinilai',
                                  message:
                                      'Pesanan jasa atau barang yang telah selesai dan belum diulas akan tampil di sini.',
                                  actionLabel: 'Muat Ulang',
                                  onAction: _syncAll,
                                ),
                              ],
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.fromLTRB(
                                AppSpacing.lg,
                                AppSpacing.sm,
                                AppSpacing.lg,
                                AppSpacing.xxl,
                              ),
                              itemCount: unreviewed.length,
                              separatorBuilder: (_, _) =>
                                  const SizedBox(height: AppSpacing.md),
                              itemBuilder: (context, index) =>
                                  _UnreviewedOrderCard(
                                    item: unreviewed[index],
                                    onRate: () async {
                                      await Navigator.of(context).pushNamed(
                                        RouteNames.orderReview(
                                          unreviewed[index].orderId,
                                        ),
                                      );
                                      if (mounted) unawaited(_syncAll());
                                    },
                                  ),
                            ),
                    ),
                    RefreshIndicator(
                      onRefresh: _syncAll,
                      child: submitted.isEmpty
                          ? ListView(
                              padding: const EdgeInsets.all(AppSpacing.lg),
                              children: [
                                EmptyStateView(
                                  icon: PhosphorIconsRegular.chatCenteredText,
                                  title: 'Belum Ada Penilaian',
                                  message:
                                      'Ulasan yang sudah Anda kirim ke toko atau penyedia jasa beserta balasannya akan muncul di sini.',
                                  actionLabel: 'Lihat Belum Dinilai',
                                  onAction: () => _tabController.animateTo(0),
                                ),
                              ],
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.fromLTRB(
                                AppSpacing.lg,
                                AppSpacing.sm,
                                AppSpacing.lg,
                                AppSpacing.xxl,
                              ),
                              itemCount: submitted.length,
                              separatorBuilder: (_, _) =>
                                  const SizedBox(height: AppSpacing.md),
                              itemBuilder: (context, index) =>
                                  _SubmittedReviewCard(
                                    item: submitted[index],
                                    onTap: () => Navigator.of(context).pushNamed(
                                      RouteNames.orderReview(
                                        submitted[index].record.orderId,
                                      ),
                                    ),
                                  ),
                            ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _DomainChip extends StatelessWidget {
  const _DomainChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 38),
      child: Material(
        color: selected ? colors.skyLight : colors.surfaceCard,
        borderRadius: AppRadius.pillAll,
        child: InkWell(
          onTap: onTap,
          borderRadius: AppRadius.pillAll,
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.xs,
            ),
            decoration: BoxDecoration(
              borderRadius: AppRadius.pillAll,
              border: Border.all(
                color: selected ? colors.primaryBright : colors.border,
              ),
            ),
            child: Text(
              label,
              style: textTheme.caption.copyWith(
                color: selected ? colors.primaryBright : colors.textSecondary,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _UnreviewedOrderCard extends StatelessWidget {
  const _UnreviewedOrderCard({
    required this.item,
    required this.onRate,
  });

  final _ReviewCandidateItem item;
  final VoidCallback onRate;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final palette = ServioDomainPalette.resolve(
      colors,
      item.isService ? 'repair' : 'maintenance',
    );

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(
                item.isService
                    ? PhosphorIconsFill.buildings
                    : PhosphorIconsFill.storefront,
                size: 16,
                color: colors.primaryBright,
              ),
              const SizedBox(width: AppSpacing.xs),
              Expanded(
                child: Text(
                  item.partnerName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(width: AppSpacing.xs),
              StatusBadge(
                label: item.isService ? 'Jasa' : 'Barang',
                tone: item.isService
                    ? StatusBadgeTone.info
                    : StatusBadgeTone.primary,
                compact: true,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _CatalogThumb(
                imageUrl: item.imageUrl,
                isService: item.isService,
                accentColor: palette.foreground,
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.catalogTitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodyPrimary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (item.subtitle != null &&
                        item.subtitle!.trim().isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        item.subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ],
                    const SizedBox(height: 2),
                    Text(
                      item.dateLabel.isNotEmpty
                          ? '${item.orderNumber} · ${item.dateLabel}'
                          : item.orderNumber,
                      style: AppTypography.tabularStyle(
                        textTheme.microLabel.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.xs,
            ),
            decoration: BoxDecoration(
              color: colors.surfaceSoft,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.border),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.isService
                            ? 'Nilai layanan ini'
                            : 'Nilai produk ini',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          for (var i = 0; i < 5; i++)
                            Icon(
                              PhosphorIconsFill.star,
                              size: 16,
                              color: colors.textDisabled,
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                ServioButton.primary(
                  label: 'Nilai',
                  icon: PhosphorIconsRegular.star,
                  isExpanded: false,
                  onPressed: onRate,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SubmittedReviewCard extends StatelessWidget {
  const _SubmittedReviewCard({
    required this.item,
    required this.onTap,
  });

  final _SubmittedReviewView item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final rec = item.record;
    final palette = ServioDomainPalette.resolve(
      colors,
      rec.isServiceOrder ? 'repair' : 'maintenance',
    );
    final stars = rec.itemRating > 0 ? rec.itemRating : rec.partnerRating;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.cardAll,
        child: Padding(
          padding: AppSpacing.cardPadding,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(
                    rec.isServiceOrder
                        ? PhosphorIconsFill.buildings
                        : PhosphorIconsFill.storefront,
                    size: 16,
                    color: colors.primaryBright,
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  Expanded(
                    child: Text(
                      item.partnerName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  StatusBadge(
                    label: rec.isServiceOrder ? 'Jasa' : 'Barang',
                    tone: rec.isServiceOrder
                        ? StatusBadgeTone.info
                        : StatusBadgeTone.primary,
                    compact: true,
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _CatalogThumb(
                    imageUrl: item.imageUrl,
                    isService: rec.isServiceOrder,
                    accentColor: palette.foreground,
                    size: 48,
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.catalogTitle,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: textTheme.bodySecondary.copyWith(
                            color: colors.textPrimary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          item.orderNumber,
                          style: AppTypography.tabularStyle(
                            textTheme.microLabel.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Row(
                children: [
                  for (var i = 1; i <= 5; i++)
                    Icon(
                      PhosphorIconsFill.star,
                      size: 16,
                      color: i <= stars ? colors.warning : colors.textDisabled,
                    ),
                  const SizedBox(width: AppSpacing.sm),
                  if (rec.submittedAtLabel.isNotEmpty)
                    Expanded(
                      child: Text(
                        rec.submittedAtLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.tabularStyle(
                          textTheme.microLabel.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              if (rec.comment.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xs),
                Text(
                  rec.comment.trim(),
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                  ),
                ),
              ],
              if (rec.selectedTags.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xs),
                ReviewPresetTagSelector(
                  selectedTags: rec.selectedTags,
                  readOnly: true,
                ),
              ],
              if (rec.photoLabels.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.sm),
                ReviewPhotoThumbnailGrid(photoLabels: rec.photoLabels),
              ],
              if (rec.partnerReply != null &&
                  rec.partnerReply!.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.sm),
                ReviewBusinessReplyCard(
                  partnerName: item.partnerName,
                  replyText: rec.partnerReply!.trim(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _CatalogThumb extends StatelessWidget {
  const _CatalogThumb({
    required this.imageUrl,
    required this.isService,
    required this.accentColor,
    this.size = 56,
  });

  final String? imageUrl;
  final bool isService;
  final Color accentColor;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final clean = imageUrl?.trim();
    if (clean != null && clean.isNotEmpty) {
      final hasRemote =
          ServioPhotoPreviewArt.resolveNetworkUrl(clean) != null ||
          ServioPhotoPreviewArt.decodeDataUri(clean) != null;
      if (hasRemote) {
        return SizedBox(
          width: size,
          height: size,
          child: ServioPhotoPreviewArt(
            label: clean,
            kind: isService
                ? ServioPhotoArtKind.work
                : ServioPhotoArtKind.product,
            height: size,
          ),
        );
      }
    }
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: colors.surfaceSoft,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: colors.border),
      ),
      alignment: Alignment.center,
      child: Icon(
        isService ? PhosphorIconsDuotone.wrench : PhosphorIconsDuotone.package,
        size: size * 0.44,
        color: accentColor,
      ),
    );
  }
}
