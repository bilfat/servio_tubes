import 'dart:async';
import 'dart:collection';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:servio_mobile/core/network/api_exception.dart';
import 'package:servio_mobile/features/after_sales/services/after_sales_api_service.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_transitions.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_order_transitions.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_operational_models.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_portal_enums.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_portal_models.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_review_models.dart';
import 'package:servio_mobile/features/worker_portal/services/worker_identity_api_service.dart';
import 'package:servio_mobile/features/worker_portal/services/worker_location_sync_helper.dart';

part 'worker_portal_remote_sync.dart';
part 'worker_portal_offline_actions.dart';

/// Central Worker Portal state manager (`WORK-01`–`WORK-05`).
class WorkerPortalController extends ChangeNotifier {
  WorkerPortalController({
    List<ServiceOrderModel>? initialOrders,
    List<WorkerWarrantyReworkModel>? initialReworks,
    OrderJasaApiService? orderJasaApi,
    WorkerIdentityApiService? workerIdentityApi,
    AfterSalesApiService? afterSalesApi,
    bool Function()? canUseRemote,
    WorkerLocationSyncHelper? locationHelper,
    String? Function()? organizationNameProvider,
  }) : _orderJasaApi = orderJasaApi,
       _workerIdentityApi = workerIdentityApi,
       _afterSalesApi = afterSalesApi,
       _canUseRemote = canUseRemote,
       _organizationNameProvider = organizationNameProvider,
       _ownsLocationHelper = locationHelper == null,
       _locationHelper =
           locationHelper ??
           WorkerLocationSyncHelper(
             workerIdentityApi: workerIdentityApi,
             orderJasaApi: orderJasaApi,
           ),
       _orders = List<ServiceOrderModel>.of(
         initialOrders ?? const <ServiceOrderModel>[],
       ),
       _reworks = List<WorkerWarrantyReworkModel>.of(
         initialReworks ?? const <WorkerWarrantyReworkModel>[],
       ),
       _gpsTelemetry = _idleGpsTelemetry(organizationNameProvider?.call());

  static WorkerGpsTelemetryState _idleGpsTelemetry(String? orgName) {
    final resolvedOrg = (orgName?.trim().isNotEmpty ?? false)
        ? orgName!.trim()
        : 'Mitra Penyedia Jasa';
    return WorkerGpsTelemetryState(
      isActive: false,
      coordinateLabel: 'Belum tersedia',
      accuracyMeters: 0,
      lastUpdatedLabel: 'Belum diperbarui',
      statusCode: 'TRACKING_OFF',
      sharedWithOrgName: resolvedOrg,
      lastAddress: 'Belum tersedia',
    );
  }

  final OrderJasaApiService? _orderJasaApi;
  final WorkerIdentityApiService? _workerIdentityApi;
  final AfterSalesApiService? _afterSalesApi;
  final bool Function()? _canUseRemote;
  final String? Function()? _organizationNameProvider;
  final bool _ownsLocationHelper;
  final WorkerLocationSyncHelper _locationHelper;

  bool _isOnline = true;
  bool _isAvailable = true;
  bool _isSyncing = false;
  bool _isSubmitting = false;
  bool _hasSyncedRemote = false;
  bool _disposed = false;
  int _resetEpoch = 0;
  String? _avatarLabel;
  String? _actionErrorMessage;
  WorkerLocationPermissionStatus? _lastCheckInGpsStatus;
  WorkerCheckInOverview? _checkInOverview;
  WorkerAvailabilitySnapshot? _availabilitySnapshot;
  List<ServiceOrderModel> _orders;
  List<WorkerWarrantyReworkModel> _reworks;
  WorkerReviewSummary _reviewSummary = const WorkerReviewSummary.empty();
  List<WorkerCustomerReviewItem> _workerReviews =
      const <WorkerCustomerReviewItem>[];
  bool _isLoadingReviews = false;
  String? _reviewsErrorMessage;
  final Set<String> _readyConfirmedJobIds = <String>{};
  final Map<String, List<WorkerLegacySopStep>> _legacySopStepsByJob =
      <String, List<WorkerLegacySopStep>>{};
  final Map<String, WorkerFieldIssueNote> _fieldIssuesByJob =
      <String, WorkerFieldIssueNote>{};
  final Map<String, WorkerLegacyDecisionSnapshot> _legacyDecisionsByJob =
      <String, WorkerLegacyDecisionSnapshot>{};
  DateTime _lastSyncedAt = DateTime.now();
  String _lastSyncLabel = 'Baru saja';
  WorkerOperationalAlertState _operationalAlert =
      const WorkerOperationalAlertState();
  WorkerGpsTelemetryState _gpsTelemetry;

