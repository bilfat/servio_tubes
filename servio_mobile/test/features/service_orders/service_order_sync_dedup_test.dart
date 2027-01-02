import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/features/service_orders/controllers/service_order_controller.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_enums.dart';
import 'package:servio_mobile/features/service_orders/models/service_order_models.dart';
import 'package:servio_mobile/features/service_orders/services/order_jasa_api_service.dart';

class _FakeOrderJasaApiService extends OrderJasaApiService {
  _FakeOrderJasaApiService({
    required this.onFetchOrders,
  }) : super(baseUrl: 'http://127.0.0.1:8007/api/v1');

  final Future<List<ServiceOrderModel>> Function() onFetchOrders;
  int fetchOrdersCalls = 0;

  @override
  Future<List<ServiceOrderModel>> fetchOrders({
    String? status,
    int perPage = 30,
  }) {
    fetchOrdersCalls += 1;
    return onFetchOrders();
  }
}

ServiceOrderModel _sampleOrder(String id) => ServiceOrderModel(
  id: id,
  orderNumber: 'ORD-$id',
  mainStatus: ServiceOrderMainStatus.completed,
  subStatus: ServiceOrderSubStatus.completedNormal,
  serviceId: 'svc-1',
  serviceTitle: 'Kelistrikan & Panel Listrik',
  providerId: 'prv-1',
  providerName: 'PT Servio Mandiri Teknik',
  brand: 'Panel Rumah',
  issueDetails: 'rusakkkk',
  addressStreet: 'Jl. Contoh No. 1',
  cityCode: 'JKT',
  cityLabel: 'Jakarta',
  scheduleMode: 'SLOT',
  scheduledDateLabel: '02/01/2027',
  scheduledTimeLabel: '16:56',
  surveyFee: 30000,
  isSurveyPaid: true,
  isExecutionPaid: true,
);

void main() {
  test('ServiceOrderController deduplicates concurrent syncOrdersFromRemote calls', () async {
    final completer = Completer<List<ServiceOrderModel>>();
    final fakeApi = _FakeOrderJasaApiService(
      onFetchOrders: () => completer.future,
    );
    final controller = ServiceOrderController(
      apiService: fakeApi,
      canUseRemote: () => true,
    );

    final f1 = controller.syncOrdersFromRemote();
    final f2 = controller.syncOrdersFromRemote();
    final f3 = controller.syncOrdersFromRemote(silent: true);

    expect(fakeApi.fetchOrdersCalls, 1);

    completer.complete([_sampleOrder('101')]);
    await Future.wait([f1, f2, f3]);

    expect(fakeApi.fetchOrdersCalls, 1);
    expect(controller.orders.length, 1);
    expect(controller.syncError, isNull);
    expect(controller.hasSyncedRemote, isTrue);

    controller.dispose();
  });

  test('Silent background sync error preserves loaded orders without surfacing banner error', () async {
    var shouldFail = false;
    final fakeApi = _FakeOrderJasaApiService(
      onFetchOrders: () async {
        if (shouldFail) {
          throw Exception('ClientException: Failed to fetch');
        }
        return [_sampleOrder('101')];
      },
    );
    final controller = ServiceOrderController(
      apiService: fakeApi,
      canUseRemote: () => true,
    );

    await controller.syncOrdersFromRemote();
    expect(controller.orders.length, 1);
    expect(controller.syncError, isNull);

    shouldFail = true;
    await controller.syncOrdersFromRemote(silent: true);
    expect(controller.orders.length, 1);
    expect(controller.syncError, isNull);

    // Explicit non-silent refresh still surfaces the error.
    await controller.syncOrdersFromRemote(silent: false);
    expect(controller.syncError, isNotNull);

    controller.dispose();
  });
}
