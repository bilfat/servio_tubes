import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../fixtures/mock_auth_users.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/after_sales/controllers/after_sales_controller.dart';
import 'package:servio_mobile/features/after_sales/models/after_sales_models.dart';
import 'package:servio_mobile/features/after_sales/screens/my_reviews_hub_screen.dart';
import 'package:servio_mobile/features/after_sales/services/after_sales_json_mappers.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/product_orders/controllers/product_order_controller.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_models.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/order_hub_filters.dart';
import 'package:servio_mobile/features/service_orders/models/product_order_summary_model.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/screens/orders_hub_tab.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  group('Review mapping & unified hub parity', () {
    test('mapReviewSubmission reads reply.text from backend and media_refs', () {
      final rec = mapReviewSubmission({
        'source_kind': 'GOODS',
        'source_order_id': 'ord-goods-1',
        'order_number': 'ORD-001',
        'title': 'Kapasitor AC',
        'partner_name': 'Toko Dingin',
        'submitted_at': '2026-12-30T10:00:00Z',
        'entries': [
          {
            'target_type': 'PRODUCT',
            'rating': 5,
            'text': 'Barang mantap dan ori',
            'media_refs': ['https://cdn.example.com/rev1.jpg'],
            'reply': {
              'text': 'Terima kasih sudah berbelanja!',
              'created_at': '2026-12-30T11:00:00Z',
            },
          },
          {
            'target_type': 'MERCHANT',
            'rating': 5,
          },
        ],
      });

      expect(rec.isSubmitted, isTrue);
      expect(rec.itemRating, 5);
      expect(rec.partnerRating, 5);
      expect(rec.comment, 'Barang mantap dan ori');
      expect(rec.photoLabels, ['https://cdn.example.com/rev1.jpg']);
      expect(rec.partnerReply, 'Terima kasih sudah berbelanja!');
    });

    test('completed product order always maps to selesai hub tab', () {
      expect(
        CanonicalOrderStatus.completed.toHubStatus(isReviewed: false),
        ProductOrderStatus.selesai,
      );
      expect(
        CanonicalOrderStatus.completed.toHubStatus(isReviewed: true),
        ProductOrderStatus.selesai,
      );
    });

    testWidgets('OrdersHubTab hides Penilaian tab and shows Nilai on unreviewed Selesai card', (tester) async {
      final session = AppSessionController();
      await session.loginDemoRole(ServioRole.customer);
      final productCtrl = ProductOrderController(
        initialOrders: [
          ProductOrderModel(
            id: 'prd-unrev',
            orderNumber: 'ORD-UNREV',
            checkoutGroupId: 'chk-1',
            canonicalStatus: CanonicalOrderStatus.completed,
            paymentStatus: CheckoutPaymentStatus.paid,
            paymentChannel: ProductPaymentChannel.qris,
            createdAt: DateTime(2026, 12, 29),
            merchantId: 'mrc-1',
            merchantName: 'Toko AC Glodok',
            courier: DeliveryCourierOption.merchantDelivery,
            trackingCode: '-',
            shipmentId: 'shp-1',
            distanceKm: 2.0,
            recipientName: 'Ahmad',
            recipientPhone: '081234',
            addressStreet: 'Jl. Test',
            cityLabel: 'Jakarta',
            items: const [
              ProductOrderLineSummary(
                productId: 'p1',
                title: 'Filter AC',
                variantName: 'Standar',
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
          ),
          ProductOrderModel(
            id: 'prd-rev',
            orderNumber: 'ORD-REV',
            checkoutGroupId: 'chk-2',
            canonicalStatus: CanonicalOrderStatus.completed,
            paymentStatus: CheckoutPaymentStatus.paid,
            paymentChannel: ProductPaymentChannel.qris,
            createdAt: DateTime(2026, 12, 28),
            merchantId: 'mrc-1',
            merchantName: 'Toko AC Glodok',
            courier: DeliveryCourierOption.merchantDelivery,
            trackingCode: '-',
            shipmentId: 'shp-2',
            distanceKm: 2.0,
            recipientName: 'Ahmad',
            recipientPhone: '081234',
            addressStreet: 'Jl. Test',
            cityLabel: 'Jakarta',
            items: const [
              ProductOrderLineSummary(
                productId: 'p2',
                title: 'Freon R32',
                variantName: '1 Kg',
                quantity: 1,
                unitPrice: 80000,
              ),
            ],
            itemsSubtotal: 80000,
            shippingFee: 10000,
            customerServiceFee: 0,
            customerPaymentFee: 0,
            customerTax: 0,
            totalAmount: 90000,
            customerRating: 5,
            customerReview: 'Mantap!',
          ),
        ],
      );
      addTearDown(session.dispose);
      addTearDown(productCtrl.dispose);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: OrdersHubTab(
            session: session,
            productOrderController: productCtrl,
            initialDomain: OrderHubDomain.product,
            initialProductTab: ProductOrderStatus.selesai,
            showScaffoldAppBar: true,
            lockDomain: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Penilaian tab chip is removed.
      expect(find.text('Penilaian'), findsNothing);
      // Both reviewed and unreviewed completed orders appear in Selesai.
      expect(find.text('Filter AC'), findsOneWidget);
      expect(find.text('Freon R32'), findsOneWidget);
      // Only the unreviewed order shows the Nilai button.
      expect(find.text('Nilai'), findsOneWidget);
      expect(find.text('Dinilai 5★'), findsOneWidget);
    });

    testWidgets('MyReviewsHubScreen combines Goods & Services in Belum Dinilai and Penilaian Saya with reply', (tester) async {
      final productCtrl = ProductOrderController(
        initialOrders: [
          ProductOrderModel(
            id: 'prd-u1',
            orderNumber: 'ORD-P1',
            checkoutGroupId: 'chk-1',
            canonicalStatus: CanonicalOrderStatus.completed,
            paymentStatus: CheckoutPaymentStatus.paid,
            paymentChannel: ProductPaymentChannel.qris,
            createdAt: DateTime(2026, 12, 29),
            merchantId: 'mrc-1',
            merchantName: 'Toko Sparepart Jaya',
            courier: DeliveryCourierOption.merchantDelivery,
            trackingCode: '-',
            shipmentId: 'shp-1',
            distanceKm: 2.0,
            recipientName: 'Ahmad',
            recipientPhone: '081234',
            addressStreet: 'Jl. Test',
            cityLabel: 'Jakarta',
            items: const [
              ProductOrderLineSummary(
                productId: 'p1',
                title: 'Remote AC Universal',
                variantName: 'Putih',
                quantity: 1,
                unitPrice: 45000,
              ),
            ],
            itemsSubtotal: 45000,
            shippingFee: 10000,
            customerServiceFee: 0,
            customerPaymentFee: 0,
            customerTax: 0,
            totalAmount: 55000,
          ),
        ],
      );
      final serviceCtrl = ServiceOrderController(
        initialOrders: [
          ServiceOrderModel(
            id: 'srv-u1',
            orderNumber: 'SRV-001',
            serviceId: 'svc-1',
            serviceTitle: 'Cuci AC Split 1 PK',
            categoryName: 'AC',
            brand: 'Daikin',
            providerId: 'prv-1',
            providerName: 'Bengkel Sejuk Abadi',
            addressStreet: 'Jl. Mawar',
            cityCode: 'JKT',
            cityLabel: 'Jakarta',
            scheduleMode: 'SCHEDULED',
            scheduledDateLabel: '29 Des 2026',
            scheduledTimeLabel: '10:00',
            createdAtLabel: '29 Des 2026',
            issueDetails: 'Kurang dingin',
            mainStatus: ServiceOrderMainStatus.completed,
            subStatus: ServiceOrderSubStatus.completedNormal,
            surveyFee: 0,
          ),
        ],
      );
      final afterSales = AfterSalesController(
        initialReviews: [
          const OrderReviewRecordModel(
            orderId: 'prd-done',
            orderNumber: 'ORD-DONE',
            title: 'Kapasitor AC 2uF',
            partnerName: 'Sinar AC Glodok',
            isServiceOrder: false,
            isSubmitted: true,
            itemRating: 5,
            partnerRating: 5,
            comment: 'Pengiriman cepat sekali!',
            partnerReply: 'Terima kasih atas ulasannya kak!',
            submittedAtLabel: '30 Des 2026',
          ),
        ],
      );
      addTearDown(productCtrl.dispose);
      addTearDown(serviceCtrl.dispose);
      addTearDown(afterSales.dispose);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: MyReviewsHubScreen(
            afterSalesController: afterSales,
            productOrderController: productCtrl,
            serviceOrderController: serviceCtrl,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Belum Dinilai (2)'), findsOneWidget);
      expect(find.text('Penilaian Saya (1)'), findsOneWidget);
      expect(find.text('Remote AC Universal'), findsOneWidget);
      expect(find.text('Cuci AC Split 1 PK'), findsOneWidget);

      // Filter by Jasa
      await tester.tap(find.text('Jasa').first);
      await tester.pumpAndSettle();
      expect(find.text('Remote AC Universal'), findsNothing);
      expect(find.text('Cuci AC Split 1 PK'), findsOneWidget);

      // Switch to Penilaian Saya tab
      await tester.tap(find.text('Semua').first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Penilaian Saya (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Kapasitor AC 2uF'), findsOneWidget);
      expect(find.text('Sinar AC Glodok'), findsOneWidget);
      expect(find.text('Pengiriman cepat sekali!'), findsOneWidget);
      expect(find.text('Terima kasih atas ulasannya kak!'), findsOneWidget);
    });
  });
}
