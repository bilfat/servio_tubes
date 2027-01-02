Map<String, dynamic> _asMap(Object? raw) {
  if (raw is Map<String, dynamic>) return raw;
  if (raw is Map) return Map<String, dynamic>.from(raw);
  return const <String, dynamic>{};
}

String? _asNullableString(Object? raw) {
  if (raw == null) return null;
  final str = raw.toString().trim();
  return str.isEmpty ? null : str;
}

int _asInt(Object? raw, [int fallback = 0]) {
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim()) ?? fallback;
  return fallback;
}

int? _asNullableInt(Object? raw) {
  if (raw == null) return null;
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  if (raw is String) return int.tryParse(raw.trim());
  return null;
}

double? _asNullableDouble(Object? raw) {
  if (raw == null) return null;
  if (raw is double) return raw;
  if (raw is num) return raw.toDouble();
  if (raw is String) return double.tryParse(raw.trim());
  return null;
}

DateTime? _asDateTime(Object? raw) {
  if (raw is DateTime) return raw;
  if (raw is String && raw.trim().isNotEmpty) {
    return DateTime.tryParse(raw.trim());
  }
  return null;
}

/// Worker readiness toggle state returned by `:8001/worker/availability`.
class WorkerAvailabilitySnapshot {
  const WorkerAvailabilitySnapshot({
    required this.isAvailable,
    required this.statusCode,
    this.updatedAt,
    this.organizationId,
    this.organizationName,
  });

  final bool isAvailable;
  final String statusCode;
  final DateTime? updatedAt;
  final String? organizationId;
  final String? organizationName;

  factory WorkerAvailabilitySnapshot.fromJson(Map<String, dynamic> json) {
    final rawStatus =
        _asNullableString(json['status'])?.toUpperCase() ?? 'AVAILABLE';
    final statusCode =
        rawStatus == 'UNAVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    return WorkerAvailabilitySnapshot(
      isAvailable: statusCode == 'AVAILABLE',
      statusCode: statusCode,
      updatedAt: _asDateTime(json['updated_at']),
      organizationId: _asNullableString(json['organization_id']),
      organizationName: _asNullableString(json['organization_name']),
    );
  }
}

/// Organization shift check-in schedule rule (`expected_time`, `grace_minutes`, `timezone`).
class WorkerCheckInRule {
  const WorkerCheckInRule({
    required this.expectedTime,
    required this.graceMinutes,
    required this.timezone,
    this.earliestTime,
    this.windowBeforeMinutes = 60,
  });

  final String expectedTime;
  final int graceMinutes;
  final String timezone;
  final String? earliestTime;
  final int windowBeforeMinutes;

  /// Parses `HH:mm` into `(hour, minute)` safely, falling back to `08:30`.
  ({int hour, int minute}) get _parsedExpected {
    final match = RegExp(r'^(\d{1,2}):(\d{2})$').firstMatch(expectedTime.trim());
    if (match == null) return (hour: 8, minute: 30);
    final h = int.tryParse(match.group(1)!) ?? 8;
    final m = int.tryParse(match.group(2)!) ?? 30;
    if (h < 0 || h > 23 || m < 0 || m > 59) return (hour: 8, minute: 30);
    return (hour: h, minute: m);
  }

  /// Earliest allowed check-in time (`HH:mm` in WIB), defaulting to H-1 hour.
  String get resolvedEarliestTime {
    final explicit = earliestTime?.trim();
    if (explicit != null && RegExp(r'^\d{1,2}:\d{2}$').hasMatch(explicit)) {
      return explicit.padLeft(5, '0');
    }
    final parsed = _parsedExpected;
    final total =
        ((parsed.hour * 60 + parsed.minute - windowBeforeMinutes) % 1440 +
            1440) %
        1440;
    final eh = (total ~/ 60).toString().padLeft(2, '0');
    final em = (total % 60).toString().padLeft(2, '0');
    return '$eh:$em';
  }

  /// Returns `expected_time` anchored on [now]'s WIB (`UTC+7`) calendar day.
  DateTime expectedDateTimeWib(DateTime now) {
    final nowWib = now.toUtc().add(const Duration(hours: 7));
    final parsed = _parsedExpected;
    return DateTime.utc(
      nowWib.year,
      nowWib.month,
      nowWib.day,
      parsed.hour,
      parsed.minute,
    );
  }

  /// Returns the earliest check-in moment (`expected_time - windowBeforeMinutes`) in WIB.
  DateTime earliestDateTimeWib(DateTime now) {
    return expectedDateTimeWib(
      now,
    ).subtract(Duration(minutes: windowBeforeMinutes));
  }

  /// Returns true when [now] is at or after the H-1 hour opening time in WIB.
  bool isWindowOpenAt(DateTime now) {
    final nowWib = now.toUtc().add(const Duration(hours: 7));
    final nowWibWall = DateTime.utc(
      nowWib.year,
      nowWib.month,
      nowWib.day,
      nowWib.hour,
      nowWib.minute,
      nowWib.second,
    );
    return !nowWibWall.isBefore(earliestDateTimeWib(now));
  }

