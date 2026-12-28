import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/chat/models/chat_models.dart';
import 'package:servio_mobile/features/chat/services/chat_json_mappers.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_json_mappers.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_order_transitions.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_portal_controller.dart';
import 'package:servio_mobile/features/worker_portal/models/worker_portal_enums.dart';
import 'package:servio_mobile/features/worker_portal/widgets/warranty_claim_detail_sheet.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_job_detail_cards.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_k3_checklist_tab.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_status_hero_panel.dart';
import 'package:servio_mobile/features/worker_portal/widgets/worker_warranty_rework_card.dart';

void main() {
  group('P0-1 EXECUTION_PAID mapping & visit close flow', () {
    test('maps EXECUTION_PAID to waitingWorkerCloseVisit in Ongoing tab with isExecutionPaid=true', () {
      final order = mapServiceOrder(<String, dynamic>{
        'id': 'ord-exec-paid',
        'order_no': 'JSA-PAID-01',
        'status': 'EXECUTION_PAID',
        'phase': 'VISIT_CLOSE_PENDING',
        'diagnosis_fee_idr': 50000,
        'worker_name': 'Teknisi Uji',
        'worker_phone': '+628111222333',
        'service_snapshot': <String, dynamic>{
          'title': 'Servis AC',
          'warranty_config': <String, dynamic>{'duration_days': 60},
        },
        'operational_issues': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'iss-01',
            'issue_kind': 'PAYMENT_DISPUTE',
            'status': 'OPEN',
            'description': 'Pelanggan butuh waktu verifikasi transfer.',
            'reported_by_role': 'WORKER_TECHNICIAN',
            'created_at': '2026-12-20T10:00:00Z',
          },
        ],
        'payment_obligations': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'obl-1',
            'purpose': 'SERVICE_EXECUTION',
            'state': 'PAID',
            'principal_idr': 150000,
          },
        ],
      });

      expect(order.subStatus, ServiceOrderSubStatus.waitingWorkerCloseVisit);
      expect(order.mainStatus, ServiceOrderMainStatus.inProgress);
      expect(order.isExecutionPaid, isTrue);
      expect(WorkerOrderTransitions.resolveJobTab(order), WorkerJobTab.ongoing);
      expect(order.warrantyDays, 60);
      expect(order.workerPhone, '+628111222333');
      expect(
        order.timeline.any((e) => e.title.contains('PAYMENT_DISPUTE')),
        isTrue,
      );
      expect(order.activeFieldIssueKind, 'PAYMENT_DISPUTE');
      expect(
        order.activeFieldIssueDescription,
        'Pelanggan butuh waktu verifikasi transfer.',
      );

      final portalCtrl = WorkerPortalController(initialOrders: [order]);
      addTearDown(portalCtrl.dispose);
      final activeIssue = portalCtrl.fieldIssueForJob(order.id);
      expect(activeIssue, isNotNull);
      expect(activeIssue!.issueKind, 'PAYMENT_DISPUTE');
      expect(
        activeIssue.description,
        'Pelanggan butuh waktu verifikasi transfer.',
      );
    });

    test('mapExecutionProof exposes technical readings (voltage, ampere, freon, temp)', () {
      final proof = mapExecutionProof(<String, dynamic>{
        'summary': 'AC sudah dingin kembali.',
        'test_result': 'NORMAL',
        'voltage': '220',
        'current_ampere': '3.5',
        'freon_psi': '135',
        'output_temp': '16.2',
        'evidences': <Map<String, dynamic>>[
          <String, dynamic>{'type': 'BEFORE', 'url': 'https://cdn/before.jpg'},
          <String, dynamic>{'type': 'AFTER', 'url': 'https://cdn/after.jpg'},
        ],
      });

      expect(proof, isNotNull);
      expect(
        proof!.testedParameters.any((p) => p.parameter == 'Tegangan (V)' && p.value == '220'),
        isTrue,
      );
      expect(
        proof.testedParameters.any((p) => p.parameter == 'Arus (A)' && p.value == '3.5'),
        isTrue,
      );
      expect(
        proof.testedParameters.any((p) => p.parameter == 'Tekanan Freon (PSI)' && p.value == '135'),
        isTrue,
      );
      expect(
        proof.testedParameters.any((p) => p.parameter == 'Suhu Output (°C)' && p.value == '16.2'),
        isTrue,
      );
    });

    testWidgets('WorkerJobStickyFooter enables Akhiri Kunjungan for EXECUTION_PAID', (tester) async {
      var closeTapped = false;
      final order = mapServiceOrder(<String, dynamic>{
        'id': 'ord-exec-paid-hero',
        'order_no': 'JSA-PAID-02',
        'status': 'EXECUTION_PAID',
        'diagnosis_fee_idr': 50000,
        'service_snapshot': <String, dynamic>{'title': 'Servis AC'},
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: WorkerJobStickyFooter(
                order: order,
                onAccept: () {},
                onReject: () {},
                onStartTrip: () {},
                onArrive: () {},
                onOpenDiagnosis: () {},
                onOpenInPersonConsent: () {},
                onStartExecution: () {},
                onOpenFinishWork: () {},
                onCloseVisit: () => closeTapped = true,
                onReportIssue: () {},
              ),
            ),
          ),
        ),
      );

      final cta = find.text('Akhiri Kunjungan (Tutup Kunjungan)');
      expect(cta, findsOneWidget);
      await tester.tap(cta);
      await tester.pump();
      expect(closeTapped, isTrue);
    });
  });

  group('P0-2 chat_json_mappers UUID & avatar hygiene', () {
    test('does not expose raw UUID entity_id as organizationName and ignores /brand/logo.png', () {
      final conv = mapInboxConversation(<String, dynamic>{
        'conversation_id': 'conv-1',
        'partner': <String, dynamic>{
          'user_id': '56914c8e-3911-4173-917f-ebabc2bfc0f5',
          'entity_type': 'provider',
          'entity_id': 'f60fe016-f63d-44be-9af7-aec9268828f3',
          'display_name': 'PT Servio Mandiri Teknik',
          'avatar_url': '/brand/logo.png',
          'is_online': true,
        },
        'last_message': <String, dynamic>{
          'body': 'Halo teknisi',
          'type': 'text',
          'created_at': '2026-12-20T10:00:00Z',
        },
        'unread_count': 1,
      });

      expect(conv.organizationName, isNull);
      expect(conv.partnerAvatarUrl, isNull);

      final custConv = mapInboxConversation(<String, dynamic>{
        'conversation_id': 'conv-2',
        'partner': <String, dynamic>{
          'user_id': '7fb908ea-64a8-44a3-abc0-d66c744662f8',
          'entity_type': 'customer',
          'entity_id': '7fb908ea-64a8-44a3-abc0-d66c744662f8',
          'organization_name': 'f60fe016-f63d-44be-9af7-aec9268828f3',
          'display_name': 'Budi Pelanggan',
          'avatar_url': 'https://cdn.example.com/avatar.jpg',
        },
        'last_message': <String, dynamic>{
          'body': 'Sudah dekat?',
          'type': 'text',
          'created_at': '2026-12-20T10:05:00Z',
        },
        'unread_count': 0,
      });

      expect(custConv.organizationName, isNull);
      expect(custConv.partnerAvatarUrl, 'https://cdn.example.com/avatar.jpg');
      expect(custConv.category, ChatInboxFilter.order);
    });

    test('mapInitiatedConversation works cleanly when currentUserId is null or empty', () {
      final conv = mapInitiatedConversation(
        <String, dynamic>{
          'conversation': <String, dynamic>{
            'id': 'conv-init',
            'participants': <Map<String, dynamic>>[
              <String, dynamic>{
                'user_id': 'worker-1',
                'entity_type': 'worker',
                'display_name': 'Teknisi',
              },
              <String, dynamic>{
                'user_id': 'cust-1',
                'entity_type': 'customer',
                'entity_id': 'f60fe016-f63d-44be-9af7-aec9268828f3',
                'display_name': 'Pelanggan Real',
                'avatar_url': '/brand/logo.png',
              },
            ],
          },
        },
        currentUserId: '',
      );

      expect(conv.id, 'conv-init');
      expect(conv.partnerName, 'Pelanggan Real');
      expect(conv.organizationName, isNull);
      expect(conv.partnerAvatarUrl, isNull);
    });
  });

  group('P0-3 warranty rework mapper & card', () {
    test('handles non-ISO scheduled_date strings for isScheduledToday', () {
      final tomorrow = mapWarrantyRework(<String, dynamic>{
        'id': 'wj-1',
        'case_id': 'case-1',
        'case_number': 'CLM-2026-001',
        'source_order_id': 'ord-1',
        'scheduled_date': 'Besok, 13:00 - 15:00 WIB',
        'status': 'ASSIGNED',
      });
      final today = mapWarrantyRework(<String, dynamic>{
        'id': 'wj-2',
        'case_id': 'case-2',
        'case_number': 'CLM-2026-002',
        'source_order_id': 'ord-2',
        'scheduled_date': 'Hari ini, 10:00 - 12:00 WIB',
        'status': 'ASSIGNED',
      });

      expect(tomorrow.isScheduledToday, isFalse);
      expect(tomorrow.caseNumber, 'CLM-2026-001');
      expect(today.isScheduledToday, isTrue);
    });

    testWidgets('WorkerWarrantyReworkCard does not show hardcoded completion note fallback', (tester) async {
      final rework = mapWarrantyRework(<String, dynamic>{
        'id': 'wj-done',
        'case_id': 'case-done',
        'case_number': 'CLM-DONE-1',
        'source_order_id': 'ord-done',
        'status': 'COMPLETED',
        'completion_evidence': 'https://example.com/done.jpg',
        'notes': null,
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: WorkerWarrantyReworkCard(
                rework: rework,
                onAdvanceStatus: () {},
                onOpenCompleteModal: () {},
              ),
            ),
          ),
        ),
      );

      expect(
        find.text('Pekerjaan garansi selesai dikerjakan dan telah diuji bersama pelanggan di lokasi.'),
        findsNothing,
      );
      expect(
        find.text('Catatan Pengerjaan di Lokasi: Tidak ada catatan tambahan.'),
        findsOneWidget,
      );
    });

    test('mapWarrantyRework keeps providerInstructions separate from completion notes', () {
      final rework = mapWarrantyRework(<String, dynamic>{
        'id': 'wj-inst',
        'case_id': 'case-inst',
        'source_order_id': 'ord-inst',
        'scope_description': 'Cek kebocoran pipa indoor',
        'status': 'COMPLETED',
        'completion_evidence': 'https://example.com/after.jpg',
        'notes': 'Flare nut sudah dikencangkan ulang',
      });

      expect(rework.providerInstructions, 'Cek kebocoran pipa indoor');
      expect(rework.completionNote, 'Flare nut sudah dikencangkan ulang');
    });

    testWidgets('WarrantyClaimDetailSheet does not display hardcoded completion note fallback', (tester) async {
      final rework = mapWarrantyRework(<String, dynamic>{
        'id': 'wj-sheet-done',
        'case_id': 'case-sheet-done',
        'case_number': 'CLM-SHEET-1',
        'source_order_id': 'ord-sheet-done',
        'status': 'COMPLETED',
        'completion_evidence': 'https://example.com/done.jpg',
        'notes': null,
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () => WarrantyClaimDetailSheet.show(
                  context,
                  rework: rework,
                ),
                child: const Text('Buka'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Buka'));
      await tester.pumpAndSettle();

      expect(
        find.text('Pekerjaan garansi selesai dan berfungsi normal.'),
        findsNothing,
      );
      expect(find.text('Tidak ada catatan tambahan.'), findsOneWidget);
    });
  });

  group('P1-3 WorkerCancelledRefundCard & K3 checklist parity', () {
    testWidgets('hides S-Pay refund box when assignmentStatus is REJECTED on non-cancelled order', (tester) async {
      final order = ServiceOrderModel(
        id: 'ord-rej',
        orderNumber: 'JSA-REJ-01',
        mainStatus: ServiceOrderMainStatus.scheduled,
        subStatus: ServiceOrderSubStatus.unassigned,
        assignmentStatus: 'REJECTED',
        serviceId: 'srv-1',
        serviceTitle: 'Servis AC',
        providerId: 'org-1',
        providerName: 'Mitra Test',
        brand: 'Daikin',
        issueDetails: 'Kurang dingin',
        addressStreet: 'Jl. Test',
        cityCode: 'JKT',
        cityLabel: 'Jakarta',
        scheduleMode: 'SLOT',
        scheduledDateLabel: 'Hari ini',
        scheduledTimeLabel: '10:00 WIB',
        surveyFee: 50000,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: WorkerCancelledRefundCard(order: order),
            ),
          ),
        ),
      );

      expect(
        find.text('Penugasan Ditolak — Dikembalikan ke Antrean Provider'),
        findsOneWidget,
      );
      expect(find.text('Pengembalian Dana S-Pay'), findsNothing);
      expect(find.text('Refund S-Pay'), findsNothing);
    });

    testWidgets('WorkerK3ChecklistTab toggles items interactively', (tester) async {
      final controller = WorkerPortalController(initialOrders: const []);
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: WorkerK3ChecklistTab(
                controller: controller,
                onOpenSopGuide: () {},
              ),
            ),
          ),
        ),
      );

      expect(find.text('5/6 Siap'), findsOneWidget);
      await tester.tap(find.byKey(const Key('worker_k3_item_manifold_freon')));
      await tester.pump();
      expect(find.text('6/6 Siap'), findsOneWidget);
    });
  });
}
