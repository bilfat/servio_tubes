import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/currency_formatter.dart';
import '../../../customer_ui/components/tabs/customer_underline_tabs.dart';
import '../../../customer_ui/formatters/customer_status_mapper.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../../shared/widgets/glass_container.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/status_badge.dart';
import '../controllers/spay_wallet_controller.dart';
import '../models/spay_models.dart';
import 'refund_detail_sheet.dart';
import 'spay_movement_detail_sheet.dart';

/// Four-tab ledger section for `SPayWalletScreen` (`CUST-21`).
class SPayTabsSection extends StatefulWidget {
  const SPayTabsSection({
    super.key,
    required this.controller,
    required this.onRefundTap,
    required this.onAddBankTap,
    this.selectedTab,
    this.onTabChanged,
  });

  final SPayWalletController controller;
  final ValueChanged<SPayRefundItem> onRefundTap;
  final VoidCallback onAddBankTap;
  final int? selectedTab;
  final ValueChanged<int>? onTabChanged;

  @override
  State<SPayTabsSection> createState() => _SPayTabsSectionState();
}

class _SPayTabsSectionState extends State<SPayTabsSection> {
  int _internalSelectedTab = 0;

  int get _activeTab => widget.selectedTab ?? _internalSelectedTab;

  void _selectTab(int idx) {
    if (widget.onTabChanged != null) {
      widget.onTabChanged!(idx);
    } else {
      setState(() => _internalSelectedTab = idx);
    }
  }

  List<String> get _tabLabels => [
    'Riwayat Refund (${widget.controller.refunds.length})',
    'Riwayat Mutasi (${widget.controller.movements.length})',
    'Rekening Bank (${widget.controller.banks.length})',
    'Pencairan (${widget.controller.withdrawals.length})',
  ];

  @override
  Widget build(BuildContext context) {
    final labels = _tabLabels;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CustomerUnderlineTabs(
          scrollable: true,
          selectedIndex: _activeTab,
          onChanged: _selectTab,
          items: [
            for (final label in labels)
              CustomerUnderlineTabItem(label: label),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        switch (_activeTab) {
          0 => _RefundList(
              refunds: widget.controller.refunds,
              onTap: widget.onRefundTap,
            ),
          1 => SPayMovementTabView(movements: widget.controller.movements),
          2 => _BankAccountsList(
              banks: widget.controller.banks,
              onAddBankTap: widget.onAddBankTap,
            ),
          _ => _WithdrawalHistoryList(
              withdrawals: widget.controller.withdrawals,
            ),
        },
      ],
    );
  }
}

class _RefundList extends StatelessWidget {
  const _RefundList({required this.refunds, required this.onTap});

  final List<SPayRefundItem> refunds;
  final ValueChanged<SPayRefundItem> onTap;

