import 'package:flutter_test/flutter_test.dart';
import 'package:servio_mobile/core/network/api_config.dart';
import 'package:servio_mobile/shared/widgets/servio_photo_preview_art.dart';

void main() {
  group('ServioPhotoPreviewArt.resolveNetworkUrl', () {
    test('routes chat-media and chat_media relative paths to chat service origin (:8009)', () {
      final chatOrigin = ApiConfig.resolveServiceOrigin(ApiConfig.chatBaseUrl);
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/storage/chat-media/2026/photo.jpg'),
        '$chatOrigin/storage/chat-media/2026/photo.jpg',
      );
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/storage/chat_media/2026/photo.png'),
        '$chatOrigin/storage/chat_media/2026/photo.png',
      );
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/storage/chat/room-1/img.jpg'),
        '$chatOrigin/storage/chat/room-1/img.jpg',
      );
    });

    test('routes avatars to identity origin (:8001) and worker_media to orderJasa origin (:8007)', () {
      final identityOrigin = ApiConfig.resolveServiceOrigin(ApiConfig.identityBaseUrl);
      final orderJasaOrigin = ApiConfig.resolveServiceOrigin(ApiConfig.orderJasaBaseUrl);
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/storage/avatars/u1.jpg'),
        '$identityOrigin/storage/avatars/u1.jpg',
      );
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/storage/worker_media/done.jpg'),
        '$orderJasaOrigin/storage/worker_media/done.jpg',
      );
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/api/v1/order-jasa/media/customer_media/p1.jpg'),
        '$orderJasaOrigin/api/v1/order-jasa/media/customer_media/p1.jpg',
      );
    });

    test('rejects raw JSON and data URIs from resolveNetworkUrl and decodes base64 images', () {
      const sampleDataUri =
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('{"proof_type":"Foto Serah Terima"}'),
        isNull,
      );
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl(sampleDataUri),
        isNull,
      );
      final bytes = ServioPhotoPreviewArt.decodeDataUri(sampleDataUri);
      expect(bytes, isNotNull);
      expect(bytes!.isNotEmpty, isTrue);
      expect(ServioPhotoPreviewArt.decodeDataUri('data:image/png;base64,!!!'), isNull);
      expect(
        ServioPhotoPreviewArt.formatDisplayLabel('{"proof_type":"Foto"}'),
        'Bukti foto',
      );
      expect(
        ServioPhotoPreviewArt.formatDisplayLabel(sampleDataUri),
        'Foto terlampir',
      );
    });

    test('routes product media paths to product service origin', () {
      final productOrigin = ApiConfig.resolveServiceOrigin(ApiConfig.productBaseUrl);
      expect(
        ServioPhotoPreviewArt.resolveNetworkUrl('/api/v1/product-media/img-1.jpg'),
        '$productOrigin/api/v1/product-media/img-1.jpg',
      );
    });
  });
}
