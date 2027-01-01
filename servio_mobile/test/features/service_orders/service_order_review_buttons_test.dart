import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/router/route_names.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/after_sales/models/after_sales_models.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/widgets/service_order_card.dart';

ServiceOrderModel _buildCompletedServiceOrder({
  required String id,
  required String serviceId,
  int? customerRating,
}) {
  return ServiceOrderModel(
    id: id,
    orderNumber: '#SO-$id',
    serviceId: serviceId,
    serviceTitle: 'SERVIO Demo Jasa AC',
    providerId: 'prov-1',
    providerName: 'PT Servio Mandiri Teknik',
    brand: 'Daikin',
    issueDetails: 'Cuci AC rutin',
    cityCode: 'JKT',
    scheduleMode: 'SCHEDULED',
    serviceMode: 'HOME_VISIT',
    scheduledDateLabel: '22/12/2026',
    scheduledTimeLabel: '10:00',
    addressStreet: 'Jl. Sudirman 45',
    cityLabel: 'Jakarta Selatan',
    mainStatus: ServiceOrderMainStatus.completed,
    subStatus: ServiceOrderSubStatus.completedNormal,
    surveyFee: 150000,
    isSurveyPaid: true,
    isExecutionPaid: true,
    customerRating: customerRating,
    updatedAt: DateTime(2026, 12, 22, 10),
  );
}

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  testWidgets(
    'completed unreviewed service order renders Nilai button only',
    (tester) async {
      final pushed = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          onGenerateRoute: (settings) {
            if (settings.name != null) pushed.add(settings.name!);
            return MaterialPageRoute<void>(
              builder: (_) => Scaffold(body: Text('Route: ${settings.name}')),
            );
          },
          home: Scaffold(
            body: ServiceOrderCard(
              order: _buildCompletedServiceOrder(
                id: 'ord-unrev',
                serviceId: 'srv-ac-1',
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Nilai'), findsOneWidget);
      expect(find.text('Beli Lagi'), findsNothing);
      expect(find.text('Lihat Penilaian'), findsNothing);

      await tester.tap(find.text('Nilai'));
      await tester.pumpAndSettle();
      expect(pushed.last, RouteNames.orderReview('ord-unrev'));
    },
  );

  testWidgets(
    'completed reviewed service order renders Lihat Penilaian and Beli Lagi',
    (tester) async {
      final pushed = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          onGenerateRoute: (settings) {
            if (settings.name != null) pushed.add(settings.name!);
            return MaterialPageRoute<void>(
              builder: (_) => Scaffold(body: Text('Route: ${settings.name}')),
            );
          },
          home: Scaffold(
            body: ServiceOrderCard(
              order: _buildCompletedServiceOrder(
                id: 'ord-rev',
                serviceId: 'srv-ac-1',
                customerRating: 5,
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Nilai'), findsNothing);
      expect(find.text('Lihat Penilaian'), findsOneWidget);
      expect(find.text('Beli Lagi'), findsOneWidget);

      await tester.tap(find.text('Lihat Penilaian'));
      await tester.pumpAndSettle();
      expect(pushed.last, RouteNames.orderReview('ord-rev'));

      Navigator.of(
        tester.element(find.text('Route: ${RouteNames.orderReview('ord-rev')}')),
      ).pop();
      await tester.pumpAndSettle();

      await tester.tap(find.text('Beli Lagi'));
      await tester.pumpAndSettle();
      expect(pushed.last, RouteNames.serviceDetail('srv-ac-1'));
    },
  );

  test('applyRemoteReviews marks completed service order as reviewed', () {
    final controller = ServiceOrderController(
      initialOrders: <ServiceOrderModel>[
        _buildCompletedServiceOrder(id: 'ord-sync', serviceId: 'srv-ac-1'),
      ],
    );
    addTearDown(controller.dispose);

    expect(controller.findOrderById('ord-sync')!.isReviewed, isFalse);

    controller.applyRemoteReviews(const <OrderReviewRecordModel>[
      OrderReviewRecordModel(
        orderId: 'ord-sync',
        orderNumber: '#SO-ord-sync',
        title: 'SERVIO Demo Jasa AC',
        partnerName: 'PT Servio Mandiri Teknik',
        technicianName: 'Ahmad Teknisi',
        isServiceOrder: true,
        isSubmitted: true,
        itemRating: 5,
        partnerRating: 5,
        technicianRating: 5,
        comment: 'Bagus sekali',
        submittedAtLabel: '02/01/2027 02:07',
      ),
    ]);

    final updated = controller.findOrderById('ord-sync')!;
    expect(updated.isReviewed, isTrue);
    expect(updated.customerRating, 5);
    expect(updated.customerWorkerRating, 5);
  });
}
