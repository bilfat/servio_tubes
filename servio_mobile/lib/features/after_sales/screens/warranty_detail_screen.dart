import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/after_sales_controller.dart';
import '../models/after_sales_models.dart';
import '../widgets/claim_progress_timeline.dart';
import '../widgets/return_inspection_breakdown_cards.dart';
import '../widgets/return_shipping_form_sheet.dart';
import '../widgets/warranty_claim_sheet.dart';
import '../widgets/warranty_decision_sheets.dart';
import '../widgets/warranty_detail_sections.dart';

/// Warranty certificate & after-sales case detail (`/warranties/:warrantyId`, `CUST-24`).
class WarrantyDetailScreen extends StatefulWidget {
  const WarrantyDetailScreen({
    super.key,
    required this.warrantyId,
    this.controller,
  });

  final String warrantyId;
  final AfterSalesController? controller;

  @override
  State<WarrantyDetailScreen> createState() => _WarrantyDetailScreenState();
}

class _WarrantyDetailScreenState extends State<WarrantyDetailScreen>
    with
        WidgetsBindingObserver,
        ForegroundAutoRefreshMixin<WarrantyDetailScreen> {
  AfterSalesController? _ownedController;
  String? _selectedCaseId;
  bool _showOriginFacts = false;

  AfterSalesController get _controller =>
      widget.controller ?? (_ownedController ??= AfterSalesController());

  @override
  Duration get autoRefreshInterval => const Duration(seconds: 10);

  @override
  bool get shouldAutoRefresh => _controller.hasRemoteSupport;

  @override
  Future<void> onAutoRefresh() => _controller.syncFromRemote();

  @override
  void initState() {
    super.initState();
    startForegroundAutoRefresh();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _controller.hasRemoteSupport) {
        unawaited(_controller.syncFromRemote());
      }
    });
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    _ownedController?.dispose();
    super.dispose();
  }

  void _openOriginOrder(WarrantyCardModel? warranty, WarrantyClaimCaseModel? c) {
    final linked = c?.linkedOrderRoute;
    if (linked != null && linked.isNotEmpty) {
      Navigator.of(context).pushNamed(linked);
      return;
    }
    final orderId = warranty?.orderId ?? c?.orderId;
    final category = warranty?.category ?? c?.category;
    if (orderId == null || category == null) return;
    final route = category == AfterSalesCategory.product
        ? RouteNames.productOrderDetail(orderId)
        : RouteNames.orderDetail(orderId);
    Navigator.of(context).pushNamed(route);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final resolved = _controller.resolveWarrantyOrCase(widget.warrantyId);
        final warranty = resolved.warranty;
        final linkedCases = _controller.casesForWarrantyOrOrder(
          warranty: warranty,
          claimCase: resolved.claimCase,
        );
        final claimCase = _resolveSelectedCase(
          linkedCases: linkedCases,
          fallback: resolved.claimCase,
        );

        if (claimCase == null && warranty == null) {
          return FocusedPageScaffold(
            title: 'Detail Garansi',
            body: Center(
              child: EmptyStateView(
                title: 'Data Garansi Tidak Ditemukan',
                message: 'Nomor klaim atau sertifikat garansi tidak tersedia.',
                actionLabel: 'Kembali',
                onAction: () => Navigator.of(context).maybePop(),
              ),
            ),
          );
        }

        final colors = context.servioColors;
        final textTheme = context.servioText;
        final linkedReturn = claimCase != null
            ? _controller.findReturnForCase(claimCase)
            : null;

        final footerWidget = _buildStickyFooter(
          warranty: warranty,
          claimCase: claimCase,
        );

        return FocusedPageScaffold(
          title: claimCase?.caseNumber ?? warranty!.orderNumber,
          subtitle: claimCase?.itemTitle ?? warranty!.title,
          body: Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(
                    AppSpacing.lg,
                    AppSpacing.md,
                    AppSpacing.lg,
                    AppSpacing.xl,
                  ),
                  children: [
                    if (linkedCases.length > 1) ...[
                      _LinkedCasesSwitcher(
                        linkedCases: linkedCases,
                        selectedCaseId: claimCase?.id,
                        onSelect: (id) => setState(() => _selectedCaseId = id),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],
                    if (claimCase == null && warranty != null) ...[
                      WarrantyOriginFactsCard(
                        warranty: warranty,
                        onOpenOriginOrder: () =>
                            _openOriginOrder(warranty, null),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      WarrantySlaGuaranteesCard(
                        warranty: warranty,
                        onCreateClaim: null,
                      ),
                    ],
                    if (claimCase != null) ...[
                      if (claimCase.status == AfterSalesMainStatus.rejected) ...[
                        ReturnRejectedBannerCard(
                          title: 'Pengajuan Klaim Ditolak Mitra',
                          rejectionReason:
                              claimCase.rejectionReason ??
                              'Klaim dinilai di luar cakupan garansi resmi.',
                          isReported: claimCase.escalatedToSupport,
                          onReport: claimCase.escalatedToSupport
                              ? () {}
                              : null,
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      _ClaimOverviewCard(
                        claimCase: claimCase,
                        onReportOverdue: () =>
                            WarrantyDecisionSheets.showReportIssue(
                              context,
                              controller: _controller,
                              claimCase: claimCase,
                            ),
                        onOpenOriginOrder: () =>
                            _openOriginOrder(warranty, claimCase),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      Text(
                        'Progres klaim',
                        style: textTheme.h3.copyWith(color: colors.textPrimary),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      ClaimProgressTimeline(
                        key: ValueKey('timeline-${claimCase.id}'),
                        steps: claimCase.timelineSteps,
                        claimCase: claimCase,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      if (claimCase.category == AfterSalesCategory.service &&
                          (claimCase.requestedSchedule != null ||
                              claimCase.agreedSchedule != null ||
                              claimCase.scheduleStatus ==
                                  'REVISION_REQUESTED')) ...[
                        _ScheduleNegotiationCard(
                          claimCase: claimCase,
                          controller: _controller,
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (claimCase.reworkJobInfo != null) ...[
                        ReworkJobTrackerCard(job: claimCase.reworkJobInfo!),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (claimCase.paidWorkQuote != null) ...[
                        PaidWorkQuoteCard(
                          quote: claimCase.paidWorkQuote!,
                          onApprove: () async {
                            final updated = _controller.hasRemoteSupport
                                ? await _controller.approvePaidWorkQuoteRemote(
                                    claimCase.id,
                                  )
                                : _controller.approvePaidWorkQuote(
                                    claimCase.id,
                                  );
                            if (!context.mounted) return;
                            if (updated == null) {
                              FloatingToast.show(
                                context,
                                message:
                                    _controller.syncError ??
                                    'Gagal menyetujui estimasi pekerjaan tambahan.',
                                type: ToastType.error,
                              );
                              return;
                            }
                            FloatingToast.show(
                              context,
                              message:
                                  'Estimasi pekerjaan tambahan ${claimCase.caseNumber} disetujui.',
                              type: ToastType.success,
                            );
                          },
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (claimCase.refundBreakdown != null) ...[
                        RefundBreakdownCard(
                          refund: claimCase.refundBreakdown!,
                          onOpenSpay: () =>
                              Navigator.of(context).pushNamed(RouteNames.spay),
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (claimCase.replacementShipment != null) ...[
                        ReplacementShipmentCard(
                          shipment: claimCase.replacementShipment!,
                          canConfirmReceived: false,
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (claimCase.physicalReturnInfo != null) ...[
                        if (!claimCase.physicalReturnInfo!
                            .requiresPhysicalReturn) ...[
                          ReturnWaivedBannerCard(
                            note: claimCase.physicalReturnInfo!.returnWaivedNote,
                          ),
                          const SizedBox(height: AppSpacing.md),
                        ] else if (claimCase.physicalReturnInfo!.returnAddress !=
                                null &&
                            claimCase.physicalReturnInfo!.returnAddress!
                                .trim()
                                .isNotEmpty) ...[
                          _ReturnInstructionCard(
                            info: claimCase.physicalReturnInfo!,
                          ),
                          const SizedBox(height: AppSpacing.md),
                        ],
                        if (claimCase.physicalReturnInfo!.warehouseReceipt !=
                            null) ...[
                          WarehouseReceiptCard(
                            receipt:
                                claimCase.physicalReturnInfo!.warehouseReceipt!,
                          ),
                          const SizedBox(height: AppSpacing.md),
                        ],
                        if (claimCase.physicalReturnInfo!.qcInspection !=
                            null) ...[
                          QcInspectionCard(
                            qc: claimCase.physicalReturnInfo!.qcInspection!,
                          ),
                          const SizedBox(height: AppSpacing.md),
                        ],
                        if (claimCase.physicalReturnInfo!.shippingExpenses !=
                            null) ...[
                          ShippingExpensesBreakdownCard(
                            expenses: claimCase
                                .physicalReturnInfo!
                                .shippingExpenses!,
                          ),
                          const SizedBox(height: AppSpacing.md),
                        ],
                      ],
                      if (claimCase.returnTrackingNumber != null) ...[
                        _ReturnShippingSummaryCard(claimCase: claimCase),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (claimCase.evidencePhotos.isNotEmpty) ...[
                        Builder(
                          builder: (context) {
                            final mediaPhotos = claimCase.evidencePhotos
                                .where((p) => !p.trim().startsWith('note://'))
                                .toList(growable: false);
                            final textNotes = claimCase.evidencePhotos
                                .where((p) => p.trim().startsWith('note://'))
                                .map(
                                  (p) => Uri.decodeComponent(
                                    p.trim().substring('note://'.length),
                                  ),
                                )
                                .where((s) => s.trim().isNotEmpty)
                                .toList(growable: false);
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (mediaPhotos.isNotEmpty) ...[
                                  Text(
                                    'Galeri Bukti (Ketuk untuk Perbesar)',
                                    style: textTheme.h3.copyWith(
                                      color: colors.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: AppSpacing.sm),
                                  Wrap(
                                    spacing: AppSpacing.sm,
                                    runSpacing: AppSpacing.sm,
                                    children: [
                                      for (
                                        var i = 0;
                                        i < mediaPhotos.length;
                                        i++
                                      )
                                        SizedBox(
                                          width: 104,
                                          child: InkWell(
                                            onTap: () => WarrantyDecisionSheets
                                                .showEvidenceLightbox(
                                              context,
                                              photoLabels: mediaPhotos,
                                              initialIndex: i,
                                            ),
                                            borderRadius: AppRadius.inputAll,
                                            child: ServioPhotoPreviewArt(
                                              label: mediaPhotos[i],
                                              kind: ServioPhotoArtKind.damage,
                                              badgeText: 'Bukti #${i + 1}',
                                              height: 88,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ],
                                if (textNotes.isNotEmpty) ...[
                                  const SizedBox(height: AppSpacing.sm),
                                  for (final note in textNotes)
                                    Container(
                                      margin: const EdgeInsets.only(
                                        bottom: AppSpacing.xs,
                                      ),
                                      padding: const EdgeInsets.all(
                                        AppSpacing.sm,
                                      ),
                                      decoration: BoxDecoration(
                                        color: colors.surfaceSoft,
                                        borderRadius: AppRadius.inputAll,
                                        border: Border.all(
                                          color: colors.border,
                                        ),
                                      ),
                                      child: Text(
                                        'Catatan Tambahan: $note',
                                        style: textTheme.caption.copyWith(
                                          color: colors.textPrimary,
                                        ),
                                      ),
                                    ),
                                ],
                              ],
                            );
                          },
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (!claimCase.status.isTerminal &&
                          claimCase.status !=
                              AfterSalesMainStatus.awaitingCustomerInfo) ...[
                        ServioButton.outline(
                          label: 'Kirim Bukti Tambahan',
                          icon: PhosphorIconsRegular.uploadSimple,
                          onPressed: () =>
                              WarrantyDecisionSheets.showAdditionalEvidence(
                                context,
                                controller: _controller,
                                claimCase: claimCase,
                              ),
                        ),
                        const SizedBox(height: AppSpacing.sm),
                      ],
                      if (linkedReturn != null) ...[
                        ServioButton.outline(
                          label: 'Pantau Retur',
                          icon: PhosphorIconsRegular.package,
                          onPressed: () => Navigator.of(
                            context,
                          ).pushNamed(RouteNames.returnDetail(linkedReturn.id)),
                        ),
                        const SizedBox(height: AppSpacing.sm),
                      ],
                      if (warranty != null)
                        _CollapsibleOriginFacts(
                          warranty: warranty,
                          isExpanded: _showOriginFacts,
                          onToggle: () => setState(
                            () => _showOriginFacts = !_showOriginFacts,
                          ),
                          onOpenOriginOrder: () =>
                              _openOriginOrder(warranty, claimCase),
                        ),
                    ],
                  ],
                ),
              ),
              if (footerWidget != null) footerWidget,
            ],
          ),
        );
      },
    );
  }

  Widget? _buildStickyFooter({
    required WarrantyCardModel? warranty,
    required WarrantyClaimCaseModel? claimCase,
  }) {
    final colors = context.servioColors;
    Widget? actionContent;

    if (claimCase == null && warranty != null) {
      if (warranty.needsActivation) {
        actionContent = ServioButton.primary(
          label: 'Aktifkan Garansi Produk',
          icon: PhosphorIconsBold.shieldCheck,
          onPressed: () async {
            if (_controller.hasRemoteSupport) {
              await _controller.syncFromRemote();
              if (!mounted) return;
              final refreshed = _controller.resolveWarrantyOrCase(warranty.id);
              final isNowActive = refreshed.warranty?.isActive ?? false;
              FloatingToast.show(
                context,
                message: isNowActive
                    ? 'Garansi ${warranty.title} sudah aktif dari server.'
                    : 'Garansi produk aktif setelah pesanan selesai dikonfirmasi.',
                type: isNowActive ? ToastType.success : ToastType.info,
              );
              return;
            }
            final activated = _controller.activateProductWarranty(warranty.id);
            if (activated == null) return;
            FloatingToast.show(
              context,
              message: 'Garansi ${activated.title} berhasil diaktifkan.',
              type: ToastType.success,
            );
          },
        );
      } else if (warranty.isActive && !warranty.hasClaimHistory) {
        actionContent = ServioButton.primary(
          label: 'Ajukan Klaim Sekarang',
          icon: PhosphorIconsBold.shieldPlus,
          onPressed: () => WarrantyClaimSheet.show(
            context,
            controller: _controller,
            warranty: warranty,
          ),
        );
      }
    } else if (claimCase != null) {
      if (claimCase.status == AfterSalesMainStatus.awaitingCustomerInfo) {
        actionContent = Row(
          children: [
            Expanded(
              child: ServioButton.outline(
                key: const Key('warranty_add_evidence_btn'),
                label: 'Tambah Bukti',
                icon: PhosphorIconsRegular.uploadSimple,
                onPressed: () => WarrantyDecisionSheets.showAdditionalEvidence(
                  context,
                  controller: _controller,
                  claimCase: claimCase,
                ),
              ),
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: ServioButton.primary(
                key: const Key('warranty_resubmit_btn'),
                label: 'Ajukan Ulang',
                icon: PhosphorIconsBold.paperPlaneRight,
                onPressed: () async {
                  if (claimCase.evidencePhotos.isEmpty) {
                    FloatingToast.show(
                      context,
                      message:
                          'Unggah dan simpan minimal 1 bukti terlebih dahulu sebelum mengajukan ulang.',
                      type: ToastType.warning,
                    );
                    return;
                  }
                  final resubmitted = _controller.hasRemoteSupport
                      ? await _controller.resubmitAfterEvidenceRemote(
                          claimCase.id,
                        )
                      : _controller.resubmitAfterEvidence(claimCase.id);
                  if (!mounted) return;
                  if (resubmitted == null) {
                    FloatingToast.show(
                      context,
                      message:
                          _controller.syncError ??
                          'Gagal mengajukan ulang klaim.',
                      type: ToastType.error,
                    );
                    return;
                  }
                  FloatingToast.show(
                    context,
                    message:
                        'Pengajuan ulang ${resubmitted.caseNumber} dikirim untuk ditinjau mitra.',
                    type: ToastType.success,
                  );
                },
              ),
            ),
          ],
        );
      } else if (claimCase.status ==
              AfterSalesMainStatus.awaitingCustomerConsent &&
          claimCase.scheduleStatus != 'REVISION_REQUESTED' &&
          claimCase.proposal != null &&
          claimCase.proposal!.customerDecision == null) {
        actionContent = ServioButton.primary(
          label: 'Tanggapi Solusi Alternatif',
          icon: PhosphorIconsBold.handshake,
          onPressed: () => WarrantyDecisionSheets.showSolutionDecision(
            context,
            controller: _controller,
            claimCase: claimCase,
          ),
        );
      } else if (claimCase.status == AfterSalesMainStatus.awaitingReturn) {
        actionContent = ServioButton.primary(
          label: 'Isi Data & Resi Retur Fisik',
          icon: PhosphorIconsBold.truck,
          onPressed: () => ReturnShippingFormSheet.show(
            context,
            controller: _controller,
            claimCase: claimCase,
          ),
        );
      } else if (claimCase.status == AfterSalesMainStatus.inResolution &&
          claimCase.replacementShipment?.shippingStatus == 'SHIPPED') {
        actionContent = ServioButton.primary(
          label: 'Konfirmasi Unit Diterima',
          icon: PhosphorIconsBold.checkCircle,
          onPressed: () async {
            final done = _controller.hasRemoteSupport
                ? await _controller.confirmCaseCompletionRemote(claimCase.id)
                : _controller.confirmReplacementReceived(claimCase.id);
            if (!mounted || done == null) return;
            FloatingToast.show(
              context,
              message: 'Unit pengganti ${done.caseNumber} dikonfirmasi diterima.',
              type: ToastType.success,
            );
          },
        );
      } else if (claimCase.status == AfterSalesMainStatus.inResolution) {
        actionContent = ServioButton.primary(
          label: 'Konfirmasi Selesai',
          icon: PhosphorIconsBold.checkCircle,
          onPressed: () async {
            final done = _controller.hasRemoteSupport
                ? await _controller.confirmCaseCompletionRemote(claimCase.id)
                : _controller.confirmCaseCompletion(claimCase.id);
            if (!mounted || done == null) return;
            FloatingToast.show(
              context,
              message: done.chosenSolution == ClaimSolutionType.refund
                  ? 'Selesai! Pengembalian dana diteruskan ke S-Pay.'
                  : 'Klaim garansi ${done.caseNumber} selesai.',
              type: ToastType.success,
            );
          },
        );
      } else if (claimCase.status == AfterSalesMainStatus.rejected &&
          !claimCase.escalatedToSupport) {
        actionContent = ServioButton.secondary(
          label: 'Laporkan Masalah',
          icon: PhosphorIconsBold.warningCircle,
          onPressed: () => WarrantyDecisionSheets.showReportIssue(
            context,
            controller: _controller,
            claimCase: claimCase,
          ),
        );
      }
    }

    if (actionContent == null) return null;

    return Container(
      decoration: BoxDecoration(
        color: colors.surfaceCard,
        border: Border(top: BorderSide(color: colors.border)),
      ),
      padding: EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.md,
        AppSpacing.lg,
        AppSpacing.md + MediaQuery.paddingOf(context).bottom,
      ),
      child: actionContent,
    );
  }

  WarrantyClaimCaseModel? _resolveSelectedCase({
    required List<WarrantyClaimCaseModel> linkedCases,
    required WarrantyClaimCaseModel? fallback,
  }) {
    if (_selectedCaseId != null) {
      for (final c in linkedCases) {
        if (c.id == _selectedCaseId) return c;
      }
    }
    return fallback ?? (linkedCases.isNotEmpty ? linkedCases.first : null);
  }
}

class _CollapsibleOriginFacts extends StatelessWidget {
  const _CollapsibleOriginFacts({
    required this.warranty,
    required this.isExpanded,
    required this.onToggle,
    required this.onOpenOriginOrder,
  });

  final WarrantyCardModel warranty;
  final bool isExpanded;
  final VoidCallback onToggle;
  final VoidCallback onOpenOriginOrder;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassContainer(
          tier: GlassTier.solid,
          borderRadius: AppRadius.cardAll,
          padding: EdgeInsets.zero,
          child: InkWell(
            onTap: onToggle,
            borderRadius: AppRadius.cardAll,
            child: Padding(
              padding: AppSpacing.cardPadding,
              child: Row(
                children: [
                  Icon(
                    PhosphorIconsRegular.certificate,
                    size: 18,
                    color: colors.primaryBright,
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Sertifikat & Detail Pesanan Asal',
                          style: textTheme.caption.copyWith(
                            color: colors.textPrimary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        Text(
                          '${warranty.orderNumber} · ${warranty.validUntilLabel}',
                          style: textTheme.microLabel.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Icon(
                    isExpanded
                        ? PhosphorIconsBold.caretUp
                        : PhosphorIconsBold.caretDown,
                    size: 16,
                    color: colors.textSecondary,
                  ),
                ],
              ),
            ),
          ),
        ),
        if (isExpanded) ...[
          const SizedBox(height: AppSpacing.sm),
          WarrantyOriginFactsCard(
            warranty: warranty,
            onOpenOriginOrder: onOpenOriginOrder,
          ),
        ],
      ],
    );
  }
}

class _LinkedCasesSwitcher extends StatelessWidget {
  const _LinkedCasesSwitcher({
    required this.linkedCases,
    required this.selectedCaseId,
    required this.onSelect,
  });

  final List<WarrantyClaimCaseModel> linkedCases;
  final String? selectedCaseId;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Riwayat Klaim Terkait (${linkedCases.length})',
            style: textTheme.caption.copyWith(
              color: colors.textSecondary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final c in linkedCases) ...[
                  InkWell(
                    onTap: () => onSelect(c.id),
                    borderRadius: AppRadius.pillAll,
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 48),
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: AppSpacing.sm,
                      ),
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: c.id == selectedCaseId
                            ? colors.primaryBright
                            : colors.surfaceSoft,
                        borderRadius: AppRadius.pillAll,
                        border: Border.all(
                          color: c.id == selectedCaseId
                              ? colors.primaryBright
                              : colors.border,
                        ),
                      ),
                      child: Text(
                        '${c.caseNumber} · ${c.status.labelId}',
                        style: textTheme.microLabel.copyWith(
                          color: c.id == selectedCaseId
                              ? colors.contrastOn(colors.primaryBright)
                              : colors.textPrimary,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.xs),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ClaimOverviewCard extends StatelessWidget {
  const _ClaimOverviewCard({
    required this.claimCase,
    required this.onReportOverdue,
    required this.onOpenOriginOrder,
  });

  final WarrantyClaimCaseModel claimCase;
  final VoidCallback onReportOverdue;
  final VoidCallback onOpenOriginOrder;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final badgeTone = switch (claimCase.status) {
      AfterSalesMainStatus.completed => StatusBadgeTone.success,
      AfterSalesMainStatus.rejected => StatusBadgeTone.error,
      AfterSalesMainStatus.awaitingCustomerConsent ||
      AfterSalesMainStatus.awaitingReturn ||
      AfterSalesMainStatus.awaitingCustomerInfo => StatusBadgeTone.warning,
      _ => claimCase.isSlaOverdue
          ? StatusBadgeTone.error
          : StatusBadgeTone.info,
    };

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              children: [
                Text(
                  claimCase.chosenSolution.labelId,
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
                StatusBadge(
                  label: claimCase.status.labelId,
                  tone: badgeTone,
                  compact: true,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            (!claimCase.status.isTerminal && claimCase.isSlaOverdue)
                ? claimCase.slaCountdownLabel
                : switch (claimCase.status) {
                    AfterSalesMainStatus.completed =>
                      'Penanganan klaim selesai',
                    AfterSalesMainStatus.rejected => 'Pengajuan klaim ditolak',
                    AfterSalesMainStatus.cancelled =>
                      'Pengajuan klaim dibatalkan',
                    AfterSalesMainStatus.inResolution =>
                      'Sedang ditangani mitra',
                    AfterSalesMainStatus.awaitingCustomerInfo =>
                      'Menunggu kelengkapan bukti darimu',
                    AfterSalesMainStatus.awaitingCustomerConsent =>
                      'Menunggu keputusanmu',
                    AfterSalesMainStatus.awaitingReturn =>
                      'Menunggu pengiriman barang retur',
                    _ => claimCase.slaCountdownLabel,
                  },
            style: textTheme.caption.copyWith(
              color: (!claimCase.status.isTerminal && claimCase.isSlaOverdue)
                  ? colors.errorInk
                  : colors.primaryInk,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            claimCase.description,
            style: textTheme.bodyPrimary.copyWith(color: colors.textSecondary),
          ),
          if (claimCase.claimAmountIdr > 0) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Nilai Perlindungan: ${CurrencyFormatter.formatIdr(claimCase.claimAmountIdr)}',
              style: AppTypography.tabularStyle(
                textTheme.caption.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          ServioButton.outline(
            label: 'Buka Pesanan Asal',
            icon: PhosphorIconsRegular.arrowSquareOut,
            onPressed: onOpenOriginOrder,
          ),
          if (!claimCase.status.isTerminal &&
              claimCase.isSlaOverdue &&
              !claimCase.escalatedToSupport) ...[
            const SizedBox(height: AppSpacing.sm),
            ServioButton.secondary(
              label: 'Laporkan ke Dukungan',
              icon: PhosphorIconsBold.warningCircle,
              onPressed: onReportOverdue,
            ),
          ],
        ],
      ),
    );
  }
}

class _ReturnInstructionCard extends StatelessWidget {
  const _ReturnInstructionCard({required this.info});

  final PhysicalReturnInfoModel info;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final address = info.returnAddress?.trim() ?? '';
    final feeLabel = switch (info.shippingFeePayer.toUpperCase()) {
      'CUSTOMER' => 'Ditanggung Pembeli',
      'THIRD_PARTY' => 'Ditanggung Platform',
      _ => 'Ditanggung Penjual / Toko',
    };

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
                PhosphorIconsFill.mapPin,
                size: 18,
                color: colors.primaryBright,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  'Instruksi Pengembalian Barang',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            address,
            style: textTheme.bodyPrimary.copyWith(
              color: colors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
          if ((info.recipientName ?? '').trim().isNotEmpty ||
              (info.recipientPhone ?? '').trim().isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Penerima: ${info.recipientName?.trim() ?? '-'}${(info.recipientPhone ?? '').trim().isNotEmpty ? ' · ${info.recipientPhone!.trim()}' : ''}',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
          if ((info.packagingInstructions ?? '').trim().isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Kemasan: ${info.packagingInstructions!.trim()}',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Ongkir Retur: $feeLabel',
            style: textTheme.caption.copyWith(
              color: colors.primaryInk,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          ServioButton.outline(
            label: 'Salin Alamat Pengembalian',
            icon: PhosphorIconsRegular.copy,
            onPressed: () {
              Clipboard.setData(ClipboardData(text: address));
              FloatingToast.show(
                context,
                message: 'Alamat pengembalian disalin.',
                type: ToastType.success,
              );
            },
          ),
        ],
      ),
    );
  }
}

class _ReturnShippingSummaryCard extends StatelessWidget {
  const _ReturnShippingSummaryCard({required this.claimCase});

  final WarrantyClaimCaseModel claimCase;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return GlassContainer(
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Resi Pengiriman Retur',
            style: textTheme.h3.copyWith(color: colors.textPrimary),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            '${claimCase.returnCourierName} · ${claimCase.returnTrackingNumber}',
            style: textTheme.bodyPrimary.copyWith(
              color: colors.primaryBright,
              fontWeight: FontWeight.w700,
            ),
          ),
          if (claimCase.returnClaimedFee > 0) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Klaim Ongkir: ${CurrencyFormatter.formatIdr(claimCase.returnClaimedFee)}',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
          if (claimCase.returnShippingReceiptRef != null) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Ref Resi: ${claimCase.returnShippingReceiptRef}',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
          if (claimCase.returnCustomerNotes != null) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Catatan: ${claimCase.returnCustomerNotes}',
              style: textTheme.caption.copyWith(color: colors.textSecondary),
            ),
          ],
        ],
      ),
    );
  }
}

class _ScheduleNegotiationCard extends StatefulWidget {
  const _ScheduleNegotiationCard({
    required this.claimCase,
    required this.controller,
  });

  final WarrantyClaimCaseModel claimCase;
  final AfterSalesController controller;

  @override
  State<_ScheduleNegotiationCard> createState() =>
      _ScheduleNegotiationCardState();
}

class _ScheduleNegotiationCardState extends State<_ScheduleNegotiationCard> {
  bool _isSubmitting = false;
  bool _showProposeForm = false;
  late DateTime _customDate;
  TimeOfDay _customTime = const TimeOfDay(hour: 10, minute: 0);
  final TextEditingController _noteController = TextEditingController();

  static const _dayNames = <String>[
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
    'Minggu',
  ];
  static const _monthNames = <String>[
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];

  @override
  void initState() {
    super.initState();
    final tomorrow = DateTime.now().add(const Duration(days: 1));
    _customDate = DateTime(tomorrow.year, tomorrow.month, tomorrow.day);
  }

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  String _formatSchedule(DateTime date, TimeOfDay time) {
    final day = _dayNames[date.weekday - 1];
    final dd = date.day.toString().padLeft(2, '0');
    final mon = _monthNames[date.month - 1];
    final hh = time.hour.toString().padLeft(2, '0');
    final mm = time.minute.toString().padLeft(2, '0');
    return '$day, $dd $mon ${date.year}, $hh:$mm WIB';
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: _customDate.isBefore(today) ? today : _customDate,
      firstDate: today,
      lastDate: today.add(const Duration(days: 90)),
    );
    if (picked != null && mounted) {
      setState(() => _customDate = picked);
    }
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _customTime,
    );
    if (picked != null && mounted) {
      setState(() => _customTime = picked);
    }
  }

  Future<void> _acceptSuggested(String slot) async {
    if (_isSubmitting) return;
    setState(() => _isSubmitting = true);
    try {
      final updated = await widget.controller.respondScheduleRemote(
        widget.claimCase.id,
        decision: 'ACCEPT_SUGGESTED',
        selectedSchedule: slot,
      );
      if (!mounted) return;
      if (updated == null) {
        FloatingToast.show(
          context,
          message:
              widget.controller.syncError ?? 'Gagal menyetujui jadwal saran.',
          type: ToastType.error,
        );
        return;
      }
      FloatingToast.show(
        context,
        message: 'Jadwal "$slot" dipilih dan langsung masuk jadwal teknisi.',
        type: ToastType.success,
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _proposeNewSchedule() async {
    if (_isSubmitting) return;
    final label = _formatSchedule(_customDate, _customTime);
    setState(() => _isSubmitting = true);
    try {
      final updated = await widget.controller.respondScheduleRemote(
        widget.claimCase.id,
        decision: 'PROPOSE_NEW',
        requestedSchedule: label,
        reason: _noteController.text.trim().isEmpty
            ? null
            : _noteController.text.trim(),
      );
      if (!mounted) return;
      if (updated == null) {
        FloatingToast.show(
          context,
          message:
              widget.controller.syncError ?? 'Gagal mengajukan jadwal baru.',
          type: ToastType.error,
        );
        return;
      }
      setState(() {
        _showProposeForm = false;
        _noteController.clear();
      });
      FloatingToast.show(
        context,
        message: 'Jadwal baru diajukan untuk ditinjau kembali oleh penyedia.',
        type: ToastType.success,
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final c = widget.claimCase;
    final status = (c.scheduleStatus ?? '').toUpperCase();
    final isConfirmed = status == 'SCHEDULE_CONFIRMED';
    final isRevision = status == 'REVISION_REQUESTED';

    final badgeTone = isConfirmed
        ? StatusBadgeTone.success
        : (isRevision ? StatusBadgeTone.warning : StatusBadgeTone.info);
    final badgeLabel = isConfirmed
        ? 'Jadwal Dikonfirmasi'
        : (isRevision ? 'Perlu Pilih Jadwal' : 'Menunggu Tinjauan');
    final subtitleText = isConfirmed
        ? 'Jadwal telah disepakati & otomatis ditugaskan ke teknisi pesanan asal (Rp 0).'
        : isRevision
        ? 'Penyedia jasa menyarankan opsi jadwal baru. Pilih saran atau ajukan jadwal ulang sendiri.'
        : 'Menunggu penyedia jasa meninjau jadwal pilihan Anda.';

    return GlassContainer(
      key: const Key('warranty_schedule_negotiation_card'),
      tier: GlassTier.solid,
      borderRadius: AppRadius.cardAll,
      padding: AppSpacing.cardPadding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(
                PhosphorIconsBold.calendarCheck,
                size: 18,
                color: colors.primaryBright,
              ),
              const SizedBox(width: AppSpacing.xs),
              Expanded(
                child: Text(
                  'Jadwal Perbaikan Ulang',
                  style: textTheme.h3.copyWith(color: colors.textPrimary),
                ),
              ),
              StatusBadge(label: badgeLabel, tone: badgeTone, compact: true),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            subtitleText,
            style: textTheme.caption.copyWith(color: colors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.sm),
          Container(
            padding: const EdgeInsets.all(AppSpacing.sm),
            decoration: BoxDecoration(
              color: colors.surfaceSoft,
              borderRadius: AppRadius.inputAll,
              border: Border.all(color: colors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Jadwal Diajukan',
                  style: textTheme.microLabel.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  c.requestedSchedule ?? '-',
                  style: textTheme.bodySecondary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (c.agreedSchedule != null &&
                    c.agreedSchedule!.trim().isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    'Jadwal Disepakati',
                    style: textTheme.microLabel.copyWith(
                      color: colors.success,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    c.agreedSchedule!,
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.success,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (isRevision && c.suggestedSchedules.isNotEmpty) ...[
            if (c.scheduleRevisionNote != null &&
                c.scheduleRevisionNote!.trim().isNotEmpty) ...[
              const SizedBox(height: AppSpacing.sm),
              Container(
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: BoxDecoration(
                  color: colors.warningSubtle,
                  borderRadius: AppRadius.inputAll,
                  border: Border.all(
                    color: colors.warning.withValues(alpha: 0.35),
                  ),
                ),
                child: Text(
                  'Catatan Penyedia: ${c.scheduleRevisionNote}',
                  style: textTheme.caption.copyWith(color: colors.textPrimary),
                ),
              ),
            ],
            const SizedBox(height: AppSpacing.md),
            Text(
              'Pilih Salah Satu Saran Jadwal Penyedia:',
              style: textTheme.caption.copyWith(
                color: colors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppSpacing.xs),
            for (var i = 0; i < c.suggestedSchedules.length; i++) ...[
              InkWell(
                onTap: _isSubmitting
                    ? null
                    : () => _acceptSuggested(c.suggestedSchedules[i]),
                borderRadius: AppRadius.inputAll,
                child: Container(
                  padding: const EdgeInsets.all(AppSpacing.sm),
                  decoration: BoxDecoration(
                    color: colors.successSubtle,
                    borderRadius: AppRadius.inputAll,
                    border: Border.all(
                      color: colors.success.withValues(alpha: 0.45),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Opsi ${i + 1}',
                              style: textTheme.microLabel.copyWith(
                                color: colors.success,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              c.suggestedSchedules[i],
                              style: textTheme.bodySecondary.copyWith(
                                color: colors.textPrimary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: AppSpacing.xs),
                      Text(
                        'Pilih',
                        style: textTheme.caption.copyWith(
                          color: colors.success,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(width: 2),
                      Icon(
                        PhosphorIconsBold.caretRight,
                        size: 14,
                        color: colors.success,
                      ),
                    ],
                  ),
                ),
              ),
              if (i < c.suggestedSchedules.length - 1)
                const SizedBox(height: AppSpacing.xs),
            ],
            const SizedBox(height: AppSpacing.sm),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: _isSubmitting
                    ? null
                    : () =>
                          setState(() => _showProposeForm = !_showProposeForm),
                icon: Icon(
                  _showProposeForm
                      ? PhosphorIconsRegular.x
                      : PhosphorIconsRegular.calendarPlus,
                  size: 16,
                ),
                label: Text(
                  _showProposeForm
                      ? 'Tutup form jadwal sendiri'
                      : 'Tidak cocok? Ajukan jadwal ulang sendiri',
                ),
              ),
            ),
            if (_showProposeForm) ...[
              const SizedBox(height: AppSpacing.xs),
              Container(
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.inputAll,
                  border: Border.all(color: colors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          flex: 3,
                          child: OutlinedButton.icon(
                            onPressed: _isSubmitting ? null : _pickDate,
                            icon: const Icon(
                              PhosphorIconsRegular.calendarBlank,
                              size: 16,
                            ),
                            label: Text(
                              '${_dayNames[_customDate.weekday - 1]}, ${_customDate.day.toString().padLeft(2, '0')} ${_monthNames[_customDate.month - 1]} ${_customDate.year}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                        const SizedBox(width: AppSpacing.xs),
                        Expanded(
                          flex: 2,
                          child: OutlinedButton.icon(
                            onPressed: _isSubmitting ? null : _pickTime,
                            icon: const Icon(
                              PhosphorIconsRegular.clock,
                              size: 16,
                            ),
                            label: Text(
                              '${_customTime.hour.toString().padLeft(2, '0')}:${_customTime.minute.toString().padLeft(2, '0')}',
                              maxLines: 1,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    TextField(
                      controller: _noteController,
                      decoration: InputDecoration(
                        hintText: 'Catatan opsional untuk penyedia jasa...',
                        isDense: true,
                        border: OutlineInputBorder(
                          borderRadius: AppRadius.inputAll,
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    ServioButton.primary(
                      label: _isSubmitting
                          ? 'Mengirim...'
                          : 'Ajukan Jadwal Ulang',
                      icon: PhosphorIconsBold.paperPlaneRight,
                      isLoading: _isSubmitting,
                      onPressed: _isSubmitting ? null : _proposeNewSchedule,
                    ),
                  ],
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