  bool get _isRemoteEnabled =>
      (_canUseRemote?.call() == true) &&
      (_orderJasaApi != null || _workerIdentityApi != null);

  bool get isOnline => _isOnline;
  bool get isAvailable => _isAvailable;
  bool get isSyncing => _isSyncing;
  bool get isSubmitting => _isSubmitting;
  String? get actionErrorMessage => _actionErrorMessage;
  WorkerLocationPermissionStatus? get lastCheckInGpsStatus =>
      _lastCheckInGpsStatus;
  WorkerCheckInOverview? get checkInOverview => _checkInOverview;
  WorkerAvailabilitySnapshot? get availabilitySnapshot => _availabilitySnapshot;
  String? get providerOrganizationName {
    final fromSnap = _availabilitySnapshot?.organizationName?.trim();
    if (fromSnap != null && fromSnap.isNotEmpty) return fromSnap;
    final fromProvider = _organizationNameProvider?.call()?.trim();
    return (fromProvider != null && fromProvider.isNotEmpty)
        ? fromProvider
        : null;
  }

  String? get avatarLabel => _avatarLabel;
  DateTime get lastSyncedAt => _lastSyncedAt;
  String get lastSyncLabel => _lastSyncLabel;
  WorkerOperationalAlertState get operationalAlert => _operationalAlert;
  String? get lastCheckInLabel => _operationalAlert.lastCheckInLabel;
  bool get isCheckedIn => _operationalAlert.isCheckedIn;
  WorkerGpsTelemetryState get gpsTelemetry => _gpsTelemetry;
  List<ServiceOrderModel> get orders => UnmodifiableListView(_orders);
  List<WorkerWarrantyReworkModel> get reworks => UnmodifiableListView(_reworks);

  List<ServiceOrderModel> get ongoingOrders =>
      jobsForTab(WorkerJobTab.ongoing);
  List<ServiceOrderModel> get todayOrders => jobsForTab(WorkerJobTab.today);
  List<ServiceOrderModel> get futureOrders =>
      jobsForTab(WorkerJobTab.scheduled);

  int get completedMonthCount => jobsForTab(WorkerJobTab.completed).length;

  int get diagnosisOnlyCompletedCount => jobsForTab(WorkerJobTab.completed)
      .where(
        (o) =>
            o.diagnosis != null && o.proof == null && o.executionGrossTotal == 0,
      )
      .length;

  int get fullRepairCompletedCount =>
      math.max(0, completedMonthCount - diagnosisOnlyCompletedCount);

  int get pendingBadgeCount =>
      jobsForTab(WorkerJobTab.incoming).length +
      reworksForTab(WorkerJobTab.incoming).length;

  ServiceOrderModel? get heroActiveJob =>
      ongoingOrders.firstOrNull ??
      todayOrders.firstOrNull ??
      jobsForTab(WorkerJobTab.incoming).firstOrNull;

  String get workshopScheduleLabel {
    final rule = _checkInOverview?.scheduleRule;
    if (rule != null && rule.expectedTime.trim().isNotEmpty) {
      final status = _isAvailable ? 'Aktif' : 'Sedang Jeda Tugas';
      return 'Batas check-in ${rule.expectedTime} WIB (Buka ${rule.resolvedEarliestTime} WIB · $status)';
    }
    return _isAvailable ? 'Siap Bertugas' : 'Sedang Jeda Tugas';
  }

  /// Real aggregate star rating from `after-sales-service` (`GET /worker/reviews`).
  double? get workerRatingScore =>
      _reviewSummary.totalReviews > 0 ? _reviewSummary.averageRating : null;

  WorkerReviewSummary get workerReviewSummary => _reviewSummary;
  List<WorkerCustomerReviewItem> get workerReviews =>
      UnmodifiableListView(_workerReviews);
  int get workerTotalReviews => _reviewSummary.totalReviews;
  bool get isLoadingReviews => _isLoadingReviews;
  String? get reviewsErrorMessage => _reviewsErrorMessage;

  /// Returns the customer review written specifically for this worker on [orderId] (or [orderNumber]).
  WorkerCustomerReviewItem? reviewForOrder(
    String orderId, {
    String? orderNumber,
  }) {
    for (final r in _workerReviews) {
      if (r.sourceOrderId == orderId) return r;
      if (orderNumber != null &&
          orderNumber.isNotEmpty &&
          r.orderNo == orderNumber) {
        return r;
      }
    }
    return null;
  }

