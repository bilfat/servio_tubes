import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/app_controller_registry.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/state/location_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/account/controllers/account_hub_controller.dart';
import 'package:servio_mobile/features/account/models/support_faq_content.dart';
import 'package:servio_mobile/features/account/screens/recommendations_screen.dart';
import 'package:servio_mobile/features/after_sales/controllers/after_sales_controller.dart';
import 'package:servio_mobile/features/after_sales/services/after_sales_api_service.dart';
import 'package:servio_mobile/features/ai_diagnosis/controllers/ai_diagnosis_controller.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/chat/controllers/chat_controller.dart';
import 'package:servio_mobile/features/discovery/controllers/discovery_catalog_controller.dart';
import 'package:servio_mobile/features/location/models/saved_address.dart';
import 'package:servio_mobile/features/notifications/controllers/customer_notification_controller.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_json_mappers.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_json_mappers.dart';
import 'package:servio_mobile/features/spay/controllers/spay_wallet_controller.dart';
import 'package:servio_mobile/features/spay/models/spay_models.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_notification_controller.dart';
import 'package:servio_mobile/features/worker_portal/controllers/worker_portal_controller.dart';
import 'package:servio_mobile/shared/widgets/empty_state_view.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  group('Production Section 2 clean defaults vs Section 3 / Worker mocks', () {
    test('customer backend-backed controllers start empty / Rp 0 without Section 2 dummy seeds', () {
      final location = LocationController();
      final catalog = DiscoveryCatalogController();
      final serviceOrders = ServiceOrderController();
      final productOrders = ProductOrderController();
      final spay = SPayWalletController();
      final notifications = CustomerNotificationController();
      final customerChat = ChatController();
      final ai = AiDiagnosisController();
      addTearDown(() {
        location.dispose();
        catalog.dispose();
        serviceOrders.dispose();
        productOrders.dispose();
        spay.dispose();
        notifications.dispose();
        customerChat.dispose();
        ai.dispose();
      });

      expect(location.savedAddresses, isEmpty);
      expect(catalog.categories, isEmpty);
      expect(catalog.services, isEmpty);
      expect(catalog.products, isEmpty);
      expect(catalog.providers, isEmpty);
      expect(catalog.merchants, isEmpty);
      expect(serviceOrders.orders, isEmpty);
      expect(serviceOrders.quotations, isEmpty);
      expect(serviceOrders.proofReviews, isEmpty);
      expect(productOrders.orders, isEmpty);
      expect(productOrders.checkouts, isEmpty);
      expect(spay.availableBalance, 0);
      expect(spay.withdrawalLocked, 0);
      expect(spay.refunds, isEmpty);
      expect(spay.movements, isEmpty);
      expect(spay.banks, isEmpty);
      expect(spay.withdrawals, isEmpty);
      expect(notifications.notifications, isEmpty);
      expect(customerChat.conversations, isEmpty);
      expect(ai.messages.where((m) => m.diagnosis != null), isEmpty);
    });

    test('AfterSalesController, AccountHubController & Worker controllers start cleanly empty while static FAQ loads', () {
      final afterSales = AfterSalesController();
      final account = AccountHubController();
      final workerChat = ChatController.forWorker();
      final workerPortal = WorkerPortalController();
      final workerNotif = WorkerNotificationController();
      addTearDown(() {
        afterSales.dispose();
        account.dispose();
        workerChat.dispose();
        workerPortal.dispose();
        workerNotif.dispose();
      });

      // Production backend-backed lists start cleanly empty (zero mock seeds)
      expect(afterSales.allWarranties, isEmpty);
      expect(afterSales.cases, isEmpty);
      expect(afterSales.returns, isEmpty);
      expect(afterSales.reviews, isEmpty);
      expect(afterSales.disputes, isEmpty);
      expect(account.deviceSessions, isEmpty);
      expect(account.logbook, isEmpty);
      expect(account.favorites, isEmpty);
      expect(account.recommendations, isEmpty);
      expect(account.maintenancePlans, isEmpty);
      expect(account.loyaltyWallet.coins, 0);
      expect(workerChat.conversations, isEmpty);
      expect(workerPortal.orders, isEmpty);
      expect(workerPortal.reworks, isEmpty);
      expect(workerNotif.notifications, isEmpty);

      // Static domain FAQ content remains available
      expect(SupportFaqCatalog.createFaqItems(), isNotEmpty);
    });
  });

  group('Live 05B & 05A JSON mappers alignment', () {
    test('mapServiceOrder parses 05B statuses, sparepart sources, photos, evidences, symptoms, and obligations', () {
      expect(parseServiceSubStatus('PENDING_DIAGNOSIS_PAYMENT'), ServiceOrderSubStatus.diagnosisPending);
      expect(parseServiceSubStatus('PAID_WAITING_DISPATCH'), ServiceOrderSubStatus.unassigned);
      expect(parseServiceSubStatus('ASSIGNED_WAITING_WORKER'), ServiceOrderSubStatus.assignedPending);
      expect(parseServiceSubStatus('WORKER_ON_THE_WAY'), ServiceOrderSubStatus.workerOtw);
      expect(parseServiceSubStatus('DIAGNOSIS_IN_PROGRESS'), ServiceOrderSubStatus.diagnosing);
      expect(parseServiceSubStatus('DIAGNOSIS_SUBMITTED'), ServiceOrderSubStatus.waitingCustomerConsent);
      expect(parseServiceSubStatus('EXECUTION_IN_PROGRESS'), ServiceOrderSubStatus.executing);
      expect(parseServiceSubStatus('EXECUTION_PAID'), ServiceOrderSubStatus.waitingWorkerCloseVisit);
      expect(parseServiceSubStatus('WORKER_FINISHED'), ServiceOrderSubStatus.workFinished);

      expect(parseSparepartSource('SERVIO_MERCHANT'), SparepartSource.merchant05a);
      expect(parseSparepartSource('CUSTOMER_SUPPLIED'), SparepartSource.customerOwn);
      expect(parseSparepartSource('PROVIDER_SUPPLIED'), SparepartSource.provider);

      final mapped = mapServiceOrder(<String, dynamic>{
        'id': 'ord-live-1',
        'order_no': '#JSA-2026-999',
        'status': 'DIAGNOSIS_SUBMITTED',
        'service_offering_id': 'srv-1',
        'provider_org_id': 'prv-1',
        'provider_name': 'Bengkel Maju',
        'complaint_text': 'Unit tidak dingin',
        'symptoms': <String, dynamic>{'brand': 'Daikin Inverter'},
        'schedule': <String, dynamic>{'start_at': '2026-12-10T09:00:00Z'},
        'diagnosis_fee_idr': 50000,
        'payment_obligations': <Map<String, dynamic>>[
          <String, dynamic>{
            'purpose': 'DIAGNOSIS',
            'state': 'PAID',
          },
          <String, dynamic>{
            'purpose': 'SERVICE_EXECUTION',
            'state': 'OPEN',
            'payment_due_at': '2026-12-12T09:00:00Z',
            'attempts': <Map<String, dynamic>>[
              <String, dynamic>{'is_current': true, 'method': 'BCA_VA'},
            ],
          },
        ],
        'diagnosis': <String, dynamic>{
          'version_no': 2,
          'findings_summary': 'Kapasitor lemah',
          'root_cause': 'Tegangan tidak stabil',
          'diagnosis_photos': <String>['/uploads/diag-1.jpg'],
          'part_items': <Map<String, dynamic>>[
            <String, dynamic>{
              'id': 'p1',
              'part_name': 'Kapasitor 35uF',
              'source': 'CUSTOMER_SUPPLIED',
              'qty': 1,
              'unit_price_idr': 0,
            },
            <String, dynamic>{
              'id': 'p2',
              'part_name': 'Freon R32',
              'source': 'SERVIO_MERCHANT',
              'qty': 1,
              'unit_price_idr': 120000,
            },
          ],
        },
        'execution': <String, dynamic>{
          'proof_review_status': 'PENDING_REVIEW',
          'execution_notes': 'Pemasangan selesai rapi.',
          'test_result': 'Suhu output 12C normal',
          'evidences': <Map<String, dynamic>>[
            <String, dynamic>{'type': 'BEFORE', 'url': '/uploads/before.jpg'},
            <String, dynamic>{'type': 'AFTER', 'url': '/uploads/after.jpg'},
            <String, dynamic>{'type': 'TEST', 'url': '/uploads/test.jpg'},
          ],
        },
      });

      expect(mapped.brand, 'Daikin Inverter');
      expect(mapped.subStatus, ServiceOrderSubStatus.waitingCustomerConsent);
      expect(mapped.isSurveyPaid, isTrue);
      expect(mapped.isExecutionPaid, isFalse);
      expect(mapped.paymentMethod, ServicePaymentMethod.bcaVa);
      expect(mapped.diagnosis?.damagePhotoLabels, ['/uploads/diag-1.jpg']);
      expect(mapped.diagnosis?.spareparts[0].source, SparepartSource.customerOwn);
      expect(mapped.diagnosis?.spareparts[1].source, SparepartSource.merchant05a);
      expect(mapped.proof?.summary, 'Pemasangan selesai rapi.');
      expect(mapped.proof?.beforeLabels, ['/uploads/before.jpg']);
      expect(mapped.proof?.afterLabels, ['/uploads/after.jpg']);
      expect(mapped.proof?.testedParameters.single.value, '/uploads/test.jpg');

      final fallbackTestResult = mapServiceOrder(<String, dynamic>{
        'id': 'ord-live-2',
        'status': 'WORKER_FINISHED',
        'execution': <String, dynamic>{
          'execution_notes': 'Selesai',
          'test_result': 'Suhu output 12C normal',
        },
      });
      expect(
        fallbackTestResult.proof?.testedParameters.single.value,
        'Suhu output 12C normal',
      );
    });

    test('mapProductOrder maps 05A delivery proof_reference, recipient_name, and delivered_at into PodEvidence', () {
      final order = mapProductOrder(<String, dynamic>{
        'id': 'prd-live-1',
        'order_number': '#PRD-2026-999',
        'canonical_status': 'DELIVERED',
        'payment_status': 'PAID',
        'payment_channel': 'QRIS',
        'created_at': '2026-12-08T10:00:00Z',
        'merchant_id': 'mrc-1',
        'merchant_name': 'Toko Dingin',
        'delivery': <String, dynamic>{
          'proof_reference': '/storage/pod/pod-999.jpg',
          'recipient_name': 'Siti Aminah',
          'delivered_at': '2026-12-08T14:30:00Z',
        },
      });

      expect(order.pod, isNotNull);
      expect(order.pod!.recipientName, 'Siti Aminah');
      expect(order.pod!.photos.single.label, '/storage/pod/pod-999.jpg');
    });

    test('mapServiceOrder computes 72h autoConfirmDeadline from max(finished_at, visit_closed_at, paid_at)', () {
      final mapped = mapServiceOrder(<String, dynamic>{
        'id': 'ord-72h',
        'status': 'AWAITING_CUSTOMER_CONFIRMATION',
        'visit': <String, dynamic>{
          'visit_closed_at': '2026-12-10T10:00:00Z',
        },
        'execution': <String, dynamic>{
          'finished_at': '2026-12-10T09:00:00Z',
        },
        'payment_obligations': <Map<String, dynamic>>[
          <String, dynamic>{
            'purpose': 'SERVICE_EXECUTION',
            'state': 'PAID',
            'paid_at': '2026-12-10T12:30:00Z',
          },
        ],
      });

      expect(
        mapped.autoConfirmDeadline?.toUtc(),
        DateTime.utc(2026, 12, 13, 12, 30),
      );

      final incomplete = mapServiceOrder(<String, dynamic>{
        'id': 'ord-no-72h',
        'status': 'DIAGNOSING',
      });
      expect(incomplete.autoConfirmDeadline, isNull);
    });
  });

  group('Production hardening regressions', () {
    test('BankDestinationModel.isVerified & WithdrawalRequestModel clean defaults', () {
      const verified = BankDestinationModel(
        id: 'b1',
        bank: SupportedBank.bca,
        accountNumber: '1234567890',
        accountHolderName: 'Siti',
        verificationStatus: BankVerificationStatus.verified,
      );
      const pending = BankDestinationModel(
        id: 'b2',
        bank: SupportedBank.bri,
        accountNumber: '9876543210',
        accountHolderName: 'Siti',
        verificationStatus: BankVerificationStatus.pendingVerification,
      );
      const withdrawal = WithdrawalRequestModel(
        id: 'w1',
        referenceNumber: 'WDL-1',
        bankDestinationId: 'b1',
        bankLabel: 'BCA',
        maskedAccountNumber: '•••• 7890',
        accountHolderName: 'Siti',
        grossAmount: 50000,
        transferFee: 0,
        netAmount: 50000,
        status: WithdrawalStatus.requested,
        createdAtLabel: 'Baru saja',
      );

      expect(verified.isVerified, isTrue);
      expect(pending.isVerified, isFalse);
      expect(withdrawal.stepUpReference, 'OTP_VERIFIED');
    });

    test('SavedAddress.toBackendJson omits empty recipientName and phone', () {
      const addr = SavedAddress(
        id: 'tmp',
        label: 'Rumah',
        recipientName: '',
        phone: '',
        province: 'DKI JAKARTA',
        city: 'JAKARTA SELATAN',
        district: 'KEBAYORAN BARU',
        village: 'MELAWAI',
        postalCode: '12160',
        streetAddress: 'Jl. Melawai No. 10',
        latitude: -6.24,
        longitude: 106.79,
      );
      final json = addr.toBackendJson();
      expect(json.containsKey('phone'), isFalse);
      expect(json.containsKey('recipientName'), isFalse);
      expect(json['addressLine'], 'Jl. Melawai No. 10');
    });

    test('AppControllerRegistry sets hasLiveSession synchronously upon authenticated session with token', () async {
      final tokenStorage = TokenStorage();
      final session = AppSessionController(tokenStorage: tokenStorage);
      final registry = AppControllerRegistry(
        injectedSessionController: session,
        injectedTokenStorage: tokenStorage,
        injectedDiscoveryController: DiscoveryCatalogController(useRemoteApi: false),
      );
      addTearDown(registry.dispose);

      registry.init();
      expect(registry.hasLiveSession, isFalse);

      await session.setAuthenticatedUserForTest(
        const AppUser(
          id: 'u1',
          name: 'Nadia',
          email: 'nadia@servio.id',
          phone: '081234567890',
          role: ServioRole.customer,
          isVerified: true,
        ),
        bearerToken: 'live-token-123',
      );
      expect(registry.hasLiveSession, isTrue);
    });

    test('AfterSalesController.decideSolutionProposalRemote fetches proposal when case cache lacks proposal', () async {
      final tokenStorage = TokenStorage();
      await tokenStorage.saveToken('tok');
      final paths = <String>[];
      final mockClient = MockClient((request) async {
        paths.add('${request.method} ${request.url.path}');
        if (request.method == 'GET' && request.url.path.endsWith('/cases/case-99')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'id': 'case-99',
                'case_number': '#WAR-99',
                'case_type': 'GOODS_WARRANTY',
                'status': 'AWAITING_CUSTOMER_CONSENT',
                'proposals': [
                  {
                    'id': 'prop-99',
                    'solution_code': 'REPAIR',
                    'reason': 'Perbaikan komponen',
                  },
                ],
              },
            }),
            200,
          );
        }
        if (request.method == 'POST' &&
            request.url.path.endsWith('/cases/case-99/solutions/prop-99/decision')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'id': 'case-99',
                'case_number': '#WAR-99',
                'case_type': 'GOODS_WARRANTY',
                'status': 'IN_RESOLUTION',
              },
            }),
            200,
          );
        }
        return http.Response('Not found', 404);
      });

      final api = AfterSalesApiService(
        client: ApiClient(httpClient: mockClient, tokenStorage: tokenStorage),
        tokenStorage: tokenStorage,
        baseUrl: 'http://127.0.0.1:8008/api/v1',
      );
      final controller = AfterSalesController(apiService: api);
      addTearDown(controller.dispose);

      final updated = await controller.decideSolutionProposalRemote(
        'case-99',
        accept: true,
      );
      expect(updated, isNotNull);
      expect(
        paths,
        containsAll([
          'GET /api/v1/cases/case-99',
          'POST /api/v1/cases/case-99/solutions/prop-99/decision',
        ]),
      );
    });

    testWidgets('RecommendationsScreen displays EmptyStateView when empty without error', (tester) async {
      final account = AccountHubController();
      addTearDown(account.dispose);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: RecommendationsScreen(controller: account),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(EmptyStateView), findsOneWidget);
      expect(find.text('Belum Ada Rekomendasi'), findsOneWidget);
    });

    test('Missing or blank customer/recipient names fall back consistently to Pelanggan', () {
      final addr = SavedAddress.fromBackendJson(<String, dynamic>{
        'id': 'a1',
        'recipient_name': '   ',
      });
      expect(addr.recipientName, 'Pelanggan');

      final checkout = mapCheckoutGroup(<String, dynamic>{
        'id': 'cg1',
        'address_snapshot': <String, dynamic>{'recipient_name': ''},
      });
      expect(checkout.recipientName, 'Pelanggan');

      final productOrder = mapProductOrder(<String, dynamic>{
        'id': 'po1',
        'recipient_name': '   ',
        'delivery': <String, dynamic>{'proof_reference': '/pod.jpg'},
      });
      expect(productOrder.recipientName, 'Pelanggan');
      expect(productOrder.pod?.recipientName, 'Pelanggan');

      final rework = mapWarrantyRework(<String, dynamic>{
        'id': 'rw1',
        'customer_name': '',
      });
      expect(rework.customerName, 'Pelanggan');
    });
  });
}
