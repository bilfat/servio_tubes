import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/core/router/route_guards.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_sop_guide_content.dart';
import '../../fixtures/mock_worker_portal.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_portal_enums.dart';

void main() {
  test('Worker routes build sub-paths, control bottom bar visibility, and enforce role guards', () {
    expect(RouteNames.workerNotifications, '/worker/notifications');
    expect(RouteNames.workerJobDetail('ord-w04'), '/worker/jobs/ord-w04');

    expect(RouteNames.showsBottomBar(RouteNames.customerHome), isTrue);
    expect(RouteNames.showsBottomBar(RouteNames.workerDashboard), isFalse);
    expect(RouteNames.showsBottomBar(RouteNames.workerJobs), isFalse);
    expect(RouteNames.showsBottomBar(RouteNames.workerChat), isFalse);
    expect(RouteNames.showsBottomBar(RouteNames.workerProfile), isFalse);

    expect(RouteNames.showsBottomBar(RouteNames.workerGuide), isFalse);
    expect(RouteNames.showsBottomBar(RouteNames.workerNotifications), isFalse);
    expect(RouteNames.showsBottomBar(RouteNames.workerJobDetail('ord-w04')), isFalse);

    for (final protected in [
      RouteNames.workerNotifications,
      RouteNames.workerGuide,
      RouteNames.workerJobDetail('ord-w04'),
    ]) {
      expect(
        RouteGuards.resolveRedirect(
          targetRoute: protected,
          role: ServioRole.guest,
        ),
        RouteNames.login,
      );
      expect(
        RouteGuards.resolveRedirect(
          targetRoute: protected,
          role: ServioRole.customer,
        ),
        RouteNames.customerHome,
      );
      expect(
        RouteGuards.resolveRedirect(
          targetRoute: protected,
          role: ServioRole.worker,
        ),
        isNull,
      );
    }
  });

  test('MockWorkerPortal fixture and WorkerSopGuideContent provide complete Worker Phase 6 data', () {
    final orders = MockWorkerPortal.createInitialWorkerOrders();
    final reworks = MockWorkerPortal.createInitialReworkJobs();
    final notifs = MockWorkerPortal.createInitialNotifications();
    final conversations = MockWorkerPortal.createWorkerChatConversations();
    final steps = WorkerSopGuideContent.sopSteps;

    expect(orders.length, greaterThanOrEqualTo(10));
    expect(reworks.length, greaterThanOrEqualTo(2));
    expect(reworks.first.status, WorkerReworkStatus.assigned);
    expect(notifs.length, greaterThanOrEqualTo(4));
    expect(conversations.length, greaterThanOrEqualTo(3));
    expect(steps.length, 8);
    expect(WorkerSopGuideContent.operationalFieldRules.length, 2);
    expect(WorkerSopGuideContent.workerRights.length, 10);
    expect(WorkerSopGuideContent.workerProhibitions.length, 10);
    expect(WorkerSopGuideContent.postServiceCards.length, 4);
  });
}

