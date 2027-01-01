import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/customer_ui.dart';
import '../../discovery/controllers/discovery_catalog_controller.dart';
import '../../discovery/models/category_domain_model.dart';

/// Four-column service category grid (max 2 rows = 8 tiles including "Lainnya")
/// implementing `prompt.md` §5.3 L04.
class HomeDomainChips extends StatelessWidget {
  const HomeDomainChips({
    super.key,
    required this.onDomainTap,
    required this.onProductsTap,
    required this.onAllCategoriesTap,
    this.catalogController,
  });

  final ValueChanged<BigDomainModel> onDomainTap;
  final VoidCallback onProductsTap;
  final VoidCallback onAllCategoriesTap;
  final DiscoveryCatalogController? catalogController;

  static IconData _iconFor(String iconKey) => switch (iconKey) {
    'wrench' => PhosphorIconsRegular.wrench,
    'houseLine' => PhosphorIconsRegular.houseLine,
    'broom' => PhosphorIconsRegular.broom,
    'gearSix' => PhosphorIconsRegular.calendarCheck,
    'treeEvergreen' => PhosphorIconsRegular.leaf,
    'car' => PhosphorIconsRegular.car,
    _ => PhosphorIconsRegular.squaresFour,
  };

  @override
  Widget build(BuildContext context) {
    final domains = (catalogController?.bigDomains ?? ServioBigDomains.all)
        .take(6)
        .toList(growable: false);
    final tiles = <_CategoryTileData>[
      for (final domain in domains)
        _CategoryTileData(
          label: domain.name,
          icon: _iconFor(domain.iconKey),
          onTap: () => onDomainTap(domain),
        ),
      _CategoryTileData(
        label: 'Suku cadang',
        icon: PhosphorIconsRegular.package,
        onTap: onProductsTap,
      ),
      _CategoryTileData(
        label: 'Lainnya',
        icon: PhosphorIconsRegular.squaresFour,
        onTap: onAllCategoriesTap,
        muted: true,
      ),
    ];

    final rows = <List<_CategoryTileData>>[];
    for (var i = 0; i < tiles.length && rows.length < 2; i += 4) {
      rows.add(tiles.sublist(i, (i + 4).clamp(0, tiles.length)));
    }

    return Column(
      children: [
        for (var r = 0; r < rows.length; r++) ...[
          if (r > 0) const SizedBox(height: CustomerSpace.s2),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var c = 0; c < 4; c++)
                Expanded(
                  child: c < rows[r].length
                      ? Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 2),
                          child: _CategoryGridTile(data: rows[r][c]),
                        )
                      : const SizedBox.shrink(),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

class _CategoryTileData {
  const _CategoryTileData({
    required this.label,
    required this.icon,
    required this.onTap,
    this.muted = false,
  });

  final String label;
  final IconData icon;
  final VoidCallback onTap;
  final bool muted;
}

class _CategoryGridTile extends StatelessWidget {
  const _CategoryGridTile({required this.data});

  final _CategoryTileData data;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final iconColor = data.muted
        ? c.textSecondary
        : (context.isCustomerDark ? c.textLink : c.brandDeepBlue);

    return Semantics(
      button: true,
      label: data.label,
      excludeSemantics: true,
      child: InkWell(
        onTap: data.onTap,
        borderRadius: CustomerRadius.mdAll,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: CustomerSpace.s1),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: data.muted ? c.surfaceSubtle : c.surfaceSky,
                  borderRadius: CustomerRadius.mdAll,
                ),
                alignment: Alignment.center,
                child: Icon(data.icon, size: 22, color: iconColor),
              ),
              const SizedBox(height: 6),
              Text(
                data.label,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: CustomerTypeTokens.caption.copyWith(
                  color: c.textPrimary,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
