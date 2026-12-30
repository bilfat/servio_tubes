import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/state/cart_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../location/models/saved_address.dart';
import '../../location/services/emsifa_region_service.dart';
import '../../location/widgets/location_picker_sheet.dart';
import '../../product_orders/controllers/product_checkout_builder.dart';
import '../../product_orders/controllers/product_order_controller.dart';
import '../../product_orders/models/product_order_enums.dart';
import '../../product_orders/services/order_barang_json_mappers.dart';
import '../../spay/services/finance_api_service.dart';
import '../widgets/checkout_address_card.dart';
import '../widgets/checkout_breakdown_card.dart';
import '../widgets/checkout_merchant_card.dart';
import '../widgets/payment_channel_selector_sheet.dart';

typedef _ResolvedAddress = ({
  String recipientName,
  String recipientPhone,
  String addressStreet,
  String cityLabel,
});

/// Multi-Merchant Product Checkout screen (`CUST-17`, `/checkout/products`).
class ProductCheckoutScreen extends StatefulWidget {
  const ProductCheckoutScreen({
    super.key,
    this.cartController,
    this.locationController,
    this.session,
    this.productOrderController,
    this.selectedItemKeys,
    this.regionService,
  });

  final CartController? cartController;
  final LocationController? locationController;
  final AppSessionController? session;
  final ProductOrderController? productOrderController;
  final String? selectedItemKeys;
  final EmsifaRegionService? regionService;

  @override
  State<ProductCheckoutScreen> createState() => _ProductCheckoutScreenState();
}

class _ProductCheckoutScreenState extends State<ProductCheckoutScreen> {
  CartController? _ownedCart;
  LocationController? _ownedLocation;
  AppSessionController? _ownedSession;
  ProductOrderController? _ownedOrderController;

  final Map<String, DeliveryCourierOption> _courierByMerchant = {};
  final Map<String, TextEditingController> _merchantNoteControllers = {};
  final List<TextEditingController> _retiredNoteControllers = [];

  ProductPaymentChannel _selectedChannel = ProductPaymentChannel.qris;
  String? _recipientNameOverride;
  String? _recipientPhoneOverride;
  String? _addressStreetOverride;
  String? _lastLocationSignature;
  String? _quoteError;
  bool _isRetryingQuote = false;
  bool _isLoadingQuote = false;
  bool _isSubmitting = false;
  CheckoutQuoteDto? _remoteQuote;
  CustomerFeePolicyDto? _activeFeePolicy;
  Map<String, ({String feeType, int feeFixedIdr, double feePercentage})>
  _liveChannelConfigs = const {};
  FinanceApiService? _ownedFinanceApi;

  CartController get _cart =>
      widget.cartController ?? (_ownedCart ??= CartController());

  LocationController get _location =>
      widget.locationController ?? (_ownedLocation ??= LocationController());

  AppSessionController get _session =>
      widget.session ?? (_ownedSession ??= AppSessionController());

  ProductOrderController get _orderController =>
      widget.productOrderController ??
      (_ownedOrderController ??= ProductOrderController());

  FinanceApiService get _financeApi =>
      _ownedFinanceApi ??= FinanceApiService();