  /// Remaining duration until check-in opens (`Duration.zero` if already open).
  Duration timeUntilOpenAt(DateTime now) {
    final nowWib = now.toUtc().add(const Duration(hours: 7));
    final nowWibWall = DateTime.utc(
      nowWib.year,
      nowWib.month,
      nowWib.day,
      nowWib.hour,
      nowWib.minute,
      nowWib.second,
    );
    final openAt = earliestDateTimeWib(now);
    if (!nowWibWall.isBefore(openAt)) return Duration.zero;
    return openAt.difference(nowWibWall);
  }

  factory WorkerCheckInRule.fromJson(Map<String, dynamic> json) {
    return WorkerCheckInRule(
      expectedTime: _asNullableString(json['expected_time']) ?? '08:30',
      graceMinutes: _asInt(json['grace_minutes'], 15),
      timezone: _asNullableString(json['timezone']) ?? 'Asia/Jakarta',
      earliestTime: _asNullableString(json['earliest_time']),
      windowBeforeMinutes: _asInt(json['window_before_minutes'], 60),
    );
  }
}

/// Server-computed check-in window snapshot from `GET /worker/check-ins`.
class WorkerCheckInWindow {
  const WorkerCheckInWindow({
    required this.earliestTime,
    required this.canCheckInNow,
    required this.secondsUntilOpen,
    required this.windowBeforeMinutes,
    this.earliestAt,
    this.expectedAt,
    this.deadlineAt,
  });

  final String earliestTime;
  final bool canCheckInNow;
  final int secondsUntilOpen;
  final int windowBeforeMinutes;
  final DateTime? earliestAt;
  final DateTime? expectedAt;
  final DateTime? deadlineAt;

  factory WorkerCheckInWindow.fromJson(Map<String, dynamic> json) {
    return WorkerCheckInWindow(
      earliestTime: _asNullableString(json['earliest_time']) ?? '07:30',
      canCheckInNow: json['can_check_in_now'] == true,
      secondsUntilOpen: _asInt(json['seconds_until_open']),
      windowBeforeMinutes: _asInt(json['window_before_minutes'], 60),
      earliestAt: _asDateTime(json['earliest_at']),
      expectedAt: _asDateTime(json['expected_at']),
      deadlineAt: _asDateTime(json['deadline_at']),
    );
  }
}

/// Monthly punctuality counters for Worker shift check-ins.
class WorkerCheckInSummary {
  const WorkerCheckInSummary({
    required this.totalDays,
    required this.onTimeCount,
    required this.lateCount,
    required this.punctualityRatePercent,
  });

  final int totalDays;
  final int onTimeCount;
  final int lateCount;
  final int punctualityRatePercent;

  factory WorkerCheckInSummary.fromJson(Map<String, dynamic> json) {
    return WorkerCheckInSummary(
      totalDays: _asInt(json['total_days']),
      onTimeCount: _asInt(json['on_time_count']),
      lateCount: _asInt(json['late_count']),
      punctualityRatePercent: _asInt(json['punctuality_rate_percent']),
    );
  }
}

/// Single daily attendance check-in record from `:8001/worker/check-in`.
class WorkerCheckInRecord {
  const WorkerCheckInRecord({
    required this.id,
    required this.organizationId,
    required this.membershipId,
    required this.workerUserId,
    required this.workDate,
    this.checkedInAt,
    required this.expectedTime,
    required this.graceMinutes,
    required this.status,
    required this.lateMinutes,
    required this.latitude,
    required this.longitude,
    this.accuracyMeters,
    this.locationLabel,
    this.notes,
  });

  final String id;
  final String organizationId;
  final String membershipId;
  final String workerUserId;
  final String workDate;
  final DateTime? checkedInAt;
  final String expectedTime;
  final int graceMinutes;
  final String status;
  final int lateMinutes;
  final double latitude;
  final double longitude;
  final int? accuracyMeters;
  final String? locationLabel;
  final String? notes;

  bool get isOnTime => status.toUpperCase() == 'ON_TIME';

  factory WorkerCheckInRecord.fromJson(Map<String, dynamic> json) {
    final rawStatus =
        _asNullableString(json['status'])?.toUpperCase() ?? 'ON_TIME';
    return WorkerCheckInRecord(
      id: _asNullableString(json['id']) ?? '',
      organizationId: _asNullableString(json['organization_id']) ?? '',
      membershipId: _asNullableString(json['membership_id']) ?? '',
      workerUserId: _asNullableString(json['worker_user_id']) ?? '',
      workDate: _asNullableString(json['work_date']) ?? '',
      checkedInAt: _asDateTime(json['checked_in_at']),
      expectedTime: _asNullableString(json['expected_time']) ?? '08:30',
      graceMinutes: _asInt(json['grace_minutes'], 15),
      status: rawStatus,
      lateMinutes: _asInt(json['late_minutes']),
      latitude: _asNullableDouble(json['latitude']) ?? 0.0,
      longitude: _asNullableDouble(json['longitude']) ?? 0.0,
      accuracyMeters: _asNullableInt(json['accuracy_m']),
      locationLabel: _asNullableString(json['location_label']),
      notes: _asNullableString(json['notes']),
    );
  }
}

