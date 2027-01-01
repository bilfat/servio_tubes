import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_portal_remote_sync.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_operational_models.dart';

void main() {
  group('WorkerPortalRemoteSync.formatLateDuration', () {
    test('formats minutes below 60 in minutes only', () {
      expect(WorkerPortalRemoteSync.formatLateDuration(0), '0 menit');
      expect(WorkerPortalRemoteSync.formatLateDuration(12), '12 menit');
      expect(WorkerPortalRemoteSync.formatLateDuration(59), '59 menit');
    });

    test('formats exact hours without trailing 0 menit', () {
      expect(WorkerPortalRemoteSync.formatLateDuration(60), '1 jam');
      expect(WorkerPortalRemoteSync.formatLateDuration(120), '2 jam');
    });

    test('formats hours and remaining minutes clearly (e.g. 906 menit)', () {
      expect(WorkerPortalRemoteSync.formatLateDuration(906), '15 jam 6 menit');
      expect(WorkerPortalRemoteSync.formatLateDuration(75), '1 jam 15 menit');
    });

    test('formatCheckInLabel uses formatted hours and minutes', () {
      final record = WorkerCheckInRecord(
        id: 'ci-1',
        organizationId: 'org-1',
        membershipId: 'mem-1',
        workerUserId: 'usr-1',
        workDate: '2027-01-01',
        checkedInAt: DateTime.utc(2027, 1, 1, 16, 36), // 23:36 WIB
        expectedTime: '08:30',
        graceMinutes: 0,
        status: 'LATE',
        lateMinutes: 906,
        latitude: -6.97807,
        longitude: 107.63241,
      );
      expect(
        WorkerPortalRemoteSync.formatCheckInLabel(record),
        'Check-in 23:36 WIB · Terlambat 15 jam 6 menit',
      );
    });
  });
}