  /// Syncs ratings & reviews from `GET /after-sales/worker/reviews` and merges into orders.
  Future<void> syncWorkerReviewsRemote() async {
    final api = _afterSalesApi;
    if (!_isRemoteEnabled || api == null) return;
    final epoch = _resetEpoch;
    _isLoadingReviews = true;
    _reviewsErrorMessage = null;
    _safeNotify();
    try {
      final payload = await api.fetchWorkerReviews(perPage: 100);
      if (_disposed || epoch != _resetEpoch) return;
      _reviewSummary = payload.summary;
      _workerReviews = List<WorkerCustomerReviewItem>.of(payload.reviews);
      _reviewsErrorMessage = null;
      _applyReviewsToOrders();
    } catch (err) {
      if (_disposed || epoch != _resetEpoch) return;
      _reviewsErrorMessage = WorkerPortalRemoteSync.readableError(
        err,
        fallback: 'Gagal memuat rating dan ulasan teknisi.',
      );
    } finally {
      if (!_disposed && epoch == _resetEpoch) {
        _isLoadingReviews = false;
        _safeNotify();
      }
    }
  }

  void _applyReviewsToOrders() {
    if (_workerReviews.isEmpty || _orders.isEmpty) return;
    final nextOrders = <ServiceOrderModel>[];
    var changed = false;
    for (final o in _orders) {
      final rev = reviewForOrder(o.id, orderNumber: o.orderNumber);
      if (rev != null &&
          (o.customerWorkerRating != rev.rating ||
              o.customerWorkerReview != rev.text)) {
        nextOrders.add(
          o.copyWith(
            customerWorkerRating: rev.rating,
            customerWorkerReview: rev.text,
            customerReviewedAtLabel: rev.formattedDateLabel,
          ),
        );
        changed = true;
      } else {
        nextOrders.add(o);
      }
    }
    if (changed) {
      _orders = nextOrders;
    }
  }

  bool get isRemoteEnabled => _isRemoteEnabled;
  bool get hasSyncedRemote => _hasSyncedRemote;

  /// Loads a single worker task detail from `:8007` when opened directly by route.
  Future<ServiceOrderModel?> loadJobDetailRemote(String jobId) async {
    if (!_isRemoteEnabled || _orderJasaApi == null) return findJobById(jobId);
    final normalized = jobId.trim();
    if (normalized.isEmpty) return null;
    try {
      final detail = await _orderJasaApi.fetchWorkerTaskDetail(normalized);
      if (detail.id.isNotEmpty) {
        _upsertOrder(detail);
        _applyReviewsToOrders();
        _safeNotify();
        return findJobById(detail.id) ?? detail;
      }
    } catch (err) {
      _actionErrorMessage = WorkerPortalRemoteSync.readableError(
        err,
        fallback: 'Gagal memuat detail tugas teknisi.',
      );
      _safeNotify();
    }
    return findJobById(normalized);
  }

  void _safeNotify() {
    if (!_disposed) notifyListeners();
  }

  void clearActionError() {
    if (_actionErrorMessage == null) return;
    _actionErrorMessage = null;
    _safeNotify();
  }

  @override
  void dispose() {
    _disposed = true;
    unawaited(
      _ownsLocationHelper
          ? _locationHelper.dispose()
          : _locationHelper.stopTracking(),
    );
    super.dispose();
  }

  List<ServiceOrderModel> jobsForTab(WorkerJobTab tab) =>
      UnmodifiableListView(_orders.where((o) => _matchesTab(o, tab)));

  List<WorkerWarrantyReworkModel> reworksForTab(WorkerJobTab tab) {
    return UnmodifiableListView(
      _reworks.where((r) => switch (r.status) {
        WorkerReworkStatus.assigned => tab == WorkerJobTab.incoming,
        WorkerReworkStatus.accepted =>
          r.isScheduledToday
              ? tab == WorkerJobTab.today
              : tab == WorkerJobTab.scheduled,
        WorkerReworkStatus.otw ||
        WorkerReworkStatus.inProgress => tab == WorkerJobTab.ongoing,
        WorkerReworkStatus.done => tab == WorkerJobTab.completed,
      }),
    );
  }

