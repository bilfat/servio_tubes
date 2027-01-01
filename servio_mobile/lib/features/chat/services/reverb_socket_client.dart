import 'dart:async';
import 'dart:convert';

import '../../../core/network/api_config.dart';
import 'reverb_socket_connector_stub.dart'
    if (dart.library.io) 'reverb_socket_connector_io.dart'
    if (dart.library.js_interop) 'reverb_socket_connector_web.dart';
import 'reverb_transport.dart';

export 'reverb_transport.dart';

/// Event emitted when Reverb broadcasts `message.new` on a subscribed channel.
class ReverbIncomingMessageEvent {
  const ReverbIncomingMessageEvent({
    required this.channel,
    required this.payload,
  });

  final String channel;
  final Map<String, dynamic> payload;
}

/// Event emitted when Reverb broadcasts `message.status_updated`.
class ReverbStatusUpdateEvent {
  const ReverbStatusUpdateEvent({
    required this.conversationId,
    required this.status,
    required this.messageIds,
  });

  final String conversationId;
  final String status;
  final List<String> messageIds;
}

/// Event emitted when Reverb broadcasts `conversation.initiated`.
class ReverbConversationInitiatedEvent {
  const ReverbConversationInitiatedEvent({
    required this.conversationId,
    required this.type,
  });

  final String conversationId;
  final String type;
}

/// Event emitted when Reverb broadcasts `message.typing`.
class ReverbTypingEvent {
  const ReverbTypingEvent({
    required this.conversationId,
    required this.userId,
    required this.isTyping,
  });

  final String conversationId;
  final String userId;
  final bool isTyping;
}

/// Event emitted when Reverb broadcasts `message.updated`.
class ReverbMessageUpdatedEvent {
  const ReverbMessageUpdatedEvent({
    required this.conversationId,
    required this.messageId,
    required this.body,
    this.editedAt,
  });

  final String conversationId;
  final String messageId;
  final String body;
  final String? editedAt;
}

/// Event emitted when Reverb broadcasts `message.deleted`.
class ReverbMessageDeletedEvent {
  const ReverbMessageDeletedEvent({
    required this.conversationId,
    required this.messageId,
    required this.scope,
  });

  final String conversationId;
  final String messageId;
  final String scope;
}

typedef ReverbConnector = Future<ReverbTransport?> Function(Uri uri);

/// Lightweight Pusher/Laravel Reverb WebSocket client (`ws://...:8089/app/...`).
class ReverbSocketClient {
  ReverbSocketClient({
    String? wsUrl,
    ReverbConnector? connector,
  }) : _wsUrl = wsUrl ?? ApiConfig.reverbWsUrl,
       _connector = connector ?? connectReverbPlatformSocket;

  final String _wsUrl;
  final ReverbConnector _connector;
  final Set<String> _channels = <String>{};
  final StreamController<ReverbIncomingMessageEvent> _messageController =
      StreamController<ReverbIncomingMessageEvent>.broadcast();
  final StreamController<ReverbStatusUpdateEvent> _statusController =
      StreamController<ReverbStatusUpdateEvent>.broadcast();
  final StreamController<ReverbConversationInitiatedEvent> _initiatedController =
      StreamController<ReverbConversationInitiatedEvent>.broadcast();
  final StreamController<ReverbTypingEvent> _typingController =
      StreamController<ReverbTypingEvent>.broadcast();
  final StreamController<ReverbMessageUpdatedEvent> _updatedController =
      StreamController<ReverbMessageUpdatedEvent>.broadcast();
  final StreamController<ReverbMessageDeletedEvent> _deletedController =
      StreamController<ReverbMessageDeletedEvent>.broadcast();

  ReverbTransport? _transport;
  StreamSubscription<String>? _subscription;
  bool _connectionEstablished = false;
  bool _disposed = false;

  Stream<ReverbIncomingMessageEvent> get onMessage => _messageController.stream;
  Stream<ReverbStatusUpdateEvent> get onStatusUpdate => _statusController.stream;
  Stream<ReverbConversationInitiatedEvent> get onConversationInitiated =>
      _initiatedController.stream;
  Stream<ReverbTypingEvent> get onTyping => _typingController.stream;
  Stream<ReverbMessageUpdatedEvent> get onMessageUpdated =>
      _updatedController.stream;
  Stream<ReverbMessageDeletedEvent> get onMessageDeleted =>
      _deletedController.stream;
  bool get isConnected => _transport != null && _connectionEstablished;

  /// Connects (if not already connected) and subscribes to [channel] (e.g., `chat.<id>`).
  Future<bool> subscribe(String channel) async {
    if (_disposed) return false;
    final cleanChannel = channel.trim();
    if (cleanChannel.isEmpty) return false;
    _channels.add(cleanChannel);

    if (_transport == null) {
      if (_wsUrl.trim().isEmpty) return false;
      final uri = Uri.tryParse(_wsUrl);
      if (uri == null || !uri.hasScheme || uri.host.isEmpty) return false;
      final connected = await _connector(uri);
      if (connected == null || _disposed) return false;
      _transport = connected;
      _subscription = connected.stream.listen(
        _handleFrame,
        onDone: _handleDisconnect,
        onError: (_) => _handleDisconnect(),
      );
    }

    if (_connectionEstablished) {
      _sendSubscribe(cleanChannel);
    }
    return true;
  }

