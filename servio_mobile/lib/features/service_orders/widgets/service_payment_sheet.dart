import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/utils/doku_launcher.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/service_order_controller.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';

/// Opens the inline QRIS / VA / GoPay payment gateway sheet (`ServicePaymentSheet`).
Future<bool?> showServicePaymentSheet(
  BuildContext context, {
  required ServiceOrderController controller,
  required String orderId,
}) {
  return ServioBottomSheet.show<bool>(
    context,
    title: 'Pembayaran Layanan',
    subtitle: 'Pilih kanal pembayaran dan konfirmasi transaksi',
    child: ServicePaymentSheet(controller: controller, orderId: orderId),
  );
}

/// Interactive inline payment channel switcher and confirmation sheet.
class ServicePaymentSheet extends StatefulWidget {
  const ServicePaymentSheet({
    super.key,
    required this.controller,
    required this.orderId,
  });

  final ServiceOrderController controller;
  final String orderId;

  @override
  State<ServicePaymentSheet> createState() => _ServicePaymentSheetState();
}

class _ServicePaymentSheetState extends State<ServicePaymentSheet>
    with WidgetsBindingObserver {
  static const List<ServicePaymentMethod> _remoteSupportedMethods = [
    ServicePaymentMethod.qris,
    ServicePaymentMethod.bcaVa,
    ServicePaymentMethod.mandiriVa,
    ServicePaymentMethod.briVa,
    ServicePaymentMethod.bniVa,
    ServicePaymentMethod.permataVa,
  ];

  late ServicePaymentMethod _selectedMethod;
  bool _isSyncing = false;
  bool _isSwitchingChannel = false;
  bool _hasLaunchedExternalCheckout = false;

  List<ServicePaymentMethod> get _availableMethods =>
      widget.controller.hasRemoteSupport
          ? _remoteSupportedMethods
          : ServicePaymentMethod.values;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final order = widget.controller.findOrderById(widget.orderId);
    final initial = order?.paymentMethod;
    _selectedMethod = _availableMethods.contains(initial)
        ? initial!
        : ServicePaymentMethod.qris;
    if (widget.controller.hasRemoteSupport) {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        final meta = await widget.controller.syncPaymentDetailsRemote(
          widget.orderId,
        );
        if (!mounted || meta == null) return;
        setState(() {
          if (meta.method != null && _availableMethods.contains(meta.method)) {
            _selectedMethod = meta.method!;
          }
        });
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        _hasLaunchedExternalCheckout &&
        mounted) {
      _hasLaunchedExternalCheckout = false;
      final order = widget.controller.findOrderById(widget.orderId);
      if (order != null && _isPayable(order) && widget.controller.hasRemoteSupport) {
        unawaited(_confirmPayment(order));
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  bool _isSurveyPayment(ServiceOrderModel order) =>
      order.subStatus == ServiceOrderSubStatus.diagnosisPending ||
      (!order.isSurveyPaid && order.diagnosis == null);

  bool _isPayable(ServiceOrderModel order) {
    if (order.subStatus.isTerminal) return false;
    return order.subStatus == ServiceOrderSubStatus.diagnosisPending ||
        order.subStatus == ServiceOrderSubStatus.executionPending ||
        order.subStatus == ServiceOrderSubStatus.paymentOverdue;
  }

  int _payableAmount(ServiceOrderModel order, ServicePaymentMeta? meta) {
    final liveAmount = meta?.amountIdr;
    if (liveAmount != null && liveAmount > 0) return liveAmount;
    return _isSurveyPayment(order)
        ? order.surveyFee
        : order.remainingExecutionPayable;
  }

  String _vaNumberFor(ServiceOrderModel order, ServicePaymentMeta? meta) {
    final liveVa = meta?.vaNumber?.trim();
    if (liveVa != null && liveVa.isNotEmpty) return liveVa;
    if (widget.controller.hasRemoteSupport) return '';
    final digits = order.id.replaceAll(RegExp(r'[^0-9]'), '').padLeft(4, '0');
    final prefix = switch (_selectedMethod) {
      ServicePaymentMethod.bcaVa => '8801',
      ServicePaymentMethod.mandiriVa => '8902',
      ServicePaymentMethod.briVa => '8881',
      ServicePaymentMethod.bniVa => '8810',
      ServicePaymentMethod.permataVa => '8965',
      _ => '8800',
    };
    return '$prefix 0812 $digits';
  }

  Future<void> _selectMethod(
    ServiceOrderModel order,
    ServicePaymentMethod method,
  ) async {
    if (_isSwitchingChannel) return;
    AppMotion.selectionHaptic();
    if (!widget.controller.hasRemoteSupport) {
      setState(() => _selectedMethod = method);
      return;
    }
    final previous = _selectedMethod;
    setState(() {
      _selectedMethod = method;
      _isSwitchingChannel = true;
    });
    final meta = await widget.controller.syncPaymentDetailsRemote(
      order.id,
      switchToMethod: method,
    );
    if (!mounted) return;
    setState(() {
      _isSwitchingChannel = false;
      if (meta == null) {
        _selectedMethod = previous;
      } else if (meta.method != null &&
          _availableMethods.contains(meta.method)) {
        _selectedMethod = meta.method!;
      }
    });
    if (meta == null) {
      FloatingToast.show(
        context,
        message:
            widget.controller.syncError ?? 'Gagal mengganti metode pembayaran.',
        type: ToastType.error,
      );
    }
  }

  Future<void> _copyVa(String vaNumber) async {
    AppMotion.lightHaptic();
    await Clipboard.setData(ClipboardData(text: vaNumber.replaceAll(' ', '')));
    if (!mounted) return;
    FloatingToast.show(
      context,
      message: 'Nomor VA disalin ke clipboard.',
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

  Future<void> _confirmPayment(ServiceOrderModel order) async {
    if (_isSyncing) return;
    AppMotion.mediumHaptic();
    if (widget.controller.hasRemoteSupport) {
      setState(() => _isSyncing = true);
      final updated = await widget.controller.syncOrderPaymentRemote(order.id);
      if (!mounted) return;
      setState(() => _isSyncing = false);
      if (updated == null || updated.id.isEmpty || _isPayable(updated)) {
        FloatingToast.show(
          context,
          message:
              widget.controller.syncError ??
              'Pembayaran masih menunggu konfirmasi gerbang pembayaran.',
          type: ToastType.info,
        );
        return;
      }
      FloatingToast.show(
        context,
        message:
            'Pembayaran ${updated.orderNumber} via ${_selectedMethod.code} berhasil!',
        type: ToastType.success,
      );
      Navigator.of(context).pop(true);
      return;
    }

    final updated = widget.controller.payOrder(
      order.id,
      method: _selectedMethod,
    );
    if (!mounted) return;
    if (updated == null) {
      FloatingToast.show(
        context,
        message: 'Pembayaran tidak tersedia untuk status saat ini.',
        type: ToastType.error,
      );
      return;
    }
    FloatingToast.show(
      context,
      message:
          'Pembayaran ${updated.orderNumber} via ${_selectedMethod.code} berhasil!',
      type: ToastType.success,
    );
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final order = widget.controller.findOrderById(widget.orderId);

        if (order == null) {
          return EmptyStateView(
            title: 'Tagihan Tidak Ditemukan',
            message: 'Data pembayaran order tidak tersedia.',
            icon: PhosphorIconsRegular.receipt,
            actionLabel: 'Tutup',
            onAction: () => Navigator.of(context).pop(false),
          );
        }

        final meta = widget.controller.paymentMetaFor(order.id);
        final isSurvey = _isSurveyPayment(order);
        final amount = _payableAmount(order, meta);
        final vaNumber = _vaNumberFor(order, meta);

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: AppSpacing.cardPadding,
              decoration: BoxDecoration(
                color: colors.skyLight,
                borderRadius: AppRadius.cardAll,
                border: Border.all(
                  color: colors.primaryBright.withValues(alpha: 0.25),
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isSurvey ? 'Biaya Survei Awal' : 'Pelunasan Pengerjaan',
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          CurrencyFormatter.formatIdr(amount),
                          style: AppTypography.tabularStyle(
                            textTheme.h2.copyWith(color: colors.primaryBright),
                          ),
                        ),
                      ],
                    ),
                  ),
                  StatusBadge(
                    label: order.orderNumber,
                    tone: StatusBadgeTone.primary,
                    compact: true,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            Text(
              'Pilih Metode Pembayaran',
              style: textTheme.caption.copyWith(
                color: colors.textSecondary,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            for (final method in _availableMethods) ...[
              _PaymentMethodTile(
                method: method,
                selected: _selectedMethod == method,
                onTap: () => _selectMethod(order, method),
              ),
              const SizedBox(height: AppSpacing.xs),
            ],
            const SizedBox(height: AppSpacing.sm),
            if ((meta?.paymentUrl?.trim().isNotEmpty ?? false)) ...[
              Container(
                padding: AppSpacing.cardPadding,
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.cardAll,
                  border: Border.all(color: colors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        const StatusBadge(
                          label: 'DOKU Checkout Resmi',
                          tone: StatusBadgeTone.success,
                          compact: true,
                        ),
                        if ((meta?.providerReference?.trim().isNotEmpty ??
                            false)) ...[
                          const SizedBox(width: AppSpacing.sm),
                          Expanded(
                            child: Text(
                              meta!.providerReference!,
                              textAlign: TextAlign.end,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.microLabel.copyWith(
                                color: colors.textSecondary,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Text(
                      'Bayar melalui halaman resmi DOKU Checkout untuk kanal ${_selectedMethod.label}.',
                      style: textTheme.caption.copyWith(
                        color: colors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    ServioButton.primary(
                      label: 'Bayar via DOKU Checkout',
                      icon: PhosphorIconsRegular.arrowSquareOut,
                      useBrandGradient: true,
                      onPressed: () => _launchDokuCheckout(meta!.paymentUrl!),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),
            ] else if (widget.controller.hasRemoteSupport &&
                vaNumber.isEmpty &&
                (meta?.qrUrl?.trim().isEmpty ?? true) &&
                (meta?.qrString?.trim().isEmpty ?? true)) ...[
              Container(
                key: const ValueKey('service_sheet_doku_retry_panel'),
                padding: AppSpacing.cardPadding,
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.cardAll,
                  border: Border.all(color: colors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Sesi DOKU Checkout Belum Tersedia',
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      'Kode QRIS atau nomor Virtual Account resmi diterbitkan oleh DOKU di halaman DOKU Checkout.',
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                    if ((widget.controller.syncError?.trim().isNotEmpty ??
                        false)) ...[
                      const SizedBox(height: AppSpacing.sm),
                      Text(
                        widget.controller.syncError!
                            .replaceFirst('Exception: ', '')
                            .trim(),
                        style: textTheme.caption.copyWith(
                          color: colors.errorInk,
                        ),
                      ),
                    ],
                    const SizedBox(height: AppSpacing.md),
                    ServioButton.primary(
                      label: _isSwitchingChannel
                          ? 'Menghubungkan ke DOKU...'
                          : 'Buat Sesi DOKU Checkout',
                      icon: PhosphorIconsRegular.arrowsClockwise,
                      onPressed: _isSwitchingChannel
                          ? null
                          : () => _selectMethod(order, _selectedMethod),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),
            ] else if (_selectedMethod.isVirtualAccount)
              Container(
                padding: AppSpacing.cardPadding,
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.cardAll,
                  border: Border.all(color: colors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Nomor Virtual Account ${_selectedMethod.label}',
                      style: textTheme.caption.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      vaNumber.isNotEmpty
                          ? vaNumber
                          : 'Buka halaman pembayaran untuk melihat nomor VA.',
                      style: AppTypography.tabularStyle(
                        textTheme.h3.copyWith(color: colors.textPrimary),
                      ),
                    ),
                    if (vaNumber.isNotEmpty) ...[
                      const SizedBox(height: AppSpacing.sm),
                      ServioButton.outline(
                        label: 'Salin Nomor VA',
                        icon: PhosphorIconsRegular.copy,
                        onPressed: () => _copyVa(vaNumber),
                      ),
                    ],
                  ],
                ),
              )
            else
              Container(
                padding: AppSpacing.cardPadding,
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.cardAll,
                  border: Border.all(color: colors.border),
                ),
                child: Row(
                  children: [
                    Icon(
                      PhosphorIconsFill.qrCode,
                      size: 36,
                      color: colors.primaryBright,
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Text(
                        'Kanal ${_selectedMethod.label} siap diverifikasi melalui sistem pembayaran resmi Servio.',
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: AppSpacing.lg),
            ServioButton.primary(
              label: widget.controller.hasRemoteSupport
                  ? 'Periksa Status Pembayaran'
                  : 'Konfirmasi Pembayaran',
              icon: PhosphorIconsRegular.checkCircle,
              isLoading: _isSyncing || _isSwitchingChannel,
              onPressed: (_isSyncing || _isSwitchingChannel)
                  ? null
                  : () => _confirmPayment(order),
            ),
            const SizedBox(height: AppSpacing.sm),
            ServioButton.outline(
              label: 'Buka Halaman Pembayaran',
              icon: PhosphorIconsRegular.arrowSquareOut,
              onPressed: () {
                Navigator.of(context).pop(false);
                Navigator.of(context).pushNamed(
                  RouteNames.servicePayment(order.id),
                );
              },
            ),
          ],
        );
      },
    );
  }
}

class _PaymentMethodTile extends StatelessWidget {
  const _PaymentMethodTile({
    required this.method,
    required this.selected,
    required this.onTap,
  });

  final ServicePaymentMethod method;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 48),
      child: Material(
        type: MaterialType.transparency,
        borderRadius: AppRadius.inputAll,
        child: Ink(
          decoration: BoxDecoration(
            color: selected ? colors.skyLight : colors.surfaceSoft,
            borderRadius: AppRadius.inputAll,
            border: Border.all(
              color: selected ? colors.primaryBright : colors.border,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: InkWell(
            onTap: onTap,
            borderRadius: AppRadius.inputAll,
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.md,
                vertical: AppSpacing.sm,
              ),
              child: Row(
                children: [
                  Icon(
                    selected
                        ? PhosphorIconsFill.radioButton
                        : PhosphorIconsRegular.circle,
                    size: 18,
                    color: selected ? colors.primaryBright : colors.textMuted,
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Text(
                      method.label,
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textPrimary,
                        fontWeight: selected
                            ? FontWeight.w700
                            : FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
