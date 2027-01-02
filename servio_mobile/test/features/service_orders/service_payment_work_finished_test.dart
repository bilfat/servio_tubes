import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/customer_ui/theme/customer_theme.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/screens/service_payment_screen.dart';

void main() {
  testWidgets(
    'ServicePaymentScreen shows Menunggu Bayar for unpaid workFinished order',
    (tester) async {
      final controller = ServiceOrderController(
        initialOrders: [
          const ServiceOrderModel(
            id: 'ord-wf-unpaid',
            orderNumber: 'SO-20270102-138RFS',
            mainStatus: ServiceOrderMainStatus.inProgress,
            subStatus: ServiceOrderSubStatus.workFinished,
            serviceId: 'svc-1',
            serviceTitle: 'Kelistrikan & Panel Listrik',
            providerId: 'prov-1',
            providerName: 'PT Servio Mandiri Teknik',
            brand: 'Panel',
            issueDetails: 'rusakkkk',
            addressStreet: 'Jl. Test',
            cityCode: 'JKT-SELATAN',
            cityLabel: 'Jakarta Selatan',
            scheduleMode: 'SEKARANG',
            scheduledDateLabel: '02/01/2027',
            scheduledTimeLabel: '16:56',
            surveyFee: 0,
            isSurveyPaid: true,
            isExecutionPaid: false,
            diagnosis: ServiceOrderDiagnosis(
              version: 1,
              findings: 'Perlu perbaikan panel',
              rootCause: 'Kabel longgar',
              damagePhotoLabels: <String>[],
              workItems: [
                ServiceOrderWorkItem(
                  id: 'w-1',
                  title: 'Biaya Jasa Pengerjaan',
                  description: 'Perbaikan',
                  price: 20000,
                ),
              ],
              spareparts: [
                ServiceOrderSparepartItem(
                  id: 'sp-1',
                  name: 'Sparepart',
                  sku: 'SP-1',
                  quantity: 1,
                  baseUnitPrice: 10000,
                  source: SparepartSource.provider,
                ),
              ],
            ),
          ),
        ],
      );
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        MaterialApp(
          theme: CustomerTheme.light(),
          home: ServicePaymentScreen(
            paymentId: 'ord-wf-unpaid',
            serviceOrderController: controller,
          ),
        ),
      );
      await tester.pump();

      expect(find.text('Menunggu Bayar'), findsOneWidget);
      // Only the survey history sub-badge says Lunas, not the top payment header.
      expect(find.text('Lunas'), findsOneWidget);
      expect(find.text('Pembayaran Sudah Selesai', skipOffstage: false), findsNothing);
      expect(find.text('Cek Status Pembayaran', skipOffstage: false), findsOneWidget);
      expect(find.text('Sisa Tagihan Pelunasan', skipOffstage: false), findsOneWidget);
      expect(find.text('Rp 30.000', skipOffstage: false), findsWidgets);
    },
  );
}