/// Overview payload returned by `GET /worker/check-ins`.
class WorkerCheckInOverview {
  const WorkerCheckInOverview({
    this.todayCheckIn,
    required this.scheduleRule,
    this.checkInWindow,
    required this.summary,
    required this.items,
  });

  final WorkerCheckInRecord? todayCheckIn;
  final WorkerCheckInRule scheduleRule;
  final WorkerCheckInWindow? checkInWindow;
  final WorkerCheckInSummary summary;
  final List<WorkerCheckInRecord> items;

  factory WorkerCheckInOverview.fromJson(Map<String, dynamic> json) {
    final todayRaw = _asMap(json['today_checkin']);
    final windowRaw = _asMap(json['checkin_window']);
    final rawItems = json['items'];
    final items = rawItems is List
        ? rawItems
            .whereType<Map>()
            .map((e) => WorkerCheckInRecord.fromJson(Map<String, dynamic>.from(e)))
            .toList(growable: false)
        : const <WorkerCheckInRecord>[];

    return WorkerCheckInOverview(
      todayCheckIn:
          todayRaw.isNotEmpty ? WorkerCheckInRecord.fromJson(todayRaw) : null,
      scheduleRule: WorkerCheckInRule.fromJson(_asMap(json['schedule_rule'])),
      checkInWindow: windowRaw.isNotEmpty
          ? WorkerCheckInWindow.fromJson(windowRaw)
          : null,
      summary: WorkerCheckInSummary.fromJson(_asMap(json['summary'])),
      items: items,
    );
  }
}

/// Shared live tracking & delay snapshot from `GET /orders/{id}/tracking`.
class ServiceOrderTrackingSnapshot {
  const ServiceOrderTrackingSnapshot({
    required this.orderId,
    required this.orderNo,
    required this.status,
    this.workerLat,
    this.workerLng,
    this.workerLocationUpdatedAt,
    this.destinationLat,
    this.destinationLng,
    this.destinationAddress,
    this.etaMinutes,
    this.distanceKm,
    this.delayMinutes,
    this.delayReason,
    this.delayedAt,
  });

  final String orderId;
  final String orderNo;
  final String status;
  final double? workerLat;
  final double? workerLng;
  final DateTime? workerLocationUpdatedAt;
  final double? destinationLat;
  final double? destinationLng;
  final String? destinationAddress;
  final int? etaMinutes;
  final double? distanceKm;
  final int? delayMinutes;
  final String? delayReason;
  final DateTime? delayedAt;

  bool get hasWorkerLocation => workerLat != null && workerLng != null;
  bool get hasDestinationLocation =>
      destinationLat != null && destinationLng != null;

  factory ServiceOrderTrackingSnapshot.fromJson(Map<String, dynamic> json) {
    final workerLoc = _asMap(json['worker_location']);
    final destination = _asMap(json['destination']);
    final delay = _asMap(json['delay']);

    return ServiceOrderTrackingSnapshot(
      orderId: _asNullableString(json['order_id']) ?? '',
      orderNo: _asNullableString(json['order_no']) ?? '',
      status: _asNullableString(json['status']) ?? '',
      workerLat: _asNullableDouble(workerLoc['lat'] ?? workerLoc['latitude']),
      workerLng: _asNullableDouble(workerLoc['lng'] ?? workerLoc['longitude']),
      workerLocationUpdatedAt: _asDateTime(workerLoc['updated_at']),
      destinationLat:
          _asNullableDouble(destination['lat'] ?? destination['latitude']),
      destinationLng:
          _asNullableDouble(destination['lng'] ?? destination['longitude']),
      destinationAddress: _asNullableString(destination['address']),
      etaMinutes: _asNullableInt(json['eta_minutes']),
      distanceKm: _asNullableDouble(json['distance_km']),
      delayMinutes: _asNullableInt(delay['minutes'] ?? delay['delay_minutes']),
      delayReason: _asNullableString(delay['reason']),
      delayedAt: _asDateTime(delay['delayed_at']),
    );
  }
}

/// Media upload response from `POST /worker/media`.
class WorkerMediaUploadResult {
  const WorkerMediaUploadResult({
    required this.url,
    required this.path,
    this.purpose,
  });

  final String url;
  final String path;
  final String? purpose;

  factory WorkerMediaUploadResult.fromJson(Map<String, dynamic> json) {
    return WorkerMediaUploadResult(
      url: _asNullableString(json['url']) ?? '',
      path: _asNullableString(json['path']) ?? '',
      purpose: _asNullableString(json['purpose']),
    );
  }
}
