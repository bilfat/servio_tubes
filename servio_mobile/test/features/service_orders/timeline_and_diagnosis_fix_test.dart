import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/widgets/service_stage_banner.dart';
import 'package:servio_mobile/features/service_orders/widgets/service_timeline_card.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_diagnosis_sheet.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../fixtures/test_seeded_controllers.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  group('Timeline ordering & step naming fixes (Customer & Worker)', () {
    test('places Persetujuan Biaya -> Siap Dikerjakan -> Pengerjaan -> Uji Selesai -> Pembayaran -> Tutup Kunjungan in canonical order', () {
      expect(ServiceOrderSubStatus.diagnosing.stageNumber, 6);
      expect(ServiceOrderSubStatus.waitingCustomerConsent.stageNumber, 7);
      expect(ServiceOrderSubStatus.inPersonConsentRecorded.stageNumber, 7);
      expect(ServiceOrderSubStatus.priceApproved.stageNumber, 8);
      expect(ServiceOrderSubStatus.executing.stageNumber, 9);
      expect(ServiceOrderSubStatus.workFinished.stageNumber, 10);
      expect(ServiceOrderSubStatus.executionPending.stageNumber, 11);
      expect(ServiceOrderSubStatus.paymentOverdue.stageNumber, 11);
      expect(ServiceOrderSubStatus.waitingWorkerCloseVisit.stageNumber, 12);
      expect(ServiceOrderSubStatus.visitClosed.stageNumber, 12);
      expect(ServiceOrderSubStatus.awaitingCustomerConfirmation.stageNumber, 13);
      expect(ServiceOrderSubStatus.completedNormal.stageNumber, 14);

      expect(ServiceOrderStage.allStages[6].title, 'Persetujuan Biaya');
      expect(ServiceOrderStage.allStages[7].title, 'Siap Dikerjakan');
      expect(ServiceOrderStage.allStages[8].title, 'Pengerjaan Perbaikan');
      expect(ServiceOrderStage.allStages[9].title, 'Pekerjaan & Uji Selesai');
      expect(ServiceOrderStage.allStages[10].title, 'Pembayaran Pekerjaan');
      expect(ServiceOrderStage.allStages[11].title, 'Penutupan Kunjungan');
    });

    testWidgets('ServiceTimelineCard shows Persetujuan Biaya and Pembayaran Pekerjaan in correct sequence', (
      tester,
    ) async {
      final controller = createSeededServiceOrderController();
      addTearDown(controller.dispose);
      final base = controller.findOrderById('ord-108')!;

      Future<void> pumpForStatus({
        required ServiceOrderMainStatus mainStatus,
        required ServiceOrderSubStatus subStatus,
        bool isExecutionPaid = false,
      }) async {
        final order = base.copyWith(
          mainStatus: mainStatus,
          subStatus: subStatus,
          isExecutionPaid: isExecutionPaid,
        );
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Scaffold(
              body: SingleChildScrollView(
                child: Column(
                  children: [
                    ServiceStageBanner(order: order, isWorkerMode: true),
                    ServiceTimelineCard(order: order),
                  ],
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
      }

      // 1. Price approved: Persetujuan Biaya active, Pembayaran Pekerjaan still waiting.
      await pumpForStatus(
        mainStatus: ServiceOrderMainStatus.inProgress,
        subStatus: ServiceOrderSubStatus.priceApproved,
      );
      expect(find.text('Persetujuan & Pembayaran'), findsNothing);
      expect(find.text('Persetujuan Biaya'), findsWidgets);
      expect(find.text('Pengerjaan Perbaikan'), findsWidgets);
      expect(find.text('Bukti & Uji Hasil'), findsOneWidget);
      expect(find.text('Pembayaran Pekerjaan'), findsWidgets);
      expect(find.text('Selesai & Garansi'), findsOneWidget);

      final yApproval = tester.getTopLeft(find.text('Persetujuan Biaya').last).dy;
      final yExec = tester.getTopLeft(find.text('Pengerjaan Perbaikan').last).dy;
      final yProof = tester.getTopLeft(find.text('Bukti & Uji Hasil')).dy;
      final yPay = tester.getTopLeft(find.text('Pembayaran Pekerjaan').last).dy;
      final yDone = tester.getTopLeft(find.text('Selesai & Garansi')).dy;
      expect(yApproval, lessThan(yExec));
      expect(yExec, lessThan(yProof));
      expect(yProof, lessThan(yPay));
      expect(yPay, lessThan(yDone));

      // 2. Worker finished with unpaid execution: advances straight to Pembayaran Pekerjaan (Tahap 11).
      await pumpForStatus(
        mainStatus: ServiceOrderMainStatus.inProgress,
        subStatus: ServiceOrderSubStatus.workFinished,
        isExecutionPaid: false,
      );
      expect(find.text('Tahap 11 dari 14'), findsOneWidget);
      final payRow = find.ancestor(
        of: find.text('Pembayaran Pekerjaan').last,
        matching: find.byType(Row),
      ).first;
      expect(
        find.descendant(of: payRow, matching: find.text('Berlangsung')),
        findsOneWidget,
      );
      final proofRow = find.ancestor(
        of: find.text('Bukti & Uji Hasil'),
        matching: find.byType(Row),
      ).first;
      expect(
        find.descendant(of: proofRow, matching: find.text('Selesai')),
        findsOneWidget,
      );

      // 3. Completed: Pembayaran Pekerjaan & Selesai & Garansi both Selesai.
      await pumpForStatus(
        mainStatus: ServiceOrderMainStatus.completed,
        subStatus: ServiceOrderSubStatus.completedNormal,
        isExecutionPaid: true,
      );
      final doneRow = find.ancestor(
        of: find.text('Selesai & Garansi'),
        matching: find.byType(Row),
      ).first;
      expect(
        find.descendant(of: doneRow, matching: find.text('Selesai')),
        findsOneWidget,
      );
    });
  });

  group('WorkerDiagnosisSheet Biaya Perbaikan Jasa without Qty', () {
    testWidgets('uses Biaya Perbaikan Jasa label, removes work Qty field, and saves qty=1 cleanly', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      final controller = createSeededWorkerPortalController();
      addTearDown(controller.dispose);
      final order = controller.findJobById('ord-w05')!;
      WorkerDiagnosisPayload? captured;

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Builder(
            builder: (context) => Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  captured = await WorkerDiagnosisSheet.show(
                    context,
                    order: order,
                  );
                },
                child: const Text('Open Diag'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('Open Diag'));
      await tester.pumpAndSettle();

      expect(find.text('Biaya Perbaikan Jasa'), findsOneWidget);
      expect(find.text('Rincian Item Jasa'), findsNothing);
      expect(find.byKey(const Key('diag_work_qty_field')), findsNothing);
      expect(find.byKey(const Key('diag_part_qty_field')), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('worker_diagnosis_findings_field')),
        'Selang pembuangan retak',
      );
      await tester.enterText(
        find.byKey(const Key('diag_recommended_actions_field')),
        'Perbaikan selang pembuangan',
      );

      final workTitle = find.byKey(const Key('diag_work_title_field'));
      await tester.ensureVisible(workTitle);
      await tester.pumpAndSettle();
      await tester.enterText(workTitle, 'Perbaikan selang');
      await tester.enterText(
        find.byKey(const Key('diag_work_price_field')),
        '75000',
      );
      await tester.tap(find.byKey(const Key('diag_add_work_button')));
      await tester.pumpAndSettle();

      expect(find.text('Perbaikan selang'), findsOneWidget);
      expect(find.text('Perbaikan selang (1x)'), findsNothing);
      expect(find.text('Rp 75.000'), findsWidgets);

      final sheetScroll = find
          .ancestor(
            of: find.byKey(const Key('diag_part_spec_field')),
            matching: find.byType(Scrollable),
          )
          .first;
      final submitBtn = find.text('Kirim Estimasi ke Pelanggan');
      await tester.drag(sheetScroll, const Offset(0, -500));
      await tester.pumpAndSettle();
      await tester.ensureVisible(submitBtn);
      await tester.pumpAndSettle();
      await tester.tap(submitBtn);
      await tester.pumpAndSettle();

      expect(captured, isNotNull);
      expect(captured!.workItems.length, 1);
      expect(captured!.workItems.first.title, 'Perbaikan selang');
      expect(captured!.workItems.first.quantity, 1);
      expect(captured!.workItems.first.price, 75000);
    });
  });
}
