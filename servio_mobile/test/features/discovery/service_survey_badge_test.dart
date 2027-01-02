import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:servio_mobile/core/theme/app_theme.dart';
import 'package:servio_mobile/features/discovery/models/service_model.dart';
import 'package:servio_mobile/features/discovery/services/discovery_json_mappers.dart';
import 'package:servio_mobile/features/discovery/widgets/service_card.dart';
import 'package:servio_mobile/features/discovery/widgets/service_detail_sections.dart';
import 'package:servio_mobile/features/discovery/widgets/service_list_card.dart';
import 'package:servio_mobile/shared/widgets/status_badge.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  Widget wrap(Widget child, {double width = 360, double textScale = 1.0}) {
    return MediaQuery(
      data: MediaQueryData(
        size: Size(width, 800),
        textScaler: TextScaler.linear(textScale),
      ),
      child: MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: SizedBox(width: width - 32, child: child),
          ),
        ),
      ),
    );
  }

  Map<String, dynamic> baseServiceJson({
    required Map<String, dynamic> surveySummary,
  }) => {
    'id': 'srv-survey-test',
    'display_name': 'Kelistrikan & Panel Listrik',
    'description': 'Perbaikan panel listrik rumah',
    'pricing': {'model': 'RANGE', 'min_price_idr': 75000, 'max_price_idr': 150000},
    'survey_summary': surveySummary,
    'provider': {
      'organization_id': 'prv-1',
      'store_name': 'PT Servio Mandiri Teknik',
      'office_city': 'KOTA JAKARTA TIMUR',
    },
    'warranty_config': {'durationDays': 30, 'presetName': 'Garansi 30 Hari'},
  };

  group('DiscoveryJsonMappers survey fee & requirement', () {
    test('maps OPTIONAL + FREE to gratis with fee 0', () {
      final item = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'FREE',
            'fee_idr': 0,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      expect(item.surveyFee, 0);
      expect(item.surveyRequirement, SurveyRequirement.gratis);
      expect(item.isFreeSurvey, isTrue);
      expect(item.surveyBadgeLabel, 'Gratis Survei');
    });

    test('clamps stale fee_idr to 0 when fee_model is FREE', () {
      final item = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'FREE',
            'fee_idr': 50000,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      expect(item.surveyFee, 0);
      expect(item.surveyRequirement, SurveyRequirement.gratis);
      expect(item.isFreeSurvey, isTrue);
      expect(item.surveyBadgeLabel, 'Gratis Survei');
    });

    test('maps OPTIONAL + PAID with fee_idr to optional and provider fee label', () {
      final item = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'PAID',
            'fee_idr': 75000,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      expect(item.surveyFee, 75000);
      expect(item.surveyRequirement, SurveyRequirement.optional);
      expect(item.isFreeSurvey, isFalse);
      expect(item.surveyBadgeLabel, 'Survei Rp 75.000');
    });

    test('maps REQUIRED + PAID with fee_idr to required and provider fee label', () {
      final item = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'REQUIRED',
            'fee_model': 'PAID',
            'fee_idr': 50000,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      expect(item.surveyFee, 50000);
      expect(item.surveyRequirement, SurveyRequirement.required);
      expect(item.isFreeSurvey, isFalse);
      expect(item.surveyBadgeLabel, 'Survei Rp 50.000');
    });
  });

  group('Catalog survey badge rendering', () {
    testWidgets('ServiceCard shows Gratis Survei (success) for free optional survey', (tester) async {
      final freeService = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'FREE',
            'fee_idr': 0,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      await tester.pumpWidget(
        wrap(ServiceCard(service: freeService, onTap: () {})),
      );
      await tester.pumpAndSettle();

      expect(find.text('Gratis Survei'), findsOneWidget);
      expect(find.text('Survei Opsional'), findsNothing);
      final badge = tester.widget<StatusBadge>(
        find.ancestor(
          of: find.text('Gratis Survei'),
          matching: find.byType(StatusBadge),
        ),
      );
      expect(badge.tone, StatusBadgeTone.success);
    });

    testWidgets('ServiceCard shows provider diagnostic fee for paid optional survey', (tester) async {
      final paidService = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'PAID',
            'fee_idr': 75000,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      await tester.pumpWidget(
        wrap(
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: ServiceCard(service: paidService, onTap: () {})),
              const SizedBox(width: 12),
              Expanded(child: ServiceCard(service: paidService, onTap: () {})),
            ],
          ),
          width: 360,
          textScale: 1.3,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Survei Rp 75.000'), findsNWidgets(2));
      expect(find.text('Survei Opsional'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('ServiceListCard shows paid survey fee alongside warranty badge', (tester) async {
      final paidService = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'PAID',
            'fee_idr': 50000,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      await tester.pumpWidget(
        wrap(ServiceListCard(service: paidService, onTap: () {})),
      );
      await tester.pumpAndSettle();

      expect(find.text('Survei Rp50.000'), findsOneWidget);
      expect(find.textContaining('Garansi'), findsOneWidget);
    });

    testWidgets('ServiceSummaryCard matches catalog survey badge and upfront caption', (tester) async {
      final paidService = DiscoveryJsonMappers.mapService(
        baseServiceJson(
          surveySummary: {
            'available': true,
            'requirement': 'OPTIONAL',
            'fee_model': 'PAID',
            'fee_idr': 60000,
          },
        ),
        serviceBaseUrl: 'http://127.0.0.1:8004/api/v1',
      );

      await tester.pumpWidget(wrap(ServiceSummaryCard(service: paidService)));
      await tester.pumpAndSettle();

      expect(find.text('Survei Rp 60.000'), findsOneWidget);
      expect(find.text('Biaya survei dibayar di awal: Rp 60.000'), findsOneWidget);
      expect(find.text('Survei Opsional'), findsNothing);
    });
  });
}
