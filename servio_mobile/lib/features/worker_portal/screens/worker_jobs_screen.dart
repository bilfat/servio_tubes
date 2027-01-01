import 'dart:async';

import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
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
import '../widgets/worker_jobs_sections.dart';
import '../widgets/worker_service_order_card.dart';
import '../widgets/worker_warranty_rework_card.dart';
import '../widgets/worker_status_label.dart';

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

class _WorkerJobsScreenState extends State<WorkerJobsScreen>
    with WidgetsBindingObserver, ForegroundAutoRefreshMixin<WorkerJobsScreen> {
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
  Duration get autoRefreshInterval => const Duration(seconds: 10);

  @override
  bool get shouldAutoRefresh => !_controller.isSubmitting;

  @override
  Future<void> onAutoRefresh() => _controller.syncRemote();

  @override
  void initState() {
    super.initState();
    _selectedTab = widget.initialTab;
    startForegroundAutoRefresh();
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
    stopForegroundAutoRefresh();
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
        message: err ?? 'Data tugas dan garansi sudah diperbarui.',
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
            ? 'Akun bengkel belum tersedia untuk chat.'
            : 'Akun pelanggan belum tersedia untuk chat.',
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
      partnerRole: isProvider
          ? ChatPartnerRole.provider
          : ChatPartnerRole.customer,
      organizationId: isProvider ? order.providerId : null,
      context: ChatContextPayload(
        type: ChatContextType.orderJasa,
        targetId: order.id,
        title: 'Order Jasa ${order.orderNumber}',
        subtitle: isProvider
            ? order.serviceTitle
            : '$resolvedCustomerName · ${order.serviceTitle}',
        targetRoute: RouteNames.workerJobDetail(order.id),
        statusLabel: order.subStatus.workerLabelId,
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
    final rawResult = await RejectAssignmentSheet.show(
      context,
      orderNumber: order.orderNumber,
      serviceTitle: order.serviceTitle,
      responseDeadlineLabel: order.responseDeadlineLabel,
      assignedAtLabel: order.assignedAtLabel,
    );
    if (rawResult == null || !mounted) return;
    final parts = rawResult.split('||');
    final reason = parts.first.trim();
    final notes = parts.length > 1 ? parts.sublist(1).join('||').trim() : null;
    final rejected = await _controller.respondAssignmentAsync(
      order.id,
      decision: 'REJECT',
      reason: reason,
      notes: (notes != null && notes.isNotEmpty) ? notes : null,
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
      _showControllerError('Gagal memperbarui status tugas.');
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
        _showControllerError('Gagal memulai pemeriksaan.');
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
      _showControllerError('Gagal mengirim hasil pemeriksaan.');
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
    }
    FloatingToast.show(
      context,
      message: payload.inPersonApproved
          ? 'Hasil pemeriksaan & persetujuan tercatat. Pengerjaan dimulai!'
          : 'Hasil pemeriksaan & harga dikirim ke HP pelanggan.',
      type: ToastType.success,
    );
  }

  Future<void> _openInPersonConsentSheet(ServiceOrderModel order) async {
    final result = await WorkerInPersonConsentSheet.show(context, order: order);
    if (result == null || !mounted) return;
    var updated = await _controller.recordInPersonConsentAsync(
      order.id,
      decision: result.decision,
      notes: result.notes,
    );
    if (!mounted) return;
    if (updated == null) {
      _showControllerError('Gagal mencatat respons pelanggan di lokasi.');
      return;
    }
    if (result.decision == 'REJECTED') {
      FloatingToast.show(
        context,
        message: 'Penolakan biaya pelanggan di lokasi tercatat.',
        type: ToastType.warning,
      );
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
      message: 'Persetujuan tercatat. Pengerjaan dimulai!',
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
      afterPhotos: payload.afterPhotos,
      workSummary: payload.workSummary,
      notes: payload.notes,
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
    if (_controller
        .jobsForTab(WorkerJobTab.completed)
        .any((o) => o.id == order.id)) {
      setState(() => _selectedTab = WorkerJobTab.completed);
    }
    FloatingToast.show(
      context,
      message: 'Foto sebelum dan sesudah tersimpan.',
      type: ToastType.success,
    );
  }

  Future<void> _handleCloseVisit(ServiceOrderModel order) async {
    final closed = await _controller.closeVisitAsync(order.id);
    if (!mounted) return;
    if (closed == null) {
      _showControllerError('Gagal menyelesaikan tugas.');
      return;
    }
    FloatingToast.show(
      context,
      message:
          'Tugas ${order.orderNumber} selesai. Menunggu konfirmasi pelanggan.',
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
                    hint:
                        'Cari ID tugas, #order, pelanggan, alamat, atau unit...',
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
                              return WorkerJobStatusTabPill(
                                label: tab.labelId,
                                count: tabCount,
                                selected: _selectedTab == tab,
                                hasAlert: isAlertTab,
                                onTap: () {
                                  setState(() => _selectedTab = tab);
                                  if (tab == WorkerJobTab.completed) {
                                    unawaited(
                                      _controller.syncWorkerReviewsRemote(),
                                    );
                                  }
                                },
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
                        WorkerJobsSyncPill(
                          key: const Key('worker_jobs_sync_button'),
                          icon: PhosphorIconsRegular.arrowsClockwise,
                          label: _isSyncing ? 'Menyinkron...' : 'Sinkron',
                          onTap: _isSyncing ? null : _syncJobs,
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    WorkerJobsMetricsStrip(controller: _controller),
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
                            ? 'Tugas tidak ditemukan'
                            : 'Belum ada tugas',
                        message: rawSearch.isNotEmpty
                            ? 'Tidak ada tugas yang cocok dengan "$rawSearch".'
                            : 'Belum ada tugas atau perbaikan garansi pada kategori ini.',
                        icon: rawSearch.isNotEmpty
                            ? PhosphorIconsRegular.magnifyingGlass
                            : PhosphorIconsRegular.wrench,
                        actionLabel: rawSearch.isNotEmpty
                            ? 'Reset Pencarian'
                            : null,
                        onAction: rawSearch.isNotEmpty
                            ? () => setState(() => _searchController.clear())
                            : null,
                      )
                    else ...[
                      if (reworks.isNotEmpty) ...[
                        Text(
                          'Perbaikan Garansi (${reworks.length})',
                          style: textTheme.h3.copyWith(
                            color: colors.warningInk,
                          ),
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
                          workerReview: _controller.reviewForOrder(
                            order.id,
                            orderNumber: order.orderNumber,
                          ),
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
                                  'Pengerjaan dimulai untuk ${order.orderNumber}.',
                            ),
                          ),
                          onOpenFinishWork: () => _openFinishSheet(order),
                          onCloseVisit: () =>
                              unawaited(_handleCloseVisit(order)),
                          onChatCustomer: () => unawaited(
                            _openOrderChat(order, isProvider: false),
                          ),
                          onChatProvider: () => unawaited(
                            _openOrderChat(order, isProvider: true),
                          ),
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
