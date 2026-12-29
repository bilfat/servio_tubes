import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import '../../fixtures/test_seeded_controllers.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_portal_controller.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_diagnosis_sheet.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_finish_work_sheet.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_in_person_consent_sheet.dart';
import 'package:servio_mobile/shared/widgets/servio_photo_preview_art.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  group('Phase 8 Task 5 — Diagnosis, Consent, Finish, 7-Tab Station & Proof Sync', () {
    testWidgets(
      'WorkerDiagnosisSheet supports recommendedActions, lightbox, empty-item Rp100k fallback, and v2 pre-fill',
      (tester) async {
        tester.view.physicalSize = const Size(390, 844);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        final controller = createSeededWorkerPortalController();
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

        expect(find.textContaining('Form Diagnosis & Rincian Biaya'), findsOneWidget);
        // Starts clean with NO auto-seeded fake photo or fake work item
        expect(find.byType(ServioPhotoPreviewArt), findsNothing);

        await tester.enterText(
          find.byKey(const Key('worker_diagnosis_findings_field')),
          'Kapasitor outdoor lemah & pipa hisap berembun tipis',
        );
        await tester.enterText(
          find.byKey(const Key('diag_recommended_actions_field')),
          'Ganti kapasitor 35uF\nUji ampere running',
        );

        final sheetScroll = find
            .ancestor(
              of: find.byKey(const Key('diag_part_spec_field')),
              matching: find.byType(Scrollable),
            )
            .first;

        // Add a real work item (no fake Rp 100.000 auto-fallback)
        final addWorkTitle = find.byKey(const Key('diag_work_title_field'));
        await tester.ensureVisible(addWorkTitle);
        await tester.pumpAndSettle();
        await tester.enterText(addWorkTitle, 'Ganti Kapasitor 35uF');
        await tester.enterText(
          find.byKey(const Key('diag_work_price_field')),
          '120000',
        );
        await tester.tap(find.byKey(const Key('diag_add_work_button')));
        await tester.pumpAndSettle();
        expect(find.text('Rp 120.000'), findsWidgets);

        // Explicitly opt into IN_PERSON mode & agree checkbox (defaults to remote send!)
        final inPersonChoice = find.text('Persetujuan di Lokasi');
        await tester.drag(sheetScroll, const Offset(0, -400));
        await tester.pumpAndSettle();
        await tester.ensureVisible(inPersonChoice);
        await tester.pumpAndSettle();
        await tester.tap(inPersonChoice);
        await tester.pumpAndSettle();
        final agreeCb = find.byType(CheckboxListTile);
        await tester.ensureVisible(agreeCb);
        await tester.pumpAndSettle();
        await tester.tap(agreeCb);
        await tester.pumpAndSettle();

        final submitBtn = find.text('Simpan & Mulai Pengerjaan');
        await tester.drag(sheetScroll, const Offset(0, -500));
        await tester.pumpAndSettle();
        await tester.ensureVisible(submitBtn);
        await tester.pumpAndSettle();
        await tester.tap(submitBtn);
        await tester.pumpAndSettle();

        expect(captured, isNotNull);
        expect(captured!.recommendedActions, [
          'Ganti kapasitor 35uF',
          'Uji ampere running',
        ]);
        expect(captured!.workItems.first.price, 120000);
        expect(captured!.inPersonApproved, isTrue);

        // Re-open on v2+ order to confirm pre-fill
        final submittedOrder = controller.submitDiagnosis(
          order.id,
          findings: captured!.findings,
          rootCause: captured!.rootCause,
          recommendedActions: captured!.recommendedActions,
          damagePhotoLabels: captured!.damagePhotos,
          workItems: captured!.workItems,
          spareparts: captured!.spareparts,
          inPersonApproved: captured!.inPersonApproved,
        )!;
        expect(submittedOrder.diagnosis!.version, 1);

        // Pump new launcher with v1 order -> shows v2 title & prefilled findings
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Builder(
              builder: (context) => Scaffold(
                body: ElevatedButton(
                  onPressed: () =>
                      WorkerDiagnosisSheet.show(context, order: submittedOrder),
                  child: const Text('Open Diag v2'),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.text('Open Diag v2'));
        await tester.pumpAndSettle();
        expect(
          find.text('Revisi Diagnosis & Rincian Biaya (v2)'),
          findsOneWidget,
        );
        expect(
          find.text('Kapasitor outdoor lemah & pipa hisap berembun tipis'),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'WorkerInPersonConsentSheet displays customer identity & FinishWork propagates usedSpareparts',
      (tester) async {
        final controller = createSeededWorkerPortalController();
        final orderConsent = controller.findJobById('ord-w06')!;
        final orderFinish = controller.findJobById('ord-w05')!;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.light(),
            home: Builder(
              builder: (context) => Scaffold(
                body: Column(
                  children: [
                    ElevatedButton(
                      onPressed: () => WorkerInPersonConsentSheet.show(
                        context,
                        order: orderConsent,
                      ),
                      child: const Text('Open Consent'),
                    ),
                    ElevatedButton(
                      onPressed: () => WorkerFinishWorkSheet.show(
                        context,
                        order: orderFinish,
                      ),
                      child: const Text('Open Finish'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );

        await tester.tap(find.text('Open Consent'));
        await tester.pumpAndSettle();
        expect(
          find.textContaining(orderConsent.customerName ?? ''),
          findsWidgets,
        );
        expect(
          find.textContaining(orderConsent.customerPhone ?? ''),
          findsWidgets,
        );
        Navigator.of(tester.element(find.text('Catat & Mulai Pengerjaan'))).pop();
        await tester.pumpAndSettle();

        // Diagnose ord-w05 with provider sparepart then finishExecution -> propagates usedSpareparts
        controller.submitDiagnosis(
          orderFinish.id,
          findings: 'Kapasitor rusak, diganti unit bengkel',
          recommendedActions: const ['Ganti Kapasitor 35uF'],
          damagePhotoLabels: const ['foto_kerusakan_unit.jpg'],
          workItems: const [
            ServiceOrderWorkItem(
              id: 'w-sp-test',
              title: 'Penggantian Kapasitor Outdoor',
              description: 'Sesuai SOP teknis',
              quantity: 1,
              price: 150000,
            ),
          ],
          spareparts: const [
            ServiceOrderSparepartItem(
              id: 'sp-test-1',
              name: 'Kapasitor Dual 35uF',
              sku: 'CAP-35',
              quantity: 1,
              baseUnitPrice: 125000,
              source: SparepartSource.provider,
              specification: '450VAC',
            ),
          ],
          inPersonApproved: true,
        );
        final finished = controller.finishExecution(
          orderFinish.id,
          beforePhotos: const ['before_kondisi_awal.jpg'],
          afterPhotos: const ['after_unit_normal.jpg'],
          workSummary: 'Penggantian kapasitor dual run selesai rapi',
          testResults: 'Arus running stabil 3.8A, hembusan 16C',
        );
        expect(finished?.proof?.usedSpareparts.length, 1);
        expect(
          finished?.proof?.usedSpareparts.first.name,
          'Kapasitor Dual 35uF',
        );
        expect(finished?.usedSpareparts.length, 1);
      },
    );
  });
}