  List<ServiceOrderModel> filteredSchedule(
    WorkerScheduleFilter filter, {
    String query = '',
  }) {
    final q = query.trim().toLowerCase();
    final scoped = _orders.where((o) => switch (filter) {
      WorkerScheduleFilter.all => true,
      WorkerScheduleFilter.ongoing => _matchesTab(o, WorkerJobTab.ongoing),
      WorkerScheduleFilter.today => _matchesTab(o, WorkerJobTab.today),
      WorkerScheduleFilter.future => _matchesTab(o, WorkerJobTab.scheduled),
      WorkerScheduleFilter.completed => _matchesTab(o, WorkerJobTab.completed),
    });
    if (q.isEmpty) return UnmodifiableListView(scoped.toList());
    return UnmodifiableListView(
      scoped
          .where(
            (o) =>
                o.id.toLowerCase().contains(q) ||
                o.orderNumber.toLowerCase().contains(q) ||
                o.serviceTitle.toLowerCase().contains(q) ||
                (o.customerName?.toLowerCase().contains(q) ?? false) ||
                o.cityLabel.toLowerCase().contains(q) ||
                o.addressStreet.toLowerCase().contains(q) ||
                o.brand.toLowerCase().contains(q),
          )
          .toList(),
    );
  }

  ServiceOrderModel? findJobById(String jobId) {
    final normalized = jobId.trim();
    for (final order in _orders) {
      if (_matchesJobIdentifier(order, normalized)) return order;
    }
    return null;
  }

  WorkerWarrantyReworkModel? findReworkById(String reworkId) {
    final normalized = reworkId.trim();
    for (final rework in _reworks) {
      if (rework.id == normalized ||
          rework.caseNumber == normalized ||
          rework.caseNumber.replaceFirst('#', '') == normalized) {
        return rework;
      }
    }
    return null;
  }

  static const String readinessPrefKey = 'servio_worker_readiness';

  Future<void> loadReadinessPreference() async {
    if (_isRemoteEnabled && _hasSyncedRemote) return;
    final epoch = _resetEpoch;
    final prefs = await SharedPreferences.getInstance();
    if (_disposed || epoch != _resetEpoch) return;
    if (_isRemoteEnabled && _hasSyncedRemote) return;
    final saved = prefs.getBool(readinessPrefKey);
    if (saved == null || saved == _isOnline) return;
    _isOnline = saved;
    _isAvailable = saved;
    _safeNotify();
  }

  void toggleReadiness() => _isRemoteEnabled
      ? unawaited(toggleAvailabilityAsync())
      : _setReadiness(!_isOnline);

  void toggleAvailability() => _isRemoteEnabled
      ? unawaited(toggleAvailabilityAsync())
      : _setReadiness(!_isAvailable);

  void _setReadiness(bool next) {
    _isOnline = next;
    _isAvailable = next;
    _safeNotify();
    SharedPreferences.getInstance().then(
      (prefs) => prefs.setBool(readinessPrefKey, next),
    );
  }

  /// Syncs remote tasks, warranty jobs, availability, check-ins & GPS telemetry.
  Future<void> syncRemote() async {
    if (!_isRemoteEnabled) {
      await refreshJobs();
      return;
    }
    final epoch = _resetEpoch;
    if (!_hasSyncedRemote) {
      _orders = <ServiceOrderModel>[];
      _reworks = <WorkerWarrantyReworkModel>[];
      _gpsTelemetry = _idleGpsTelemetry(providerOrganizationName);
      unawaited(_locationHelper.stopTracking());
    }
    _isSyncing = true;
    _actionErrorMessage = null;
    _safeNotify();

    try {
      final snapshot = await WorkerPortalRemoteSync.fetchSnapshot(
        orderJasaApi: _orderJasaApi,
        workerIdentityApi: _workerIdentityApi,
        sharedWithOrgName: providerOrganizationName ?? 'Mitra Penyedia Jasa',
      );
      if (_disposed || epoch != _resetEpoch) return;

      if (snapshot.orders != null) {
        _orders = List<ServiceOrderModel>.of(snapshot.orders!);
        _applyReviewsToOrders();
      }
      if (_afterSalesApi != null) {
        unawaited(syncWorkerReviewsRemote());
      }
      if (snapshot.reworks != null) {
        _reworks = List<WorkerWarrantyReworkModel>.of(snapshot.reworks!);
      }
      if (snapshot.availability != null) {
        _availabilitySnapshot = snapshot.availability;
        _isAvailable = snapshot.availability!.isAvailable;
        _isOnline = snapshot.availability!.isAvailable;
      }
      if (snapshot.checkInOverview != null) {
        _checkInOverview = snapshot.checkInOverview;
        final today = snapshot.checkInOverview!.todayCheckIn;
        _operationalAlert = today != null
            ? _operationalAlert.copyWith(
                lastCheckInLabel: WorkerPortalRemoteSync.formatCheckInLabel(
                  today,
                ),
              )
            : _operationalAlert.copyWith(clearCheckIn: true);
      }
      if (snapshot.gpsTelemetry != null) {
        _gpsTelemetry = snapshot.gpsTelemetry!;
      }

      _hasSyncedRemote = true;
      _actionErrorMessage = snapshot.errorMessage;
      _lastSyncedAt = DateTime.now();
      _lastSyncLabel =
          '${WorkerPortalRemoteSync.formatWibTime(_lastSyncedAt)} WIB';
      _syncPeriodicTrackingState();
    } finally {
      if (!_disposed && epoch == _resetEpoch) {
        _isSyncing = false;
        _safeNotify();
      }
    }
  }

