import 'package:flutter/material.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';

/// What the user chose on the final onboarding step.
enum OnboardingStartAction { login, register, guest }

/// Final-step sheet: one primary path to sign in, plus the secondary entries
/// that used to crowd every slide.
class OnboardingStartSheet {
  const OnboardingStartSheet._();

  static Future<OnboardingStartAction?> show(BuildContext context) {
    return ServioBottomSheet.show<OnboardingStartAction>(
      context,
      title: 'Siap mulai?',
      subtitle:
          'Masuk untuk memesan layanan, atau coba jelajahi katalog sebagai tamu.',
      child: const _OnboardingStartSheetBody(),
    );
  }
}

class _OnboardingStartSheetBody extends StatelessWidget {
  const _OnboardingStartSheetBody();

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ServioButton.primary(
          label: 'Masuk',
          useBrandGradient: true,
          onPressed: () =>
              Navigator.of(context).pop(OnboardingStartAction.login),
        ),
        const SizedBox(height: AppSpacing.sm),
        ServioButton.outline(
          label: 'Daftar Pelanggan',
          onPressed: () =>
              Navigator.of(context).pop(OnboardingStartAction.register),
        ),
        const SizedBox(height: AppSpacing.sm),
        ServioButton.secondary(
          label: 'Jelajahi Sebagai Tamu',
          onPressed: () =>
              Navigator.of(context).pop(OnboardingStartAction.guest),
        ),
        const SizedBox(height: AppSpacing.sm),
      ],
    );
  }
}
