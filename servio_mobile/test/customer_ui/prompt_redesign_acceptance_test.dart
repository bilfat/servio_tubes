import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/customer_ui/customer_ui.dart';
import 'package:servio_mobile/features/ai_diagnosis/screens/ai_discovery_tab.dart';
import 'package:servio_mobile/features/after_sales/models/after_sales_enums.dart';
import 'package:servio_mobile/features/after_sales/services/after_sales_json_mappers.dart';
import 'package:servio_mobile/features/bookings/models/booking_wizard_state.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_models.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/product_order_summary_model.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/screens/orders_hub_tab.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_json_mappers.dart';
import 'package:servio_mobile/features/service_orders/widgets/product_order_card.dart';
import 'package:servio_mobile/features/service_orders/widgets/service_order_card.dart';
import 'package:servio_mobile/features/spay/models/spay_models.dart';
import 'package:servio_mobile/features/spay/services/finance_json_mappers.dart';

import '../fixtures/mock_auth_users.dart';
import '../fixtures/test_seeded_controllers.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  Widget wrap(
    Widget child, {
    double width = 390,
    double textScale = 1.0,
    bool disableAnimations = false,
  }) {
    return MaterialApp(
      theme: CustomerTheme.light(),
      home: MediaQuery(
        data: MediaQueryData(
          size: Size(width, 844),
          textScaler: TextScaler.linear(textScale),
          disableAnimations: disableAnimations,
        ),
        child: Scaffold(body: child),
      ),
    );
  }

  group('Navigation §3.1 — locked 5 bottom tabs', () {
    testWidgets('renders Beranda, Jasa, Produk, Pesanan, Akun in fixed order', (
      tester,
    ) async {
      var tapped = -1;
      await tester.pumpWidget(
        wrap(
          ServioCustomerBottomNav(
            currentIndex: 0,
            activeOrdersCount: 2,
            onTap: (i) => tapped = i,
          ),
        ),
      );
      final labels = ['Beranda', 'Jasa', 'Produk', 'Pesanan', 'Akun'];
      for (final label in labels) {
        expect(find.text(label), findsOneWidget);
      }
      await tester.tap(find.text('Pesanan'));
      expect(tapped, 3);
    });
  });

  group('A07 / U22 — S-Pay refund & movement mappers', () {
    test(
      'extracts customer_net_refund_idr and never defaults missing to Rp0',
      () {
        final mapped = mapSPayRefund({
          'id': 'ref-1',
          'status': 'SUCCEEDED',
          'decision_source': 'AFTER_SALES_07',
          'gross_refund_amount_idr': 150000,
          'customer_net_refund_idr': 142000,
          'credited_amount_idr': 142000,
          'merchant_order_id': 'ORD-100',
          'case_id': 'CASE-1',
        });
        expect(mapped.amount, 142000);
        expect(mapped.isAmountMissing, isFalse);
        expect(mapped.grossAmountIdr, 150000);
        expect(mapped.creditedAmountIdr, 142000);

        final pending = mapSPayRefund({
          'id': 'ref-2',
          'status': 'PENDING',
          'requested_amount_idr': 75000,
          'credited_amount_idr': 0,
        });
        expect(pending.amount, 75000);
        expect(pending.isAmountMissing, isFalse);

        final missing = mapSPayRefund({'id': 'ref-3', 'status': 'PROCESSING'});
        expect(missing.isAmountMissing, isTrue);
        expect(CustomerFormatters.rupiahOrUnavailable(null), 'Belum tersedia');
      },
    );

    test('maps REFUND_CREDIT as credit and flags missing balanceAfter', () {
      final mov = mapSPayMovement({
        'id': 'mov-1',
        'movement_type': 'REFUND_CREDIT',
        'direction': 'CREDIT',
        'amount_idr': 142000,
      });
      expect(mov.type, SPayMovementType.creditRefund);
      expect(mov.amount, 142000);
      expect(mov.isAmountMissing, isFalse);
      expect(mov.isBalanceAfterMissing, isTrue);
    });
  });

  group('A06 — Completed claim never says wait for partner response', () {
    test(
      'terminal claim returns finished label and maps separate refund ref',
      () {
        final mapped = mapAfterSalesCase({
          'id': 'case-9',
          'case_number': 'CLM-9',
          'case_type': 'GOODS_WARRANTY',
          'main_status': 'COMPLETED',
          'substate': 'NONE',
          'response_state': 'OVERDUE',
          'initial_solution': 'REFUND',
          'agreed_solution': 'REFUND',
          'items': [
            {
              'quantity_requested': 1,
              'catalog_snapshot': {
                'title': 'Filter AC',
                'unit_price_idr': 90000,
              },
            },
          ],
          'resolution': {'refund_amount_idr': 90000},
          'external_refs': [
            {
              'purpose': 'REFUND_DECISION',
              'external_id': 'RFN-99',
              'external_status': 'PROCESSING',
            },
          ],
        });
        expect(mapped.status, AfterSalesMainStatus.completed);
        expect(mapped.slaCountdownLabel, isNot(contains('Menunggu tanggapan')));
        expect(mapped.isSlaOverdue, isFalse);
        expect(mapped.refundBreakdown, isNotNull);
        expect(mapped.refundBreakdown!.refundReference, 'RFN-99');
        expect(mapped.refundBreakdown!.totalRefundIdr, 90000);
      },
    );
  });

  group('A02 / U11 — Unknown status & worker loading vs unassigned', () {
    test(
      'distinguishes loadingOrUnavailable from unassigned on active order',
      () {
        final activeMissingWorker = ServiceOrderModel(
          id: 'svc-active',
          orderNumber: 'SRV-101',
          mainStatus: ServiceOrderMainStatus.inProgress,
          subStatus: ServiceOrderSubStatus.workerOtw,
          serviceId: 's1',
          serviceTitle: 'Cuci AC',
          providerId: 'p1',
          providerName: 'Bengkel Sejuk',
          brand: 'Daikin',
          issueDetails: 'Tidak dingin',
          addressStreet: 'Jl. Melati',
          cityCode: 'JKT',
          cityLabel: 'Jakarta',
          scheduleMode: 'SLOT',
          scheduledDateLabel: '2 Jan 2027',
          scheduledTimeLabel: '09:00',
          surveyFee: 0,
        );
        expect(
          CustomerStatusMapper.workerDisplayState(activeMissingWorker),
          WorkerAssignmentDisplayState.loadingOrUnavailable,
        );

        final waitingAssign = activeMissingWorker.copyWith(
          mainStatus: ServiceOrderMainStatus.scheduled,
          subStatus: ServiceOrderSubStatus.unassigned,
        );
        expect(
          CustomerStatusMapper.workerDisplayState(waitingAssign),
          WorkerAssignmentDisplayState.unassigned,
        );

        final unknownMapped = mapServiceOrder({
          'id': 'svc-unk',
          'order_no': 'SRV-UNK',
          'status': 'MYSTERY_FUTURE_STATE',
          'service_snapshot': {'title': 'Servis'},
        });
        expect(unknownMapped.hasUnknownStatus, isTrue);
        expect(
          CustomerStatusMapper.serviceOrder(unknownMapped).label,
          'Status belum tersedia',
        );
      },
    );
  });

  group('A04 & A05 — Booking wizard honest fee & time validation', () {
    test(
      'diagnosisFee is 0 when no service chosen; rejects past hour today',
      () {
        final now = DateTime(2027, 1, 2, 14, 0);
        final state = BookingWizardState(
          scheduledDate: DateTime(2027, 1, 2),
          scheduleMode: 'NANTI',
          customHour: '10',
          customMinute: '00',
        );
        expect(state.diagnosisFee, 0);
        expect(state.validateStep3(now: now), isNotNull);

        final futureState = state.copyWith(
          customHour: '16',
          customMinute: '00',
        );
        expect(futureState.validateStep3(now: now), isNull);
      },
    );
  });

  group('U08, U09, U28 — Order cards isolated taps & responsive layout', () {
    testWidgets('card tap and button tap fire separately without overflow', (
      tester,
    ) async {
      var cardTaps = 0;
      var buttonTaps = 0;
      final svc = ServiceOrderModel(
        id: 'svc-1',
        orderNumber: 'SRV-1',
        mainStatus: ServiceOrderMainStatus.pendingPayment,
        subStatus: ServiceOrderSubStatus.diagnosisPending,
        serviceId: 's1',
        serviceTitle: 'Perbaikan AC Inverter Split Sangat Panjang Sekali',
        providerId: 'p1',
        providerName: 'Bengkel Dingin Nusantara',
        brand: 'Daikin',
        issueDetails: 'AC tidak dingin dan menetes air di kamar tidur',
        addressStreet: 'Jl. Merdeka No. 10',
        cityCode: 'JKT',
        cityLabel: 'Jakarta Selatan',
        scheduleMode: 'HOME_VISIT',
        scheduledDateLabel: '2 Jan 2027',
        scheduledTimeLabel: '10:00',
        surveyFee: 150000,
      );

      for (final width in [320.0, 390.0]) {
        for (final scale in [1.0, 1.3, 2.0]) {
          await tester.pumpWidget(
            wrap(
              Padding(
                padding: const EdgeInsets.all(12),
                child: ServiceOrderCard(
                  order: svc,
                  onTap: () => cardTaps++,
                  onQuickAction: () => buttonTaps++,
                ),
              ),
              width: width,
              textScale: scale,
            ),
          );
          expect(tester.takeException(), isNull);
        }
      }

      await tester.tap(find.text('Bayar sekarang'));
      await tester.pump();
      expect(buttonTaps, 1);
      expect(cardTaps, 0);

      await tester.tap(find.text('Bengkel Dingin Nusantara'));
      await tester.pump();
      expect(cardTaps, 1);
      expect(buttonTaps, 1);
    });

    testWidgets(
      'product card shows +n produk lainnya & omits redundant buttons',
      (tester) async {
        final prod = ProductOrderSummaryModel(
          id: 'prd-1',
          orderNumber: 'PRD-1',
          status: ProductOrderStatus.dikirim,
          merchantId: 'm1',
          merchantName: 'Toko Suku Cadang Resmi',
          courierName: 'Kurir Toko',
          trackingCode: 'RESI-1',
          items: const [
            ProductOrderLineSummary(
              productId: 'p1',
              title: 'Kapasitor AC 35uF',
              variantName: '35uF',
              quantity: 2,
              unitPrice: 45000,
            ),
            ProductOrderLineSummary(
              productId: 'p2',
              title: 'Kabel Power',
              variantName: '2m',
              quantity: 1,
              unitPrice: 20000,
            ),
          ],
          shippingCost: 15000,
          totalAmount: 125000,
          orderedAtLabel: '1 Jan 2027',
        );
        await tester.pumpWidget(
          wrap(
            Padding(
              padding: const EdgeInsets.all(12),
              child: ProductOrderCard(order: prod),
            ),
            width: 320,
          ),
        );
        expect(find.text('+1 produk lainnya'), findsOneWidget);
        expect(find.text('×2'), findsOneWidget);
        expect(find.text('Lihat Detail'), findsNothing);
        expect(find.text('Chat Toko'), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );
  });

  group('U10 — Merged OrdersHubTab prevents ID collision', () {
    testWidgets('displays both service and product sharing id "SAME-1"', (
      tester,
    ) async {
      SharedPreferences.setMockInitialValues({
        AppSessionController.onboardingStorageKey: true,
        AppSessionController.sessionUserStorageKey: jsonEncode(
          MockAuthUsers.demoCustomer.toJson(),
        ),
      });
      final session = AppSessionController();
      await session.loadInitialState();
      final svcCtrl = ServiceOrderController(
        initialOrders: [
          ServiceOrderModel(
            id: 'SAME-1',
            orderNumber: 'SRV-SAME',
            mainStatus: ServiceOrderMainStatus.inProgress,
            subStatus: ServiceOrderSubStatus.executing,
            serviceId: 's1',
            serviceTitle: 'Servis Mesin Cuci',
            providerId: 'p1',
            providerName: 'Mitra Jaya',
            brand: 'LG',
            issueDetails: 'Bocoran selang',
            addressStreet: 'Jl. Kenanga',
            cityCode: 'JKT',
            cityLabel: 'Jakarta',
            scheduleMode: 'HOME_VISIT',
            scheduledDateLabel: '2 Jan 2027',
            scheduledTimeLabel: '09:00',
            surveyFee: 50000,
          ),
        ],
      );
      final prdCtrl = ProductOrderController(
        initialOrders: [
          ProductOrderModel(
            id: 'SAME-1',
            orderNumber: 'PRD-SAME',
            checkoutGroupId: 'CHK-1',
            canonicalStatus: CanonicalOrderStatus.delivering,
            paymentStatus: CheckoutPaymentStatus.paid,
            paymentChannel: ProductPaymentChannel.qris,
            merchantId: 'm1',
            merchantName: 'Toko Suku Cadang',
            courier: DeliveryCourierOption.merchantDelivery,
            shipmentId: 'SHP-1',
            trackingCode: 'TRK-1',
            recipientName: 'Budi',
            recipientPhone: '08123',
            addressStreet: 'Jl. Kenanga',
            cityLabel: 'Jakarta',
            items: const [
              ProductOrderLineSummary(
                productId: 'pr1',
                title: 'Selang Pembuangan',
                variantName: '2m',
                quantity: 1,
                unitPrice: 35000,
              ),
            ],
            itemsSubtotal: 35000,
            shippingFee: 10000,
            customerServiceFee: 0,
            customerPaymentFee: 0,
            customerTax: 0,
            totalAmount: 45000,
            distanceKm: 4.0,
            orderedAtLabel: '1 Jan 2027',
            createdAt: DateTime(2027, 1, 1),
          ),
        ],
      );

      await tester.pumpWidget(
        wrap(
          OrdersHubTab(
            session: session,
            serviceOrderController: svcCtrl,
            productOrderController: prdCtrl,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Servis Mesin Cuci'), findsOneWidget);
      expect(find.text('Selang Pembuangan'), findsOneWidget);
      expect(find.text('Pesan Jasa'), findsNothing);
    });
  });

  group('U16, U17 — Timeline & one-shot success check', () {
    testWidgets(
      'cancelled timeline shows no check icon; reduced motion works',
      (tester) async {
        await tester.pumpWidget(
          wrap(
            const CustomerPhaseTimeline(
              phases: CustomerStatusMapper.servicePhases,
              activePhaseIndex: null,
              isCancelledOrFailed: true,
              terminalBranchLabel: 'Dibatalkan',
              terminalBranchReason: 'Dibatalkan oleh pelanggan',
            ),
            disableAnimations: true,
          ),
        );
        expect(find.text('Dibatalkan'), findsOneWidget);
        expect(find.text('Saat ini'), findsNothing);

        await tester.pumpWidget(
          wrap(
            const CustomerSuccessCheck(eventKey: 'pay-1'),
            disableAnimations: true,
          ),
        );
        await tester.pump();
        expect(find.bySemanticsLabel('Berhasil'), findsOneWidget);
      },
    );
  });

  group('User follow-up fixes — expired, glass nav, S-Pay ref, compact AI', () {
    test('compactRef shortens UUID/ULID and preserves short readable refs', () {
      expect(CustomerFormatters.compactRef('RFN-2026-0102'), 'RFN-2026-0102');
      expect(
        CustomerFormatters.compactRef(
          'AS-REF-184cab28-ce84-4131-8306-6f4d8783bec9',
        ),
        'AS-REF-···83bec9',
      );
      expect(
        CustomerFormatters.compactRef('01MA9C1B3SD4C8DQ62FZAW88CH'),
        '···AW88CH',
      );
    });

    testWidgets(
      'expired service & product payments appear in Dibatalkan tab without Bayar sekarang',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          AppSessionController.onboardingStorageKey: true,
          AppSessionController.sessionUserStorageKey: jsonEncode(
            MockAuthUsers.demoCustomer.toJson(),
          ),
        });
        final session = AppSessionController();
        await session.loadInitialState();

        final svcCtrl = ServiceOrderController(
          initialOrders: [
            const ServiceOrderModel(
              id: 'svc-exp-1',
              orderNumber: '#SRV-EXP-1',
              mainStatus: ServiceOrderMainStatus.pendingPayment,
              subStatus: ServiceOrderSubStatus.paymentOverdue,
              serviceId: 's1',
              serviceTitle: 'Perbaikan AC Expired',
              providerId: 'p1',
              providerName: 'Bengkel Maju',
              brand: 'Daikin',
              issueDetails: 'Tidak dingin',
              addressStreet: 'Jl. Test',
              cityCode: 'JKT',
              cityLabel: 'Jakarta',
              scheduleMode: 'HOME_VISIT',
              scheduledDateLabel: '1 Jan 2027',
              scheduledTimeLabel: '10.00',
              surveyFee: 50000,
            ),
            ServiceOrderModel(
              id: 'svc-exp-2',
              orderNumber: '#SRV-EXP-2',
              mainStatus: ServiceOrderMainStatus.pendingPayment,
              subStatus: ServiceOrderSubStatus.diagnosisPending,
              serviceId: 's2',
              serviceTitle: 'Survei AC Lewat Deadline',
              providerId: 'p1',
              providerName: 'Bengkel Maju',
              brand: 'Sharp',
              issueDetails: 'Berisik',
              addressStreet: 'Jl. Test',
              cityCode: 'JKT',
              cityLabel: 'Jakarta',
              scheduleMode: 'HOME_VISIT',
              scheduledDateLabel: '1 Jan 2027',
              scheduledTimeLabel: '11.00',
              surveyFee: 50000,
              paymentDeadline: DateTime.now().subtract(
                const Duration(minutes: 15),
              ),
            ),
          ],
        );
        final prdCtrl = ProductOrderController(
          initialOrders: [
            ProductOrderModel(
              id: 'prd-exp-1',
              orderNumber: '#PRD-EXP-1',
              checkoutGroupId: 'chk-exp-1',
              canonicalStatus: CanonicalOrderStatus.paymentPending,
              paymentStatus: CheckoutPaymentStatus.pending,
              paymentChannel: ProductPaymentChannel.qris,
              courier: DeliveryCourierOption.gosend,
              trackingCode: '-',
              shipmentId: '',
              merchantId: 'm1',
              merchantName: 'Toko Suku Cadang',
              recipientName: 'Budi',
              recipientPhone: '0812',
              addressStreet: 'Jl. Test',
              cityLabel: 'Jakarta',
              items: const [
                ProductOrderLineSummary(
                  productId: 'p1',
                  title: 'Kapasitor Expired',
                  variantName: '35uF',
                  quantity: 1,
                  unitPrice: 70000,
                ),
              ],
              itemsSubtotal: 70000,
              shippingFee: 10000,
              customerServiceFee: 0,
              customerPaymentFee: 0,
              customerTax: 0,
              totalAmount: 80000,
              distanceKm: 2.0,
              orderedAtLabel: '1 Jan 2027',
              createdAt: DateTime(2026, 12, 30),
              paymentDeadline: DateTime.now().subtract(
                const Duration(hours: 2),
              ),
            ),
            ProductOrderModel(
              id: 'prd-exp-2',
              orderNumber: '#PRD-EXP-2',
              checkoutGroupId: 'chk-exp-2',
              canonicalStatus: CanonicalOrderStatus.paymentPending,
              paymentStatus: CheckoutPaymentStatus.expired,
              paymentChannel: ProductPaymentChannel.qris,
              courier: DeliveryCourierOption.gosend,
              trackingCode: '-',
              shipmentId: '',
              merchantId: 'm1',
              merchantName: 'Toko Suku Cadang',
              recipientName: 'Budi',
              recipientPhone: '0812',
              addressStreet: 'Jl. Test',
              cityLabel: 'Jakarta',
              items: const [
                ProductOrderLineSummary(
                  productId: 'p2',
                  title: 'Filter Status Expired',
                  variantName: 'Standard',
                  quantity: 1,
                  unitPrice: 50000,
                ),
              ],
              itemsSubtotal: 50000,
              shippingFee: 10000,
              customerServiceFee: 0,
              customerPaymentFee: 0,
              customerTax: 0,
              totalAmount: 60000,
              distanceKm: 2.0,
              orderedAtLabel: '1 Jan 2027',
              createdAt: DateTime.now(),
            ),
            ProductOrderModel(
              id: 'prd-exp-3',
              orderNumber: '#PRD-EXP-3',
              checkoutGroupId: 'chk-exp-3',
              canonicalStatus: CanonicalOrderStatus.paymentPending,
              paymentStatus: CheckoutPaymentStatus.pending,
              paymentChannel: ProductPaymentChannel.qris,
              courier: DeliveryCourierOption.gosend,
              trackingCode: '-',
              shipmentId: '',
              merchantId: 'm1',
              merchantName: 'Toko Suku Cadang',
              recipientName: 'Budi',
              recipientPhone: '0812',
              addressStreet: 'Jl. Test',
              cityLabel: 'Jakarta',
              items: const [
                ProductOrderLineSummary(
                  productId: 'p3',
                  title: 'Pipa Lewat 6 Jam',
                  variantName: '1m',
                  quantity: 1,
                  unitPrice: 40000,
                ),
              ],
              itemsSubtotal: 40000,
              shippingFee: 10000,
              customerServiceFee: 0,
              customerPaymentFee: 0,
              customerTax: 0,
              totalAmount: 50000,
              distanceKm: 2.0,
              orderedAtLabel: '1 Jan 2027',
              createdAt: DateTime.now().subtract(const Duration(hours: 8)),
            ),
          ],
        );

        tester.view.physicalSize = const Size(390, 2600);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.reset);

        await tester.pumpWidget(
          MaterialApp(
            theme: CustomerTheme.light(),
            home: MediaQuery(
              data: const MediaQueryData(size: Size(390, 2600)),
              child: Scaffold(
                body: OrdersHubTab(
                  session: session,
                  serviceOrderController: svcCtrl,
                  productOrderController: prdCtrl,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Excluded from Perlu tindakan
        await tester.ensureVisible(find.text('Perlu tindakan'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Perlu tindakan'));
        await tester.pumpAndSettle();
        expect(find.text('Perbaikan AC Expired'), findsNothing);
        expect(find.text('Survei AC Lewat Deadline'), findsNothing);
        expect(find.text('Kapasitor Expired'), findsNothing);
        expect(find.text('Filter Status Expired'), findsNothing);
        expect(find.text('Pipa Lewat 6 Jam'), findsNothing);

        // Excluded from Berlangsung
        await tester.ensureVisible(find.text('Berlangsung'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Berlangsung'));
        await tester.pumpAndSettle();
        expect(find.text('Perbaikan AC Expired'), findsNothing);
        expect(find.text('Survei AC Lewat Deadline'), findsNothing);
        expect(find.text('Kapasitor Expired'), findsNothing);
        expect(find.text('Filter Status Expired'), findsNothing);
        expect(find.text('Pipa Lewat 6 Jam'), findsNothing);

        // Included in Dibatalkan without Bayar sekarang CTA
        await tester.ensureVisible(find.text('Dibatalkan'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Dibatalkan'));
        await tester.pumpAndSettle();
        expect(find.text('Perbaikan AC Expired'), findsOneWidget);
        expect(find.text('Survei AC Lewat Deadline'), findsOneWidget);
        expect(find.text('Kapasitor Expired'), findsOneWidget);
        expect(find.text('Filter Status Expired'), findsOneWidget);
        expect(find.text('Pipa Lewat 6 Jam'), findsOneWidget);
        expect(find.text('Batas bayar berakhir'), findsNWidgets(5));
        expect(find.text('Bayar sekarang'), findsNothing);
      },
    );

    testWidgets(
      'floating glass bottom nav shows 5 tabs + separate Diagnosa button at 320px',
      (tester) async {
        var tabTapped = -1;
        var aiTapped = 0;
        await tester.pumpWidget(
          wrap(
            ServioCustomerBottomNav(
              currentIndex: 2,
              activeOrdersCount: 5,
              onTap: (i) => tabTapped = i,
              onAssistantTap: () => aiTapped += 1,
            ),
            width: 320,
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(
          find.byKey(const ValueKey('customer_bottom_diagnosa_btn')),
          findsOneWidget,
        );
        await tester.tap(
          find.byKey(const ValueKey('customer_bottom_diagnosa_btn')),
        );
        expect(aiTapped, 1);
        expect(tabTapped, -1);

        await tester.tap(find.text('Jasa'));
        expect(tabTapped, 1);
      },
    );

    testWidgets(
      'AiDiscoveryTab compactMode omits big header, omits voice copy, collapses chips after user sends',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          AppSessionController.onboardingStorageKey: true,
          AppSessionController.sessionUserStorageKey: jsonEncode(
            MockAuthUsers.demoCustomer.toJson(),
          ),
        });
        final session = AppSessionController();
        await session.loadInitialState();
        final aiCtrl = createSeededAiController(thinkingDelay: Duration.zero);

        await tester.pumpWidget(
          wrap(
            AiDiscoveryTab(
              session: session,
              controller: aiCtrl,
              compactMode: true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.byKey(const ValueKey('ai_studio_gradient_header')),
          findsNothing,
        );
        expect(find.textContaining('rekaman suara'), findsNothing);
        expect(find.byKey(const ValueKey('ai_quick_chip_0')), findsOneWidget);

        await aiCtrl.sendMessage('AC tidak dingin');
        await tester.pumpAndSettle();

        expect(find.byKey(const ValueKey('ai_quick_chip_0')), findsNothing);
      },
    );

    testWidgets(
      'completed reviewed ProductOrderCard shows Lihat Penilaian and Beli Lagi actions matching ServiceOrderCard',
      (tester) async {
        final pushed = <String>[];
        final prod = const ProductOrderSummaryModel(
          id: 'prd-done-1',
          orderNumber: 'PRD-DONE-1',
          status: ProductOrderStatus.selesai,
          merchantId: 'm1',
          merchantName: 'Sinar AC & Sparepart Glodok',
          courierName: 'GoSend',
          trackingCode: '-',
          items: [
            ProductOrderLineSummary(
              productId: 'p-baut-1',
              title: 'baut',
              variantName: 'Varian Standard',
              quantity: 1,
              unitPrice: 11000,
            ),
          ],
          shippingCost: 0,
          totalAmount: 11000,
          orderedAtLabel: '31/12/2026 02:53',
          customerRating: 5,
        );

        await tester.pumpWidget(
          MaterialApp(
            theme: CustomerTheme.light(),
            onGenerateRoute: (settings) {
              pushed.add(settings.name ?? '');
              return MaterialPageRoute<void>(
                builder: (_) => const Scaffold(body: Text('target')),
              );
            },
            home: Scaffold(
              body: Padding(
                padding: const EdgeInsets.all(12),
                child: ProductOrderCard(order: prod),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Lihat Penilaian'), findsOneWidget);
        expect(find.text('Beli Lagi'), findsOneWidget);

        await tester.tap(find.text('Lihat Penilaian'));
        await tester.pumpAndSettle();
        expect(pushed.last, '/reviews/prd-done-1');

        Navigator.of(tester.element(find.text('target'))).pop();
        await tester.pumpAndSettle();
        await tester.tap(find.text('Beli Lagi'));
        await tester.pumpAndSettle();
        expect(pushed.last, '/products/p-baut-1');
      },
    );
  });
}
