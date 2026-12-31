part of 'product_order_controller.dart';

bool _mergeProductReviewsInPlace(
  ProductOrderController self,
  List<OrderReviewRecordModel> reviews,
) {
  if (reviews.isEmpty) return false;
  final byOrderId = <String, OrderReviewRecordModel>{
    for (final r in reviews)
      if (r.isSubmitted && r.orderId.isNotEmpty) r.orderId: r,
  };
  if (byOrderId.isEmpty) return false;
  var changed = false;
  for (var i = 0; i < self._orders.length; i++) {
    final order = self._orders[i];
    final rev = byOrderId[order.id];
    if (rev == null) continue;
    final nextRating = rev.itemRating > 0 ? rev.itemRating : rev.partnerRating;
    final nextReply = rev.partnerReply?.trim();
    final nextReplyAt = rev.partnerReplyAtLabel?.trim();
    final nextReviewText = rev.comment.trim();
    final needsUpdate =
        order.customerRating != nextRating ||
        order.customerReview !=
            (nextReviewText.isEmpty ? order.customerReview : nextReviewText) ||
        order.partnerReviewReply !=
            (nextReply?.isNotEmpty == true
                ? nextReply
                : order.partnerReviewReply) ||
        order.partnerReviewReplyAtLabel !=
            (nextReplyAt?.isNotEmpty == true
                ? nextReplyAt
                : order.partnerReviewReplyAtLabel) ||
        (order.customerReviewPhotos.isEmpty && rev.photoLabels.isNotEmpty);
    if (!needsUpdate) continue;
    self._orders[i] = order.copyWith(
      customerRating: nextRating > 0 ? nextRating : null,
      customerReview: nextReviewText.isNotEmpty
          ? nextReviewText
          : order.customerReview,
      customerMerchantRating: rev.partnerRating > 0
          ? rev.partnerRating
          : order.customerMerchantRating,
      customerReviewTags: rev.selectedTags.isNotEmpty
          ? rev.selectedTags
          : order.customerReviewTags,
      customerReviewPhotos: rev.photoLabels.isNotEmpty
          ? rev.photoLabels
          : order.customerReviewPhotos,
      customerReviewedAtLabel: rev.submittedAtLabel.isNotEmpty
          ? rev.submittedAtLabel
          : order.customerReviewedAtLabel,
      partnerReviewReply: (nextReply != null && nextReply.isNotEmpty)
          ? nextReply
          : order.partnerReviewReply,
      partnerReviewReplyAtLabel:
          (nextReplyAt != null && nextReplyAt.isNotEmpty)
          ? nextReplyAt
          : order.partnerReviewReplyAtLabel,
    );
    changed = true;
  }
  return changed;
}

Future<CheckoutQuoteDto?> _quoteCheckoutRemote(
  ProductOrderController self, {
  required String addressId,
  List<String>? cartItemIds,
  Map<String, dynamic>? buyNowItem,
  Map<String, String>? merchantNotes,
}) async {
  if (!self.hasRemoteSupport) return null;
  try {
    final quote = await self._apiService!.quoteCheckout(
      addressId: addressId,
      cartItemIds: buyNowItem != null ? null : cartItemIds,
      buyNowItem: buyNowItem,
      merchantNotes: merchantNotes,
    );
    self._syncError = null;
    return quote;
  } catch (error) {
    self._syncError = error.toString();
    self._safeNotify();
    rethrow;
  }
}

CheckoutGroupModel? _createBuyNowCheckout(
  ProductOrderController self, {
  required CartLineItem item,
  required String recipientName,
  required String recipientPhone,
  required String addressStreet,
  required String cityLabel,
  required double customerLatitude,
  required double customerLongitude,
  required ProductPaymentChannel paymentChannel,
  required Map<String, DeliveryCourierOption> courierByMerchant,
  required Map<String, String> merchantNotes,
  required bool includeGatewayFee,
}) {
  var nextOrderSeq = self._nextOrderSeq;
  final result = ProductCheckoutBuilder.buildFromCart(
    selectedItems: <CartLineItem>[item.copyWith(selected: true)],
    checkoutSequence: self._nextCheckoutSeq,
    nextOrderSequence: () => nextOrderSeq++,
    recipientName: recipientName,
    recipientPhone: recipientPhone,
    addressStreet: addressStreet,
    cityLabel: cityLabel,
    customerLatitude: customerLatitude,
    customerLongitude: customerLongitude,
    paymentChannel: paymentChannel,
    courierByMerchant: courierByMerchant,
    merchantNotes: merchantNotes,
    includeGatewayFee: includeGatewayFee,
  );
  if (result == null) return null;

  self._nextCheckoutSeq++;
  self._nextOrderSeq = nextOrderSeq;

  self._checkouts.insert(0, result.checkout);
  for (final order in result.orders.reversed) {
    self._orders.insert(0, order);
  }
  self._safeNotify();
  return result.checkout;
}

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