  /// Toggles worker readiness via `PATCH /worker/availability` (reverting on error).
  Future<bool> toggleAvailabilityAsync() async {
    if (!_isRemoteEnabled || _workerIdentityApi == null) {
      _setReadiness(!_isAvailable);
      return true;
    }
    final epoch = _resetEpoch;
    final prev = _isAvailable;
    _isAvailable = !prev;
    _isOnline = !prev;
    _actionErrorMessage = null;
    _safeNotify();
    try {
      final snap = await _workerIdentityApi.updateAvailability(
        isAvailable: !prev,
      );
      if (_disposed || epoch != _resetEpoch) return false;
      _availabilitySnapshot = snap;
      _isAvailable = snap.isAvailable;
      _isOnline = snap.isAvailable;
      _safeNotify();
      return true;
    } catch (err) {
      if (_disposed || epoch != _resetEpoch) return false;
      _isAvailable = prev;
      _isOnline = prev;
      _actionErrorMessage = WorkerPortalRemoteSync.readableError(
        err,
        fallback: 'Gagal memperbarui status kesiapan.',
      );
      _safeNotify();
      return false;
    }
  }

  /// Submits daily GPS-backed check-in (`POST /worker/check-in`) or local fallback when offline.
  Future<({bool success, String message, WorkerCheckInRecord? record})>
  submitDailyCheckIn({String? locationLabel, String? notes}) async {
    if (!_isRemoteEnabled || _workerIdentityApi == null) {
      checkIn(locationLabel: locationLabel ?? 'Lokasi Shift');
      return (success: true, message: 'Check-in shift tercatat.', record: null);
    }
    final epoch = _resetEpoch;
    _lastCheckInGpsStatus = null;
    final res = await _runSubmitting(
      fallbackError: 'Gagal melakukan check-in shift.',
      action: (_) => WorkerPortalRemoteSync.submitRemoteCheckIn(
        locationHelper: _locationHelper,
        workerIdentityApi: _workerIdentityApi,
        previousOverview: _checkInOverview,
        sharedWithOrgName: providerOrganizationName ?? 'Mitra Penyedia Jasa',
        locationLabel: locationLabel,
        notes: notes,
      ),
    );
    if (_disposed || epoch != _resetEpoch) {
      return (success: false, message: 'Sesi telah direset.', record: null);
    }
    if (res == null) {
      return (
        success: false,
        message: _actionErrorMessage ?? 'Gagal melakukan check-in shift.',
        record: null,
      );
    }
    if (!res.success) {
      _lastCheckInGpsStatus = res.permissionStatus;
      _actionErrorMessage = res.message;
      _safeNotify();
      return (success: false, message: res.message, record: null);
    }
    _lastCheckInGpsStatus = null;
    _checkInOverview = res.overview;
    if (res.gpsTelemetry != null) {
      _gpsTelemetry = res.gpsTelemetry!;
    }
    if (res.checkInLabel != null) {
      _operationalAlert = _operationalAlert.copyWith(
        lastCheckInLabel: res.checkInLabel,
      );
    }
    _safeNotify();
    return (success: true, message: res.message, record: res.record);
  }