  /// Unsubscribes from [channel] and closes socket if no channels remain.
  Future<void> unsubscribe(String channel) async {
    final cleanChannel = channel.trim();
    _channels.remove(cleanChannel);
    if (_transport != null && _connectionEstablished) {
      _sendFrame(<String, dynamic>{
        'event': 'pusher:unsubscribe',
        'data': <String, dynamic>{'channel': cleanChannel},
      });
    }
    if (_channels.isEmpty) {
      await disconnect();
    }
  }

  /// Closes the underlying WebSocket connection without disposing stream controllers.
  Future<void> disconnect() async {
    _connectionEstablished = false;
    await _subscription?.cancel();
    _subscription = null;
    await _transport?.close();
    _transport = null;
  }

  /// Disposes streams and sockets permanently.
  Future<void> dispose() async {
    _disposed = true;
    _channels.clear();
    await disconnect();
    await _messageController.close();
    await _statusController.close();
    await _initiatedController.close();
    await _typingController.close();
    await _updatedController.close();
    await _deletedController.close();
  }

  void _handleDisconnect() {
    _connectionEstablished = false;
    _subscription?.cancel();
    _subscription = null;
    _transport = null;
  }

  void _handleFrame(String rawFrame) {
    if (_disposed || rawFrame.trim().isEmpty) return;
    dynamic decoded;
    try {
      decoded = jsonDecode(rawFrame);
    } catch (_) {
      return;
    }
    if (decoded is! Map) return;
    final frame = Map<String, dynamic>.from(decoded);
    final event = (frame['event'] ?? '').toString();
    final channel = (frame['channel'] ?? '').toString();
    final payload = _decodeEventData(frame['data']);

    if (event == 'pusher:connection_established') {
      _connectionEstablished = true;
      for (final ch in _channels) {
        _sendSubscribe(ch);
      }
      return;
    }

    if (event == 'pusher:ping') {
      _sendFrame(const <String, dynamic>{'event': 'pusher:pong', 'data': {}});
      return;
    }

    if ((event == 'message.new' || event == 'App\\Events\\MessageSent') &&
        payload.isNotEmpty) {
      _messageController.add(
        ReverbIncomingMessageEvent(channel: channel, payload: payload),
      );
      return;
    }

    if ((event == 'conversation.initiated' ||
            event == 'App\\Events\\ConversationInitiated') &&
        payload.isNotEmpty) {
      _initiatedController.add(
        ReverbConversationInitiatedEvent(
          conversationId: (payload['conversation_id'] ?? '').toString(),
          type: (payload['type'] ?? 'ORDER').toString(),
        ),
      );
      return;
    }

    if ((event == 'message.status_updated' ||
            event == 'App\\Events\\MessageStatusUpdated') &&
        payload.isNotEmpty) {
      final rawIds = payload['message_ids'];
      final ids = rawIds is List
          ? rawIds.map((e) => e.toString()).toList(growable: false)
          : const <String>[];
      _statusController.add(
        ReverbStatusUpdateEvent(
          conversationId:
              (payload['conversation_id'] ??
                      channel.replaceFirst('chat.', ''))
                  .toString(),
          status: (payload['status'] ?? 'read').toString(),
          messageIds: ids,
        ),
      );
      return;
    }

    if ((event == 'message.typing' ||
            event == 'App\\Events\\TypingIndicator') &&
        payload.isNotEmpty) {
      _typingController.add(
        ReverbTypingEvent(
          conversationId: (payload['conversation_id'] ??
                  channel.replaceFirst('chat.', ''))
              .toString(),
          userId: (payload['user_id'] ?? '').toString(),
          isTyping: payload['is_typing'] == true,
        ),
      );
      return;
    }

    if ((event == 'message.updated' ||
            event == 'App\\Events\\MessageUpdated') &&
        payload.isNotEmpty) {
      _updatedController.add(
        ReverbMessageUpdatedEvent(
          conversationId: (payload['conversation_id'] ??
                  channel.replaceFirst('chat.', ''))
              .toString(),
          messageId: (payload['id'] ?? payload['message_id'] ?? '').toString(),
          body: (payload['body'] ?? '').toString(),
          editedAt: payload['edited_at']?.toString(),
        ),
      );
      return;
    }

    if ((event == 'message.deleted' ||
            event == 'App\\Events\\MessageDeleted') &&
        payload.isNotEmpty) {
      _deletedController.add(
        ReverbMessageDeletedEvent(
          conversationId: (payload['conversation_id'] ??
                  channel.replaceFirst('chat.', ''))
              .toString(),
          messageId: (payload['id'] ?? payload['message_id'] ?? '').toString(),
          scope: (payload['scope'] ?? 'everyone').toString(),
        ),
      );
    }
  }

  Map<String, dynamic> _decodeEventData(dynamic rawData) {
    if (rawData is Map<String, dynamic>) return rawData;
    if (rawData is Map) return Map<String, dynamic>.from(rawData);
    if (rawData is String && rawData.trim().isNotEmpty) {
      try {
        final inner = jsonDecode(rawData);
        if (inner is Map) return Map<String, dynamic>.from(inner);
      } catch (_) {}
    }
    return const <String, dynamic>{};
  }

  void _sendSubscribe(String channel) {
    _sendFrame(<String, dynamic>{
      'event': 'pusher:subscribe',
      'data': <String, dynamic>{'channel': channel},
    });
  }

  void _sendFrame(Map<String, dynamic> frame) {
    final t = _transport;
    if (t == null) return;
    t.send(jsonEncode(frame));
  }
}
