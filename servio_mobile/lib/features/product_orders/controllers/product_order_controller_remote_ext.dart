part of 'product_order_controller.dart';

Future<CheckoutGroupModel?> _verifyCheckoutPaymentRemote(
  ProductOrderController self,
  String checkoutId,
) async {
  if (!self.hasRemoteSupport) return self.verifyCheckoutPayment(checkoutId);
  final idx = self._indexOfCheckout(checkoutId);
  if (idx < 0) return null;

  try {
    self._syncError = null;
    final resolvedId = self._checkouts[idx].id;
    var intentMeta = self._paymentIntents[resolvedId];
    intentMeta ??= await self.loadCheckoutPaymentMetaRemote(resolvedId);
    if (self._financeApiService != null &&
        intentMeta?.financePaymentId != null &&
        intentMeta!.financePaymentId!.isNotEmpty) {
      final synced = await self._financeApiService.syncPaymentStatus(
        intentMeta.financePaymentId!,
      );
      final nextStatus = synced.status.trim().toUpperCase();
      if (nextStatus == 'PAID') {
        final paidCheckout = self._checkouts[idx].copyWith(
          paymentStatus: CheckoutPaymentStatus.paid,
        );
        self._checkouts[idx] = paidCheckout;
        await self.syncOrdersFromRemote();
        self._safeNotify();
        return paidCheckout;
      }
      if (nextStatus == 'FAILED' ||
          nextStatus == 'EXPIRED' ||
          nextStatus == 'CANCELLED' ||
          nextStatus == 'VOIDED') {
        final mappedStatus = switch (nextStatus) {
          'EXPIRED' => CheckoutPaymentStatus.expired,
          'CANCELLED' || 'VOIDED' => CheckoutPaymentStatus.cancelled,
          _ => CheckoutPaymentStatus.failed,
        };
        final updatedCheckout = self._checkouts[idx].copyWith(
          paymentStatus: mappedStatus,
        );
        self._checkouts[idx] = updatedCheckout;
        await self.syncOrdersFromRemote();
        self._safeNotify();
        return updatedCheckout;
      }
      return self._checkouts[idx];
    }

    final remoteCheckout = await self._apiService!.fetchCheckout(checkoutId);
    if (remoteCheckout != null) {
      self._upsertCheckout(remoteCheckout);
      if (remoteCheckout.paymentStatus == CheckoutPaymentStatus.paid) {
        await self.syncOrdersFromRemote();
      }
      self._safeNotify();
      return remoteCheckout;
    }
    return null;
  } catch (error) {
    self._syncError = error.toString();
    self._safeNotify();
    return null;
  }
}

Future<CheckoutGroupModel?> _cancelUnpaidCheckoutRemote(
  ProductOrderController self,
  String checkoutId, {
  required String reason,
}) async {
  if (!self.hasRemoteSupport) {
    return self.cancelUnpaidCheckout(checkoutId, reason: reason);
  }
  try {
    await self._apiService!.cancelUnpaidCheckout(checkoutId, reason: reason);
    final result = self.cancelUnpaidCheckout(checkoutId, reason: reason);
    unawaited(self.syncOrdersFromRemote());
    return result;
  } catch (error) {
    self._syncError = error.toString();
    self._safeNotify();
    return null;
  }
}

Future<ProductOrderModel?> _confirmDeliveredRemote(
  ProductOrderController self,
  String orderId,
) async {
  if (!self.hasRemoteSupport) return self.confirmDelivered(orderId);
  try {
    final updated = await self._apiService!.confirmReceived(orderId);
    self._upsertOrder(updated);
    self._syncError = null;
    self._safeNotify();
    return updated;
  } catch (error) {
    self._syncError = error.toString();
    self._safeNotify();
    return null;
  }
}

Future<ProductOrderModel?> _cancelOrderRemote(
  ProductOrderController self,
  String orderId, {
  required String reason,
  String reasonCode = 'CUSTOMER_CHANGED_MIND',
}) async {
  if (!self.hasRemoteSupport) {
    return self.cancelConfirmedOrder(orderId, reason: reason);
  }
  try {
    final updated = await self._apiService!.cancelOrder(
      orderId,
      reasonCode: reasonCode,
      note: reason,
    );
    self._upsertOrder(updated);
    self._syncError = null;
    self._safeNotify();
    return updated;
  } catch (error) {
    self._syncError = error.toString();
    self._safeNotify();
    return null;
  }
}

Future<ProductOrderModel?> _requestCancellationRemote(
  ProductOrderController self,
  String orderId, {
  required String reason,
  String reasonCode = 'CUSTOMER_CHANGED_MIND',
}) async {
  if (!self.hasRemoteSupport) {
    return self.requestCancellationProcessing(orderId, reason: reason);
  }
  try {
    await self._apiService!.requestCancellation(
      orderId,
      reasonCode: reasonCode,
      note: reason,
    );
    final updated = self.requestCancellationProcessing(orderId, reason: reason);
    unawaited(self.syncOrderDetailRemote(orderId));
    return updated;
  } catch (error) {
    self._syncError = error.toString();
    self._safeNotify();
    return null;
  }
}
