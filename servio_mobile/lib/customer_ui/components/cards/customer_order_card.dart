import 'package:flutter/material.dart';

import '../../formatters/customer_status_mapper.dart';
import '../../theme/customer_color_tokens.dart';
import '../../theme/customer_dimensions.dart';
import '../../theme/customer_theme.dart';
import '../../theme/customer_type_tokens.dart';

/// Unified compact card for Pesanan Jasa, Pesanan Produk, Garansi, and Klaim
/// implementing `prompt.md` §5.2.
///
/// Rules enforced structurally:
/// - Tapping the card opens detail (`onTap`).
/// - Buttons inside the footer are isolated (`InkWell` / `ElevatedButton`) so
///   tapping a button never triggers the card tap handler.
/// - No empty space reserved when no button is provided.
/// - Zero redundant "Lihat detail" / "Lacak" buttons.
class CustomerOrderCard extends StatelessWidget {
  const CustomerOrderCard({
    super.key,
    required this.headerLeading,
    required this.statusView,
    required this.title,
    required this.thumbnail,
    this.summaryLine1,
    this.summaryLine1Trailing,
    this.summaryLine2,
    this.summaryLine2Trailing,
    this.extraBadge,
    this.footerLabel,
    this.footerValue,
    this.footerValueHighlight = false,
    this.primaryActionLabel,
    this.onPrimaryAction,
    this.secondaryActionLabel,
    this.onSecondaryAction,
    this.onTap,
    this.semanticLabel,
  });

  final String headerLeading;
  final CustomerStatusView statusView;
  final String title;
  final Widget thumbnail;
  final String? summaryLine1;
  final String? summaryLine1Trailing;
  final String? summaryLine2;
  final String? summaryLine2Trailing;
  final Widget? extraBadge;
  final String? footerLabel;
  final String? footerValue;
  final bool footerValueHighlight;
  final String? primaryActionLabel;
  final VoidCallback? onPrimaryAction;
  final String? secondaryActionLabel;
  final VoidCallback? onSecondaryAction;
  final VoidCallback? onTap;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final palette = statusView.palette(c);
    final hasPrimaryBtn = primaryActionLabel != null && onPrimaryAction != null;
    final hasSecondaryBtn =
        secondaryActionLabel != null && onSecondaryAction != null;
    final hasFooterInfo =
        (footerLabel != null && footerLabel!.isNotEmpty) ||
        (footerValue != null && footerValue!.isNotEmpty);
    final hasFooter = hasFooterInfo || hasPrimaryBtn || hasSecondaryBtn;
    final isLargeText = MediaQuery.textScalerOf(context).scale(14) >= 17.5;

