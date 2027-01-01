import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../discovery/widgets/catalog_hero_visual.dart';
import '../models/chat_models.dart';
import 'chat_context_card.dart';

/// Chat message bubble supporting swipe-to-reply, chevron dropdown actions, reply quotes,
/// edited/deleted states, image preview Lightbox, context card, and delivery ticks (`CUST-23`).
class ChatMessageBubble extends StatefulWidget {
  const ChatMessageBubble({
    super.key,
    required this.message,
    this.partnerName,
    this.isHighlighted = false,
    this.onImageTap,
    this.onContextTap,
    this.onRetry,
    this.onReply,
    this.onEdit,
    this.onCopy,
    this.onDeleteForMe,
    this.onDeleteForEveryone,
    this.onReplyQuoteTap,
  });

  final ChatMessageItem message;
  final String? partnerName;
  final bool isHighlighted;
  final ValueChanged<String>? onImageTap;
  final ValueChanged<ChatContextPayload>? onContextTap;
  final VoidCallback? onRetry;
  final ValueChanged<ChatMessageItem>? onReply;
  final ValueChanged<ChatMessageItem>? onEdit;
  final ValueChanged<ChatMessageItem>? onCopy;
  final ValueChanged<ChatMessageItem>? onDeleteForMe;
  final ValueChanged<ChatMessageItem>? onDeleteForEveryone;
  final ValueChanged<String>? onReplyQuoteTap;

  @override
  State<ChatMessageBubble> createState() => _ChatMessageBubbleState();
}

class _ChatMessageBubbleState extends State<ChatMessageBubble> {
  double _dragDx = 0;
  bool _triggeredHaptic = false;

  void _resetDrag() {
    if (_dragDx != 0 || _triggeredHaptic) {
      setState(() {
        _dragDx = 0;
        _triggeredHaptic = false;
      });
    }
  }

