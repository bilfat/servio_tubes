import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/after_sales/controllers/after_sales_controller.dart';
import 'package:servio_mobile/features/after_sales/models/after_sales_models.dart';
import 'package:servio_mobile/features/after_sales/screens/warranty_detail_screen.dart';
import 'package:servio_mobile/features/after_sales/widgets/warranty_claim_sheet.dart';

void main() {
  group('Service Warranty Rework Schedule Flow (Mobile)', () {
    testWidgets(
      'WarrantyClaimSheet shows schedule picker for REWORK, hides for REFUND, and submits requestedSchedule',
      (tester) async {
        final warranty = WarrantyCardModel(
          id: 'w-srv-1',
          orderId: 'ord-srv-1',
          orderNumber: 'SO-20270102-TEST1',
          title: 'Servis AC Split 1 PK',
          partnerId: 'org-prov-1',
          partnerName: 'PT Servio Mandiri Teknik',
          category: AfterSalesCategory.service,
          validUntilLabel: 'Berlaku 30 Hari',
          remainingDays: 25,
          quantity: 1,
          termsSummary: 'Garansi Servis 30 Hari',
          isActive: true,
        );
        final controller = AfterSalesController(
          initialWarranties: <WarrantyCardModel>[warranty],
          initialCases: const <WarrantyClaimCaseModel>[],
        );
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: SingleChildScrollView(
                child: WarrantyClaimSheet(
                  controller: controller,
                  warranty: warranty,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Default solution for service is REWORK -> schedule picker visible
        expect(
          find.byKey(const Key('warranty_rework_schedule_section')),
          findsOneWidget,
        );

        // Switching to REFUND hides the rework schedule picker
        await tester.tap(find.text(ClaimSolutionType.refund.labelId));
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('warranty_rework_schedule_section')),
          findsNothing,
        );

        // Switching back to REWORK restores it and submits requestedSchedule
        await tester.tap(find.text(ClaimSolutionType.rework.labelId));
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('warranty_rework_schedule_section')),
          findsOneWidget,
        );

        await tester.enterText(
          find.byKey(const Key('warranty_claim_description_field')),
          'AC kembali tidak dingin setelah 2 hari perbaikan.',
        );
        await tester.ensureVisible(find.text('Kirim Pengajuan Klaim'));
        await tester.tap(find.text('Kirim Pengajuan Klaim'));
        await tester.pumpAndSettle();

        expect(controller.cases, hasLength(1));
        final created = controller.cases.first;
        expect(created.chosenSolution, ClaimSolutionType.rework);
        expect(created.requestedSchedule, isNotNull);
        expect(created.requestedSchedule, contains('WIB'));
        expect(created.scheduleStatus, 'PENDING_PROVIDER_REVIEW');
      },
    );

    testWidgets(
      'WarrantyDetailScreen shows multi-slot provider suggestions and accepts chosen slot',
      (tester) async {
        final claimCase = WarrantyClaimCaseModel(
          id: 'case-rwk-rev-1',
          caseNumber: 'CLM-20270102-REV1',
          warrantyId: 'w-srv-2',
          orderId: 'ord-srv-2',
          orderNumber: 'SO-20270102-TEST2',
          itemTitle: 'Servis AC Split 1 PK',
          partnerName: 'PT Servio Mandiri Teknik',
          category: AfterSalesCategory.service,
          status: AfterSalesMainStatus.awaitingCustomerConsent,
          chosenSolution: ClaimSolutionType.rework,
          selectedReason: 'Kendala yang sama kambuh kembali',
          description: 'AC bocor halus lagi di indoor.',
          claimedQuantity: 1,
          claimAmountIdr: 250000,
          requestedSchedule: 'Sabtu, 03 Jan 2027, 09:00 WIB',
          scheduleStatus: 'REVISION_REQUESTED',
          scheduleRevisionNote: 'Teknisi penuh pagi, silakan pilih slot lain.',
          suggestedSchedules: const <String>[
            'Minggu, 04 Jan 2027, 10:00 WIB',
            'Senin, 05 Jan 2027, 14:00 WIB',
          ],
        );

        final controller = AfterSalesController(
          initialWarranties: const <WarrantyCardModel>[],
          initialCases: <WarrantyClaimCaseModel>[claimCase],
        );
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: WarrantyDetailScreen(
              warrantyId: claimCase.id,
              controller: controller,
            ),
          ),
        );
        await tester.pumpAndSettle();

        await tester.scrollUntilVisible(
          find.byKey(const Key('warranty_schedule_negotiation_card')),
          250,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.pumpAndSettle();

        expect(
          find.byKey(const Key('warranty_schedule_negotiation_card')),
          findsOneWidget,
        );
        expect(find.text('Minggu, 04 Jan 2027, 10:00 WIB'), findsOneWidget);
        expect(find.text('Senin, 05 Jan 2027, 14:00 WIB'), findsOneWidget);

        // Tap slot #2 -> immediately confirmed & moves to inResolution
        await tester.scrollUntilVisible(
          find.text('Senin, 05 Jan 2027, 14:00 WIB'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(find.text('Senin, 05 Jan 2027, 14:00 WIB'));
        await tester.pumpAndSettle();

        final updated = controller.cases.first;
        expect(updated.scheduleStatus, 'SCHEDULE_CONFIRMED');
        expect(updated.agreedSchedule, 'Senin, 05 Jan 2027, 14:00 WIB');
        expect(updated.status, AfterSalesMainStatus.inResolution);
      },
    );
  });
}
