import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../discovery/widgets/service_detail_sections.dart';
import '../widgets/cart_merchant_group_card.dart';
import '../widgets/cart_sticky_summary_bar.dart';

/// Shopping Cart screen (`CUST-16`, `/cart`) with merchant grouping & sticky checkout bar.
class CartScreen extends StatefulWidget {
  const CartScreen({
    super.key,
    this.cartController,
    this.session,
  });

  final CartController? cartController;
  final AppSessionController? session;

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  CartController? _ownedCart;
  AppSessionController? _ownedSession;

  CartController get _cart =>
      widget.cartController ?? (_ownedCart ??= CartController());

  AppSessionController get _session =>
      widget.session ?? (_ownedSession ??= AppSessionController());

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _cart.hasRemoteSupport) {
        unawaited(_cart.syncFromRemote());
      }
    });
  }

  @override
  void dispose() {
    _ownedCart?.dispose();
    _ownedSession?.dispose();
    super.dispose();
  }

  Future<void> _handleCheckoutTap() async {
    if (_cart.selectedItemCount <= 0) return;

    if (!_session.isAuthenticated || _session.isGuest) {
      final totalText = CurrencyFormatter.formatIdr(_cart.selectedSubtotal);
      await showGuestBookingGateSheet(
        context,
        title: 'Masuk untuk Melanjutkan Pesanan',
        subtitle:
            '${_cart.selectedItemCount} produk terpilih · Total $totalText',
      );
      return;
    }

    final itemKeys = _cart.selectedItems
        .map((item) => '${item.productId}:${item.variantId}')
        .join(',');
    Navigator.of(context).pushNamed(
      RouteNames.checkoutProductsWith(items: itemKeys),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([_cart, _session]),
      builder: (context, _) {
        final groups = _cart.groupedByMerchant;
        final isEmpty = groups.isEmpty;

        return FocusedPageScaffold(
          title: 'Keranjang Saya',
          subtitle: isEmpty
              ? null
              : '${_cart.totalItemCount} produk dari ${groups.length} toko',
          body: isEmpty
              ? EmptyStateView(
                  icon: PhosphorIconsRegular.shoppingCart,
                  title: 'Keranjang masih kosong',
                  message:
                      'Belum ada produk di keranjangmu. Yuk jelajahi katalog SERVIO.',
                  actionLabel: 'Jelajahi Produk',
                  onAction: () =>
                      Navigator.of(context).pushNamed(RouteNames.products),
                )
              : RefreshIndicator(
                  onRefresh: _cart.hasRemoteSupport
                      ? _cart.syncFromRemote
                      : () async {},
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(
                      CustomerSpace.listMargin,
                      CustomerSpace.s3,
                      CustomerSpace.listMargin,
                      CustomerSpace.s8,
                    ),
                    itemCount: groups.length,
                    separatorBuilder: (_, _) =>
                        const SizedBox(height: CustomerSpace.s3),
                    itemBuilder: (context, index) {
                      final group = groups[index];
                      return CartMerchantGroupCard(
                        group: group,
                        onOpenMerchant: () => Navigator.of(context).pushNamed(
                          RouteNames.merchantStorefront(group.merchantId),
                        ),
                        onOpenProduct: (item) =>
                            Navigator.of(context).pushNamed(
                              RouteNames.productDetail(item.productId),
                            ),
                        onToggleMerchant: (selected) =>
                            _cart.selectMerchant(group.merchantId, selected),
                        onToggleItem: (item) => _cart.toggleSelected(
                          item.productId,
                          item.variantId,
                        ),
                        onQuantityChanged: (item, qty) => _cart.updateQuantity(
                          item.productId,
                          item.variantId,
                          qty,
                        ),
                        onRemoveItem: (item) {
                          _cart.removeItem(item.productId, item.variantId);
                          FloatingToast.show(
                            context,
                            message: '${item.title} dihapus dari keranjang',
                            type: ToastType.info,
                          );
                        },
                      );
                    },
                  ),
                ),
          bottomBar: isEmpty
              ? null
              : CartStickySummaryBar(
                  isAllSelected: _cart.isAllSelected,
                  selectedCount: _cart.selectedItemCount,
                  selectedSubtotal: _cart.selectedSubtotal,
                  onToggleSelectAll: _cart.selectAll,
                  onCheckout: _handleCheckoutTap,
                ),
        );
      },
    );
  }
}
