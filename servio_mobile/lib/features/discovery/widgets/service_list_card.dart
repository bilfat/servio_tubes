import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/utils/distance_calculator.dart';
import '../../../customer_ui/customer_ui.dart';
import '../models/service_model.dart';
import 'catalog_hero_visual.dart';

/// Horizontal catalog list card for Jasa (`L06`, `prompt.md` §5.3 & PNG 20).
///
/// Layout: 96dp square thumbnail on the left; service name, provider name,
/// rating + review count with distance right-aligned, optional survey/warranty
/// caption, and tabular starting price on the right column.
class ServiceListCard extends StatelessWidget {
  const ServiceListCard({
    super.key,
    required this.service,
    required this.onTap,
    this.distanceKm,
    this.onProviderTap,
  });

  final ServiceItemModel service;
  final double? distanceKm;
  final VoidCallback onTap;
  final VoidCallback? onProviderTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final hasRange = service.maxPrice > service.minPrice;
    final hasRating = service.rating > 0 && service.completedJobs > 0;
    final isLargeText = MediaQuery.textScalerOf(context).scale(14) >= 18;
    final thumbSize = isLargeText ? 76.0 : CustomerSizes.serviceThumb;
    final isImage = CatalogHeroVisual.isImageUrl(service.imageIconKey);
    final palette = ServioDomainPalette.resolve(
      Theme.of(context).extension<ServioColorTokens>() ?? ServioColorTokens.light,
      service.domainId,
    );

    final Widget thumb = isImage
        ? Image.network(
            service.imageIconKey.trim(),
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) => _ServiceThumbFallback(
              iconKey: service.imageIconKey,
              bg: palette.background,
              fg: palette.foreground,
            ),
          )
        : _ServiceThumbFallback(
            iconKey: service.imageIconKey,
            bg: palette.background,
            fg: palette.foreground,
          );

    return Material(
      color: c.surfaceDefault,
      borderRadius: CustomerRadius.mdAll,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: CustomerRadius.mdAll,
          border: Border.all(color: c.lineSubtle),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: CustomerRadius.mdAll,
          child: Padding(
            padding: const EdgeInsets.all(CustomerSpace.cardPad),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ClipRRect(
                  borderRadius: CustomerRadius.smAll,
                  child: SizedBox(
                    width: thumbSize,
                    height: thumbSize,
                    child: thumb,
                  ),
                ),
                const SizedBox(width: CustomerSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        service.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: CustomerTypeTokens.title.copyWith(
                          color: c.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      GestureDetector(
                        onTap: onProviderTap,
                        child: Text(
                          service.providerName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: CustomerTypeTokens.caption.copyWith(
                            color: c.textSecondary,
                          ),
                        ),
                      ),
                      const SizedBox(height: CustomerSpace.s1),
                      Wrap(
                        spacing: CustomerSpace.s2,
                        runSpacing: 2,
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                PhosphorIconsFill.star,
                                size: 13,
                                color: hasRating
                                    ? c.statusWarning.accent
                                    : c.textMuted,
                              ),
                              const SizedBox(width: 3),
                              Flexible(
                                child: Text(
                                  hasRating
                                      ? '${service.rating.toStringAsFixed(1)} · ${service.completedJobs} ulasan'
                                      : 'Belum ada ulasan',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: CustomerTypeTokens.tabular(
                                    CustomerTypeTokens.caption.copyWith(
                                      color: c.textSecondary,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          if (distanceKm != null)
                            Text(
                              DistanceCalculator.formatDistance(distanceKm!),
                              style: CustomerTypeTokens.tabular(
                                CustomerTypeTokens.caption.copyWith(
                                  color: c.textMuted,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: CustomerSpace.s2),
                      Wrap(
                        spacing: CustomerSpace.s2,
                        runSpacing: 4,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          CustomerStatusBadge(
                            label: service.isFreeSurvey
                                ? 'Gratis Survei'
                                : 'Survei ${CustomerFormatters.rupiah(service.surveyFee)}',
                            kind: service.isFreeSurvey
                                ? CustomerStatusKind.success
                                : service.surveyRequirement ==
                                      SurveyRequirement.required
                                ? CustomerStatusKind.warning
                                : CustomerStatusKind.info,
                            compact: true,
                          ),
                          if (service.hasWarranty)
                            CustomerStatusBadge(
                              label:
                                  'Garansi ${CustomerFormatters.daysLabel(service.warrantyDays)}',
                              kind: CustomerStatusKind.inProgress,
                              compact: true,
                            ),
                        ],
                      ),
                      const SizedBox(height: CustomerSpace.s1),
                      Text(
                        hasRange ? 'Estimasi mulai' : 'Mulai',
                        style: CustomerTypeTokens.caption.copyWith(
                          color: c.textMuted,
                        ),
                      ),
                      Text(
                        CustomerFormatters.rupiah(service.minPrice),
                        style: CustomerTypeTokens.priceCard.copyWith(
                          color: context.isCustomerDark
                              ? c.textLink
                              : c.brandDeepBlue,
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
    );
  }
}

class _ServiceThumbFallback extends StatelessWidget {
  const _ServiceThumbFallback({
    required this.iconKey,
    required this.bg,
    required this.fg,
  });

  final String iconKey;
  final Color bg;
  final Color fg;

  @override
  Widget build(BuildContext context) {
    final safeKey = CatalogHeroVisual.isImageUrl(iconKey) ? 'wrench' : iconKey;
    return ColoredBox(
      color: bg,
      child: Center(
        child: Icon(CatalogHeroVisual.resolveIcon(safeKey), size: 32, color: fg),
      ),
    );
  }
}
