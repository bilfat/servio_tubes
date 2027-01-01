import 'dart:async';
import 'dart:collection';

import 'package:flutter/foundation.dart';
import 'package:servio_mobile/features/chat/models/chat_models.dart';
import 'package:servio_mobile/features/chat/services/chat_api_service.dart';
import 'package:servio_mobile/features/chat/services/chat_json_mappers.dart';
import 'package:servio_mobile/features/chat/services/reverb_socket_client.dart';

List<ChatConversationModel> _emptyConversationsSeed() =>
    const <ChatConversationModel>[];

/// State manager for Customer & Worker realtime chat (`CUST-23` / `WORK-04`).
class ChatController extends ChangeNotifier {
  ChatController({
    List<ChatConversationModel> Function()? seedFactory,
    ChatApiService? apiService,
    ReverbSocketClient? reverbClient,
    bool Function()? canUseRemote,
    String? Function()? currentUserIdProvider,
  }) : _seedFactory = seedFactory ?? _emptyConversationsSeed,
       _apiService = apiService,
       _reverbClient = reverbClient,
       _canUseRemote = canUseRemote,
       _currentUserIdProvider = currentUserIdProvider,
       _conversations = List<ChatConversationModel>.of(
         (seedFactory ?? _emptyConversationsSeed)(),
       ) {
    if (_reverbClient != null) {
      _reverbMessageSub = _reverbClient.onMessage.listen(_onReverbMessage);
      _reverbStatusSub = _reverbClient.onStatusUpdate.listen(_onReverbStatus);
      _reverbInitiatedSub = _reverbClient.onConversationInitiated.listen(
        _onReverbInitiated,
      );
      _reverbTypingSub = _reverbClient.onTyping.listen(_onReverbTyping);
      _reverbUpdatedSub = _reverbClient.onMessageUpdated.listen(
        _onReverbMessageUpdated,
      );
      _reverbDeletedSub = _reverbClient.onMessageDeleted.listen(
        _onReverbMessageDeleted,
      );
    }
  }

  /// Creates an isolated live [ChatController] for the Worker Portal (`WORK-04`).
  factory ChatController.forWorker({
    ChatApiService? apiService,
    ReverbSocketClient? reverbClient,
    bool Function()? canUseRemote,
    String? Function()? currentUserIdProvider,
  }) => ChatController(
    apiService: apiService,
    reverbClient: reverbClient,
    canUseRemote: canUseRemote,
    currentUserIdProvider: currentUserIdProvider,
  );

  final List<ChatConversationModel> Function() _seedFactory;
  final ChatApiService? _apiService;
  final ReverbSocketClient? _reverbClient;
  final bool Function()? _canUseRemote;
  final String? Function()? _currentUserIdProvider;
  List<ChatConversationModel> _conversations;
  int _nextSequence = 400;
  bool _isSyncing = false;
  String? _syncError;
  bool _hasSyncedRemote = false;
  bool _disposed = false;
  StreamSubscription<ReverbIncomingMessageEvent>? _reverbMessageSub;
  StreamSubscription<ReverbStatusUpdateEvent>? _reverbStatusSub;
  StreamSubscription<ReverbConversationInitiatedEvent>? _reverbInitiatedSub;
  StreamSubscription<ReverbTypingEvent>? _reverbTypingSub;
  StreamSubscription<ReverbMessageUpdatedEvent>? _reverbUpdatedSub;
  StreamSubscription<ReverbMessageDeletedEvent>? _reverbDeletedSub;
  Timer? _roomPollTimer;
  Timer? _inboxPollTimer;
  int _roomPollTick = 0;
  int _inboxPollTick = 0;
  String? _activeRoomId;
  String? _subscribedUserChannel;
  final Set<String> _deliveredReceiptIds = <String>{};
  final Map<String, bool> _partnerTypingByConvId = <String, bool>{};
  final Map<String, Timer> _partnerTypingTimers = <String, Timer>{};

  bool isPartnerTyping(String conversationId) =>
      _partnerTypingByConvId[conversationId] ?? false;

  int _statusRank(ChatDeliveryStatus status) => switch (status) {
    ChatDeliveryStatus.read => 3,
    ChatDeliveryStatus.delivered => 2,
    ChatDeliveryStatus.sent => 1,
    ChatDeliveryStatus.pending || ChatDeliveryStatus.failed => 0,
  };

  void setPartnerTyping(String conversationId, bool isTyping) {
    _partnerTypingTimers.remove(conversationId)?.cancel();
    final changed = (_partnerTypingByConvId[conversationId] ?? false) != isTyping;
    _partnerTypingByConvId[conversationId] = isTyping;
    if (isTyping) {
      _partnerTypingTimers[conversationId] = Timer(
        const Duration(milliseconds: 5500),
        () {
          if (_disposed) return;
          _partnerTypingByConvId[conversationId] = false;
          _partnerTypingTimers.remove(conversationId);
          _safeNotify();
        },
      );
    }
    if (changed) _safeNotify();
  }