  Future<void> _showDeleteOptions(BuildContext context) async {
    final msg = widget.message;
    final colors = context.servioColors;
    final textTheme = context.servioText;

    final choice = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: colors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetCtx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            AppSpacing.md,
            AppSpacing.lg,
            AppSpacing.lg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Hapus pesan?',
                style: textTheme.h3.copyWith(color: colors.textPrimary),
              ),
              const SizedBox(height: AppSpacing.md),
              ListTile(
                leading: Icon(
                  PhosphorIconsRegular.trash,
                  color: colors.textSecondary,
                ),
                title: const Text('Hapus untuk saya'),
                onTap: () => Navigator.of(sheetCtx).pop('me'),
              ),
              if (msg.isFromMe && !msg.isDeletedForEveryone)
                ListTile(
                  leading: Icon(
                    PhosphorIconsBold.trash,
                    color: colors.error,
                  ),
                  title: Text(
                    'Hapus untuk semua orang',
                    style: TextStyle(
                      color: colors.error,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  onTap: () => Navigator.of(sheetCtx).pop('everyone'),
                ),
              const SizedBox(height: AppSpacing.xs),
              TextButton(
                onPressed: () => Navigator.of(sheetCtx).pop(),
                child: const Text('Batal'),
              ),
            ],
          ),
        ),
      ),
    );

    if (!mounted || choice == null) return;
    if (choice == 'me') {
      widget.onDeleteForMe?.call(msg);
    } else if (choice == 'everyone') {
      widget.onDeleteForEveryone?.call(msg);
    }
  }

  @override
  Widget build(BuildContext context) {
    final message = widget.message;
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final isMe = message.isFromMe;
    final isDeleted = message.isDeletedForEveryone;
    final canInteract =
        message.status != ChatDeliveryStatus.pending &&
        message.status != ChatDeliveryStatus.failed;
    final canEdit =
        isMe &&
        !isDeleted &&
        (message.text?.trim().isNotEmpty == true) &&
        message.imageAssetOrLabel == null;
    final canCopy = !isDeleted && (message.text?.trim().isNotEmpty == true);
    final canSwipe = canInteract && !isDeleted && widget.onReply != null;

    final bubbleColor = isMe ? colors.primary : colors.surfaceCard;
    final fgColor = isMe ? ServioColorTokens.onPrimary : colors.textPrimary;
    final metaColor = isMe
        ? ServioColorTokens.onPrimary.withValues(alpha: 0.78)
        : colors.textMuted;

    final swipeProgress = (_dragDx / 52).clamp(0.0, 1.0);

    final bubbleContent = Container(
      padding: EdgeInsets.fromLTRB(
        AppSpacing.md,
        AppSpacing.md,
        canInteract ? 30 : AppSpacing.md,
        AppSpacing.md,
      ),
      decoration: BoxDecoration(
        color: bubbleColor,
        borderRadius: AppRadius.cardAll,
        border: widget.isHighlighted
            ? Border.all(color: colors.success, width: 2)
            : (isMe ? null : Border.all(color: colors.border)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (isDeleted)
            Text(
              'Pesan ini telah dihapus',
              style: textTheme.bodyPrimary.copyWith(
                color: metaColor,
                fontStyle: FontStyle.italic,
              ),
            )
          else ...[
            if (message.replyTo != null) ...[
              InkWell(
                onTap: widget.onReplyQuoteTap == null
                    ? null
                    : () => widget.onReplyQuoteTap!(message.replyTo!.id),
                borderRadius: AppRadius.inputAll,
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm,
                    vertical: AppSpacing.xs + 2,
                  ),
                  decoration: BoxDecoration(
                    color: isMe
                        ? Colors.black.withValues(alpha: 0.18)
                        : colors.surfaceSoft,
                    borderRadius: AppRadius.inputAll,
                    border: Border(
                      left: BorderSide(
                        color: isMe ? colors.skyLight : colors.success,
                        width: 3,
                      ),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        message.replyTo!.isFromMe
                            ? 'Anda'
                            : (widget.partnerName?.isNotEmpty == true
                                  ? widget.partnerName!
                                  : (message.replyTo!.senderName ?? 'Balasan')),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.microLabel.copyWith(
                          color: isMe ? colors.skyLight : colors.successInk,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        message.replyTo!.previewText,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.microLabel.copyWith(
                          color: isMe
                              ? ServioColorTokens.onPrimary.withValues(alpha: 0.85)
                              : colors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
            if (message.contextPayload != null) ...[
              ChatContextCard(
                payload: message.contextPayload!,
                onViewTarget: widget.onContextTap == null
                    ? null
                    : () => widget.onContextTap!(message.contextPayload!),
              ),
              if (message.text != null || message.imageAssetOrLabel != null)
                const SizedBox(height: AppSpacing.sm),
            ],
            if (message.imageAssetOrLabel != null) ...[
              InkWell(
                onTap: widget.onImageTap == null
                    ? null
                    : () => widget.onImageTap!(message.imageAssetOrLabel!),
                borderRadius: AppRadius.inputAll,
                child: CatalogHeroVisual.isImageUrl(message.imageAssetOrLabel!)
                    ? ClipRRect(
                        borderRadius: AppRadius.inputAll,
                        child: Image.network(
                          message.imageAssetOrLabel!.trim(),
                          height: 156,
                          width: double.infinity,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => _BrokenImageCard(
                            label: message.imageAssetOrLabel!,
                            isMe: isMe,
                            fgColor: fgColor,
                          ),
                        ),
                      )
                    : _BrokenImageCard(
                        label: message.imageAssetOrLabel!,
                        isMe: isMe,
                        fgColor: fgColor,
                      ),
              ),
              if (message.text != null) const SizedBox(height: AppSpacing.sm),
            ],
            if (message.text != null)
              Text(
                message.text!,
                style: textTheme.bodyPrimary.copyWith(color: fgColor),
              ),
          ],
          const SizedBox(height: AppSpacing.xs),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (!isDeleted && message.editedAt != null) ...[
                Text(
                  'Diedit',
                  style: textTheme.microLabel.copyWith(
                    color: metaColor,
                    fontStyle: FontStyle.italic,
                  ),
                ),
                const SizedBox(width: 4),
              ],
              Text(
                message.timeLabel,
                style: textTheme.microLabel.copyWith(color: metaColor),
              ),
              if (isMe) ...[
                const SizedBox(width: AppSpacing.xs),
                _DeliveryTicks(status: message.status, fallbackColor: metaColor),
              ],
            ],
          ),
          if (isMe && message.status == ChatDeliveryStatus.failed) ...[
            const SizedBox(height: AppSpacing.xs),
            InkWell(
              onTap: widget.onRetry,
              borderRadius: AppRadius.inputAll,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.sm,
                  vertical: 3,
                ),
                decoration: BoxDecoration(
                  color: colors.errorSubtle,
                  borderRadius: AppRadius.inputAll,
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      PhosphorIconsBold.arrowClockwise,
                      size: 12,
                      color: colors.error,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'Pesan belum terkirim. Coba lagi.',
                      style: textTheme.microLabel.copyWith(
                        color: colors.errorInk,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );

    return GestureDetector(
      behavior: HitTestBehavior.translucent,
      onHorizontalDragUpdate: !canSwipe
          ? null
          : (details) {
              if (details.delta.dx > 0 || _dragDx > 0) {
                final next = (_dragDx + details.delta.dx).clamp(0.0, 72.0);
                if (next >= 52 && !_triggeredHaptic) {
                  _triggeredHaptic = true;
                  HapticFeedback.lightImpact();
                }
                setState(() => _dragDx = next);
              }
            },
      onHorizontalDragEnd: !canSwipe
          ? null
          : (_) {
              final shouldReply = _dragDx >= 52;
              _resetDrag();
              if (shouldReply) {
                widget.onReply?.call(message);
              }
            },
      onHorizontalDragCancel: !canSwipe ? null : _resetDrag,
      child: Stack(
        alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
        children: [
          if (_dragDx > 6)
            Positioned(
              left: 4,
              child: Opacity(
                opacity: swipeProgress,
                child: Transform.scale(
                  scale: 0.75 + (swipeProgress * 0.25),
                  child: Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: colors.successSubtle,
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: colors.success.withValues(alpha: 0.4),
                      ),
                    ),
                    child: Icon(
                      PhosphorIconsBold.arrowBendUpLeft,
                      size: 16,
                      color: colors.successInk,
                    ),
                  ),
                ),
              ),
            ),
          Transform.translate(
            offset: Offset(_dragDx, 0),
            child: Align(
              alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: MediaQuery.sizeOf(context).width * 0.78,
                ),
                child: Stack(
                  children: [
                    bubbleContent,
                    if (canInteract)
                      Positioned(
                        top: 2,
                        right: 2,
                        child: PopupMenuButton<String>(
                          tooltip: 'Opsi pesan',
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(
                            minWidth: 170,
                          ),
                          icon: Container(
                            width: 22,
                            height: 22,
                            decoration: BoxDecoration(
                              color: isMe
                                  ? Colors.black.withValues(alpha: 0.16)
                                  : colors.surfaceSoft,
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              PhosphorIconsBold.caretDown,
                              size: 12,
                              color: isMe
                                  ? ServioColorTokens.onPrimary
                                      .withValues(alpha: 0.9)
                                  : colors.textSecondary,
                            ),
                          ),
                          onSelected: (value) {
                            switch (value) {
                              case 'reply':
                                widget.onReply?.call(message);
                                break;
                              case 'copy':
                                widget.onCopy?.call(message);
                                break;
                              case 'edit':
                                widget.onEdit?.call(message);
                                break;
                              case 'delete':
                                if (isMe && !isDeleted) {
                                  unawaited(_showDeleteOptions(context));
                                } else {
                                  widget.onDeleteForMe?.call(message);
                                }
                                break;
                            }
                          },
                          itemBuilder: (_) => [
                            if (!isDeleted)
                              const PopupMenuItem(
                                value: 'reply',
                                child: Row(
                                  children: [
                                    Icon(PhosphorIconsBold.arrowBendUpLeft, size: 16),
                                    SizedBox(width: 10),
                                    Text('Balas'),
                                  ],
                                ),
                              ),
                            if (canCopy)
                              const PopupMenuItem(
                                value: 'copy',
                                child: Row(
                                  children: [
                                    Icon(PhosphorIconsBold.copy, size: 16),
                                    SizedBox(width: 10),
                                    Text('Salin'),
                                  ],
                                ),
                              ),
                            if (canEdit)
                              const PopupMenuItem(
                                value: 'edit',
                                child: Row(
                                  children: [
                                    Icon(PhosphorIconsBold.pencilSimple, size: 16),
                                    SizedBox(width: 10),
                                    Text('Edit'),
                                  ],
                                ),
                              ),
                            PopupMenuItem(
                              value: 'delete',
                              child: Row(
                                children: [
                                  Icon(
                                    PhosphorIconsBold.trash,
                                    size: 16,
                                    color: colors.error,
                                  ),
                                  const SizedBox(width: 10),
                                  Text(
                                    'Hapus pesan',
                                    style: TextStyle(color: colors.error),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _BrokenImageCard extends StatelessWidget {
  const _BrokenImageCard({
    required this.label,
    required this.isMe,
    required this.fgColor,
  });

  final String label;
  final bool isMe;
  final Color fgColor;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    return Container(
      padding: AppSpacing.cardPadding,
      decoration: BoxDecoration(
        color: isMe ? colors.primaryDark : colors.surfaceSoft,
        borderRadius: AppRadius.inputAll,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        children: [
          Icon(
            PhosphorIconsFill.image,
            size: 22,
            color: fgColor,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: textTheme.caption.copyWith(
                color: fgColor,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DeliveryTicks extends StatelessWidget {
  const _DeliveryTicks({required this.status, required this.fallbackColor});

  final ChatDeliveryStatus status;
  final Color fallbackColor;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    return switch (status) {
      ChatDeliveryStatus.pending => Icon(
        PhosphorIconsRegular.clock,
        size: 13,
        color: fallbackColor,
      ),
      ChatDeliveryStatus.failed => Icon(
        PhosphorIconsFill.warningCircle,
        size: 14,
        color: colors.error,
      ),
      ChatDeliveryStatus.sent => Icon(
        PhosphorIconsBold.check,
        size: 13,
        color: fallbackColor,
      ),
      ChatDeliveryStatus.delivered => Icon(
        PhosphorIconsBold.checks,
        size: 14,
        color: fallbackColor,
      ),
      ChatDeliveryStatus.read => Icon(
        PhosphorIconsBold.checks,
        size: 14,
        color: colors.success,
      ),
    };
  }
}