  /// Loads monthly check-in recap via `GET /worker/check-ins`.
  Future<void> loadCheckInRecap({int? month, int? year}) async {
    if (!_isRemoteEnabled || _workerIdentityApi == null) return;
    final epoch = _resetEpoch;
    _isSyncing = true;
    _actionErrorMessage = null;
    _safeNotify();
    try {
      final overview = await _workerIdentityApi.fetchCheckIns(
        month: month,
        year: year,
      );
      if (_disposed || epoch != _resetEpoch) return;
      _checkInOverview = overview;
      if (overview.todayCheckIn != null) {
        _operationalAlert = _operationalAlert.copyWith(
          lastCheckInLabel: WorkerPortalRemoteSync.formatCheckInLabel(
            overview.todayCheckIn!,
          ),
        );
      }
    } catch (err) {
      if (_disposed || epoch != _resetEpoch) return;
      _actionErrorMessage = WorkerPortalRemoteSync.readableError(
        err,
        fallback: 'Gagal memuat rekap absensi check-in.',
      );
    } finally {
      if (!_disposed && epoch == _resetEpoch) {
        _isSyncing = false;
        _safeNotify();
      }
    }
  }

  /// Toggles GPS tracking via `POST /worker/location` in live mode or locally offline.
  Future<bool> toggleGpsTrackingAsync() async {
    if (!_isRemoteEnabled || _workerIdentityApi == null) {
      _toggleLocalGps();
      return true;
    }
    final epoch = _resetEpoch;
    _actionErrorMessage = null;
    try {
      final res = await WorkerPortalRemoteSync.toggleRemoteGps(
        targetActive: !_gpsTelemetry.isActive,
        isOtwActive: _activeTrackingOrder() != null,
        locationHelper: _locationHelper,
        workerIdentityApi: _workerIdentityApi,
        sharedWithOrgName: providerOrganizationName ?? 'Mitra Penyedia Jasa',
      );
      if (_disposed || epoch != _resetEpoch) return false;
      if (res.telemetry == null) {
        _actionErrorMessage = res.errorMessage ?? 'Lokasi GPS tidak tersedia.';
        _safeNotify();
        return false;
      }
      _gpsTelemetry = res.telemetry!;
      if (_gpsTelemetry.isActive) _syncPeriodicTrackingState();
      _safeNotify();
      return true;
    } catch (err) {
      if (_disposed || epoch != _resetEpoch) return false;
      _actionErrorMessage = WorkerPortalRemoteSync.readableError(
        err,
        fallback: 'Gagal memperbarui status GPS.',
      );
      _safeNotify();
      return false;
    }
  }

  /// Uploads worker evidence photo via `:8007/worker/media` or returns [fileName] offline.
  Future<String?> uploadMedia({
    List<int>? fileBytes,
    String? filePath,
    required String fileName,
    String? purpose,
  }) async {
    if (!_isRemoteEnabled || _orderJasaApi == null) return fileName;
    return _runSubmitting(
      fallbackError: 'Gagal mengunggah foto bukti.',
      action: (_) => _orderJasaApi.uploadWorkerMedia(
        fileBytes: fileBytes,
        filePath: filePath,
        fileName: fileName,
        purpose: purpose,
      ),
    );
  }

  Future<void> refreshJobs() async {
    _orders = List<ServiceOrderModel>.of(_orders);
    _reworks = List<WorkerWarrantyReworkModel>.of(_reworks);
    _lastSyncedAt = DateTime.now();
    _lastSyncLabel =
        '${WorkerPortalRemoteSync.formatWibTime(_lastSyncedAt)} WIB';
    _safeNotify();
  }

  void checkIn({String locationLabel = 'Lokasi Shift'}) {
    _operationalAlert = _operationalAlert.copyWith(
      lastCheckInLabel:
          'Check-in ${WorkerPortalRemoteSync.formatWibTime(DateTime.now())} WIB · $locationLabel',
    );
    _safeNotify();
  }

  void toggleGpsTracking() => _isRemoteEnabled
      ? unawaited(toggleGpsTrackingAsync())
      : _toggleLocalGps();

  void _toggleLocalGps() {
    final next = !_gpsTelemetry.isActive;
    _gpsTelemetry = _gpsTelemetry.copyWith(
      isActive: next,
      lastUpdatedLabel: next ? 'Baru saja (Sinkron)' : 'Dihentikan manual',
      statusCode: next ? 'TRACKING_ACTIVE' : 'TRACKING_OFF',
    );
    _safeNotify();
  }

  void setGpsTrackingStatus(String statusCode) {
    final normalized = statusCode.trim().toUpperCase();
    _gpsTelemetry = _gpsTelemetry.copyWith(
      isActive: normalized == 'TRACKING_ACTIVE',
      lastUpdatedLabel: 'Baru saja',
      statusCode: normalized,
    );
    _safeNotify();
  }