    final cardContent = Padding(
      padding: const EdgeInsets.all(CustomerSpace.cardPad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Header: left provider/store/warranty type, right single status label.
          if (isLargeText)
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: CustomerSpace.s2,
              runSpacing: CustomerSpace.s1,
              children: [
                Text(
                  headerLeading,
                  style: CustomerTypeTokens.bodyMedium.copyWith(
                    color: c.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                _StatusPillLabel(label: statusView.label, palette: palette),
              ],
            )
          else
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(
                  child: Text(
                    headerLeading,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: CustomerTypeTokens.bodyMedium.copyWith(
                      color: c.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: CustomerSpace.s2),
                Flexible(
                  flex: 0,
                  child: _StatusPillLabel(
                    label: statusView.label,
                    palette: palette,
                  ),
                ),
              ],
            ),
          const SizedBox(height: CustomerSpace.s2),
          // Body: 68 dp square thumbnail + title + max 2 compact summary lines.
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: CustomerRadius.smAll,
                child: SizedBox(width: 68, height: 68, child: thumbnail),
              ),
              const SizedBox(width: CustomerSpace.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: isLargeText ? 3 : 2,
                      overflow: TextOverflow.ellipsis,
                      style: CustomerTypeTokens.bodyMedium.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (summaryLine1 != null &&
                        summaryLine1!.trim().isNotEmpty) ...[
                      const SizedBox(height: 3),
                      _SummaryPairRow(
                        leading: summaryLine1!,
                        trailing: summaryLine1Trailing,
                        color: c.textSecondary,
                      ),
                    ],
                    if (summaryLine2 != null &&
                        summaryLine2!.trim().isNotEmpty) ...[
                      const SizedBox(height: 3),
                      _SummaryPairRow(
                        leading: summaryLine2!,
                        trailing: summaryLine2Trailing,
                        color: c.textMuted,
                      ),
                    ],
                    if (extraBadge != null) ...[
                      const SizedBox(height: CustomerSpace.s1),
                      extraBadge!,
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (hasFooter) ...[
            const SizedBox(height: CustomerSpace.s2),
            Divider(height: 1, color: c.lineSubtle),
            const SizedBox(height: CustomerSpace.s2),
            _FooterSection(
              footerLabel: footerLabel,
              footerValue: footerValue,
              footerValueHighlight: footerValueHighlight,
              primaryActionLabel: primaryActionLabel,
              onPrimaryAction: onPrimaryAction,
              secondaryActionLabel: secondaryActionLabel,
              onSecondaryAction: onSecondaryAction,
              stackVertically:
                  isLargeText && (hasPrimaryBtn || hasSecondaryBtn),
            ),
          ],
        ],
      ),
    );

    return Material(
      color: c.surfaceDefault,
      borderRadius: CustomerRadius.mdAll,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: Semantics(
          container: true,
          button: onTap != null,
          label: semanticLabel ?? '$headerLeading, $title, ${statusView.label}',
          child: InkWell(
            onTap: onTap,
            borderRadius: CustomerRadius.mdAll,
            child: cardContent,
          ),
        ),
      ),
    );
  }
}

class _StatusPillLabel extends StatelessWidget {
  const _StatusPillLabel({required this.label, required this.palette});

