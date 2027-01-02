import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../shared/widgets/customer_guest_prompt.dart';

class AiGuestGateCard extends StatelessWidget {
  const AiGuestGateCard({
    super.key,
    required this.onLoginTap,
    required this.onRegisterTap,
    required this.onBackToHomeTap,
    required this.onExploreCatalogTap,
  });

  final VoidCallback onLoginTap;
  final VoidCallback onRegisterTap;
  final VoidCallback onBackToHomeTap;
  final VoidCallback onExploreCatalogTap;

  @override
  Widget build(BuildContext context) => CustomerGuestPrompt(
    onLogin: onLoginTap,
    onRegister: onRegisterTap,
    icon: PhosphorIconsRegular.sparkle,
    title: 'Masuk untuk bertanya',
    message: 'Ceritakan masalah di rumahmu kepada Asisten SERVIO.',
    links: [
      TextButton(
        onPressed: onExploreCatalogTap,
        child: const Text('Jelajahi jasa'),
      ),
      TextButton(onPressed: onBackToHomeTap, child: const Text('Kembali')),
    ],
  );
}
