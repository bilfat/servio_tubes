import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../features/chat/controllers/chat_controller.dart';
import '../../../features/chat/models/chat_models.dart';
import '../../../features/chat/screens/chat_room_screen.dart';
import '../../../features/service_orders/models/service_order_enums.dart';
import '../../../features/service_orders/models/service_order_models.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_icon_well.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../controllers/worker_order_transitions.dart';
import '../controllers/worker_portal_controller.dart';
import '../models/worker_portal_enums.dart';
import '../models/worker_portal_models.dart';
import '../widgets/complete_warranty_rework_sheet.dart';
import '../widgets/reject_assignment_sheet.dart';
import '../widgets/worker_diagnosis_sheet.dart';
import '../widgets/worker_finish_work_sheet.dart';
import '../widgets/worker_in_person_consent_sheet.dart';
import '../widgets/worker_service_order_card.dart';
import '../widgets/worker_warranty_rework_card.dart';

/// Complete 6-Tab Worker Jobs Hub (`WORK-02`, `/worker/jobs`).
class WorkerJobsScreen extends StatefulWidget {
  const WorkerJobsScreen({
    super.key,
    this.controller,
    this.chatController,
    this.initialTab = WorkerJobTab.incoming,
    this.onOpenJobDetail,
  });

  final WorkerPortalController? controller;
  final ChatController? chatController;
  final WorkerJobTab initialTab;
  final ValueChanged<String>? onOpenJobDetail;

  @override
  State<WorkerJobsScreen> createState() => _WorkerJobsScreenState();
}

class _WorkerJobsScreenState extends State<WorkerJobsScreen> {
  WorkerPortalController? _ownedController;
  ChatController? _ownedChatController;
  final TextEditingController _searchController = TextEditingController();
  late WorkerJobTab _selectedTab;
  bool _isSyncing = false;

  WorkerPortalController get _controller =>
      widget.controller ?? (_ownedController ??= WorkerPortalController());

  ChatController get _chat =>
      widget.chatController ?? (_ownedChatController ??= ChatController());

  @override
  void initState() {
    super.initState();
    _selectedTab = widget.initialTab;
  }

  @override
  void didUpdateWidget(covariant WorkerJobsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialTab != widget.initialTab) {
      _selectedTab = widget.initialTab;
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    _ownedController?.dispose();
    _ownedChatController?.dispose();
    super.dispose();
  }

  void _openJob(String jobId) {
    if (widget.onOpenJobDetail != null) {
      widget.onOpenJobDetail!(jobId);
      return;
    }
    Navigator.of(context).pushNamed(RouteNames.workerJobDetail(jobId));
  }

  Future<void> _syncJobs() async {
    if (_isSyncing) return;
    setState(() => _isSyncing = true);
    try {
      await _controller.syncRemote();
      if (!mounted) return;
      final err = _controller.actionErrorMessage;
      FloatingToast.show(
        context,
        message: err ?? 'Data penugasan dan garansi berhasil disinkronkan.',
        type: err != null ? ToastType.error : ToastType.success,
      );
    } finally {
      if (mounted) {
        setState(() => _isSyncing = false);
      }
    }
  }

  void _showControllerError(String fallback) {
    if (!mounted) return;
    FloatingToast.show(
      context,
      message: _controller.actionErrorMessage ?? fallback,
      type: ToastType.error,
    );
  }

  Future<String?> _uploadWorkerPhoto(
    List<int> bytes,
    String fileName,
    String purpose,
  ) {
    return _controller.uploadMedia(
      fileBytes: bytes,
      fileName: fileName,
      purpose: purpose,
    );
  }

