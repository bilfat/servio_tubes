import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_auto_refresh.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_photo_preview_art.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../discovery/controllers/discovery_catalog_controller.dart';
import '../../discovery/widgets/catalog_hero_visual.dart';
import '../controllers/chat_controller.dart';
import '../models/chat_models.dart';
import '../widgets/camera_capture_sheet.dart';
import '../widgets/chat_context_card.dart';
import '../widgets/chat_message_bubble.dart';

/// Active chat room with security banner, 6 context cards, quick templates & live camera (`CUST-23`).
class ChatRoomScreen extends StatefulWidget {
  const ChatRoomScreen({
    super.key,
    required this.conversationId,
    this.controller,
    this.catalogController,
    this.isWorkerMode = false,
    this.onNavigateRoute,
  });

  final String conversationId;
  final ChatController? controller;
  final DiscoveryCatalogController? catalogController;
  final bool isWorkerMode;
  final ValueChanged<String>? onNavigateRoute;

  @override
  State<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

class _ChatRoomScreenState extends State<ChatRoomScreen>
    with WidgetsBindingObserver, ForegroundAutoRefreshMixin<ChatRoomScreen> {
  static const List<String> _quickTemplates = [
    'Apakah sudah dekat?',
    'Saya di depan rumah',
    'Mohon info perkiraan biaya',
    'Terima kasih banyak',
  ];

  static const List<String> _workerQuickTemplates = [
    'Sedang dalam perjalanan (OTW)',
    'Sudah tiba di lokasi',
    'Sedang melakukan diagnosa unit',
    'Mohon cek rincian estimasi di aplikasi',
  ];

  final TextEditingController _inputController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final FocusNode _inputFocusNode = FocusNode();
  final Map<String, GlobalKey> _messageKeys = <String, GlobalKey>{};
  ChatController? _ownedController;
  bool _safetyBannerDismissed = false;
  ChatMessageItem? _replyingTo;
  ChatMessageItem? _editingMessage;
  String? _highlightedMessageId;
  Timer? _typingIdleTimer;
  bool _sentTypingTrue = false;
  DateTime? _lastTypingSentAt;
  int _lastRenderedMsgCount = 0;
  bool _initialScrollDone = false;
  double _lastBottomInset = 0;

  ChatController get _controller =>
      widget.controller ?? (_ownedController ??= ChatController());

  GlobalKey _keyForMessage(String id) =>
      _messageKeys.putIfAbsent(id, () => GlobalKey());

  void _scrollToBottom({bool animated = true}) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scrollController.hasClients) return;
      final target = _scrollController.position.maxScrollExtent;
      if (animated) {
        unawaited(
          _scrollController.animateTo(
            target,
            duration: const Duration(milliseconds: 220),
            curve: Curves.easeOut,
          ),
        );
      } else {
        _scrollController.jumpTo(target);
      }
    });
  }

  void _handleInputChanged(String val) {
    if (!_controller.hasRemoteSupport) return;
    if (val.trim().isNotEmpty) {
      final now = DateTime.now();
      if (!_sentTypingTrue ||
          _lastTypingSentAt == null ||
          now.difference(_lastTypingSentAt!).inMilliseconds > 2500) {
        _sentTypingTrue = true;
        _lastTypingSentAt = now;
        unawaited(_controller.sendTypingRemote(widget.conversationId, true));
      }
      _typingIdleTimer?.cancel();
      _typingIdleTimer = Timer(const Duration(seconds: 3), _stopTypingNow);
    } else {
      _stopTypingNow();
    }
  }

  void _stopTypingNow() {
    _typingIdleTimer?.cancel();
    _typingIdleTimer = null;
    if (_sentTypingTrue && _controller.hasRemoteSupport) {
      _sentTypingTrue = false;
      unawaited(_controller.sendTypingRemote(widget.conversationId, false));
    }
  }

  void _jumpToMessage(String targetId) {
    final key = _messageKeys[targetId];
    final targetContext = key?.currentContext;
    if (targetContext != null) {
      unawaited(
        Scrollable.ensureVisible(
          targetContext,
          duration: const Duration(milliseconds: 260),
          alignment: 0.4,
        ),
      );
      setState(() => _highlightedMessageId = targetId);
      Timer(const Duration(milliseconds: 1600), () {
        if (!mounted) return;
        if (_highlightedMessageId == targetId) {
          setState(() => _highlightedMessageId = null);
        }
      });
    }
  }

  @override
  Duration get autoRefreshInterval => _controller.hasRemoteSupport
      ? const Duration(seconds: 10)
      : Duration.zero;

  @override
  bool get shouldAutoRefresh => _controller.hasRemoteSupport;

  @override
  Future<void> onAutoRefresh() async {
    await _controller.loadMessagesRemote(widget.conversationId);
    await _controller.markConversationReadRemote(widget.conversationId);
  }

  @override
  void initState() {
    super.initState();
    _inputFocusNode.addListener(_onInputFocusChanged);
    startForegroundAutoRefresh();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (_controller.hasRemoteSupport) {
        unawaited(_controller.attachRoomRealtime(widget.conversationId));
      } else {
        _controller.markConversationRead(widget.conversationId);
      }
    });
  }

  void _onInputFocusChanged() {
    if (_inputFocusNode.hasFocus) {
      Future<void>.delayed(const Duration(milliseconds: 220), () {
        if (!mounted || !_inputFocusNode.hasFocus) return;
        _scrollToBottom(animated: true);
      });
    }
  }

  @override
  void dispose() {
    stopForegroundAutoRefresh();
    _stopTypingNow();
    _inputFocusNode.removeListener(_onInputFocusChanged);
    if (_controller.hasRemoteSupport) {
      unawaited(_controller.detachRoomRealtime(widget.conversationId));
    }
    _inputController.dispose();
    _scrollController.dispose();
    _inputFocusNode.dispose();
    _ownedController?.dispose();
    super.dispose();
  }

  void _navigateTarget(String route) {
    if (widget.onNavigateRoute != null) {
      widget.onNavigateRoute!(route);
      return;
    }
    var resolved = route;
    if (widget.isWorkerMode &&
        route.startsWith('/orders/') &&
        !route.startsWith('/orders/products/')) {
      final jobId = route.replaceFirst('/orders/', '');
      resolved = '/worker/jobs/$jobId';
    }
    Navigator.of(context).pushNamed(resolved);
  }

  void _sendText() {
    final text = _inputController.text.trim();
    if (text.isEmpty) return;
    _stopTypingNow();

    final editTarget = _editingMessage;
    if (editTarget != null) {
      _inputController.clear();
      setState(() => _editingMessage = null);
      unawaited(() async {
        final ok = await _controller.editMessageRemote(
          conversationId: widget.conversationId,
          messageId: editTarget.id,
          newText: text,
        );
        if (!mounted) return;
        FloatingToast.show(
          context,
          message: ok ? 'Pesan berhasil diperbarui.' : 'Gagal mengedit pesan.',
          type: ok ? ToastType.success : ToastType.error,
        );
      }());
      return;
    }

    final replyTarget = _replyingTo;
    final replySnapshot = replyTarget != null
        ? ChatReplySnapshot(
            id: replyTarget.id,
            isFromMe: replyTarget.isFromMe,
            senderId: replyTarget.isFromMe ? null : 'partner',
            senderName: replyTarget.senderName,
            type: replyTarget.imageAssetOrLabel != null ? 'image' : 'text',
            body:
                replyTarget.text ??
                (replyTarget.imageAssetOrLabel != null
                    ? '[Foto Lampiran]'
                    : replyTarget.contextPayload?.title ?? '[Kartu Konteks]'),
            mediaUrl: replyTarget.imageAssetOrLabel,
          )
        : null;

    _inputController.clear();
    setState(() => _replyingTo = null);
    _scrollToBottom();

    if (_controller.hasRemoteSupport) {
      unawaited(
        _controller.sendMessageRemote(
          conversationId: widget.conversationId,
          text: text,
          replyTo: replySnapshot,
        ),
      );
      return;
    }
    _controller.sendMessage(
      conversationId: widget.conversationId,
      text: text,
      replyTo: replySnapshot,
      senderName: widget.isWorkerMode ? 'Teknisi' : 'Pelanggan',
    );
  }

  Future<void> _copyMessage(ChatMessageItem msg) async {
    final text = msg.text?.trim() ?? '';
    if (text.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    FloatingToast.show(
      context,
      message: 'Teks pesan disalin.',
      type: ToastType.success,
    );
  }

  Future<void> _deleteMessage(ChatMessageItem msg, String scope) async {
    final ok = await _controller.deleteMessageRemote(
      conversationId: widget.conversationId,
      messageId: msg.id,
      scope: scope,
    );
    if (!mounted) return;
    if (ok) {
      if (_replyingTo?.id == msg.id) {
        setState(() => _replyingTo = null);
      }
      if (_editingMessage?.id == msg.id) {
        _inputController.clear();
        setState(() => _editingMessage = null);
      }
    }
    FloatingToast.show(
      context,
      message: ok
          ? (scope == 'everyone'
                ? 'Pesan dihapus untuk semua orang.'
                : 'Pesan dihapus untuk Anda.')
          : (_controller.syncError ?? 'Gagal menghapus pesan.'),
      type: ok ? ToastType.info : ToastType.error,
    );
  }

  Future<void> _pickGalleryPhoto() async {
    final chosen = await ChatGalleryPickerSheet.show(
      context,
      onUploadBytes: (bytes, name) =>
          _controller.uploadMediaRemote(bytes: bytes, fileName: name),
      uploadErrorLabel: () => _controller.syncError,
    );
    if (chosen == null || chosen.isEmpty || !mounted) return;
    if (_controller.hasRemoteSupport) {
      var sentCount = 0;
      for (final label in chosen) {
        final sent = await _controller.sendMessageRemote(
          conversationId: widget.conversationId,
          imageLabel: label,
        );
        if (sent != null) sentCount++;
      }
      if (!mounted) return;
      if (sentCount == 0) {
        FloatingToast.show(
          context,
          message: _controller.syncError ?? 'Gagal mengirim foto galeri.',
          type: ToastType.error,
        );
        return;
      }
    } else {
      _controller.sendMultipleImages(
        conversationId: widget.conversationId,
        imageLabels: chosen,
        senderName: widget.isWorkerMode ? 'Teknisi' : 'Pelanggan',
      );
    }
    if (!mounted) return;
    FloatingToast.show(
      context,
      message: '${chosen.length} foto dari galeri dikirim.',
      type: ToastType.success,
    );
  }

  Future<void> _openCamera() async {
    final captured = await CameraCaptureSheet.show(
      context,
      onUploadBytes: _controller.hasRemoteSupport
          ? (bytes, name) =>
                _controller.uploadMediaRemote(bytes: bytes, fileName: name)
          : null,
    );
    if (captured == null || !mounted) return;
    if (_controller.hasRemoteSupport) {
      final sent = await _controller.sendMessageRemote(
        conversationId: widget.conversationId,
        imageLabel: captured,
      );
      if (!mounted) return;
      if (sent == null) {
        FloatingToast.show(
          context,
          message: _controller.syncError ?? 'Gagal mengirim foto kamera.',
          type: ToastType.error,
        );
      }
      return;
    }
    _controller.sendMessage(
      conversationId: widget.conversationId,
      imageLabel: captured,
      senderName: widget.isWorkerMode ? 'Teknisi' : 'Pelanggan',
    );
  }

  void _openLightbox(String imageLabel) {
    final colors = context.servioColors;
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        backgroundColor: colors.surfaceElevated,
        title: const Text('Pratinjau Foto Lampiran'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (CatalogHeroVisual.isImageUrl(imageLabel))
              ClipRRect(
                borderRadius: AppRadius.cardAll,
                child: Image.network(
                  imageLabel.trim(),
                  height: 220,
                  width: 280,
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => ServioPhotoPreviewArt(
                    label: imageLabel,
                    kind: ServioPhotoArtKind.after,
                    height: 180,
                    showFooterLabel: true,
                  ),
                ),
              )
            else ...[
              ServioPhotoPreviewArt(
                label: imageLabel,
                kind: ServioPhotoArtKind.after,
                height: 180,
                showFooterLabel: true,
              ),
              const SizedBox(height: AppSpacing.md),
              Text(
                imageLabel,
                style: context.servioText.caption.copyWith(
                  color: colors.textSecondary,
                ),
              ),
            ],
          ],
        ),
        actions: [
          ServioButton.primary(
            label: 'Tutup',
            onPressed: () => Navigator.of(dialogCtx).pop(),
          ),
        ],
      ),
    );
  }

  Future<void> _openCatalogPicker() async {
    final catalog = widget.catalogController;
    if (catalog == null) return;
    if (catalog.useRemoteApi &&
        (!catalog.hasLoadedInitial ||
            (catalog.services.isEmpty && catalog.products.isEmpty)) &&
        !catalog.isLoading) {
      unawaited(catalog.loadInitialCatalog());
    }

    var tabIndex = 0; // 0 = Jasa, 1 = Produk
    final chosen = await ServioBottomSheet.show<ChatContextPayload>(
      context,
      title: 'Kirim Katalog ke Obrolan',
      subtitle: 'Pilih layanan jasa atau produk sparepart untuk ditanyakan',
      child: StatefulBuilder(
        builder: (sheetCtx, setSheetState) => AnimatedBuilder(
          animation: catalog,
          builder: (_, _) {
            final colors = sheetCtx.servioColors;
            final textTheme = sheetCtx.servioText;
            final services = catalog.services;
            final products = catalog.products;

            Widget buildThumb(String? url, IconData fallbackIcon) {
              if (url != null && CatalogHeroVisual.isImageUrl(url)) {
                return ClipRRect(
                  borderRadius: AppRadius.inputAll,
                  child: Image.network(
                    url.trim(),
                    width: 48,
                    height: 48,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: colors.skyLight,
                        borderRadius: AppRadius.inputAll,
                      ),
                      child: Icon(
                        fallbackIcon,
                        size: 20,
                        color: colors.primaryBright,
                      ),
                    ),
                  ),
                );
              }
              return Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: colors.skyLight,
                  borderRadius: AppRadius.inputAll,
                ),
                child: Icon(
                  fallbackIcon,
                  size: 20,
                  color: colors.primaryBright,
                ),
              );
            }

            return Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: tabIndex == 0
                          ? ServioButton.primary(
                              label: 'Layanan (${services.length})',
                              onPressed: () => setSheetState(() => tabIndex = 0),
                            )
                          : ServioButton.outline(
                              label: 'Layanan (${services.length})',
                              onPressed: () => setSheetState(() => tabIndex = 0),
                            ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: tabIndex == 1
                          ? ServioButton.primary(
                              label: 'Produk (${products.length})',
                              onPressed: () => setSheetState(() => tabIndex = 1),
                            )
                          : ServioButton.outline(
                              label: 'Produk (${products.length})',
                              onPressed: () => setSheetState(() => tabIndex = 1),
                            ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                if (catalog.isLoading &&
                    ((tabIndex == 0 && services.isEmpty) ||
                        (tabIndex == 1 && products.isEmpty)))
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: AppSpacing.md),
                    child: Column(
                      children: [
                        LinearProgressIndicator(minHeight: 2),
                        SizedBox(height: AppSpacing.sm),
                        Text('Memuat katalog...'),
                      ],
                    ),
                  )
                else if (tabIndex == 0 && services.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
                    child: Text(
                      'Belum ada katalog layanan tersedia.',
                      textAlign: TextAlign.center,
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  )
                else if (tabIndex == 1 && products.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
                    child: Text(
                      'Belum ada katalog produk tersedia.',
                      textAlign: TextAlign.center,
                      style: textTheme.bodySecondary.copyWith(
                        color: colors.textSecondary,
                      ),
                    ),
                  )
                else if (tabIndex == 0)
                  for (final s in services.take(15))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: buildThumb(
                        s.imageIconKey,
                        PhosphorIconsFill.wrench,
                      ),
                      title: Text(
                        s.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.bodyPrimary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      subtitle: Text(
                        '${s.providerName} · ${CurrencyFormatter.formatIdr(s.minPrice)}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      onTap: () => Navigator.of(sheetCtx).pop(
                        ChatContextPayload(
                          type: ChatContextType.catalogJasa,
                          targetId: s.id,
                          title: s.title,
                          subtitle: 'Mitra: ${s.providerName}',
                          targetRoute: RouteNames.serviceDetail(s.id),
                          priceLabel: CurrencyFormatter.formatIdr(s.minPrice),
                          thumbnailUrl:
                              CatalogHeroVisual.isImageUrl(s.imageIconKey)
                              ? s.imageIconKey
                              : null,
                        ),
                      ),
                    )
                else
                  for (final p in products.take(15))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: buildThumb(
                        p.primaryImageUrl,
                        PhosphorIconsFill.package,
                      ),
                      title: Text(
                        p.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.bodyPrimary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      subtitle: Text(
                        '${p.merchantName} · ${CurrencyFormatter.formatIdr(p.minPrice)}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      onTap: () => Navigator.of(sheetCtx).pop(
                        ChatContextPayload(
                          type: ChatContextType.catalogBarang,
                          targetId: p.id,
                          title: p.title,
                          subtitle: 'Toko: ${p.merchantName}',
                          targetRoute: RouteNames.productDetail(p.id),
                          priceLabel: CurrencyFormatter.formatIdr(p.minPrice),
                          thumbnailUrl: p.primaryImageUrl,
                        ),
                      ),
                    ),
              ],
            );
          },
        ),
      ),
    );
    if (chosen == null || !mounted) return;
    if (_controller.hasRemoteSupport) {
      await _controller.sendMessageRemote(
        conversationId: widget.conversationId,
        context: chosen,
      );
      return;
    }
    _controller.sendMessage(
      conversationId: widget.conversationId,
      context: chosen,
      senderName: widget.isWorkerMode ? 'Teknisi' : 'Pelanggan',
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final conv = _controller.findConversation(widget.conversationId);
        if (conv == null) {
          return FocusedPageScaffold(
            title: 'Percakapan',
            body: Center(
              child: EmptyStateView(
                title: 'Percakapan tidak ditemukan',
                message: 'Percakapan ini belum tersedia atau sudah ditutup.',
                actionLabel: 'Kembali',
                onAction: () => Navigator.of(context).maybePop(),
              ),
            ),
          );
        }

        final colors = context.servioColors;
        final textTheme = context.servioText;
        final partnerTyping = _controller.isPartnerTyping(conv.id);
        final statusLabel = conv.isOnline ? 'Online' : 'Offline';
        final subtitle = partnerTyping
            ? 'Mengetik...'
            : conv.partnerRole == ChatPartnerRole.technician &&
                    conv.organizationName != null
                ? 'Teknisi Lapangan · Naungan: ${conv.organizationName} · $statusLabel'
                : (conv.organizationName != null
                      ? '${conv.partnerRole.labelId} · ${conv.organizationName} · $statusLabel'
                      : '${conv.partnerRole.labelId} · $statusLabel');

        final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
        if (bottomInset > _lastBottomInset && _inputFocusNode.hasFocus) {
          _scrollToBottom(animated: true);
        }
        _lastBottomInset = bottomInset;

        final isNearBottom = !_scrollController.hasClients ||
            (_scrollController.position.maxScrollExtent -
                    _scrollController.offset) <
                140;
        if (!_initialScrollDone && conv.messages.isNotEmpty) {
          _initialScrollDone = true;
          _lastRenderedMsgCount = conv.messages.length;
          _scrollToBottom(animated: false);
        } else if (conv.messages.length > _lastRenderedMsgCount) {
          _lastRenderedMsgCount = conv.messages.length;
          if (isNearBottom) {
            _scrollToBottom();
          }
        } else {
          _lastRenderedMsgCount = conv.messages.length;
        }

        final templates = <String>[
          if (conv.pendingContext != null)
            conv.pendingContext!.type.defaultIntroMessage,
          ...(widget.isWorkerMode ? _workerQuickTemplates : _quickTemplates),
        ];

        return FocusedPageScaffold(
          title: conv.partnerName,
          subtitle: subtitle,
          actions: [
            if (conv.pendingContext != null)
              IconButton(
                key: const ValueKey('chat_header_detail_btn'),
                tooltip: 'Detail Konteks',
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                onPressed: () =>
                    _navigateTarget(conv.pendingContext!.targetRoute),
                icon: Icon(
                  PhosphorIconsRegular.arrowSquareOut,
                  size: 20,
                  color: colors.textPrimary,
                ),
              ),
            PopupMenuButton<String>(
              key: const ValueKey('chat_header_options_btn'),
              tooltip: 'Opsi Obrolan',
              icon: Icon(
                PhosphorIconsBold.dotsThreeVertical,
                size: 20,
                color: colors.textPrimary,
              ),
              onSelected: (value) {
                if (value == 'clear_context') {
                  _controller.dismissPendingContext(conv.id);
                  FloatingToast.show(
                    context,
                    message: 'Konteks obrolan dibersihkan.',
                    type: ToastType.info,
                  );
                } else if (value == 'report_mediation') {
                  _navigateTarget(RouteNames.support);
                }
              },
              itemBuilder: (_) => const [
                PopupMenuItem(
                  value: 'clear_context',
                  child: Text('Bersihkan Konteks'),
                ),
                PopupMenuItem(
                  value: 'report_mediation',
                  child: Text('Laporkan'),
                ),
              ],
            ),
          ],
          body: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (!_safetyBannerDismissed)
                Container(
                  key: const ValueKey('chat_safety_notice_banner'),
                  margin: const EdgeInsets.fromLTRB(
                    AppSpacing.lg,
                    AppSpacing.sm,
                    AppSpacing.lg,
                    0,
                  ),
                  padding: const EdgeInsets.fromLTRB(
                    AppSpacing.md,
                    AppSpacing.xs,
                    AppSpacing.xs,
                    AppSpacing.xs,
                  ),
                  decoration: BoxDecoration(
                    color: colors.warningSubtle,
                    borderRadius: AppRadius.inputAll,
                    border: Border.all(
                      color: colors.warning.withValues(alpha: 0.4),
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        PhosphorIconsFill.shieldWarning,
                        size: 18,
                        color: colors.warningInk,
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Text(
                          'Jangan bagikan kata sandi atau membayar di luar SERVIO.',
                          style: textTheme.microLabel.copyWith(
                            color: colors.textPrimary,
                          ),
                        ),
                      ),
                      IconButton(
                        key: const ValueKey('chat_dismiss_safety_btn'),
                        tooltip: 'Tutup peringatan keamanan',
                        constraints: const BoxConstraints(
                          minWidth: 48,
                          minHeight: 48,
                        ),
                        onPressed: () =>
                            setState(() => _safetyBannerDismissed = true),
                        icon: Icon(
                          PhosphorIconsBold.x,
                          size: 16,
                          color: colors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              if (conv.pendingContext != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    AppSpacing.lg,
                    AppSpacing.sm,
                    AppSpacing.lg,
                    0,
                  ),
                  child: ChatContextCard(
                    payload: conv.pendingContext!,
                    isFloatingBar: true,
                    onViewTarget: () =>
                        _navigateTarget(conv.pendingContext!.targetRoute),
                    onSendContext: () {
                      if (_controller.hasRemoteSupport) {
                        unawaited(
                          _controller.sendMessageRemote(
                            conversationId: conv.id,
                            context: conv.pendingContext,
                          ),
                        );
                        return;
                      }
                      _controller.sendMessage(
                        conversationId: conv.id,
                        context: conv.pendingContext,
                        senderName: widget.isWorkerMode
                            ? 'Teknisi'
                            : 'Pelanggan',
                      );
                    },
                    onDismiss: () => _controller.dismissPendingContext(conv.id),
                  ),
                ),
              Expanded(
                child: ListView.separated(
                  controller: _scrollController,
                  primary: false,
                  physics: const AlwaysScrollableScrollPhysics(
                    parent: ClampingScrollPhysics(),
                  ),
                  keyboardDismissBehavior:
                      ScrollViewKeyboardDismissBehavior.manual,
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  itemCount: conv.messages.length + 1 + (partnerTyping ? 1 : 0),
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: AppSpacing.sm),
                  itemBuilder: (context, index) {
                    if (index == 0) {
                      return Wrap(
                        spacing: AppSpacing.xs,
                        runSpacing: AppSpacing.xs,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          StatusBadge(
                            label: conv.isOnline ? '● Online' : '○ Offline',
                            tone: conv.isOnline
                                ? StatusBadgeTone.success
                                : StatusBadgeTone.neutral,
                            compact: true,
                          ),
                          StatusBadge(
                            label: conv.partnerRole.labelId,
                            tone: StatusBadgeTone.info,
                            compact: true,
                          ),
                          if (conv.partnerRole == ChatPartnerRole.technician &&
                              conv.organizationName != null)
                            StatusBadge(
                              label: 'Naungan: ${conv.organizationName!}',
                              tone: StatusBadgeTone.primary,
                              compact: true,
                            ),
                        ],
                      );
                    }
                    if (partnerTyping && index == conv.messages.length + 1) {
                      return Align(
                        alignment: Alignment.centerLeft,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.md,
                            vertical: AppSpacing.sm,
                          ),
                          decoration: BoxDecoration(
                            color: colors.surfaceCard,
                            borderRadius: AppRadius.cardAll,
                            border: Border.all(color: colors.border),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                PhosphorIconsFill.dotsThree,
                                size: 20,
                                color: colors.success,
                              ),
                              const SizedBox(width: AppSpacing.xs),
                              Text(
                                'Mengetik...',
                                style: textTheme.caption.copyWith(
                                  color: colors.textSecondary,
                                  fontStyle: FontStyle.italic,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }
                    final msg = conv.messages[index - 1];
                    return KeyedSubtree(
                      key: _keyForMessage(msg.id),
                      child: ChatMessageBubble(
                        message: msg,
                        partnerName: conv.partnerName,
                        isHighlighted: _highlightedMessageId == msg.id,
                        onImageTap: _openLightbox,
                        onContextTap: (payload) =>
                            _navigateTarget(payload.targetRoute),
                        onRetry: msg.status == ChatDeliveryStatus.failed
                            ? () => unawaited(
                                  _controller.retryMessageRemote(
                                    widget.conversationId,
                                    msg,
                                  ),
                                )
                            : null,
                        onReply: (target) {
                          setState(() {
                            _editingMessage = null;
                            _replyingTo = target;
                          });
                          _inputFocusNode.requestFocus();
                        },
                        onEdit: (target) {
                          setState(() {
                            _replyingTo = null;
                            _editingMessage = target;
                            _inputController.text = target.text ?? '';
                          });
                          _inputFocusNode.requestFocus();
                        },
                        onCopy: (target) => unawaited(_copyMessage(target)),
                        onDeleteForMe: (target) =>
                            unawaited(_deleteMessage(target, 'me')),
                        onDeleteForEveryone: (target) =>
                            unawaited(_deleteMessage(target, 'everyone')),
                        onReplyQuoteTap: _jumpToMessage,
                      ),
                    );
                  },
                ),
              ),
              _ChatComposerBar(
                controller: _inputController,
                focusNode: _inputFocusNode,
                partnerName: conv.partnerName,
                replyingTo: _replyingTo,
                editingMessage: _editingMessage,
                onCancelReplyOrEdit: () {
                  setState(() {
                    _replyingTo = null;
                    if (_editingMessage != null) {
                      _editingMessage = null;
                      _inputController.clear();
                    }
                  });
                },
                onChanged: _handleInputChanged,
                quickTemplates: templates,
                onSelectTemplate: (template) {
                  setState(() => _inputController.text = template);
                  _handleInputChanged(template);
                },
                onPickGallery: _pickGalleryPhoto,
                onOpenCamera: _openCamera,
                onPickCatalog: widget.catalogController != null
                    ? _openCatalogPicker
                    : null,
                onSend: _sendText,
              ),
            ],
          ),
        );
      },
    );
  }
}

