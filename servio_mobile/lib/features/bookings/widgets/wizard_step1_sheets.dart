import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../features/discovery/models/service_model.dart';

/// Service list body inside the fallback service picker bottom sheet.
class ServicePickerSheetContent extends StatelessWidget {
  const ServicePickerSheetContent({
    super.key,
    required this.selectedServiceId,
    required this.onPicked,
    this.availableServices,
  });

  final String? selectedServiceId;
  final ValueChanged<ServiceItemModel> onPicked;
  final List<ServiceItemModel>? availableServices;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final textTheme = context.servioText;
    final services = availableServices ?? const <ServiceItemModel>[];

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final item in services) ...[
          ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: InkWell(
              onTap: () => onPicked(item),
              borderRadius: AppRadius.cardAll,
              child: Container(
                width: double.infinity,
                padding: AppSpacing.cardPadding,
                decoration: BoxDecoration(
                  color: item.id == selectedServiceId
                      ? colors.skyLight
                      : colors.surfaceCard,
                  borderRadius: AppRadius.cardAll,
                  border: Border.all(
                    color: item.id == selectedServiceId
                        ? colors.primaryBright
                        : colors.border,
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.title,
                            style: textTheme.bodyPrimary.copyWith(
                              color: colors.textPrimary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          Text(
                            '${item.providerName} • ${item.providerCity}',
                            style: textTheme.caption.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Icon(
                      item.id == selectedServiceId
                          ? PhosphorIconsFill.checkCircle
                          : PhosphorIconsRegular.caretRight,
                      size: 20,
                      color: item.id == selectedServiceId
                          ? colors.primaryBright
                          : colors.textMuted,
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
      ],
    );
  }
}