  @override
  void initState() {
    super.initState();
    _lastLocationSignature = _currentLocationSignature();
    _cart.addListener(_syncMerchantControllers);
    _location.addListener(_handleLocationChange);
    _syncMerchantControllers();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _orderController.hasRemoteSupport) {
        unawaited(_fetchRemoteQuote());
        unawaited(_fetchLiveFinanceMetadata());
      }
    });
  }

  @override
  void dispose() {
    _cart.removeListener(_syncMerchantControllers);
    _location.removeListener(_handleLocationChange);
    for (final controller in _merchantNoteControllers.values) {
      controller.dispose();
    }
    _merchantNoteControllers.clear();
    for (final controller in _retiredNoteControllers) {
      controller.dispose();
    }
    _retiredNoteControllers.clear();
    _ownedFinanceApi?.close();
    _ownedCart?.dispose();
    _ownedLocation?.dispose();
    _ownedSession?.dispose();
    _ownedOrderController?.dispose();
    super.dispose();
  }

  Future<void> _fetchLiveFinanceMetadata() async {
    try {
      final policyMap = await _financeApi.fetchActiveCustomerFeePolicy();
      final policy = mapCustomerFeePolicy(policyMap);
      final channels = await _financeApi.fetchActiveChannels();
      final configs =
          <String, ({String feeType, int feeFixedIdr, double feePercentage})>{};
      for (final ch in channels) {
        final code = (ch['code'] ?? '').toString().trim().toUpperCase();
        if (code.isEmpty) continue;
        configs[code] = (
          feeType: (ch['fee_type'] ?? 'FIXED').toString().toUpperCase(),
          feeFixedIdr: asInt(ch['fee_fixed_idr'] ?? ch['estimated_fee_idr']),
          feePercentage: asDouble(ch['fee_percentage']),
        );
      }
      if (!mounted) return;
      setState(() {
        if (policy != null) _activeFeePolicy = policy;
        if (configs.isNotEmpty) _liveChannelConfigs = configs;
      });
    } catch (_) {
      // Keep graceful defaults when finance metadata endpoint is unreachable.
    }
  }

  String _paymentMethodFeeSubtitle(
    ProductPaymentChannel channel,
    ({String feeType, int feeFixedIdr, double feePercentage})? config,
  ) {
    if (config != null && config.feeType == 'PERCENTAGE') {
      final rateText = config.feePercentage
          .toStringAsFixed(2)
          .replaceAll(RegExp(r'\.?0+$'), '')
          .replaceAll('.', ',');
      return 'Tarif kanal $rateText% dari total transaksi';
    }
    if (channel == ProductPaymentChannel.qris) {
      return 'Tarif kanal QRIS dibebankan sesuai pilihan';
    }
    return 'Tarif tetap per transaksi antarbank';
  }

  String _currentLocationSignature() {
    final active = _location.activeLocation;
    return '${active.selectedAddressId ?? ''}|${active.cityCode}|${active.label}';
  }

  void _handleLocationChange() {
    final nextSig = _currentLocationSignature();
    if (nextSig != _lastLocationSignature) {
      _lastLocationSignature = nextSig;
      _recipientNameOverride = null;
      _recipientPhoneOverride = null;
      _addressStreetOverride = null;
      _remoteQuote = null;
      _quoteError = null;
      if (mounted && _orderController.hasRemoteSupport) {
        unawaited(_fetchRemoteQuote());
      }
    }
  }

  List<CartStoreGroup> _selectedGroups() {
    return _cart.groupedByMerchant
        .map((group) {
          final selected = group.items
              .where((item) => item.selected)
              .toList(growable: false);
          if (selected.isEmpty) return null;
          return CartStoreGroup(
            merchantId: group.merchantId,
            merchantName: group.merchantName,
            items: selected,
            allSelected: true,
            subtotal: selected.fold<int>(0, (sum, i) => sum + i.lineTotal),
          );
        })
        .whereType<CartStoreGroup>()
        .toList(growable: false);
  }

  void _syncMerchantControllers() {
    final activeMerchantIds = _cart.selectedItems
        .map((item) => item.merchantId)
        .toSet();

    final staleIds = _merchantNoteControllers.keys
        .where((id) => !activeMerchantIds.contains(id))
        .toList(growable: false);
    for (final id in staleIds) {
      final removed = _merchantNoteControllers.remove(id);
      if (removed != null) {
        _retiredNoteControllers.add(removed);
      }
      _courierByMerchant.remove(id);
    }
    if (staleIds.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        for (final controller in _retiredNoteControllers) {
          controller.dispose();
        }
        _retiredNoteControllers.clear();
      });
    }

    for (final id in activeMerchantIds) {
      _merchantNoteControllers.putIfAbsent(id, TextEditingController.new);
      _courierByMerchant.putIfAbsent(
        id,
        () => DeliveryCourierOption.merchantDelivery,
      );
    }
  }

  SavedAddress? _findSelectedAddress() {
    final selectedId = _location.activeLocation.selectedAddressId;
    if (selectedId == null) return null;
    for (final address in _location.savedAddresses) {
      if (address.id == selectedId) return address;
    }
    return null;
  }

  _ResolvedAddress _resolveShippingAddress() {
    final active = _location.activeLocation;
    final saved = _findSelectedAddress();
    final user = _session.currentUser;

    final defaultName = (saved?.recipientName.trim().isNotEmpty ?? false)
        ? saved!.recipientName
        : (user?.name.trim().isNotEmpty ?? false)
        ? user!.name
        : 'Pelanggan';
    final defaultPhone = (saved?.phone.trim().isNotEmpty ?? false)
        ? saved!.phone
        : (user?.phone.trim().isNotEmpty ?? false)
        ? user!.phone
        : '';
    final defaultStreet = saved != null ? saved.fullAddress : active.label;
    final cityLabel = saved != null ? saved.shortLabel : active.label;

    return (
      recipientName: _recipientNameOverride ?? defaultName,
      recipientPhone: _recipientPhoneOverride ?? defaultPhone,
      addressStreet: _addressStreetOverride ?? defaultStreet,
      cityLabel: cityLabel,
    );
  }

  Future<void> _openPaymentChannelPicker(int baseTotal) async {
    final feeOverrides = <String, int>{
      for (final entry in _liveChannelConfigs.entries)
        entry.key: entry.value.feeType == 'PERCENTAGE'
            ? ((baseTotal * entry.value.feePercentage) / 100).round()
            : entry.value.feeFixedIdr,
    };
    final picked = await PaymentChannelSelectorSheet.show(
      context,
      selected: _selectedChannel,
      feeOverridesByCode: feeOverrides,
    );
    if (picked != null && mounted) {
      setState(() => _selectedChannel = picked);
    }
  }

  Future<void> _openRecipientEditor(_ResolvedAddress resolved) async {
    final existing = _findSelectedAddress();
    final edited = await CheckoutAddressCard.showRecipientEditor(
      context,
      recipientName: resolved.recipientName,
      recipientPhone: resolved.recipientPhone,
      addressStreet: resolved.addressStreet,
      initialAddress: existing,
      regionService: widget.regionService,
    );
    if (edited != null && mounted) {
      if (edited.saveToAddressBook && edited.updatedAddress != null) {
        final nextAddress = edited.updatedAddress!;
        if (_location.isRemoteEnabled) {
          final isExistingRemote = existing != null &&
              nextAddress.id == existing.id &&
              !existing.id.startsWith('addr-') &&
              !existing.id.startsWith('addr-chk-');
          final result = isExistingRemote
              ? await _location.updateAddressRemote(nextAddress)
              : await _location.createAddressRemote(nextAddress);
          if (!mounted) return;
          if (!result.isSuccess) {
            FloatingToast.show(
              context,
              message: result.message ?? 'Gagal menyimpan alamat pengiriman.',
              type: ToastType.error,
            );
            return;
          }
        } else {
          _location.addAddress(nextAddress);
        }
      }
      setState(() {
        _recipientNameOverride = edited.recipientName;
        _recipientPhoneOverride = edited.recipientPhone;
        _addressStreetOverride = edited.addressStreet;
        _quoteError = null;
      });
      if (_orderController.hasRemoteSupport) {
        unawaited(_fetchRemoteQuote());
      }
    }
  }

  String? _resolveRemoteAddressId() {
    final selectedId = _location.activeLocation.selectedAddressId;
    if (selectedId != null &&
        selectedId.trim().isNotEmpty &&
        !selectedId.trim().startsWith('addr-')) {
      return selectedId.trim();
    }
    for (final addr in _location.savedAddresses) {
      if (addr.id.trim().isNotEmpty && !addr.id.trim().startsWith('addr-')) {
        return addr.id.trim();
      }
    }
    return null;
  }

  Future<void> _fetchRemoteQuote() async {
    final addressId = _resolveRemoteAddressId();
    if (addressId == null || !_orderController.hasRemoteSupport) return;
    final itemIds = _cart.selectedBackendItemIds;
    if (itemIds.isEmpty) return;
    if (mounted) setState(() => _isLoadingQuote = true);
    try {
      final notes = <String, String>{
        for (final entry in _merchantNoteControllers.entries)
          if (entry.value.text.trim().isNotEmpty)
            entry.key: entry.value.text.trim(),
      };
      final quote = await _orderController.quoteCheckoutRemote(
        addressId: addressId,
        cartItemIds: itemIds,
        merchantNotes: notes,
      );
      if (!mounted) return;
      setState(() {
        _remoteQuote = quote;
        final policy = quote?.customerFeePolicy;
        if (policy != null) {
          _activeFeePolicy = policy;
        }
        _quoteError = null;
        _isLoadingQuote = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _quoteError = 'Gagal mengambil kuotasi ongkir: $error';
        _isLoadingQuote = false;
      });
    }
  }

  Future<void> _retryShippingQuote() async {
    setState(() {
      _isRetryingQuote = true;
      _quoteError = null;
    });
    if (_orderController.hasRemoteSupport) {
      await _fetchRemoteQuote();
      if (!mounted) return;
      setState(() => _isRetryingQuote = false);
      if (_quoteError == null) {
        FloatingToast.show(
          context,
          message: 'Kuotasi ongkir & stok toko berhasil diperbarui.',
          type: ToastType.success,
        );
      }
      return;
    }
    Future<void>.delayed(const Duration(milliseconds: 250), () {
      if (!mounted) return;
      setState(() => _isRetryingQuote = false);
      FloatingToast.show(
        context,
        message: 'Kuotasi ongkir & stok toko berhasil diperbarui.',
        type: ToastType.success,
      );
    });
  }

  Future<void> _submitCheckout(_ResolvedAddress address) async {
    if (_isSubmitting) return;
    if (_isLoadingQuote) {
      FloatingToast.show(
        context,
        message: 'Sedang menghitung ongkir resmi, mohon tunggu sebentar.',
        type: ToastType.info,
      );
      return;
    }
    if (_quoteError != null) {
      FloatingToast.show(
        context,
        message: _quoteError!,
        type: ToastType.error,
      );
      return;
    }
    final notes = <String, String>{
      for (final entry in _merchantNoteControllers.entries)
        entry.key: entry.value.text,
    };
    final active = _location.activeLocation;

    if (!_orderController.hasRemoteSupport) {
      final checkout = _orderController.createCheckoutFromCart(
        cartController: _cart,
        recipientName: address.recipientName,
        recipientPhone: address.recipientPhone,
        addressStreet: address.addressStreet,
        cityLabel: address.cityLabel,
        customerLatitude: active.latitude,
        customerLongitude: active.longitude,
        paymentChannel: _selectedChannel,
        courierByMerchant: Map<String, DeliveryCourierOption>.of(
          _courierByMerchant,
        ),
        merchantNotes: notes,
      );
      if (checkout == null) {
        FloatingToast.show(
          context,
          message: 'Lengkapi alamat pengiriman dan pilih minimal satu produk.',
          type: ToastType.warning,
        );
        return;
      }
      Navigator.of(
        context,
      ).pushReplacementNamed(RouteNames.productPayment(checkout.id));
      return;
    }

    final addressId = _resolveRemoteAddressId();
    if (addressId == null) {
      FloatingToast.show(
        context,
        message: 'Tambahkan atau pilih alamat pengiriman tersimpan terlebih dahulu.',
        type: ToastType.warning,
      );
      return;
    }
    setState(() => _isSubmitting = true);
    final checkout = await _orderController.createCheckoutRemote(
      cartController: _cart,
      addressId: addressId,
      recipientName: address.recipientName,
      recipientPhone: address.recipientPhone,
      addressStreet: address.addressStreet,
      cityLabel: address.cityLabel,
      customerLatitude: active.latitude,
      customerLongitude: active.longitude,
      paymentChannel: _selectedChannel,
      courierByMerchant: Map<String, DeliveryCourierOption>.of(
        _courierByMerchant,
      ),
      merchantNotes: notes,
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);
    if (checkout == null) {
      FloatingToast.show(
        context,
        message: _orderController.syncError ?? 'Checkout gagal diproses.',
        type: ToastType.error,
      );
      return;
    }
    Navigator.of(
      context,
    ).pushReplacementNamed(RouteNames.productPayment(checkout.id));
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([_cart, _location, _session]),
      builder: (context, _) {
        _syncMerchantControllers();
        final groups = _selectedGroups();

        if (groups.isEmpty) {
          return FocusedPageScaffold(
            title: 'Checkout Produk',
            body: EmptyStateView(
              icon: PhosphorIconsRegular.shoppingBag,
              title: 'Belum Ada Item Dipilih',
              message:
                  'Pilih minimal satu sparepart atau produk di keranjang untuk melanjutkan checkout.',
              actionLabel: 'Kembali ke Keranjang',
              onAction: () {
                if (Navigator.of(context).canPop()) {
                  Navigator.of(context).pop();
                } else {
                  Navigator.of(context).pushReplacementNamed(RouteNames.cart);
                }
              },
            ),
          );
        }

        final activeLoc = _location.activeLocation;
        final address = _resolveShippingAddress();
        final effectivePolicy =
            _remoteQuote?.customerFeePolicy ?? _activeFeePolicy;

        // Per-store quote resolution matching web CheckoutPage
        final storeBreakdowns = <CheckoutStoreBreakdownItem>[];
        final merchantSubtotals = <String, int>{};
        final merchantShippings = <String, int>{};
        final merchantDistances = <String, double>{};
        final merchantFreeShipping = <String, bool>{};

        for (final g in groups) {
          final serverMQ = _remoteQuote?.findMerchantQuote(g.merchantId);
          final courier =
              _courierByMerchant[g.merchantId] ??
              DeliveryCourierOption.merchantDelivery;
          final fallbackQuote =
              ProductCheckoutBuilder.computeMerchantShippingQuote(
                merchantId: g.merchantId,
                courier: courier,
                customerLatitude: activeLoc.latitude,
                customerLongitude: activeLoc.longitude,
              );
          final sSubtotal = serverMQ != null
              ? asInt(
                  serverMQ['product_subtotal_idr'] ??
                      serverMQ['items_subtotal_idr'],
                  g.subtotal,
                )
              : g.subtotal;
          final sShipping = serverMQ != null
              ? asInt(
                  serverMQ['shipping_fee_idr'] ??
                      serverMQ['shipping_customer_idr'],
                )
              : _orderController.hasRemoteSupport
              ? 0
              : fallbackQuote.shippingFee;
          final sDistance = serverMQ != null
              ? asDouble(serverMQ['distance_km'])
              : fallbackQuote.distanceKm;
          final sFree =
              (serverMQ?['distance_method']?.toString() == 'FREE_SHIPPING') ||
              sShipping == 0;

          merchantSubtotals[g.merchantId] = sSubtotal;
          merchantShippings[g.merchantId] = sShipping;
          merchantDistances[g.merchantId] = sDistance;
          merchantFreeShipping[g.merchantId] = sFree;
          storeBreakdowns.add(
            CheckoutStoreBreakdownItem(
              merchantName: g.merchantName,
              itemCount: g.items.fold<int>(0, (s, it) => s + it.quantity),
              productSubtotalIdr: sSubtotal,
              shippingFeeIdr: sShipping,
              isFreeShipping: sFree,
            ),
          );
        }

        final itemsSubtotal =
            _remoteQuote?.itemsSubtotalIdr ??
            merchantSubtotals.values.fold<int>(0, (sum, v) => sum + v);
        final shippingTotal =
            _remoteQuote?.shippingFeeIdr ??
            merchantShippings.values.fold<int>(0, (sum, v) => sum + v);
        final serviceFee = _remoteQuote != null
            ? _remoteQuote!.customerServiceFeeIdr
            : effectivePolicy != null
            ? effectivePolicy.computeFeeIdr(itemsSubtotal)
            : ProductCheckoutBuilder.customerServiceFee;
        final feePolicyName =
            effectivePolicy?.policyName ??
            effectivePolicy?.displayLabel ??
            'Biaya Layanan Platform';
        final feePolicySubtitle =
            effectivePolicy?.ruleSubtitle ?? 'Ketentuan Tarif Platform';
        final tax = _remoteQuote != null
            ? _remoteQuote!.customerTaxIdr
            : _orderController.hasRemoteSupport
            ? 0
            : ProductCheckoutBuilder.taxForServiceFee(serviceFee);
        final baseTotal = itemsSubtotal + shippingTotal + serviceFee + tax;
        final selectedConfig =
            _liveChannelConfigs[_selectedChannel.code.toUpperCase()];
        final gatewayFee = selectedConfig != null
            ? (selectedConfig.feeType == 'PERCENTAGE'
                  ? ((baseTotal * selectedConfig.feePercentage) / 100).round()
                  : selectedConfig.feeFixedIdr)
            : _selectedChannel.gatewayFee;
        final grandTotal = baseTotal + gatewayFee;

        return FocusedPageScaffold(
          title: 'Pengadaan Produk & Suku Cadang',
          subtitle: '${groups.length} toko · ${_cart.selectedItemCount} item',
          body: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.lg,
              AppSpacing.lg,
              AppSpacing.xxl,
            ),
            children: [
              // 1. ALAMAT PENGIRIMAN RESMI
              CheckoutAddressCard(
                recipientName: address.recipientName,
                recipientPhone: address.recipientPhone,
                addressStreet: address.addressStreet,
                cityLabel: address.cityLabel,
                isGpsActive: _location.isGpsActive,
                onChangeLocation: () => LocationPickerSheet.show(
                  context,
                  locationController: _location,
                  isCustomer: true,
                ),
                onEditRecipient: () => _openRecipientEditor(address),
                onManageAddresses: () =>
                    Navigator.of(context).pushNamed(RouteNames.profileAddresses),
              ),
              if (_quoteError != null) ...[
                const SizedBox(height: AppSpacing.md),
                Container(
                  key: const ValueKey('checkout_quote_error_banner'),
                  padding: AppSpacing.cardPadding,
                  decoration: BoxDecoration(
                    color: context.servioColors.errorSubtle,
                    borderRadius: AppRadius.cardAll,
                    border: Border.all(color: context.servioColors.error),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        _quoteError!,
                        style: context.servioText.bodySecondary.copyWith(
                          color: context.servioColors.error,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      ServioButton.outline(
                        label: 'Coba Hitung Ulang Ongkir',
                        icon: PhosphorIconsRegular.arrowsClockwise,
                        isLoading: _isRetryingQuote,
                        onPressed: _retryShippingQuote,
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: AppSpacing.lg),
              // 2. DAFTAR PESANAN (BARANG & TOKO YANG DIBELI)
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Daftar Pesanan',
                      style: context.servioText.h3.copyWith(
                        color: context.servioColors.textPrimary,
                      ),
                    ),
                  ),
                  if (_isLoadingQuote)
                    Text(
                      'Menghitung ongkir resmi...',
                      style: context.servioText.caption.copyWith(
                        color: context.servioColors.primaryBright,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              for (var i = 0; i < groups.length; i++) ...[
                if (i > 0) const SizedBox(height: AppSpacing.md),
                CheckoutMerchantCard(
                  group: groups[i],
                  selectedCourier:
                      _courierByMerchant[groups[i].merchantId] ??
                      DeliveryCourierOption.merchantDelivery,
                  customerLatitude: activeLoc.latitude,
                  customerLongitude: activeLoc.longitude,
                  serverSubtotalIdr: merchantSubtotals[groups[i].merchantId],
                  serverShippingFeeIdr: merchantShippings[groups[i].merchantId],
                  serverDistanceKm: merchantDistances[groups[i].merchantId],
                  isFreeShipping:
                      merchantFreeShipping[groups[i].merchantId] ?? false,
                  isLoadingQuote: _isLoadingQuote,
                  showCourierSelector: false,
                  onSelectCourier: (option) {
                    setState(() {
                      _courierByMerchant[groups[i].merchantId] = option;
                    });
                  },
                  noteController:
                      _merchantNoteControllers[groups[i].merchantId]!,
                ),
              ],
              const SizedBox(height: AppSpacing.lg),
              // 3. RINCIAN / RINGKASAN PEMBAYARAN + METODE PEMBAYARAN
              CheckoutBreakdownCard(
                itemsSubtotal: itemsSubtotal,
                shippingTotal: shippingTotal,
                serviceFee: serviceFee,
                gatewayFee: gatewayFee,
                tax: tax,
                grandTotal: grandTotal,
                storeBreakdowns: storeBreakdowns,
                feePolicyName: feePolicyName,
                feePolicySubtitle: feePolicySubtitle,
                paymentMethodLabel: _selectedChannel.label,
                paymentMethodFeeSubtitle: _paymentMethodFeeSubtitle(
                  _selectedChannel,
                  selectedConfig,
                ),
                isLoadingQuote: _isLoadingQuote,
                paymentSelector: CheckoutPaymentChannelCard(
                  selectedChannel: _selectedChannel,
                  gatewayFeeOverride: gatewayFee,
                  onTap: () => _openPaymentChannelPicker(baseTotal),
                ),
              ),
            ],
          ),
          bottomBar: CheckoutStickyPayBar(
            grandTotal: grandTotal,
            isLoading: _isSubmitting,
            isDisabled: _isLoadingQuote,
            onPay: () => _submitCheckout(address),
          ),
        );
      },
    );
  }
}