  void updateAvatar(String label) {
    _avatarLabel = label;
    _safeNotify();
  }

  void removeAvatar() {
    _avatarLabel = null;
    _safeNotify();
  }

  void resetForLogout() {
    _resetEpoch++;
    unawaited(_locationHelper.stopTracking());
    _isOnline = true;
    _isAvailable = true;
    _isSyncing = false;
    _isSubmitting = false;
    _hasSyncedRemote = false;
    _avatarLabel = null;
    _actionErrorMessage = null;
    _lastCheckInGpsStatus = null;
    _checkInOverview = null;
    _availabilitySnapshot = null;
    _orders = <ServiceOrderModel>[];
    _reworks = <WorkerWarrantyReworkModel>[];
    _reviewSummary = const WorkerReviewSummary.empty();
    _workerReviews = const <WorkerCustomerReviewItem>[];
    _isLoadingReviews = false;
    _reviewsErrorMessage = null;
    _gpsTelemetry = _idleGpsTelemetry(_organizationNameProvider?.call());
    _readyConfirmedJobIds.clear();
    _legacySopStepsByJob.clear();
    _fieldIssuesByJob.clear();
    _legacyDecisionsByJob.clear();
    _lastSyncedAt = DateTime.now();
    _lastSyncLabel = 'Baru saja';
    _operationalAlert = const WorkerOperationalAlertState();
    _safeNotify();
  }

  Future<T?> _runSubmitting<T>({
    required String fallbackError,
    required Future<T> Function(bool Function() isStale) action,
  }) async {
    final epoch = _resetEpoch;
    bool isStale() => _disposed || epoch != _resetEpoch;

    _isSubmitting = true;
    _actionErrorMessage = null;
    _safeNotify();
    try {
      final result = await action(isStale);
      if (isStale()) return null;
      return result;
    } catch (err) {
      if (isStale()) return null;
      _actionErrorMessage = WorkerPortalRemoteSync.readableError(
        err,
        fallback: fallbackError,
      );
      return null;
    } finally {
      if (!isStale()) {
        _isSubmitting = false;
        _safeNotify();
      }
    }
  }

  Future<ServiceOrderModel?> _runOrderMutation(
    String jobId, {
    required String fallbackError,
    required Future<void> Function(
      String assignmentId,
      String orderId,
      bool Function() isStale,
    )
    action,
  }) {
    final assignmentId = _resolveAssignmentId(jobId);
    final orderId = _resolveOrderId(jobId);
    return _runSubmitting<ServiceOrderModel?>(
      fallbackError: fallbackError,
      action: (isStale) async {
        await action(assignmentId, orderId, isStale);
        if (isStale()) return null;
        final refreshed = await WorkerPortalRemoteSync.refreshOrderAfterMutation(
          orderJasaApi: _orderJasaApi!,
          assignmentId: assignmentId,
        );
        if (isStale()) return null;
        if (refreshed.fullList != null) {
          _orders = List<ServiceOrderModel>.of(refreshed.fullList!);
          return findJobById(orderId) ?? findJobById(assignmentId);
        }
        if (refreshed.order != null) {
          _upsertOrder(refreshed.order!);
          return refreshed.order!;
        }
        final found = findJobById(jobId);
        if (found == null) throw StateError('Order $jobId tidak ditemukan');
        return found;
      },
    );
  }

  void _upsertOrder(ServiceOrderModel order) {
    final idx = _orders.indexWhere(
      (o) =>
          o.id == order.id ||
          (order.assignmentId != null && o.assignmentId == order.assignmentId),
    );
    var nextOrder = order;
    if (idx >= 0) {
      final prev = _orders[idx];
      final isLiveActive =
          nextOrder.subStatus == ServiceOrderSubStatus.workerOtw ||
          nextOrder.subStatus == ServiceOrderSubStatus.workerArrived;
      if (isLiveActive &&
          nextOrder.trackingLat == 0.0 &&
          nextOrder.trackingLng == 0.0 &&
          (prev.trackingLat != 0.0 || prev.trackingLng != 0.0)) {
        nextOrder = nextOrder.copyWith(
          trackingLat: prev.trackingLat,
          trackingLng: prev.trackingLng,
          trackingDistanceKm: nextOrder.trackingDistanceKm > 0
              ? nextOrder.trackingDistanceKm
              : prev.trackingDistanceKm,
          trackingEtaMinutes: nextOrder.trackingEtaMinutes > 0
              ? nextOrder.trackingEtaMinutes
              : prev.trackingEtaMinutes,
        );
      }
      _orders[idx] = nextOrder;
    } else {
      _orders.insert(0, nextOrder);
    }
  }

