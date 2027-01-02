import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/customer_ui.dart';
import '../../../shared/widgets/customer_guest_prompt.dart';

class OrdersGuestGateCard extends StatelessWidget {
  const OrdersGuestGateCard({
    super.key,
    required this.onLoginTap,
    required this.onRegisterTap,
    this.onBackToHomeTap,
  });

  final VoidCallback onLoginTap;
  final VoidCallback onRegisterTap;
  final VoidCallback? onBackToHomeTap;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    return CustomerGuestPrompt(
      onLogin: onLoginTap,
      onRegister: onRegisterTap,
      icon: PhosphorIconsRegular.receipt,
      title: 'Pantau semua pesananmu',
      message: 'Masuk atau daftar untuk melanjutkan.',
      links: [
        if (onBackToHomeTap != null)
          TextButton(
            onPressed: onBackToHomeTap,
            child: Text(
              'Kembali ke Beranda',
              style: CustomerTypeTokens.button.copyWith(color: c.textLink),
            ),
          ),
      ],
    );
  }
}