class _ChatComposerBar extends StatelessWidget {
  const _ChatComposerBar({
    required this.controller,
    required this.focusNode,
    required this.partnerName,
    this.replyingTo,
    this.editingMessage,
    required this.onCancelReplyOrEdit,
    required this.onChanged,
    required this.quickTemplates,
    required this.onSelectTemplate,
    required this.onPickGallery,
    required this.onOpenCamera,
    this.onPickCatalog,
    required this.onSend,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final String partnerName;
  final ChatMessageItem? replyingTo;
  final ChatMessageItem? editingMessage;
  final VoidCallback onCancelReplyOrEdit;
  final ValueChanged<String> onChanged;
  final List<String> quickTemplates;
  final ValueChanged<String> onSelectTemplate;
  final VoidCallback onPickGallery;
  final VoidCallback onOpenCamera;
  final VoidCallback? onPickCatalog;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Container(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.md,
        AppSpacing.sm,
        AppSpacing.md,
        AppSpacing.md,
      ),
      decoration: BoxDecoration(
        color: colors.surfaceCard,
        border: Border(top: BorderSide(color: colors.border)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (replyingTo != null || editingMessage != null) ...[
              Container(
                margin: const EdgeInsets.only(bottom: AppSpacing.sm),
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.md,
                  AppSpacing.xs + 2,
                  AppSpacing.xs,
                  AppSpacing.xs + 2,
                ),
                decoration: BoxDecoration(
                  color: colors.surfaceSoft,
                  borderRadius: AppRadius.inputAll,
                  border: Border(
                    left: BorderSide(
                      color: editingMessage != null
                          ? colors.primaryBright
                          : colors.success,
                      width: 3,
                    ),
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      editingMessage != null
                          ? PhosphorIconsBold.pencilSimple
                          : PhosphorIconsBold.arrowBendUpLeft,
                      size: 16,
                      color: editingMessage != null
                          ? colors.primaryBright
                          : colors.successInk,
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            editingMessage != null
                                ? 'Edit pesan'
                                : 'Balas ke ${replyingTo!.isFromMe ? 'Anda' : partnerName}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.microLabel.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          Text(
                            editingMessage != null
                                ? (editingMessage!.text ?? '')
                                : (replyingTo!.text ??
                                      (replyingTo!.imageAssetOrLabel != null
                                          ? '[Foto Lampiran]'
                                          : '[Kartu Konteks]')),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.microLabel.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: onCancelReplyOrEdit,
                      tooltip: 'Batal',
                      constraints: const BoxConstraints(
                        minWidth: 36,
                        minHeight: 36,
                      ),
                      padding: EdgeInsets.zero,
                      icon: Icon(
                        PhosphorIconsBold.x,
                        size: 16,
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final template in quickTemplates) ...[
                    InkWell(
                      onTap: () => onSelectTemplate(template),
                      borderRadius: AppRadius.pillAll,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.md,
                          vertical: AppSpacing.xs + 2,
                        ),
                        decoration: BoxDecoration(
                          color: colors.surfaceSoft,
                          borderRadius: AppRadius.pillAll,
                          border: Border.all(color: colors.border),
                        ),
                        child: Text(
                          template,
                          style: textTheme.microLabel.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: AppSpacing.xs),
                  ],
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            Row(
              children: [
                IconButton(
                  onPressed: onPickGallery,
                  tooltip: 'Galeri Foto',
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                  icon: Icon(
                    PhosphorIconsRegular.image,
                    size: 21,
                    color: colors.textSecondary,
                  ),
                ),
                IconButton(
                  onPressed: onOpenCamera,
                  tooltip: 'Kamera Langsung',
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                  icon: Icon(
                    PhosphorIconsRegular.camera,
                    size: 21,
                    color: colors.primaryInk,
                  ),
                ),
                if (onPickCatalog != null)
                  IconButton(
                    key: const ValueKey('chat_pick_catalog_btn'),
                    onPressed: onPickCatalog,
                    tooltip: 'Kirim Katalog Jasa/Produk',
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    icon: Icon(
                      PhosphorIconsRegular.storefront,
                      size: 21,
                      color: colors.primaryInk,
                    ),
                  ),
                Expanded(
                  child: TextField(
                    controller: controller,
                    focusNode: focusNode,
                    onChanged: onChanged,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => onSend(),
                    style: textTheme.bodyPrimary.copyWith(
                      color: colors.textPrimary,
                    ),
                    decoration: InputDecoration(
                      hintText: editingMessage != null
                          ? 'Ubah isi pesan...'
                          : 'Tulis pesan...',
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: AppSpacing.sm + 2,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: AppRadius.inputAll,
                        borderSide: BorderSide(color: colors.border),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: AppSpacing.xs),
                IconButton(
                  onPressed: onSend,
                  tooltip: 'Kirim pesan',
                  constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                  icon: Icon(
                    PhosphorIconsFill.paperPlaneRight,
                    size: 22,
                    color: colors.primaryInk,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