  bool get hasRemoteSupport =>
      _apiService != null && (_canUseRemote?.call() ?? true);
  bool get isSyncing => _isSyncing;
  bool get hasSyncedRemote => _hasSyncedRemote;
  String? get syncError => _syncError;

  void _safeNotify() {
    if (!_disposed) {
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _roomPollTimer?.cancel();
    _inboxPollTimer?.cancel();
    _reverbMessageSub?.cancel();
    _reverbStatusSub?.cancel();
    _reverbInitiatedSub?.cancel();
    _reverbTypingSub?.cancel();
    _reverbUpdatedSub?.cancel();
    _reverbDeletedSub?.cancel();
    for (final t in _partnerTypingTimers.values) {
      t.cancel();
    }
    _partnerTypingTimers.clear();
    if (_reverbClient != null) {
      unawaited(_reverbClient.disconnect());
    }
    super.dispose();
  }

  List<ChatConversationModel> get conversations =>
      UnmodifiableListView(_conversations);

  int get totalUnreadCount =>
      _conversations.fold<int>(0, (sum, c) => sum + c.unreadCount);

  /// Searches by partner name or last message text, and filters by [filter] category.
  List<ChatConversationModel> filteredConversations({
    String query = '',
    ChatInboxFilter filter = ChatInboxFilter.all,
  }) {
    final normalized = query.trim().toLowerCase();
    return _conversations
        .where((c) {
          if (filter != ChatInboxFilter.all && c.category != filter) {
            return false;
          }
          if (normalized.isEmpty) return true;
          return c.partnerName.toLowerCase().contains(normalized) ||
              c.lastMessagePreview.toLowerCase().contains(normalized) ||
              (c.organizationName?.toLowerCase().contains(normalized) ?? false);
        })
        .toList(growable: false);
  }

  ChatConversationModel? findConversation(String id) {
    final normalized = id.trim();
    for (final conv in _conversations) {
      if (conv.id == normalized || conv.partnerId == normalized) {
        return conv;
      }
    }
    return null;
  }

  /// Opens an existing conversation for [partnerId] or creates a new one, attaching optional [context].
  String openOrCreateConversation({
    required String partnerId,
    required String partnerName,
    required ChatPartnerRole partnerRole,
    String? organizationName,
    ChatContextPayload? context,
  }) {
    final idx = _conversations.indexWhere((c) => c.partnerId == partnerId);
    if (idx >= 0) {
      if (context != null) {
        _conversations[idx] = _conversations[idx].copyWith(
          pendingContext: context,
        );
        notifyListeners();
      }
      return _conversations[idx].id;
    }

    final seq = _nextSequence++;
    final newConv = ChatConversationModel(
      id: 'conv-$seq',
      partnerId: partnerId,
      partnerName: partnerName,
      partnerRole: partnerRole,
      organizationName: organizationName,
      category: context?.type.categoryFilter ?? ChatInboxFilter.catalog,
      isOnline: true,
      lastMessagePreview: context != null
          ? 'Konteks: ${context.title}'
          : 'Mulai obrolan baru',
      lastTimeLabel: 'Baru saja',
      unreadCount: 0,
      pendingContext: context,
      messages: const <ChatMessageItem>[],
    );
    _conversations.insert(0, newConv);
    notifyListeners();
    return newConv.id;
  }

  /// Marks all messages in [conversationId] as read and clears unread badge.
  void markConversationRead(String conversationId) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final updatedMessages = conv.messages
        .map(
          (m) => (!m.isFromMe && m.status != ChatDeliveryStatus.read)
              ? m.copyWith(status: ChatDeliveryStatus.read)
              : m,
        )
        .toList(growable: false);
    if (conv.unreadCount == 0 && updatedMessages == conv.messages) return;

    _conversations[idx] = conv.copyWith(
      unreadCount: 0,
      messages: updatedMessages,
    );
    notifyListeners();
  }

