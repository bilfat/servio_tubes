import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/utils/doku_launcher.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../product_orders/controllers/product_order_controller.dart';
import '../../product_orders/models/product_order_enums.dart';
import '../../product_orders/models/product_order_models.dart';
import '../widgets/checkout_breakdown_card.dart';
import '../widgets/payment_channel_selector_sheet.dart';
import '../widgets/payment_instruction_panel.dart';
import '../widgets/payment_status_sections.dart';
import '../widgets/payment_success_view.dart';
import '../widgets/payment_terminal_and_cancel_views.dart';

/// Multi-Merchant Product Payment Gateway screen (`CUST-18`, `/payments/products/:paymentId`).
class ProductPaymentScreen extends StatefulWidget {
  const ProductPaymentScreen({
    super.key,
    required this.paymentId,
    this.productOrderController,
  });

  final String paymentId;
  final ProductOrderController? productOrderController;

  @override
  State<ProductPaymentScreen> createState() => _ProductPaymentScreenState();
}

class _ProductPaymentScreenState extends State<ProductPaymentScreen>
    with WidgetsBindingObserver {
  ProductOrderController? _ownedController;
  Timer? _countdownTimer;
  Timer? _verificationTimer;
  Timer? _autoCheckTimer;
  int _checkoutRemainingSeconds = 0;
  int _channelRemainingSeconds = 0;
  bool _isVerifying = false;
  bool _autoCheckEnabled = false;
  int _autoCheckCount = 0;
  bool _hasLaunchedExternalCheckout = false;
  bool _hasAttemptedAutoSession = false;

  ProductOrderController get _controller =>
      widget.productOrderController ??
      (_ownedController ??= ProductOrderController());

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _controller.addListener(_handleControllerUpdate);
    _syncCountdownState(startIfPending: true);
    if (_controller.hasRemoteSupport) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        unawaited(_hydrateRemotePaymentSession());
      });
    }
  }

  Future<void> _hydrateRemotePaymentSession() async {
    final meta = await _controller.loadCheckoutPaymentMetaRemote(widget.paymentId);
    if (!mounted) return;
    final checkout = _controller.findCheckoutById(widget.paymentId);
    if (checkout == null ||
        checkout.paymentStatus != CheckoutPaymentStatus.pending) {
      return;
    }
    final hasSession =
        (meta?.paymentUrl?.trim().isNotEmpty ?? false) ||
        (meta?.financePaymentId?.trim().isNotEmpty ?? false);
    if (!hasSession &&
        !_hasAttemptedAutoSession &&
        !_isVerifying &&
        _controller.syncError == null) {
      _hasAttemptedAutoSession = true;
      await _retryDokuSession(checkout, silentOnSuccess: true);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        _hasLaunchedExternalCheckout &&
        mounted) {
      _hasLaunchedExternalCheckout = false;
      final checkout = _controller.findCheckoutById(widget.paymentId);
      if (checkout != null &&
          checkout.paymentStatus == CheckoutPaymentStatus.pending &&
          _controller.hasRemoteSupport) {
        unawaited(_startVerification(checkout));
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _controller.removeListener(_handleControllerUpdate);
    _stopCountdownTimer();
    _stopAutoCheckTimer();
    _verificationTimer?.cancel();
    _verificationTimer = null;
    _ownedController?.dispose();
    super.dispose();
  }

  void _handleControllerUpdate() {
    if (!mounted) return;
    final checkout = _controller.findCheckoutById(widget.paymentId);
    if (checkout == null ||
        checkout.paymentStatus != CheckoutPaymentStatus.pending) {
      _stopCountdownTimer();
      return;
    }
    _syncCountdownState(startIfPending: true);
  }

  void _syncCountdownState({bool startIfPending = false}) {
    final checkout = _controller.findCheckoutById(widget.paymentId);
    if (checkout == null ||
        checkout.paymentStatus != CheckoutPaymentStatus.pending) {
      _stopCountdownTimer();
      return;
    }

    final now = DateTime.now();
    _checkoutRemainingSeconds = _clampSeconds(
      checkout.checkoutDeadline.difference(now).inSeconds,
    );
    _channelRemainingSeconds = _clampSeconds(
      checkout.channelDeadline.difference(now).inSeconds,
    );

    if (startIfPending &&
        _countdownTimer == null &&
        (_checkoutRemainingSeconds > 0 || _channelRemainingSeconds > 0)) {
      _countdownTimer = Timer.periodic(const Duration(seconds: 1), _onTick);
    }
  }

  int _clampSeconds(int raw) => raw < 0 ? 0 : raw;

  void _onTick(Timer timer) {
    if (!mounted) {
      timer.cancel();
      return;
    }
    final checkout = _controller.findCheckoutById(widget.paymentId);
    if (checkout == null ||
        checkout.paymentStatus != CheckoutPaymentStatus.pending) {
      _stopCountdownTimer();
      return;
    }

    final now = DateTime.now();
    final nextCheckout = _clampSeconds(
      checkout.checkoutDeadline.difference(now).inSeconds,
    );
    final nextChannel = _clampSeconds(
      checkout.channelDeadline.difference(now).inSeconds,
    );

    setState(() {
      _checkoutRemainingSeconds = nextCheckout;
      _channelRemainingSeconds = nextChannel;
    });

    if (nextCheckout <= 0 && nextChannel <= 0) {
      _stopCountdownTimer();
    }
  }

  void _stopCountdownTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = null;
  }

  void _stopAutoCheckTimer() {
    _autoCheckTimer?.cancel();
    _autoCheckTimer = null;
  }

  void _toggleAutoCheck(bool enabled) {
    setState(() => _autoCheckEnabled = enabled);
    if (!enabled) {
      _stopAutoCheckTimer();
      return;
    }
    _stopAutoCheckTimer();
    _autoCheckTimer = Timer.periodic(const Duration(seconds: 6), (_) {
      if (!mounted) {
        _stopAutoCheckTimer();
        return;
      }
      final current = _controller.findCheckoutById(widget.paymentId);
      if (current == null ||
          current.paymentStatus != CheckoutPaymentStatus.pending) {
        _stopAutoCheckTimer();
        if (mounted) setState(() => _autoCheckEnabled = false);
        return;
      }
      setState(() => _autoCheckCount++);
      if (_controller.hasRemoteSupport) {
        unawaited(_controller.verifyCheckoutPaymentRemote(current.id));
      }
    });
  }

  List<ProductOrderModel> _linkedOrders(CheckoutGroupModel checkout) {
    return checkout.orderIds
        .map(_controller.findOrderById)
        .whereType<ProductOrderModel>()
        .toList(growable: false);
  }

  Future<void> _switchChannel(CheckoutGroupModel checkout) async {
    if (_isVerifying) return;
    Map<String, int> feeOverrides = const <String, int>{};
    if (_controller.hasRemoteSupport) {
      final baseTotal =
          checkout.itemsSubtotal +
          checkout.shippingFee +
          checkout.customerServiceFee +
          checkout.customerTax;
      feeOverrides = await _controller.fetchChannelFeesRemote(
        amountIdr: baseTotal,
      );
      if (!mounted) return;
    }
    final picked = await PaymentChannelSelectorSheet.show(
      context,
      selected: checkout.paymentChannel,
      feeOverridesByCode: feeOverrides,
    );
    if (picked == null || !mounted) return;
    setState(() => _isVerifying = true);
    final updated = _controller.hasRemoteSupport
        ? await _controller.switchPaymentChannelRemote(checkout.id, picked)
        : _controller.switchPaymentChannel(checkout.id, picked);
    if (!mounted) return;
    setState(() => _isVerifying = false);
    if (updated == null) {
      FloatingToast.show(
        context,
        message: _controller.syncError ??
            'Gagal memperbarui sesi DOKU Checkout. Silakan coba lagi.',
        type: ToastType.error,
      );
      return;
    }
    _syncCountdownState(startIfPending: true);
    FloatingToast.show(
      context,
      message: 'Metode pembayaran diubah ke ${picked.label}.',
      type: ToastType.info,
    );
  }

  Future<void> _retryDokuSession(
    CheckoutGroupModel checkout, {
    bool silentOnSuccess = false,
  }) async {
    if (_isVerifying) return;
    if (!silentOnSuccess) {
      AppMotion.mediumHaptic();
    }
    setState(() => _isVerifying = true);
    final updated = _controller.hasRemoteSupport
        ? await _controller.switchPaymentChannelRemote(
            checkout.id,
            checkout.paymentChannel,
          )
        : _controller.switchPaymentChannel(checkout.id, checkout.paymentChannel);
    if (!mounted) return;
    setState(() => _isVerifying = false);
    if (updated == null) {
      FloatingToast.show(
        context,
        message: _controller.syncError ??
            'Gagal membuat sesi DOKU Checkout. Silakan coba lagi.',
        type: ToastType.error,
      );
      return;
    }
    _syncCountdownState(startIfPending: true);
    if (!silentOnSuccess) {
      FloatingToast.show(
        context,
        message: 'Sesi DOKU Checkout siap digunakan.',
        type: ToastType.success,
      );
    }
  }

  Future<void> _regenerateQr(CheckoutGroupModel checkout) async {
    if (_isVerifying) return;
    AppMotion.lightHaptic();
    final updated = _controller.hasRemoteSupport
        ? await _controller.regenerateQrRemote(checkout.id)
        : _controller.regenerateQr(checkout.id);
    if (updated == null || !mounted) return;
    _syncCountdownState(startIfPending: true);
    FloatingToast.show(
      context,
      message: 'Kode QRIS diperbarui (QR v${updated.qrSeedVersion}).',
      type: ToastType.info,
    );
  }

  Future<void> _launchDokuCheckout(String rawUrl) async {
    AppMotion.mediumHaptic();
    _hasLaunchedExternalCheckout = true;
    final launched = await launchDokuCheckoutUrl(rawUrl);
    if (!launched && mounted) {
      _hasLaunchedExternalCheckout = false;
      FloatingToast.show(
        context,
        message: 'Tidak dapat membuka halaman DOKU Checkout di perangkat ini.',
        type: ToastType.error,
      );
    }
  }

  Future<void> _startVerification(CheckoutGroupModel checkout) async {
    if (_isVerifying) return;
    AppMotion.mediumHaptic();
    if (_controller.hasRemoteSupport) {
      setState(() => _isVerifying = true);
      final updated = await _controller.verifyCheckoutPaymentRemote(checkout.id);
      if (!mounted) return;
      setState(() => _isVerifying = false);
      if (updated == null ||
          updated.paymentStatus != CheckoutPaymentStatus.paid) {
        FloatingToast.show(
          context,
          message:
              'Pembayaran masih menunggu konfirmasi dari gerbang pembayaran.',
          type: ToastType.info,
        );
        return;
      }
      _stopCountdownTimer();
      FloatingToast.show(
        context,
        message: 'Pembayaran ${updated.checkoutNumber} berhasil dikonfirmasi!',
        type: ToastType.success,
      );
      return;
    }

    setState(() => _isVerifying = true);
    _verificationTimer?.cancel();
    _verificationTimer = Timer(const Duration(milliseconds: 1200), () {
      if (!mounted) return;
      final updated = _controller.verifyCheckoutPayment(checkout.id);
      setState(() => _isVerifying = false);
      if (updated == null) {
        FloatingToast.show(
          context,
          message: 'Pembayaran belum dapat diverifikasi pada status ini.',
          type: ToastType.error,
        );
        return;
      }
      _stopCountdownTimer();
      FloatingToast.show(
        context,
        message: 'Pembayaran ${updated.checkoutNumber} berhasil dikonfirmasi!',
        type: ToastType.success,
      );
    });
  }

  void _cancelVerification() {
    _verificationTimer?.cancel();
    _verificationTimer = null;
    if (mounted && _isVerifying) {
      setState(() => _isVerifying = false);
    }
  }

  Future<void> _openCancelSheet(CheckoutGroupModel checkout) async {
    if (_isVerifying) return;
    final reason = await CancelUnpaidCheckoutSheet.show(
      context,
      checkoutNumber: checkout.checkoutNumber,
    );
    if (reason == null || !mounted) return;
    final cancelled = _controller.hasRemoteSupport
        ? await _controller.cancelUnpaidCheckoutRemote(
            checkout.id,
            reason: reason,
          )
        : _controller.cancelUnpaidCheckout(
            checkout.id,
            reason: reason,
          );
    if (cancelled == null || !mounted) return;
    _stopCountdownTimer();
    FloatingToast.show(
      context,
      message: 'Pesanan ${checkout.checkoutNumber} dibatalkan.',
      type: ToastType.info,
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final checkout = _controller.findCheckoutById(widget.paymentId);
        if (checkout == null) {
          return FocusedPageScaffold(
            title: 'Pembayaran Produk',
            subtitle: widget.paymentId,
            body: EmptyStateView(
              icon: PhosphorIconsRegular.receipt,
              title: 'Tagihan Tidak Ditemukan',
              message:
                  'Data pembayaran untuk "${widget.paymentId}" tidak ditemukan.',
              actionLabel: 'Kembali',
              onAction: () => Navigator.of(context).maybePop(),
            ),
          );
        }

        final orders = _linkedOrders(checkout);

        return FocusedPageScaffold(
          title: 'Pembayaran Produk',
          subtitle: '${checkout.checkoutNumber} · ${checkout.paymentChannel.label}',
          body: switch (checkout.paymentStatus) {
            CheckoutPaymentStatus.pending => _buildPendingView(
              context,
              checkout: checkout,
              orders: orders,
            ),
            CheckoutPaymentStatus.paid => PaymentSuccessView(
              checkout: checkout,
              orders: orders,
            ),
            CheckoutPaymentStatus.expired ||
            CheckoutPaymentStatus.cancelled ||
            CheckoutPaymentStatus.failed => PaymentTerminalStateView(
              checkout: checkout,
              onBackToOrders: () =>
                  Navigator.of(context).pushNamed(RouteNames.customerOrders),
              onShopAgain: () =>
                  Navigator.of(context).pushNamed(RouteNames.products),
            ),
          },
        );
      },
    );
  }

  Widget _buildPendingView(
    BuildContext context, {
    required CheckoutGroupModel checkout,
    required List<ProductOrderModel> orders,
  }) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final intentMeta = _controller.paymentIntentFor(checkout.id);
    // CheckoutGroup header only stores customer_total_idr; derive missing subtotals
    // from linked merchant orders so Ringkasan Pembayaran matches Alokasi Per Toko.
    final ordersItemsSubtotal = orders.fold<int>(
      0,
      (sum, order) => sum + order.itemsSubtotal,
    );
    final ordersShippingTotal = orders.fold<int>(
      0,
      (sum, order) => sum + order.shippingFee,
    );
    final ordersServiceFee = orders.fold<int>(
      0,
      (sum, order) => sum + order.customerServiceFee,
    );
    final ordersTaxTotal = orders.fold<int>(
      0,
      (sum, order) => sum + order.customerTax,
    );
    final effectiveItemsSubtotal = checkout.itemsSubtotal > 0
        ? checkout.itemsSubtotal
        : ordersItemsSubtotal;
    final effectiveShippingTotal = checkout.shippingFee > 0
        ? checkout.shippingFee
        : ordersShippingTotal;
    final effectiveServiceFee = checkout.customerServiceFee > 0
        ? checkout.customerServiceFee
        : ordersServiceFee;
    final effectiveTax = checkout.customerTax > 0
        ? checkout.customerTax
        : ordersTaxTotal;

    return Stack(
      children: [
        ListView(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            AppSpacing.md,
            AppSpacing.lg,
            AppSpacing.xxl,
          ),
          children: [
            PaymentPendingHeaderCard(
              checkout: checkout,
              checkoutRemainingSeconds: _checkoutRemainingSeconds,
              channelRemainingSeconds: _channelRemainingSeconds,
            ),
            const SizedBox(height: AppSpacing.sm),
            PaymentInstructionPanel(
              checkout: checkout,
              paymentIdOverride: intentMeta?.financePaymentId,
              qrStringOverride: intentMeta?.qrString,
              qrUrlOverride: intentMeta?.qrUrl,
              vaNumberOverride: intentMeta?.vaNumber,
              billerCodeOverride: intentMeta?.billerCode,
              paymentUrlOverride: intentMeta?.paymentUrl,
              providerReferenceOverride: intentMeta?.providerReference,
              onLaunchCheckoutUrl: (intentMeta?.paymentUrl?.trim().isNotEmpty ?? false)
                  ? () => _launchDokuCheckout(intentMeta!.paymentUrl!)
                  : null,
              onRetrySession: _controller.hasRemoteSupport
                  ? () => _retryDokuSession(checkout)
                  : null,
              isLoadingSession: _isVerifying,
              errorMessage: _controller.syncError,
              isRemoteMode: _controller.hasRemoteSupport,
              onRegenerateQr: () => _regenerateQr(checkout),
            ),
            if (orders.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.sm),
              PaymentMerchantAllocationsCard(orders: orders),
            ],
            const SizedBox(height: AppSpacing.sm),
            CheckoutBreakdownCard(
              itemsSubtotal: effectiveItemsSubtotal,
              shippingTotal: effectiveShippingTotal,
              serviceFee: effectiveServiceFee,
              gatewayFee: checkout.customerPaymentFee,
              tax: effectiveTax,
              grandTotal: checkout.totalAmount,
            ),
            const SizedBox(height: AppSpacing.sm),
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: AppSpacing.xs,
              ),
              decoration: BoxDecoration(
                color: colors.surfaceSubtle,
                borderRadius: AppRadius.cardAll,
                border: Border.all(color: colors.border),
              ),
              child: SwitchListTile.adaptive(
                key: const ValueKey('product_payment_autocheck_toggle'),
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'Cek Status Otomatis (Setiap 6 Detik)',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                subtitle: Text(
                  _autoCheckEnabled
                      ? 'Aktif · Pemeriksaan berjalan ($_autoCheckCount kali dicek)'
                      : 'Nonaktif · Tekan Cek Status Pembayaran secara manual',
                  style: textTheme.caption.copyWith(
                    color: _autoCheckEnabled
                        ? colors.primaryBright
                        : colors.textSecondary,
                  ),
                ),
                value: _autoCheckEnabled,
                onChanged: _isVerifying ? null : _toggleAutoCheck,
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            ServioButton.primary(
              label: 'Cek Status Pembayaran',
              icon: PhosphorIconsRegular.checkCircle,
              useBrandGradient: true,
              isLoading: _isVerifying,
              onPressed: _isVerifying
                  ? null
                  : () => _startVerification(checkout),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              label: 'Ganti Metode Pembayaran',
              icon: PhosphorIconsRegular.swap,
              onPressed: _isVerifying ? null : () => _switchChannel(checkout),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.secondary(
              label: 'Batalkan Pesanan',
              icon: PhosphorIconsRegular.xCircle,
              onPressed: _isVerifying ? null : () => _openCancelSheet(checkout),
            ),
          ],
        ),
        if (_isVerifying)
          Positioned.fill(
            child: Container(
              color: colors.background.withValues(alpha: 0.72),
              alignment: Alignment.center,
              padding: AppSpacing.heroPadding,
              child: GlassContainer(
                tier: GlassTier.solid,
                borderRadius: AppRadius.cardAll,
                padding: AppSpacing.heroPadding,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(color: colors.primaryBright),
                    const SizedBox(height: AppSpacing.md),
                    Text(
                      'Memverifikasi Pembayaran...',
                      textAlign: TextAlign.center,
                      style: textTheme.h3.copyWith(color: colors.textPrimary),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      'Menghubungkan ke kanal ${checkout.paymentChannel.label}',
                      textAlign: TextAlign.center,
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    ServioButton.outline(
                      label: 'Batalkan Pengecekan',
                      isExpanded: false,
                      onPressed: _cancelVerification,
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