  Future<void> _openOrderChat(
    ServiceOrderModel order, {
    required bool isProvider,
  }) async {
    final partnerId = isProvider
        ? (order.providerOwnerUserId ?? '').trim()
        : (order.customerId ?? '').trim();
    if (partnerId.isEmpty) {
      FloatingToast.show(
        context,
        message: isProvider
            ? 'ID akun pemilik provider belum tersedia untuk membuka chat.'
            : 'ID pengguna pelanggan belum tersedia untuk membuka chat.',
        type: ToastType.warning,
      );
      return;
    }
    final resolvedCustomerName =
        (order.customerName?.trim().isNotEmpty ?? false)
            ? order.customerName!.trim()
            : 'Pelanggan';
    final convId = await _chat.openOrCreateConversationRemote(
      partnerId: partnerId,
      partnerName: isProvider ? order.providerName : resolvedCustomerName,
      partnerRole:
          isProvider ? ChatPartnerRole.provider : ChatPartnerRole.customer,
      organizationId: isProvider ? order.providerId : null,
      context: ChatContextPayload(
        type: ChatContextType.orderJasa,
        targetId: order.id,
        title: 'Order Jasa ${order.orderNumber}',
        subtitle: isProvider
            ? order.serviceTitle
            : '$resolvedCustomerName · ${order.serviceTitle}',
        targetRoute: RouteNames.workerJobDetail(order.id),
        statusLabel: order.subStatus.labelId,
      ),
    );
    if (!mounted) return;
    if (convId == null || convId.isEmpty) {
      FloatingToast.show(
        context,
        message: _chat.syncError ?? 'Gagal membuka ruang chat.',
        type: ToastType.error,
      );
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ChatRoomScreen(
          conversationId: convId,
          controller: _chat,
          isWorkerMode: true,
        ),
      ),
    );
  }

  Future<void> _handleAccept(ServiceOrderModel order) async {
    final accepted = await _controller.respondAssignmentAsync(
      order.id,
      decision: 'ACCEPT',
    );
    if (!mounted) return;
    if (accepted == null) {
      _showControllerError('Gagal menerima penugasan.');
      return;
    }
    final targetTab = WorkerOrderTransitions.isFutureSchedule(accepted)
        ? WorkerJobTab.scheduled
        : WorkerJobTab.today;
    setState(() => _selectedTab = targetTab);
    FloatingToast.show(
      context,
      message:
          'Tugas ${order.orderNumber} diterima dan masuk ke ${targetTab.labelId}.',
      type: ToastType.success,
    );
  }

  Future<void> _handleReject(ServiceOrderModel order) async {
    final reason = await RejectAssignmentSheet.show(
      context,
      orderNumber: order.orderNumber,
      serviceTitle: order.serviceTitle,
      responseDeadlineLabel: order.responseDeadlineLabel,
      assignedAtLabel: order.assignedAtLabel,
    );
    if (reason == null || !mounted) return;
    final rejected = await _controller.respondAssignmentAsync(
      order.id,
      decision: 'REJECT',
      reason: reason,
    );
    if (!mounted) return;
    if (rejected == null) {
      _showControllerError('Gagal menolak penugasan.');
      return;
    }
    setState(() => _selectedTab = WorkerJobTab.history);
    FloatingToast.show(
      context,
      message:
          'Penugasan ${order.orderNumber} ditolak dan masuk ${WorkerJobTab.history.labelId}.',
      type: ToastType.info,
    );
  }

  Future<void> _handleVisitAction(
    ServiceOrderModel order, {
    required String action,
    required String successMessage,
    WorkerJobTab? targetTab,
  }) async {
    final updated = await _controller.triggerVisitActionAsync(
      order.id,
      action: action,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal memperbarui progres kunjungan.');
      return;
    }
    if (targetTab != null) {
      setState(() => _selectedTab = targetTab);
    }
    FloatingToast.show(
      context,
      message: successMessage,
      type: ToastType.success,
    );
  }

  Future<void> _openDiagnosisFlow(ServiceOrderModel order) async {
    if (order.subStatus == ServiceOrderSubStatus.workerArrived) {
      final started = await _controller.triggerVisitActionAsync(
        order.id,
        action: 'START_DIAGNOSIS',
      );
      if (!mounted) return;
      if (started == null) {
        _showControllerError('Gagal memulai pemeriksaan unit.');
        return;
      }
    }
    final current = _controller.findJobById(order.id) ?? order;
    final payload = await WorkerDiagnosisSheet.show(
      context,
      order: current,
      onUploadPhoto: _uploadWorkerPhoto,
    );
    if (payload == null || !mounted) return;
    final diagPayload = WorkerPortalRemoteSync.buildDiagnosisRequestPayload(
      findings: payload.findings,
      rootCause: payload.rootCause,
      recommendedActions: payload.recommendedActions,
      damagePhotos: payload.damagePhotos,
      workItems: payload.workItems,
      spareparts: payload.spareparts,
      inPersonApproved: payload.inPersonApproved,
    );
    var updated = await _controller.submitDiagnosisAsync(
      order.id,
      payload: diagPayload,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal mengirim hasil diagnosis.');
      return;
    }
    if (payload.inPersonApproved &&
        updated.subStatus == ServiceOrderSubStatus.waitingCustomerConsent) {
      updated = await _controller.recordInPersonConsentAsync(
        order.id,
        decision: 'APPROVED',
      );
      if (!mounted) return;
      if (updated == null) {
        _showControllerError('Gagal mencatat persetujuan di lokasi.');
        return;
      }
      if (updated.subStatus ==
          ServiceOrderSubStatus.inPersonConsentRecorded) {
        updated = await _controller.triggerVisitActionAsync(
          order.id,
          action: 'START_EXECUTION',
        );
        if (!mounted) return;
        if (updated == null) {
          _showControllerError(
            'Gagal memulai pengerjaan setelah persetujuan.',
          );
          return;
        }
      }
    }
    FloatingToast.show(
      context,
      message: payload.inPersonApproved
          ? 'Diagnosis & persetujuan di lokasi tercatat. Pengerjaan dimulai!'
          : 'Rincian diagnosa & harga dikirim ke HP pelanggan.',
      type: ToastType.success,
    );
  }

  Future<void> _openInPersonConsentSheet(ServiceOrderModel order) async {
    final notes = await WorkerInPersonConsentSheet.show(context, order: order);
    if (notes == null || !mounted) return;
    var updated = await _controller.recordInPersonConsentAsync(
      order.id,
      decision: 'APPROVED',
      notes: notes,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal mencatat persetujuan di lokasi.');
      return;
    }
    if (updated.subStatus == ServiceOrderSubStatus.inPersonConsentRecorded) {
      updated = await _controller.triggerVisitActionAsync(
        order.id,
        action: 'START_EXECUTION',
      );
      if (!mounted) return;
      if (updated == null) {
        _showControllerError('Gagal memulai pengerjaan setelah persetujuan.');
        return;
      }
    }
    FloatingToast.show(
      context,
      message: 'Persetujuan lisan tercatat. Pengerjaan fisik dimulai!',
      type: ToastType.success,
    );
  }

  Future<void> _openFinishSheet(ServiceOrderModel order) async {
    final payload = await WorkerFinishWorkSheet.show(
      context,
      order: order,
      onUploadPhoto: _uploadWorkerPhoto,
    );
    if (payload == null || !mounted) return;
    final finishPayload = WorkerPortalRemoteSync.buildExecutionRequestPayload(
      beforePhotos: payload.beforePhotos,
      afterPhotos: payload.afterPhotos,
      workSummary: payload.workSummary,
      testResults: payload.testResults,
      notes: payload.notes,
      voltage: payload.voltage,
      currentAmpere: payload.currentAmpere,
      freonPsi: payload.freonPsi,
      outputTemp: payload.outputTemp,
    );
    final updated = await _controller.finishExecutionAsync(
      order.id,
      payload: finishPayload,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal mengirim bukti penyelesaian pekerjaan.');
      return;
    }
    if (_controller.jobsForTab(WorkerJobTab.completed).any(
          (o) => o.id == order.id,
        )) {
      setState(() => _selectedTab = WorkerJobTab.completed);
    }
    FloatingToast.show(
      context,
      message: 'Bukti pengerjaan Before–After tersimpan.',
      type: ToastType.success,
    );
  }

  Future<void> _handleCloseVisit(ServiceOrderModel order) async {
    final closed = await _controller.closeVisitAsync(order.id);
    if (!mounted) return;
    if (closed == null) {
      _showControllerError('Gagal menutup kunjungan.');
      return;
    }
    FloatingToast.show(
      context,
      message:
          'Kunjungan ${order.orderNumber} ditutup. Menunggu konfirmasi pelanggan.',
      type: ToastType.success,
    );
  }

  Future<void> _handleAdvanceRework(WorkerWarrantyReworkModel rework) async {
    final action = switch (rework.status) {
      WorkerReworkStatus.assigned => 'accept',
      WorkerReworkStatus.accepted => 'otw',
      WorkerReworkStatus.otw => 'start-work',
      WorkerReworkStatus.inProgress || WorkerReworkStatus.done => null,
    };
    if (action == null) return;
    final updated = await _controller.performWarrantyActionAsync(
      rework.id,
      action: action,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal memperbarui status tugas garansi.');
      return;
    }
    FloatingToast.show(
      context,
      message: 'Status ${rework.caseNumber} diperbarui.',
      type: ToastType.success,
    );
  }

  Future<void> _handleCompleteRework(WorkerWarrantyReworkModel rework) async {
    final payload = await CompleteWarrantyReworkSheet.show(
      context,
      caseNumber: rework.caseNumber,
      serviceTitle: rework.serviceTitle,
      customerName: rework.customerName,
      onUploadPhoto: _uploadWorkerPhoto,
    );
    if (payload == null || !mounted) return;
    final updated = await _controller.performWarrantyActionAsync(
      rework.id,
      action: 'complete',
      completionEvidence: payload.photo,
      notes: payload.note,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal menyelesaikan tugas garansi.');
      return;
    }
    FloatingToast.show(
      context,
      message: 'Laporan selesai garansi ${rework.caseNumber} terkirim.',
      type: ToastType.success,
    );
  }

  bool _matchesOrderQuery(ServiceOrderModel order, String query) {
    if (query.isEmpty) return true;
    return order.id.toLowerCase().contains(query) ||
        order.orderNumber.toLowerCase().contains(query) ||
        order.serviceTitle.toLowerCase().contains(query) ||
        (order.customerName?.toLowerCase().contains(query) ?? false) ||
        order.addressStreet.toLowerCase().contains(query) ||
        order.brand.toLowerCase().contains(query) ||
        order.cityLabel.toLowerCase().contains(query) ||
        order.providerName.toLowerCase().contains(query);
  }

  bool _matchesReworkQuery(WorkerWarrantyReworkModel rework, String query) {
    if (query.isEmpty) return true;
    return rework.sourceOrderId.toLowerCase().contains(query) ||
        rework.complaintText.toLowerCase().contains(query) ||
        rework.caseNumber.toLowerCase().contains(query) ||
        rework.orderNumber.toLowerCase().contains(query) ||
        rework.serviceTitle.toLowerCase().contains(query) ||
        rework.customerName.toLowerCase().contains(query) ||
        rework.cityLabel.toLowerCase().contains(query) ||
        rework.addressStreet.toLowerCase().contains(query);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final rawSearch = _searchController.text.trim();
        final query = rawSearch.toLowerCase();
        final reworks = _controller
            .reworksForTab(_selectedTab)
            .where((r) => _matchesReworkQuery(r, query))
            .toList(growable: false);
        final orders = _controller
            .jobsForTab(_selectedTab)
            .where((o) => _matchesOrderQuery(o, query))
            .toList(growable: false);

        return Column(
          children: [
            // Slim pinned bar: search pill + horizontal status tabs only
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.sm,
                AppSpacing.lg,
                AppSpacing.xs,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ServioTextField(
                    key: const Key('worker_jobs_search_field'),
                    controller: _searchController,
                    hint: 'Cari ID tugas, #order, pelanggan, alamat, atau unit...',
                    prefixIcon: PhosphorIconsRegular.magnifyingGlass,
                    suffix: rawSearch.isNotEmpty
                        ? IconButton(
                            key: const Key('worker_jobs_search_clear_btn'),
                            tooltip: 'Reset Pencarian',
                            constraints: const BoxConstraints(
                              minWidth: 48,
                              minHeight: 48,
                            ),
                            onPressed: () =>
                                setState(() => _searchController.clear()),
                            icon: Icon(
                              PhosphorIconsRegular.xCircle,
                              size: 18,
                              color: colors.textMuted,
                            ),
                          )
                        : null,
                    onChanged: (_) => setState(() {}),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final tab in WorkerJobTab.values) ...[
                          Builder(
                            builder: (context) {
                              final tabCount =
                                  _controller.jobsForTab(tab).length +
                                  _controller.reworksForTab(tab).length;
                              final isAlertTab =
                                  (tab == WorkerJobTab.incoming ||
                                      tab == WorkerJobTab.today) &&
                                  tabCount > 0;
                              return _JobStatusTabPill(
                                label: tab.labelId,
                                count: tabCount,
                                selected: _selectedTab == tab,
                                hasAlert: isAlertTab,
                                onTap: () => setState(() => _selectedTab = tab),
                              );
                            },
                          ),
                          const SizedBox(width: AppSpacing.xs),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                onRefresh: _syncJobs,
                color: colors.primaryInk,
                child: ListView(
                  cacheExtent: 450,
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(
                    AppSpacing.lg,
                    AppSpacing.xs,
                    AppSpacing.lg,
                    AppSpacing.xxl,
                  ),
                  children: [
                    // Scrollable summary header + metrics strip so more job cards sit above the fold
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Ringkasan Tugas',
                            style: textTheme.h3.copyWith(
                              color: colors.textPrimary,
                            ),
                          ),
                        ),
                        _HeaderActionPill(
                          key: const Key('worker_jobs_sync_button'),
                          icon: PhosphorIconsRegular.arrowsClockwise,
                          label: _isSyncing ? 'Menyinkron...' : 'Sinkron',
                          onTap: _isSyncing ? null : _syncJobs,
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    _WorkerMetricsStrip(controller: _controller),
                    const SizedBox(height: AppSpacing.md),
                    if (_controller.actionErrorMessage != null) ...[
                      Container(
                        key: const Key('worker_jobs_error_banner'),
                        margin: const EdgeInsets.only(bottom: AppSpacing.md),
                        padding: AppSpacing.cardPadding,
                        decoration: BoxDecoration(
                          color: colors.errorSubtle,
                          borderRadius: AppRadius.inputAll,
                        ),
                        child: Row(
                          children: [
                            Icon(
                              PhosphorIconsFill.warningCircle,
                              size: 18,
                              color: colors.errorInk,
                            ),
                            const SizedBox(width: AppSpacing.sm),
                            Expanded(
                              child: Text(
                                _controller.actionErrorMessage!,
                                style: textTheme.caption.copyWith(
                                  color: colors.errorInk,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Tutup',
                              constraints: const BoxConstraints(
                                minWidth: 48,
                                minHeight: 48,
                              ),
                              onPressed: _controller.clearActionError,
                              icon: Icon(
                                PhosphorIconsRegular.x,
                                size: 16,
                                color: colors.errorInk,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (reworks.isEmpty && orders.isEmpty)
                      EmptyStateView(
                        title: rawSearch.isNotEmpty
                            ? 'Tidak Ditemukan di ${_selectedTab.labelId}'
                            : 'Kosong di Tab ${_selectedTab.labelId}',
                        message: rawSearch.isNotEmpty
                            ? 'Tidak ada penugasan atau garansi yang cocok dengan "$rawSearch".'
                            : 'Belum ada tugas atau perbaikan garansi pada kategori ini.',
                        icon: rawSearch.isNotEmpty
                            ? PhosphorIconsRegular.magnifyingGlass
                            : PhosphorIconsRegular.wrench,
                        actionLabel:
                            rawSearch.isNotEmpty ? 'Reset Pencarian' : null,
                        onAction: rawSearch.isNotEmpty
                            ? () => setState(() => _searchController.clear())
                            : null,
                      )
                    else ...[
                      if (reworks.isNotEmpty) ...[
                        Text(
                          'Perbaikan Garansi (${reworks.length})',
                          style: textTheme.h3.copyWith(color: colors.warningInk),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        for (final rework in reworks) ...[
                          WorkerWarrantyReworkCard(
                            rework: rework,
                            onOpenDetail: () => _openJob(rework.id),
                            onAdvanceStatus: () =>
                                unawaited(_handleAdvanceRework(rework)),
                            onOpenCompleteModal: () =>
                                _handleCompleteRework(rework),
                          ),
                          const SizedBox(height: AppSpacing.sm),
                        ],
                      ],
                      for (final order in orders) ...[
                        WorkerServiceOrderCard(
                          order: order,
                          onOpenDetail: () => _openJob(order.id),
                          onAccept: () => unawaited(_handleAccept(order)),
                          onReject: () => _handleReject(order),
                          onStartTrip: () => unawaited(
                            _handleVisitAction(
                              order,
                              action: 'OTW',
                              targetTab: WorkerJobTab.ongoing,
                              successMessage:
                                  'Perjalanan ke lokasi dimulai untuk ${order.orderNumber}.',
                            ),
                          ),
                          onArrive: () => unawaited(
                            _handleVisitAction(
                              order,
                              action: 'ARRIVED',
                              successMessage: 'Tiba di lokasi tercatat.',
                            ),
                          ),
                          onStartDiagnosis: () => _openDiagnosisFlow(order),
                          onOpenInPersonConsent: () =>
                              _openInPersonConsentSheet(order),
                          onStartExecution: () => unawaited(
                            _handleVisitAction(
                              order,
                              action: 'START_EXECUTION',
                              successMessage:
                                  'Pengerjaan fisik dimulai untuk ${order.orderNumber}.',
                            ),
                          ),
                          onOpenFinishWork: () => _openFinishSheet(order),
                          onCloseVisit: () => unawaited(_handleCloseVisit(order)),
                          onChatCustomer: () =>
                              unawaited(_openOrderChat(order, isProvider: false)),
                          onChatProvider: () =>
                              unawaited(_openOrderChat(order, isProvider: true)),
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                    ],
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _HeaderActionPill extends StatelessWidget {
  const _HeaderActionPill({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final isDark = context.isDarkMode;

    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.pillAll,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.xs,
          ),
          decoration: BoxDecoration(
            color: colors.surfaceSoft,
            borderRadius: AppRadius.pillAll,
            border: isDark ? Border.all(color: colors.border) : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 15,
                color: colors.primaryInk,
              ),
              const SizedBox(width: AppSpacing.xs),
              Text(
                label,
                style: textTheme.caption.copyWith(
                  color: colors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _WorkerMetricsStrip extends StatelessWidget {
  const _WorkerMetricsStrip({required this.controller});

  final WorkerPortalController controller;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final incoming = controller.jobsForTab(WorkerJobTab.incoming).length +
        controller.reworksForTab(WorkerJobTab.incoming).length;
    final ready = controller.jobsForTab(WorkerJobTab.today).length +
        controller.jobsForTab(WorkerJobTab.scheduled).length +
        controller.reworksForTab(WorkerJobTab.today).length +
        controller.reworksForTab(WorkerJobTab.scheduled).length;
    final ongoing = controller.jobsForTab(WorkerJobTab.ongoing).length +
        controller.reworksForTab(WorkerJobTab.ongoing).length;
    final done = controller.jobsForTab(WorkerJobTab.completed).length +
        controller.reworksForTab(WorkerJobTab.completed).length;

    final metrics = [
      (
        'Tugas Masuk',
        incoming,
        PhosphorIconsFill.trayArrowDown,
        colors.warningSubtle,
        colors.warningInk,
      ),
      (
        'Siap Jadwal',
        ready,
        PhosphorIconsFill.calendarCheck,
        colors.skyLight,
        colors.primaryInk,
      ),
      (
        'Berlangsung',
        ongoing,
        PhosphorIconsFill.wrench,
        colors.infoSubtle,
        colors.infoInk,
      ),
      (
        'Tuntas',
        done,
        PhosphorIconsFill.checkCircle,
        colors.successSubtle,
        colors.successInk,
      ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final textScale = MediaQuery.textScalerOf(context).scale(1.0);
        final useTwoColumn = constraints.maxWidth < 360 || textScale > 1.15;

        Widget buildTile(
          (String, int, IconData, Color, Color) m, {
          required int maxLabelLines,
        }) {
          return GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.sm,
              vertical: AppSpacing.sm,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                ServioIconWell.tinted(
                  icon: m.$3,
                  tint: m.$4,
                  ink: m.$5,
                  size: 28,
                  iconSize: 14,
                  borderRadius: AppRadius.xsAll,
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  '${m.$2}',
                  style: AppTypography.tabularStyle(
                    textTheme.h3.copyWith(color: m.$5),
                  ),
                ),
                Text(
                  m.$1,
                  maxLines: maxLabelLines,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.microLabel.copyWith(color: colors.textMuted),
                ),
              ],
            ),
          );
        }

        if (useTwoColumn) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < metrics.length; i += 2) ...[
                if (i > 0) const SizedBox(height: AppSpacing.xs),
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: buildTile(metrics[i], maxLabelLines: 2),
                      ),
                      const SizedBox(width: AppSpacing.xs),
                      Expanded(
                        child: i + 1 < metrics.length
                            ? buildTile(metrics[i + 1], maxLabelLines: 2)
                            : const SizedBox.shrink(),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < metrics.length; i++) ...[
                Expanded(
                  child: buildTile(metrics[i], maxLabelLines: 2),
                ),
                if (i < metrics.length - 1) const SizedBox(width: AppSpacing.xs),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _JobStatusTabPill extends StatelessWidget {
  const _JobStatusTabPill({
    required this.label,
    required this.count,
    required this.selected,
    required this.hasAlert,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool selected;
  final bool hasAlert;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    final Color bgColor;
    final Color borderColor;
    final Color textColor;
    if (hasAlert) {
      if (selected) {
        bgColor = colors.warning;
        borderColor = colors.warning;
        textColor = colors.contrastOn(colors.warning);
      } else {
        bgColor = colors.warningSubtle;
        borderColor = colors.warning.withValues(alpha: 0.45);
        textColor = colors.warningInk;
      }
    } else {
      bgColor = selected ? colors.skyLight : colors.surfaceCard;
      borderColor = selected ? colors.primaryBright : colors.border;
      textColor = selected ? colors.primaryInk : colors.textSecondary;
    }

    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.pillAll,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.xs,
          ),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: bgColor,
            borderRadius: AppRadius.pillAll,
            border: Border.all(
              color: borderColor,
              width: hasAlert ? 1.4 : 1.0,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (hasAlert) ...[
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    color: selected ? textColor : colors.warning,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: AppSpacing.xs),
              ],
              Text(
                '$label ($count)',
                style: textTheme.caption.copyWith(
                  color: textColor,
                  fontWeight:
                      (selected || hasAlert) ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