  /// Dismisses the floating context card above the room composer.
  void dismissPendingContext(String conversationId) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0 || _conversations[idx].pendingContext == null) return;
    _conversations[idx] = _conversations[idx].copyWith(clearPendingContext: true);
    notifyListeners();
  }

  /// Parses optional chat context query parameters into a [ChatContextPayload].
  static ChatContextPayload? parseContextFromParams(Map<String, String> params) {
    final targetId =
        (params['contextId'] ?? params['ctx_id'] ?? params['orderId'] ?? '')
            .trim();
    if (targetId.isEmpty) return null;
    final rawType = params['contextType'] ?? params['ctx_type'];
    final ctxType = ChatContextType.fromCode(rawType);
    final rawTitle = (params['contextTitle'] ?? params['ctx_title'])?.trim();
    final rawSubtitle =
        (params['contextSubtitle'] ?? params['ctx_summary'])?.trim();
    final rawRoute = (params['contextRoute'] ?? params['ctx_url'])?.trim();
    final defaultRoute = switch (ctxType) {
      ChatContextType.catalogBarang => '/products/$targetId',
      ChatContextType.catalogJasa => '/services/$targetId',
      ChatContextType.orderBarang => '/orders/products/$targetId',
      ChatContextType.orderJasa => '/orders/$targetId',
      ChatContextType.warrantyBarang ||
      ChatContextType.warrantyJasa => '/warranties/$targetId',
    };
    final rawThumb =
        (params['contextThumb'] ??
                params['ctx_thumb'] ??
                params['thumbnailUrl'])
            ?.trim();
    return ChatContextPayload(
      type: ctxType,
      targetId: targetId,
      title: (rawTitle != null && rawTitle.isNotEmpty)
          ? rawTitle
          : 'Konteks #$targetId',
      subtitle: (rawSubtitle != null && rawSubtitle.isNotEmpty)
          ? rawSubtitle
          : ctxType.badgeLabel,
      targetRoute:
          (rawRoute != null && rawRoute.isNotEmpty) ? rawRoute : defaultRoute,
      priceLabel: params['contextPrice'] ?? params['ctx_price'],
      statusLabel: params['contextStatus'] ?? params['ctx_status'],
      thumbnailUrl: (rawThumb != null && rawThumb.isNotEmpty) ? rawThumb : null,
    );
  }

  /// Resolves query-param deep links (`roomId` or `partnerId` + optional `context*`) into a conversation ID.
  String? openFromDeepLink(Map<String, String> params) {
    final roomId = params['roomId']?.trim();
    if (roomId != null && roomId.isNotEmpty && findConversation(roomId) != null) {
      return roomId;
    }
    final partnerId = params['partnerId']?.trim();
    if (partnerId == null || partnerId.isEmpty) return null;

    final partnerName = params['partnerName']?.trim().isNotEmpty == true
        ? params['partnerName']!.trim()
        : 'Mitra Servio';
    final roleRaw = params['partnerRole']?.trim().toLowerCase() ?? '';
    final role = switch (roleRaw) {
      'technician' || 'worker' => ChatPartnerRole.technician,
      'provider' => ChatPartnerRole.provider,
      'merchant' => ChatPartnerRole.merchant,
      _ => ChatPartnerRole.customer,
    };

    final payload = parseContextFromParams(params);

    return openOrCreateConversation(
      partnerId: partnerId,
      partnerName: partnerName,
      partnerRole: role,
      organizationName: params['organizationName'],
      context: payload,
    );
  }

  /// Appends a message with text, image attachment, and/or interactive context card.
  ChatMessageItem? sendMessage({
    required String conversationId,
    String? text,
    String? imageLabel,
    ChatContextPayload? context,
    ChatReplySnapshot? replyTo,
    bool isFromMe = true,
    String senderName = 'Pelanggan',
    ChatDeliveryStatus initialStatus = ChatDeliveryStatus.delivered,
  }) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return null;

    final trimmedText = text?.trim();
    final hasText = trimmedText != null && trimmedText.isNotEmpty;
    final hasImage = imageLabel != null && imageLabel.trim().isNotEmpty;
    if (!hasText && !hasImage && context == null) {
      return null;
    }

    final seq = _nextSequence++;
    final message = ChatMessageItem(
      id: 'msg-$seq',
      conversationId: conversationId,
      isFromMe: isFromMe,
      senderName: senderName,
      text: hasText ? trimmedText : null,
      imageAssetOrLabel: hasImage ? imageLabel.trim() : null,
      contextPayload: context,
      replyTo: replyTo,
      timeLabel: 'Baru saja',
      status: initialStatus,
    );

    final conv = _conversations[idx];
    final preview = hasText
        ? trimmedText
        : (hasImage ? '[Foto Lampiran]' : '[Kartu ${context!.title}]');
    final updated = conv.copyWith(
      lastMessagePreview: preview,
      lastTimeLabel: 'Baru saja',
      clearPendingContext: context != null,
      messages: [...conv.messages, message],
    );

    _conversations.removeAt(idx);
    _conversations.insert(0, updated);
    notifyListeners();
    return message;
  }

  /// Advances a message delivery status (`pending` -> `sent` -> `delivered` -> `read`).
  void advanceDeliveryStatus(
    String conversationId,
    String messageId,
    ChatDeliveryStatus status,
  ) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final updatedMessages = conv.messages
        .map((m) => m.id == messageId ? m.copyWith(status: status) : m)
        .toList(growable: false);
    _conversations[idx] = conv.copyWith(messages: updatedMessages);
    notifyListeners();
  }

  /// Sends multiple gallery photos sequentially inside a single conversation.
  List<ChatMessageItem> sendMultipleImages({
    required String conversationId,
    required List<String> imageLabels,
    required String senderName,
  }) {
    final sent = <ChatMessageItem>[];
    for (final label in imageLabels) {
      final msg = sendMessage(
        conversationId: conversationId,
        imageLabel: label,
        senderName: senderName,
      );
      if (msg != null) sent.add(msg);
    }
    return sent;
  }

  /// Syncs inbox conversations from `:8009` `GET /chat/conversations`.
  Future<void> syncInboxRemote({bool silent = false}) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return;
    if (!silent) {
      _isSyncing = true;
      _syncError = null;
      _safeNotify();
    }
    try {
      final fetched = await api.fetchConversations();
      final existingMsgsById = <String, List<ChatMessageItem>>{
        for (final c in _conversations)
          if (c.messages.isNotEmpty) c.id: c.messages,
      };
      _conversations = fetched
          .map(
            (c) => existingMsgsById.containsKey(c.id)
                ? c.copyWith(messages: existingMsgsById[c.id])
                : c,
          )
          .toList();
      _hasSyncedRemote = true;
      if (silent) {
        _syncError = null;
      }
    } catch (error) {
      if (!silent) {
        _syncError = error.toString();
      }
    } finally {
      if (!silent) {
        _isSyncing = false;
      }
      _safeNotify();
    }
  }

  /// Opens or initiates a direct conversation on `:8009` via deep-link or partner context.
  Future<String?> openOrCreateConversationRemote({
    required String partnerId,
    required String partnerName,
    required ChatPartnerRole partnerRole,
    String? organizationId,
    ChatContextPayload? context,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return openOrCreateConversation(
        partnerId: partnerId,
        partnerName: partnerName,
        partnerRole: partnerRole,
        organizationName: organizationId,
        context: context,
      );
    }
    try {
      final entityType = switch (partnerRole) {
        ChatPartnerRole.technician => 'worker',
        ChatPartnerRole.provider => 'provider',
        ChatPartnerRole.merchant => 'merchant',
        ChatPartnerRole.customer => 'customer',
      };
      final conv = await api.initiateConversation(
        targetUserId: partnerId,
        targetEntityType: entityType,
        targetEntityId: organizationId ?? partnerId,
        targetDisplayName: partnerName,
        currentUserId: _currentUserIdProvider?.call(),
      );
      final withContext = context != null
          ? conv.copyWith(pendingContext: context)
          : conv;
      _upsertConversation(withContext);
      _syncError = null;
      _safeNotify();
      return withContext.id;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Loads message history for [conversationId] from `:8009`.
  Future<void> loadMessagesRemote(String conversationId) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return;
    try {
      final result = await api.fetchMessagesWithMeta(
        conversationId,
        currentUserId: _currentUserIdProvider?.call(),
      );
      final msgs = result.messages;
      setPartnerTyping(conversationId, result.partnerIsTyping);

      final idx = _conversations.indexWhere((c) => c.id == conversationId);
      if (idx >= 0) {
        final existingById = <String, ChatMessageItem>{
          for (final m in _conversations[idx].messages) m.id: m,
        };
        final existingByClientId = <String, ChatMessageItem>{
          for (final m in _conversations[idx].messages)
            if (m.clientMsgId != null && m.clientMsgId!.isNotEmpty)
              m.clientMsgId!: m,
        };
        final mergedServer = msgs.map((srv) {
          final prev =
              existingById[srv.id] ??
              (srv.clientMsgId != null
                  ? existingByClientId[srv.clientMsgId!]
                  : null);
          if (prev != null && _statusRank(prev.status) > _statusRank(srv.status)) {
            return srv.copyWith(status: prev.status);
          }
          return srv;
        }).toList(growable: false);

        final serverIds = msgs.map((m) => m.id).toSet();
        final serverClientIds = msgs
            .map((m) => m.clientMsgId)
            .whereType<String>()
            .where((id) => id.isNotEmpty)
            .toSet();
        final localUnsynced = _conversations[idx].messages.where(
          (m) =>
              (m.status == ChatDeliveryStatus.pending ||
                  m.status == ChatDeliveryStatus.failed) &&
              !serverIds.contains(m.id) &&
              (m.clientMsgId == null || !serverClientIds.contains(m.clientMsgId)),
        );
        _conversations[idx] = _conversations[idx].copyWith(
          messages: <ChatMessageItem>[...mergedServer, ...localUnsynced],
        );
        _safeNotify();

        if (_activeRoomId == conversationId) {
          final hasUnreadIncoming = mergedServer.any(
            (m) => !m.isFromMe && m.status != ChatDeliveryStatus.read,
          );
          if (hasUnreadIncoming) {
            unawaited(markConversationReadRemote(conversationId));
          }
        }
      }
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
    }
  }

  /// Uploads a chat image via `:8009` `POST /chat/upload-media` or returns [fileName] offline.
  Future<String?> uploadMediaRemote({
    required List<int> bytes,
    required String fileName,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return fileName;
    try {
      return await api.uploadMedia(fileBytes: bytes, fileName: fileName);
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Sends a real message via `:8009` `POST /chat/conversations/{id}/messages`.
  Future<ChatMessageItem?> sendMessageRemote({
    required String conversationId,
    String? text,
    String? imageLabel,
    ChatContextPayload? context,
    ChatReplySnapshot? replyTo,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return sendMessage(
        conversationId: conversationId,
        text: text,
        imageLabel: imageLabel,
        context: context,
        replyTo: replyTo,
      );
    }
    final trimmed = text?.trim();
    final hasText = trimmed != null && trimmed.isNotEmpty;
    final hasImg = imageLabel != null && imageLabel.trim().isNotEmpty;
    if (!hasText && !hasImg && context == null) return null;

    final String msgType;
    Map<String, dynamic>? contextMeta;
    if (context != null) {
      msgType = switch (context.type) {
        ChatContextType.catalogBarang ||
        ChatContextType.catalogJasa => 'context_catalog',
        ChatContextType.warrantyBarang ||
        ChatContextType.warrantyJasa => 'context_warranty',
        ChatContextType.orderBarang ||
        ChatContextType.orderJasa => 'context_order',
      };
      contextMeta = <String, dynamic>{
        'type': context.type.code,
        'sub_type': context.type.code,
        'target_id': context.targetId,
        if (context.type == ChatContextType.catalogBarang ||
            context.type == ChatContextType.catalogJasa)
          'catalog_id': context.targetId,
        'title': context.title,
        'subtitle': context.subtitle,
        'summary': context.subtitle,
        'target_route': context.targetRoute,
        'action_url': context.targetRoute,
        if (context.priceLabel != null) 'price_label': context.priceLabel,
        if (context.statusLabel != null) 'status_label': context.statusLabel,
        if (context.thumbnailUrl != null && context.thumbnailUrl!.isNotEmpty) ...{
          'thumbnail': context.thumbnailUrl,
          'thumbnail_url': context.thumbnailUrl,
          'image_url': context.thumbnailUrl,
        },
      };
    } else if (hasImg) {
      msgType = 'image';
    } else {
      msgType = 'text';
    }

    final clientMsgId = 'mob-msg-${DateTime.now().microsecondsSinceEpoch}-${_nextSequence++}';
    final optimisticMsg = ChatMessageItem(
      id: clientMsgId,
      clientMsgId: clientMsgId,
      conversationId: conversationId,
      isFromMe: true,
      senderName: 'Saya',
      text: hasText ? trimmed : null,
      imageAssetOrLabel: hasImg ? imageLabel.trim() : null,
      contextPayload: context,
      replyTo: replyTo,
      timeLabel: 'Baru saja',
      status: ChatDeliveryStatus.pending,
    );

    _appendMessageToConversation(
      conversationId,
      optimisticMsg,
      clearPendingContext: context != null,
    );
    _safeNotify();

    try {
      final sent = await api.sendMessage(
        conversationId: conversationId,
        type: msgType,
        clientMsgId: clientMsgId,
        body: hasText ? trimmed : null,
        mediaUrl: hasImg ? imageLabel.trim() : null,
        contextMetadata: contextMeta,
        replyToMessageId: replyTo?.id,
        currentUserId: _currentUserIdProvider?.call(),
      );
      final confirmed = sent.copyWith(
        clientMsgId: sent.clientMsgId ?? clientMsgId,
        replyTo: sent.replyTo ?? replyTo,
        clearErrorMessage: true,
      );
      _appendMessageToConversation(
        conversationId,
        confirmed,
        clearPendingContext: context != null,
      );
      _syncError = null;
      _safeNotify();
      return confirmed;
    } catch (error) {
      _markOptimisticFailed(conversationId, clientMsgId, error.toString());
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Retries a failed message using its exact same [clientMsgId] so backend idempotency avoids duplicates.
  Future<ChatMessageItem?> retryMessageRemote(
    String conversationId,
    ChatMessageItem failedMsg,
  ) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;

    final retryClientId = (failedMsg.clientMsgId?.isNotEmpty == true)
        ? failedMsg.clientMsgId!
        : failedMsg.id;
    _markOptimisticPending(conversationId, retryClientId);
    _safeNotify();

    final context = failedMsg.contextPayload;
    final hasText = failedMsg.text != null && failedMsg.text!.trim().isNotEmpty;
    final hasImg =
        failedMsg.imageAssetOrLabel != null &&
        failedMsg.imageAssetOrLabel!.trim().isNotEmpty;

    final String msgType;
    Map<String, dynamic>? contextMeta;
    if (context != null) {
      msgType = switch (context.type) {
        ChatContextType.catalogBarang ||
        ChatContextType.catalogJasa => 'context_catalog',
        ChatContextType.warrantyBarang ||
        ChatContextType.warrantyJasa => 'context_warranty',
        ChatContextType.orderBarang ||
        ChatContextType.orderJasa => 'context_order',
      };
      contextMeta = <String, dynamic>{
        'type': context.type.code,
        'sub_type': context.type.code,
        'target_id': context.targetId,
        if (context.type == ChatContextType.catalogBarang ||
            context.type == ChatContextType.catalogJasa)
          'catalog_id': context.targetId,
        'title': context.title,
        'subtitle': context.subtitle,
        'summary': context.subtitle,
        'target_route': context.targetRoute,
        'action_url': context.targetRoute,
        if (context.priceLabel != null) 'price_label': context.priceLabel,
        if (context.statusLabel != null) 'status_label': context.statusLabel,
        if (context.thumbnailUrl != null && context.thumbnailUrl!.isNotEmpty) ...{
          'thumbnail': context.thumbnailUrl,
          'thumbnail_url': context.thumbnailUrl,
          'image_url': context.thumbnailUrl,
        },
      };
    } else if (hasImg) {
      msgType = 'image';
    } else {
      msgType = 'text';
    }

    try {
      final sent = await api.sendMessage(
        conversationId: conversationId,
        type: msgType,
        clientMsgId: retryClientId,
        body: hasText ? failedMsg.text!.trim() : null,
        mediaUrl: hasImg ? failedMsg.imageAssetOrLabel!.trim() : null,
        contextMetadata: contextMeta,
        currentUserId: _currentUserIdProvider?.call(),
      );
      final confirmed = sent.copyWith(
        clientMsgId: sent.clientMsgId ?? retryClientId,
        clearErrorMessage: true,
      );
      _appendMessageToConversation(conversationId, confirmed);
      _syncError = null;
      _safeNotify();
      return confirmed;
    } catch (error) {
      _markOptimisticFailed(conversationId, retryClientId, error.toString());
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Sends ephemeral typing indicator (`POST /chat/conversations/{id}/typing`).
  Future<void> sendTypingRemote(String conversationId, bool isTyping) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return;
    try {
      await api.sendTyping(conversationId: conversationId, isTyping: isTyping);
    } catch (_) {}
  }

  /// Edits an existing own message both remotely and locally.
  Future<bool> editMessageRemote({
    required String conversationId,
    required String messageId,
    required String newText,
  }) async {
    final trimmed = newText.trim();
    if (trimmed.isEmpty) return false;
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      _applyMessageEdited(conversationId, messageId, trimmed, DateTime.now().toIso8601String());
      return true;
    }
    try {
      final updated = await api.editMessage(
        conversationId: conversationId,
        messageId: messageId,
        body: trimmed,
        currentUserId: _currentUserIdProvider?.call(),
      );
      _applyMessageEdited(
        conversationId,
        messageId,
        updated.text ?? trimmed,
        updated.editedAt ?? DateTime.now().toIso8601String(),
      );
      return true;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return false;
    }
  }

  /// Deletes a message for me (`me`) or for everyone (`everyone`).
  Future<bool> deleteMessageRemote({
    required String conversationId,
    required String messageId,
    required String scope,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      _applyMessageDeleted(conversationId, messageId, scope);
      return true;
    }
    try {
      await api.deleteMessage(
        conversationId: conversationId,
        messageId: messageId,
        scope: scope,
      );
      _applyMessageDeleted(conversationId, messageId, scope);
      return true;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return false;
    }
  }

  /// Marks specific incoming messages delivered so sender gets reliable double checkmarks.
  Future<void> markMessageDeliveredRemote(
    String conversationId,
    List<String> messageIds,
  ) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport || messageIds.isEmpty) return;
    final fresh = messageIds.where((id) => _deliveredReceiptIds.add(id)).toList();
    if (fresh.isEmpty) return;
    if (_deliveredReceiptIds.length > 300) {
      _deliveredReceiptIds.remove(_deliveredReceiptIds.first);
    }
    try {
      await api.updateMessageStatus(
        conversationId: conversationId,
        status: 'delivered',
        messageIds: fresh,
      );
    } catch (_) {
      for (final id in fresh) {
        _deliveredReceiptIds.remove(id);
      }
    }
  }

  /// Marks conversation read both locally and on `:8009`.
  Future<void> markConversationReadRemote(String conversationId) async {
    markConversationRead(conversationId);
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return;
    try {
      await api.updateMessageStatus(
        conversationId: conversationId,
        status: 'read',
      );
    } catch (_) {}
  }

  Future<void> _ensureUserChannelSubscribed() async {
    final uid = _currentUserIdProvider?.call()?.trim() ?? '';
    if (uid.isEmpty || uid == 'guest' || _reverbClient == null) return;
    final targetChannel = 'chat.user.$uid';
    if (_subscribedUserChannel == targetChannel) return;
    if (_subscribedUserChannel != null) {
      try {
        await _reverbClient.unsubscribe(_subscribedUserChannel!);
      } catch (_) {}
    }
    _subscribedUserChannel = targetChannel;
    try {
      await _reverbClient.subscribe(targetChannel);
    } catch (_) {}
  }

  /// Subscribes to `chat.user.<uid>` + adaptive inbox sync (5s disconnected, 15s heartbeat).
  Future<void> attachInboxRealtime() async {
    if (!hasRemoteSupport) return;
    unawaited(_apiService!.sendPresenceHeartbeat(isOnline: true));
    await syncInboxRemote(silent: _hasSyncedRemote);
    await _ensureUserChannelSubscribed();
    _inboxPollTimer?.cancel();
    _inboxPollTick = 0;
    _inboxPollTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (_disposed || !hasRemoteSupport) return;
      _inboxPollTick++;
      final wsConnected = _reverbClient?.isConnected == true;
      if (_inboxPollTick % 6 == 0) {
        unawaited(_apiService.sendPresenceHeartbeat(isOnline: true));
      }
      if (!wsConnected || _inboxPollTick % 3 == 0) {
        unawaited(syncInboxRemote(silent: true));
      }
    });
  }

  /// Stops inbox periodic polling (keeps user channel while logged in if needed).
  Future<void> detachInboxRealtime({bool unsubscribeUserChannel = false}) async {
    _inboxPollTimer?.cancel();
    _inboxPollTimer = null;
    if (unsubscribeUserChannel && _subscribedUserChannel != null) {
      final ch = _subscribedUserChannel!;
      _subscribedUserChannel = null;
      await _reverbClient?.unsubscribe(ch);
    }
  }

  /// Attaches Reverb channel subscription + adaptive periodic sync fallback while chat room is open.
  Future<void> attachRoomRealtime(String conversationId) async {
    if (!hasRemoteSupport) return;
    _activeRoomId = conversationId;
    await loadMessagesRemote(conversationId);
    await markConversationReadRemote(conversationId);
    unawaited(
      _apiService!.sendPresenceHeartbeat(
        isOnline: true,
        activeConversationId: conversationId,
      ),
    );
    await _ensureUserChannelSubscribed();
    try {
      await _reverbClient?.subscribe('chat.$conversationId');
    } catch (_) {
      // Fallback polling timer below keeps chat synced automatically.
    }
    _roomPollTimer?.cancel();
    _roomPollTick = 0;
    _roomPollTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (_disposed || !hasRemoteSupport) return;
      _roomPollTick++;
      final wsConnected = _reverbClient?.isConnected == true;
      if (_roomPollTick % 7 == 0) {
        unawaited(
          _apiService.sendPresenceHeartbeat(
            isOnline: true,
            activeConversationId: conversationId,
          ),
        );
      }
      if (!wsConnected || _roomPollTick % 3 == 0) {
        unawaited(loadMessagesRemote(conversationId));
      }
    });
  }

  /// Detaches Reverb subscription and room polling when leaving [conversationId].
  Future<void> detachRoomRealtime(String conversationId) async {
    if (_activeRoomId == conversationId) {
      _activeRoomId = null;
    }
    _roomPollTimer?.cancel();
    _roomPollTimer = null;
    await _reverbClient?.unsubscribe('chat.$conversationId');
  }

  void _onReverbInitiated(ReverbConversationInitiatedEvent event) {
    if (_disposed || !hasRemoteSupport) return;
    unawaited(syncInboxRemote(silent: true));
  }

  void _onReverbMessage(ReverbIncomingMessageEvent event) {
    if (_disposed) return;
    final msg = mapChatMessage(
      event.payload,
      currentUserId: _currentUserIdProvider?.call(),
    );
    final fallbackChannelConv = event.channel.startsWith('chat.user.')
        ? ''
        : event.channel.replaceFirst('chat.', '');
    final convId = msg.conversationId.isNotEmpty
        ? msg.conversationId
        : fallbackChannelConv;
    if (convId.isEmpty) {
      unawaited(syncInboxRemote(silent: true));
      return;
    }
    final isRoomActive = _activeRoomId == convId;
    final appended = _appendMessageToConversation(
      convId,
      msg,
      incrementUnreadIfIncoming: !isRoomActive,
      clearUnreadIfActive: isRoomActive,
    );
    if (!appended) {
      unawaited(syncInboxRemote(silent: true));
      return;
    }
    if (!msg.isFromMe) {
      setPartnerTyping(convId, false);
      if (isRoomActive) {
        unawaited(markConversationReadRemote(convId));
      } else if (msg.id.isNotEmpty) {
        unawaited(markMessageDeliveredRemote(convId, <String>[msg.id]));
      }
    }
    _safeNotify();
  }

  void _onReverbStatus(ReverbStatusUpdateEvent event) {
    if (_disposed) return;
    final status = parseDeliveryStatus(event.status);
    final nextRank = _statusRank(status);
    final idx = _conversations.indexWhere((c) => c.id == event.conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final updated = conv.messages
        .map((m) {
          final matched =
              event.messageIds.isEmpty ||
              event.messageIds.contains(m.id) ||
              (m.clientMsgId != null && event.messageIds.contains(m.clientMsgId));
          if (matched && nextRank > _statusRank(m.status)) {
            return m.copyWith(status: status);
          }
          return m;
        })
        .toList(growable: false);
    _conversations[idx] = conv.copyWith(messages: updated);
    _safeNotify();
  }

  void _onReverbTyping(ReverbTypingEvent event) {
    if (_disposed) return;
    final myUid = _currentUserIdProvider?.call()?.trim() ?? '';
    if (myUid.isNotEmpty && event.userId == myUid) return;
    setPartnerTyping(event.conversationId, event.isTyping);
  }

  void _onReverbMessageUpdated(ReverbMessageUpdatedEvent event) {
    if (_disposed) return;
    _applyMessageEdited(
      event.conversationId,
      event.messageId,
      event.body,
      event.editedAt ?? DateTime.now().toIso8601String(),
    );
  }

  void _onReverbMessageDeleted(ReverbMessageDeletedEvent event) {
    if (_disposed || event.scope != 'everyone') return;
    _applyMessageDeleted(event.conversationId, event.messageId, 'everyone');
  }

  void _applyMessageEdited(
    String conversationId,
    String messageId,
    String newBody,
    String editedAt,
  ) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final nextMsgs = conv.messages
        .map((m) => m.id == messageId
            ? m.copyWith(text: newBody, editedAt: editedAt)
            : m)
        .toList(growable: false);
    _conversations[idx] = conv.copyWith(messages: nextMsgs);
    _safeNotify();
  }

  void _applyMessageDeleted(
    String conversationId,
    String messageId,
    String scope,
  ) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final nextMsgs = scope == 'me'
        ? conv.messages.where((m) => m.id != messageId).toList(growable: false)
        : conv.messages
            .map((m) => m.id == messageId
                ? m.copyWith(
                    clearText: true,
                    clearAttachment: true,
                    clearContext: true,
                    clearReplyTo: true,
                    clearEditedAt: true,
                    isDeletedForEveryone: true,
                  )
                : m)
            .toList(growable: false);
    _conversations[idx] = conv.copyWith(messages: nextMsgs);
    _safeNotify();
  }

  void _upsertConversation(ChatConversationModel conv) {
    final idx = _conversations.indexWhere((c) => c.id == conv.id);
    if (idx >= 0) {
      _conversations[idx] = conv;
    } else {
      _conversations.insert(0, conv);
    }
  }

  void _markOptimisticPending(String conversationId, String clientMsgId) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final updated = conv.messages
        .map(
          (m) => (m.clientMsgId == clientMsgId || m.id == clientMsgId)
              ? m.copyWith(
                  status: ChatDeliveryStatus.pending,
                  clearErrorMessage: true,
                )
              : m,
        )
        .toList(growable: false);
    _conversations[idx] = conv.copyWith(messages: updated);
  }

  void _markOptimisticFailed(
    String conversationId,
    String clientMsgId,
    String errorMessage,
  ) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return;
    final conv = _conversations[idx];
    final updated = conv.messages
        .map(
          (m) => (m.clientMsgId == clientMsgId || m.id == clientMsgId)
              ? m.copyWith(
                  status: ChatDeliveryStatus.failed,
                  errorMessage: errorMessage,
                )
              : m,
        )
        .toList(growable: false);
    _conversations[idx] = conv.copyWith(messages: updated);
  }

  bool _appendMessageToConversation(
    String conversationId,
    ChatMessageItem msg, {
    bool clearPendingContext = false,
    bool incrementUnreadIfIncoming = false,
    bool clearUnreadIfActive = false,
  }) {
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx < 0) return false;
    final conv = _conversations[idx];
    final existingIdx = conv.messages.indexWhere(
      (m) =>
          m.id == msg.id ||
          (msg.clientMsgId != null &&
              msg.clientMsgId!.isNotEmpty &&
              (m.clientMsgId == msg.clientMsgId || m.id == msg.clientMsgId)),
    );
    final List<ChatMessageItem> nextMessages;
    if (existingIdx >= 0) {
      nextMessages = conv.messages
          .asMap()
          .entries
          .map((e) {
            if (e.key != existingIdx) return e.value;
            // Preserve highest delivery status rank so delayed events never downgrade ✓✓.
            final resolvedStatus =
                _statusRank(e.value.status) > _statusRank(msg.status)
                ? e.value.status
                : msg.status;
            return msg.copyWith(
              status: resolvedStatus,
              clearErrorMessage: resolvedStatus != ChatDeliveryStatus.failed,
            );
          })
          .toList(growable: false);
    } else {
      nextMessages = <ChatMessageItem>[...conv.messages, msg];
    }
    final preview = (msg.text?.trim().isNotEmpty == true)
        ? msg.text!.trim()
        : (msg.imageAssetOrLabel != null
              ? '[Foto Lampiran]'
              : '[Kartu Konteks]');
    final int nextUnreadCount;
    if (clearUnreadIfActive) {
      nextUnreadCount = 0;
    } else if (incrementUnreadIfIncoming &&
        !msg.isFromMe &&
        existingIdx < 0) {
      nextUnreadCount = conv.unreadCount + 1;
    } else {
      nextUnreadCount = conv.unreadCount;
    }
    final updated = conv.copyWith(
      lastMessagePreview: preview,
      lastTimeLabel: msg.timeLabel,
      unreadCount: nextUnreadCount,
      clearPendingContext: clearPendingContext,
      messages: nextMessages,
    );
    _conversations.removeAt(idx);
    _conversations.insert(0, updated);
    return true;
  }

  /// Restores seeded conversations on logout.
  void resetForLogout() {
    _roomPollTimer?.cancel();
    _roomPollTimer = null;
    _inboxPollTimer?.cancel();
    _inboxPollTimer = null;
    _activeRoomId = null;
    _subscribedUserChannel = null;
    if (_reverbClient != null) {
      unawaited(_reverbClient.disconnect());
    }
    _isSyncing = false;
    _syncError = null;
    if (_hasSyncedRemote) {
      _hasSyncedRemote = false;
      _conversations = <ChatConversationModel>[];
    } else {
      _conversations = List<ChatConversationModel>.of(_seedFactory());
    }
    _nextSequence = 400;
    _safeNotify();
  }
}