  final String label;
  final CustomerStatusPalette palette;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: palette.background,
        borderRadius: CustomerRadius.fullAll,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: CustomerSpace.s2 + 2,
          vertical: CustomerSpace.s1,
        ),
        child: Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: CustomerTypeTokens.caption.copyWith(
            color: palette.foreground,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

class _SummaryPairRow extends StatelessWidget {
  const _SummaryPairRow({
    required this.leading,
    this.trailing,
    required this.color,
  });

  final String leading;
  final String? trailing;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final hasTrailing = trailing != null && trailing!.trim().isNotEmpty;
    if (!hasTrailing) {
      return Text(
        leading,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: CustomerTypeTokens.caption.copyWith(color: color),
      );
    }
    return SizedBox(
      width: double.infinity,
      child: Wrap(
        spacing: CustomerSpace.s2,
        runSpacing: 2,
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(
            leading,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: CustomerTypeTokens.caption.copyWith(color: color),
          ),
          Text(
            trailing!,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: CustomerTypeTokens.tabular(
              CustomerTypeTokens.caption.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}

class _FooterSection extends StatelessWidget {
  const _FooterSection({
    this.footerLabel,
    this.footerValue,
    required this.footerValueHighlight,
    this.primaryActionLabel,
    this.onPrimaryAction,
    this.secondaryActionLabel,
    this.onSecondaryAction,
    required this.stackVertically,
  });

  final String? footerLabel;
  final String? footerValue;
  final bool footerValueHighlight;
  final String? primaryActionLabel;
  final VoidCallback? onPrimaryAction;
  final String? secondaryActionLabel;
  final VoidCallback? onSecondaryAction;
  final bool stackVertically;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final hasPrimary = primaryActionLabel != null && onPrimaryAction != null;
    final hasSecondary =
        secondaryActionLabel != null && onSecondaryAction != null;
    final hasBtns = hasPrimary || hasSecondary;
    final hasLabel = footerLabel != null && footerLabel!.isNotEmpty;
    final hasValue = footerValue != null && footerValue!.isNotEmpty;

    if (!hasBtns) {
      // No-action footer: label left, main value right.
      if (stackVertically) {
        return Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: CustomerSpace.s2,
          runSpacing: CustomerSpace.s1,
          children: [
            if (hasLabel)
              Text(
                footerLabel!,
                style: CustomerTypeTokens.caption.copyWith(
                  color: c.textSecondary,
                ),
              ),
            if (hasValue)
              Text(
                footerValue!,
                style: CustomerTypeTokens.priceCard.copyWith(
                  color: footerValueHighlight ? c.textLink : c.textPrimary,
                ),
              ),
          ],
        );
      }
      return Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (hasLabel)
            Expanded(
              child: Text(
                footerLabel!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: CustomerTypeTokens.caption.copyWith(
                  color: c.textSecondary,
                ),
              ),
            )
          else
            const Spacer(),
          if (hasValue) ...[
            const SizedBox(width: CustomerSpace.s2),
            Text(
              footerValue!,
              style: CustomerTypeTokens.priceCard.copyWith(
                color: footerValueHighlight ? c.textLink : c.textPrimary,
              ),
            ),
          ],
        ],
      );
    }

    final buttons = Wrap(
      spacing: CustomerSpace.s2,
      runSpacing: CustomerSpace.s1,
      alignment: WrapAlignment.end,
      children: [
        if (hasSecondary)
          _CardButton(
            label: secondaryActionLabel!,
            isPrimary: false,
            onPressed: onSecondaryAction!,
          ),
        if (hasPrimary)
          _CardButton(
            label: primaryActionLabel!,
            isPrimary: true,
            onPressed: onPrimaryAction!,
          ),
      ],
    );

    final infoColumn = (hasLabel || hasValue)
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (hasLabel)
                Text(
                  footerLabel!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: CustomerTypeTokens.caption.copyWith(
                    color: c.textSecondary,
                  ),
                ),
              if (hasValue)
                Text(
                  footerValue!,
                  style: CustomerTypeTokens.tabular(
                    CustomerTypeTokens.title.copyWith(
                      color: footerValueHighlight ? c.textLink : c.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          )
        : null;

    if (stackVertically || infoColumn == null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (infoColumn != null) ...[
            infoColumn,
            const SizedBox(height: CustomerSpace.s2),
          ],
          Align(alignment: Alignment.centerRight, child: buttons),
        ],
      );
    }

    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth < 340) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              infoColumn,
              const SizedBox(height: CustomerSpace.s2),
              Align(alignment: Alignment.centerRight, child: buttons),
            ],
          );
        }
        return Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Expanded(child: infoColumn),
            const SizedBox(width: CustomerSpace.s2),
            Flexible(flex: 0, child: buttons),
          ],
        );
      },
    );
  }
}

class _CardButton extends StatelessWidget {
  const _CardButton({
    required this.label,
    required this.isPrimary,
    required this.onPressed,
  });

  final String label;
  final bool isPrimary;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return Semantics(
      button: true,
      label: label,
      onTap: onPressed,
      excludeSemantics: true,
      child: Material(
        color: isPrimary ? c.actionPrimary : c.surfaceDefault,
        borderRadius: CustomerRadius.mdAll,
        child: InkWell(
          onTap: onPressed,
          borderRadius: CustomerRadius.mdAll,
          child: Container(
            constraints: const BoxConstraints(
              minHeight: CustomerSizes.touchMin,
            ),
            padding: const EdgeInsets.symmetric(
              horizontal: CustomerSpace.s3,
              vertical: CustomerSpace.s2,
            ),
            decoration: isPrimary
                ? null
                : BoxDecoration(
                    borderRadius: CustomerRadius.mdAll,
                    border: Border.all(color: c.lineSubtle),
                  ),
            alignment: Alignment.center,
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: CustomerTypeTokens.caption.copyWith(
                color: isPrimary ? c.textInverse : c.textLink,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
