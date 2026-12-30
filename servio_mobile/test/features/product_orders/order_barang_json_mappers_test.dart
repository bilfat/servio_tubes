import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/features/product_orders/models/product_order_enums.dart';
import 'package:servio_mobile/features/product_orders/services/order_barang_json_mappers.dart';

void main() {
  group('mapProductOrder POD and courier mapping', () {
    test('parses JSON proof_reference with data URI photo without exposing raw JSON', () {
      const dataUri =
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      final order = mapProductOrder({
        'id': 'ord-1',
        'order_number': 'ORD-20261230-ZQGOGD',
        'status': 'DELIVERED',
        'created_at': '2026-12-30T10:00:00Z',
        'delivered_at': '2026-12-30T20:11:00Z',
        'merchant_org_id': 'mrc-1',
        'merchant_display_snapshot': {'name': 'Sinar AC & Sparepart Glodok'},
        'recipient_snapshot': {
          'recipient_name': 'Ahmad Fauzi',
          'phone': '081234567890',
        },
        'address_snapshot': {
          'address_line': 'Jl. Hayam Wuruk No. 12',
          'city': 'Jakarta Barat',
        },
        'shipping_snapshot': {'distance_km': 4.2},
        'items': [
          {
            'id': 'item-1',
            'product_id': 'prd-1',
            'product_image_ref': 'https://cdn.example.com/filter-ac.jpg',
            'product_snapshot': {'name': 'Filter AC'},
            'variant_snapshot': {'name': 'Standar'},
            'quantity': 1,
            'unit_price_idr': 75000,
          },
        ],
        'delivery': {
          'id': 'del-1',
          'courier_method': 'KURIR_TOKO',
          'courier_name_ciphertext': 'Pak Budi',
          'courier_phone_ciphertext': '0812-3456-7890',
          'notes': 'Titip ke satpam',
          'recipient_name': 'Ahmad Fauzi',
          'delivered_at': '2026-12-30T20:11:00Z',
          'proof_reference': jsonEncode({
            'proof_type': 'Foto Serah Terima Paket',
            'notes': 'Paket diterima dalam kondisi baik',
            'photo_url': dataUri,
          }),
          'events': [
            {
              'event_type': 'PACKAGE_PICKED_UP',
              'occurred_at': '2026-12-30T20:10:00Z',
            },
            {
              'event_type': 'DELIVERED_TO_RECIPIENT',
              'occurred_at': '2026-12-30T20:11:00Z',
            },
          ],
          'attempts': [
            {
              'attempt_no': 1,
              'failure_reason_code': 'Penerima tidak di lokasi',
              'attempted_at': '2026-12-30T19:00:00Z',
              'note': 'Akan dikirim ulang',
            },
          ],
        },
      });

      expect(order.courier, DeliveryCourierOption.merchantDelivery);
      expect(order.courierDriverName, 'Pak Budi');
      expect(order.courierDriverPhone, '0812-3456-7890');
      expect(order.deliveryNotes, 'Titip ke satpam');
      expect(order.distanceKm, 4.2);
      expect(order.items.single.imageUrl, 'https://cdn.example.com/filter-ac.jpg');

      expect(order.pod, isNotNull);
      expect(order.pod!.proofType, 'Foto Serah Terima Paket');
      expect(order.pod!.notes, 'Paket diterima dalam kondisi baik');
      expect(order.pod!.photos.length, 1);
      expect(order.pod!.photos.single.label, 'Foto Serah Terima Paket');
      expect(order.pod!.photos.single.photoUrl, dataUri);
      expect(order.toSummaryModel().podPhotoLabels.single, dataUri);

      expect(order.checkpoints[0].title, 'Paket Diserahkan ke Kurir');
      expect(order.checkpoints[1].title, 'Paket Telah Diterima');
      expect(order.failedAttempts.single.attemptNumber, 1);
      expect(order.failedAttempts.single.reason, 'Penerima tidak di lokasi');
    });

    test('omits POD photo tiles when JSON proof_reference has no photo_url', () {
      final order = mapProductOrder({
        'id': 'ord-2',
        'order_number': 'ORD-20261230-NOPHOTO',
        'status': 'DELIVERED',
        'created_at': '2026-12-30T10:00:00Z',
        'delivery': {
          'id': 'del-2',
          'courier_method': 'GOSEND',
          'courier_name': 'GoSend Instant',
          'booking_reference': 'GK-88912',
          'tracking_url': 'https://gjk.id/track/88912',
          'recipient_name': 'Siti',
          'proof_reference': jsonEncode({
            'proof_type': 'Tanda Tangan Penerima',
            'notes': 'Diterima langsung',
          }),
        },
      });

      expect(order.courier, DeliveryCourierOption.gosend);
      expect(order.courierDriverName, 'GoSend Instant');
      expect(order.trackingCode, 'GK-88912');
      expect(order.trackingUrl, 'https://gjk.id/track/88912');
      expect(order.hasValidTrackingUrl, isTrue);
      expect(order.pod, isNotNull);
      expect(order.pod!.proofType, 'Tanda Tangan Penerima');
      expect(order.pod!.notes, 'Diterima langsung');
      expect(order.pod!.photos, isEmpty);
    });
  });
}
