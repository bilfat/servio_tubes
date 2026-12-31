import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/theme/customer_dimensions.dart';
import '../../../customer_ui/theme/customer_theme.dart';
import '../../../customer_ui/theme/customer_type_tokens.dart';

/// Soft-pastel welcome header for `Analisis AI` (`AI-01`, `DESIGN.md` v1.0).
class AiHeaderBar extends StatelessWidget {
  const AiHeaderBar({
    super.key,
    required this.activeDeviceCategory,
    required this.onResetTap,
  });

  final String? activeDeviceCategory;
  final VoidCallback onResetTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final textScale = MediaQuery.textScalerOf(context).scale(1.0);

    final titleRow = Row(
      children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: c.surfaceDefault,
            shape: BoxShape.circle,
          ),
          alignment: Alignment.center,
          child: Icon(
            PhosphorIconsFill.sparkle,
            size: 20,
            color: c.brandDeepBlue,
          ),
        ),
        const SizedBox(width: CustomerSpace.s3),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Analisis AI',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: CustomerTypeTokens.heading3.copyWith(
                  color: c.textPrimary,
                ),
              ),
              Text(
                activeDeviceCategory != null
                    ? 'Topik: $activeDeviceCategory'
                    : 'Ada masalah di rumahmu?',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: CustomerTypeTokens.caption.copyWith(
                  color: c.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ],
    );

    final resetButton = TextButton.icon(
      onPressed: onResetTap,
      style: TextButton.styleFrom(
        foregroundColor: c.brandDeepBlue,
        backgroundColor: c.surfaceDefault.withValues(alpha: 0.85),
        shape: RoundedRectangleBorder(borderRadius: CustomerRadius.mdAll),
        padding: const EdgeInsets.symmetric(
          horizontal: CustomerSpace.s3,
          vertical: CustomerSpace.s2,
        ),
      ),
      icon: const Icon(
        PhosphorIconsRegular.arrowCounterClockwise,
        size: 16,
      ),
      label: const Text('Percakapan Baru'),
    );

    return Container(
      key: const ValueKey('ai_studio_gradient_header'),
      decoration: BoxDecoration(
        gradient: c.softGradient,
        borderRadius: CustomerRadius.lgAll,
      ),
      padding: const EdgeInsets.all(CustomerSpace.s3),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isCompact = constraints.maxWidth < 340 || textScale > 1.15;
          if (isCompact) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                titleRow,
                const SizedBox(height: CustomerSpace.s2),
                resetButton,
              ],
            );
          }
          return Row(
            children: [
              Expanded(child: titleRow),
              const SizedBox(width: CustomerSpace.s2),
              resetButton,
            ],
          );
        },
      ),
    );
  }
}