  @override
  Widget build(BuildContext context) {
    if (refunds.isEmpty) {
      return const EmptyStateView(
        title: 'Belum Ada Riwayat Refund',
        message:
            'Pengembalian dana dari pembatalan atau garansi akan muncul di sini.',
        icon: PhosphorIconsRegular.arrowCounterClockwise,
      );
    }
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      children: [
        for (final item in refunds) ...[
          InkWell(
            onTap: () => onTap(item),
            borderRadius: AppRadius.cardAll,
            child: GlassContainer(
              tier: GlassTier.solid,
              borderRadius: AppRadius.cardAll,
              padding: AppSpacing.cardPadding,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: double.infinity,
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: AppSpacing.sm,
                      runSpacing: AppSpacing.xs,
                      children: [
                        Text(
                          item.referenceNumber,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.tabularStyle(
                            textTheme.caption.copyWith(
                              color: colors.primaryBright,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        Wrap(
                          spacing: AppSpacing.xs,
                          runSpacing: AppSpacing.xs,
                          children: [
                            if (item.caseId != null)
                              StatusBadge(
                                label: 'Kasus #${item.caseId}',
                                tone: StatusBadgeTone.info,
                                compact: true,
                              ),
                            StatusBadge(
                              label: CustomerStatusMapper.refundStatus(
                                item.status,
                              ).label,
                              tone: RefundDetailSheet.resolveStatusTone(
                                item.status,
                              ),
                              compact: true,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Text(
                    item.title,
                    style: textTheme.bodyPrimary.copyWith(
                      color: colors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${item.source.labelId} · ${item.createdAtLabel}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: textTheme.caption.copyWith(
                            color: colors.textSecondary,
                          ),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Text(
                        item.isAmountMissing
                            ? 'Belum tersedia'
                            : '+${CurrencyFormatter.formatIdr(item.amount)}',
                        style: AppTypography.tabularStyle(
                          textTheme.bodyPrimary.copyWith(
                            color: item.isAmountMissing
                                ? colors.textSecondary
                                : item.isReversed
                                ? colors.error
                                : colors.success,
                            fontWeight: FontWeight.w700,
                            decoration: item.isReversed
                                ? TextDecoration.lineThrough
                                : null,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
      ],
    );
  }
}

class _BankAccountsList extends StatelessWidget {
  const _BankAccountsList({
    required this.banks,
    required this.onAddBankTap,
  });

  final List<BankDestinationModel> banks;
  final VoidCallback onAddBankTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ServioButton.outline(
          label: 'Tambah Rekening',
          icon: PhosphorIconsBold.plus,
          onPressed: onAddBankTap,
        ),
        const SizedBox(height: AppSpacing.md),
        if (banks.isEmpty)
          const EmptyStateView(
            title: 'Belum Ada Rekening Bank',
            message:
                'Tambahkan rekening bank tujuan untuk mencairkan saldo S-Pay.',
            icon: PhosphorIconsRegular.bank,
          )
        else
          for (final bank in banks) ...[
            GlassContainer(
              tier: GlassTier.solid,
              borderRadius: AppRadius.cardAll,
              padding: AppSpacing.cardPadding,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: double.infinity,
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: AppSpacing.sm,
                      runSpacing: AppSpacing.xs,
                      children: [
                        Text(
                          '${bank.bank.shortName} · ${bank.maskedAccountNumber}',
                          style: textTheme.h3.copyWith(
                            color: colors.textPrimary,
                          ),
                        ),
                        StatusBadge(
                          label: bank.verificationStatus.labelId,
                          tone: switch (bank.verificationStatus) {
                            BankVerificationStatus.verified =>
                              StatusBadgeTone.success,
                            BankVerificationStatus.pendingVerification =>
                              StatusBadgeTone.warning,
                            BankVerificationStatus.rejected =>
                              StatusBadgeTone.error,
                          },
                          compact: true,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    bank.accountHolderName,
                    style: textTheme.bodySecondary.copyWith(
                      color: colors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
      ],
    );
  }
}

class _WithdrawalHistoryList extends StatelessWidget {
  const _WithdrawalHistoryList({required this.withdrawals});

  final List<WithdrawalRequestModel> withdrawals;

  @override
  Widget build(BuildContext context) {
    if (withdrawals.isEmpty) {
      return const EmptyStateView(
        title: 'Belum Ada Riwayat Pencairan',
        message:
            'Pengajuan pencairan saldo ke rekening bank akan tercatat di sini.',
        icon: PhosphorIconsRegular.paperPlaneTilt,
      );
    }
    final colors = context.servioColors;
    final textTheme = context.servioText;

    return Column(
      children: [
        for (final item in withdrawals) ...[
          GlassContainer(
            tier: GlassTier.solid,
            borderRadius: AppRadius.cardAll,
            padding: AppSpacing.cardPadding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  width: double.infinity,
                  child: Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: AppSpacing.sm,
                    runSpacing: AppSpacing.xs,
                    children: [
                      Text(
                        item.referenceNumber,
                        style: AppTypography.tabularStyle(
                          textTheme.caption.copyWith(
                            color: colors.primaryBright,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      StatusBadge(
                        label: item.status.labelId,
                        tone: switch (item.status) {
                          WithdrawalStatus.succeeded => StatusBadgeTone.success,
                          WithdrawalStatus.approved ||
                          WithdrawalStatus.processing ||
                          WithdrawalStatus.requested => StatusBadgeTone.info,
                          WithdrawalStatus.failed ||
                          WithdrawalStatus.rejected => StatusBadgeTone.error,
                        },
                        compact: true,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  '${item.bankLabel} ${item.maskedAccountNumber} · ${item.accountHolderName}',
                  style: textTheme.bodyPrimary.copyWith(
                    color: colors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Tarik ${CurrencyFormatter.formatIdr(item.grossAmount)} · '
                  'Admin ${CurrencyFormatter.formatIdr(item.transferFee)} · '
                  'Bersih ${CurrencyFormatter.formatIdr(item.netAmount)}',
                  style: AppTypography.tabularStyle(
                    textTheme.caption.copyWith(color: colors.textSecondary),
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  '${item.railLabelSafe} · ${item.createdAtLabel}',
                  style: textTheme.microLabel.copyWith(color: colors.textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
      ],
    );
  }
}

extension on WithdrawalRequestModel {
  String get railLabelSafe => 'Transfer bank';
}
