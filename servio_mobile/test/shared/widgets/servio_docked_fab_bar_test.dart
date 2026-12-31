import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/theme/app_colors.dart';
import 'package:servio_mobile/core/theme/app_spacing.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/shared/layouts/customer_shell_scaffold.dart';
import 'package:servio_mobile/shared/widgets/servio_count_badge.dart';
import 'package:servio_mobile/shared/widgets/servio_docked_fab_bar.dart';

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets(
    'ServioDockedFabBar keeps all 5 Customer menu items, uses no BackdropFilter, and switches tabs',
    (tester) async {
      int selected = 0;
      final items = CustomerShellScaffold.defaultNavItems(
        unreadNotifCount: 2,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: StatefulBuilder(
              builder: (context, setState) => Align(
                alignment: Alignment.bottomCenter,
                child: ServioDockedFabBar(
                  items: items,
                  currentIndex: selected,
                  fabIndex: 2,
                  onTap: (index) => setState(() => selected = index),
                ),
              ),
            ),
          ),
        ),
      );

      expect(find.byType(BackdropFilter), findsNothing);
      for (final label in ['Beranda', 'Jasa', 'Analisis AI', 'Produk', 'Profil']) {
        expect(find.text(label), findsOneWidget);
      }
      expect(find.byType(ServioCountBadge), findsOneWidget);

      // FAB circle sits above the bar surface top edge
      final fabContainer = find.byWidgetPredicate((widget) {
        if (widget is DecoratedBox && widget.decoration is BoxDecoration) {
          final box = widget.decoration as BoxDecoration;
          return box.gradient == ServioColorTokens.fabGradient &&
              box.shape == BoxShape.circle;
        }
        return false;
      });
      expect(fabContainer, findsOneWidget);
      expect(tester.getSize(fabContainer).width, closeTo(56.0, 0.5));
      expect(tester.getSize(fabContainer).height, closeTo(56.0, 0.5));

      await tester.tap(find.text('Jasa'));
      await tester.pumpAndSettle();
      expect(selected, 1);

      await tester.tap(fabContainer);
      await tester.pumpAndSettle();
      expect(selected, 2);

      await tester.tap(find.text('Profil'));
      await tester.pumpAndSettle();
      expect(selected, 4);
    },
  );

  for (final isDark in [false, true]) {
    testWidgets(
      'ServioDockedFabBar renders with zero overflow at 360px, 1.5x textScale, and safe-area bottom (${isDark ? 'Dark' : 'Light'})',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(360, 740));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        const bottomInset = 24.0;
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(
              size: Size(360, 740),
              padding: EdgeInsets.only(bottom: bottomInset),
              textScaler: TextScaler.linear(1.5),
            ),
            child: MaterialApp(
              theme: isDark ? AppTheme.dark() : AppTheme.light(),
              home: Scaffold(
                body: Align(
                  alignment: Alignment.bottomCenter,
                  child: ServioDockedFabBar(
                    items: CustomerShellScaffold.defaultNavItems(
                      accountActionDot: true,
                    ),
                    currentIndex: 0,
                    fabIndex: 2,
                    onTap: (_) {},
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        final barSize = tester.getSize(find.byType(ServioDockedFabBar));
        expect(
          barSize.height,
          closeTo(
            ServioDockedFabBar.barTopOffset +
                AppSpacing.floatingBarHeight +
                bottomInset,
            0.5,
          ),
        );
        // Verify Tanya AI label stays cleanly below the 64dp cutout ring even at 1.5x text scale
        final fabRingRect = tester.getRect(
          find.byWidgetPredicate((widget) {
            if (widget is Container && widget.decoration is BoxDecoration) {
              final box = widget.decoration! as BoxDecoration;
              return box.shape == BoxShape.circle &&
                  widget.constraints?.maxWidth ==
                      ServioDockedFabBar.fabOuterDiameter;
            }
            return false;
          }),
        );
        final aiLabelRect = tester.getRect(find.text('Analisis AI'));
        expect(
          aiLabelRect.top,
          greaterThanOrEqualTo(fabRingRect.bottom),
          reason: 'Analisis AI label must not overlap beneath the cutout ring',
        );
        expect(tester.takeException(), isNull);
      },
    );
  }
}
