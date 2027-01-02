import 'package:flutter/material.dart';

import '../../customer_ui/customer_ui.dart';

class CustomerGuestPrompt extends StatelessWidget {
  const CustomerGuestPrompt({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    required this.onLogin,
    required this.onRegister,
    this.links = const [],
  });

  final IconData icon;
  final String title;
  final String message;
  final VoidCallback onLogin;
  final VoidCallback onRegister;
  final List<Widget> links;

  @override
  Widget build(BuildContext context) {
    final colors = context.customerColors;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: CustomerSpace.s6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: DecoratedBox(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: colors.textLink.withValues(alpha: .10),
              ),
              child: Padding(
                padding: const EdgeInsets.all(CustomerSpace.s4),
                child: Icon(
                  icon,
                  size: CustomerSizes.iconFeature,
                  color: colors.textLink,
                ),
              ),
            ),
          ),
          const SizedBox(height: CustomerSpace.s4),
          Text(
            title,
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.heading2.copyWith(
              color: colors.textPrimary,
            ),
          ),
          const SizedBox(height: CustomerSpace.s1),
          Text(
            message,
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.body.copyWith(
              color: colors.textSecondary,
            ),
          ),
          const SizedBox(height: CustomerSpace.s6),
          CustomerPrimaryButton(label: 'Masuk', onPressed: onLogin),
          const SizedBox(height: CustomerSpace.s2),
          CustomerSecondaryButton(label: 'Buat akun', onPressed: onRegister),
          if (links.isNotEmpty)
            Wrap(alignment: WrapAlignment.center, children: links),
        ],
      ),
    );
  }
}