  ServiceOrderModel? _activeTrackingOrder() {
    for (final o in _orders) {
      if (o.subStatus == ServiceOrderSubStatus.workerOtw ||
          o.subStatus == ServiceOrderSubStatus.workerArrived) {
        return o;
      }
    }
    return null;
  }

  void ensureActiveTrackingStarted() {
    _syncPeriodicTrackingState();
  }

  void _applyLiveSampleToActiveOrder(
    WorkerGpsSample sample, {
    double? distanceKm,
    int? etaMinutes,
  }) {
    final active = _activeTrackingOrder();
    if (active == null) return;
    final idx = _orders.indexWhere((o) => o.id == active.id);
    if (idx < 0) return;
    final curr = _orders[idx];
    _orders[idx] = curr.copyWith(
      trackingActive: true,
      trackingLat: sample.latitude,
      trackingLng: sample.longitude,
      trackingDistanceKm: distanceKm ?? curr.trackingDistanceKm,
      trackingEtaMinutes: etaMinutes ?? curr.trackingEtaMinutes,
      trackingLastUpdatedLabel: 'Baru saja',
      isTelemetryStale: false,
    );
    _safeNotify();
  }

  void _syncPeriodicTrackingState() {
    final active = _activeTrackingOrder();
    if (active != null &&
        (active.subStatus == ServiceOrderSubStatus.workerOtw ||
            _gpsTelemetry.isActive ||
            _isRemoteEnabled)) {
      if (!_locationHelper.isTrackingStreamActive) {
        _startPeriodicTrackingFor(active);
      }
    } else if (active == null) {
      unawaited(_locationHelper.stopTracking());
    }
  }

  void _startPeriodicTrackingFor(ServiceOrderModel active) {
    final epoch = _resetEpoch;
    _locationHelper.startPeriodicTracking(
      isOtwActiveProvider: () {
        final curr = _activeTrackingOrder();
        return curr?.subStatus == ServiceOrderSubStatus.workerOtw ||
            curr?.subStatus == ServiceOrderSubStatus.workerArrived;
      },
      activeTaskAssignmentIdProvider: () =>
          _activeTrackingOrder()?.assignmentId ?? _activeTrackingOrder()?.id,
      destinationLatProvider: () => _activeTrackingOrder()?.destinationLat,
      destinationLngProvider: () => _activeTrackingOrder()?.destinationLng,
      sharedWithOrgName: providerOrganizationName ?? 'Mitra Penyedia Jasa',
      onLocationSample: (sample, distanceKm, etaMinutes) {
        if (_disposed || epoch != _resetEpoch) return;
        _applyLiveSampleToActiveOrder(
          sample,
          distanceKm: distanceKm,
          etaMinutes: etaMinutes,
        );
      },
      onTelemetryUpdated: (state) {
        if (_disposed || epoch != _resetEpoch) return;
        _gpsTelemetry = state;
        _safeNotify();
      },
    );
  }

  String _resolveAssignmentId(String jobId) {
    final order = findJobById(jobId);
    final asg = order?.assignmentId?.trim();
    return (asg != null && asg.isNotEmpty) ? asg : (order?.id ?? jobId.trim());
  }

  String _resolveOrderId(String jobId) => findJobById(jobId)?.id ?? jobId.trim();

  bool _matchesTab(ServiceOrderModel order, WorkerJobTab tab) =>
      WorkerOrderTransitions.resolveJobTab(order) == tab;

  bool _matchesJobIdentifier(ServiceOrderModel o, String normalized) =>
      o.id == normalized ||
      o.orderNumber == normalized ||
      o.orderNumber.replaceFirst('#', '') == normalized ||
      (o.assignmentId != null && o.assignmentId == normalized);

  ServiceOrderModel? _mutateOrder(
    String jobId,
    ServiceOrderModel? Function(ServiceOrderModel current) transform,
  ) {
    final normalized = jobId.trim();
    final idx = _orders.indexWhere((o) => _matchesJobIdentifier(o, normalized));
    if (idx < 0) return null;
    final updated = transform(_orders[idx]);
    if (updated == null) return null;
    _orders[idx] = updated;
    _safeNotify();
    return updated;
  }
}
