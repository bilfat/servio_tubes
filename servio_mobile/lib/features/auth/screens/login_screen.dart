import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_guards.dart';
import '../../../core/router/route_names.dart';
import '../../../core/router/url_strategy.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/form_validators.dart';
import '../../../customer_ui/theme/customer_dimensions.dart';
import '../../../customer_ui/theme/customer_theme.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_bottom_sheet.dart';
import '../../../shared/widgets/servio_button.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/servio_stagger_item.dart';
import '../models/app_user.dart';
import '../widgets/login_form_section.dart';

/// Unified 1-door login screen for Customer and Worker roles (`SCR-03`).
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.session, this.returnUrl});

  final AppSessionController session;
  final String? returnUrl;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  bool _isLoading = false;
  String? _errorMessage;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    FocusScope.of(context).unfocus();
    setState(() => _errorMessage = null);

    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _isLoading = true);
    final result = await widget.session.loginWithCredentials(
      email: _emailController.text,
      password: _passwordController.text,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess && result.role != null) {
      _navigateAfterAuth(result.role!);
      return;
    }

    if (result.requiresVerification) {
      await widget.session.setPendingVerificationEmail(
        _emailController.text.trim(),
        password: _passwordController.text,
      );
      if (!mounted) return;
      FloatingToast.show(
        context,
        message: result.message ?? 'Akun membutuhkan verifikasi OTP.',
        type: ToastType.warning,
      );
      Navigator.of(context).pushNamed(
        RouteNames.authDestination(RouteNames.register, widget.returnUrl),
      );
      return;
    }

    setState(() {
      _errorMessage = result.message ?? 'Email atau kata sandi salah.';
    });
  }

  Future<void> _enterGuestMode() async {
    await widget.session.enterGuestMode();
    if (!mounted) return;
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil(RouteNames.customerShell, (_) => false);
  }

  Future<void> _openInlineForgotPasswordSheet() async {
    final resetEmailCtrl = TextEditingController(
      text: _emailController.text.trim(),
    );
    await ServioBottomSheet.show<void>(
      context,
      title: 'Lupa Kata Sandi',
      subtitle: 'Masukkan email akunmu untuk menerima kode pemulihan',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          ServioTextField(
            key: const ValueKey('login_inline_forgot_email_field'),
            controller: resetEmailCtrl,
            label: 'Email Akun',
            hint: 'customer@servio.id',
            prefixIcon: PhosphorIconsRegular.envelope,
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: AppSpacing.md),
          ServioButton.primary(
            label: 'Kirim Kode Pemulihan',
            onPressed: () async {
              final emailErr = FormValidators.validateEmail(
                resetEmailCtrl.text,
              );
              if (emailErr != null) {
                FloatingToast.show(
                  context,
                  message: emailErr,
                  type: ToastType.error,
                );
                return;
              }
              final res = await widget.session.startPasswordReset(
                resetEmailCtrl.text,
              );
              if (!mounted) return;
              Navigator.of(context).pop();
              FloatingToast.show(
                context,
                message: res.message ?? 'Kode pemulihan dikirim.',
                type: res.isSuccess ? ToastType.success : ToastType.warning,
              );
              if (res.isSuccess) {
                Navigator.of(context).pushNamed(RouteNames.forgotPassword);
              }
            },
          ),
          const SizedBox(height: AppSpacing.xs),
          ServioButton.outline(
            label: 'Buka Halaman Lupa Kata Sandi',
            onPressed: () {
              Navigator.of(context).pop();
              Navigator.of(context).pushNamed(RouteNames.forgotPassword);
            },
          ),
        ],
      ),
    );
    resetEmailCtrl.dispose();
  }

  void _navigateAfterAuth(ServioRole role) {
    final trimmedReturn = widget.returnUrl?.trim();
    final destination = (trimmedReturn != null && trimmedReturn.isNotEmpty)
        ? RouteGuards.resolveAuthenticatedHome(role, returnUrl: trimmedReturn)
        : switch (role) {
            ServioRole.worker => RouteNames.workerShell,
            ServioRole.customer || ServioRole.guest => RouteNames.customerShell,
          };

    replaceBrowserPath(destination);
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil(destination, (route) => false);
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final canPop = Navigator.of(context).canPop();
    final primaryAccent = isDark ? colors.primaryBright : colors.primary;

    return Scaffold(
      backgroundColor: colors.pageCanvas(isDark),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.xl,
            AppSpacing.md,
            AppSpacing.xl,
            AppSpacing.xxl,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  if (canPop)
                    IconButton(
                      key: const ValueKey('auth_header_back_btn'),
                      tooltip: 'Kembali',
                      constraints: const BoxConstraints(
                        minWidth: CustomerSizes.touchMin,
                        minHeight: CustomerSizes.touchMin,
                      ),
                      onPressed: () => Navigator.of(context).maybePop(),
                      icon: const Icon(PhosphorIconsRegular.arrowLeft),
                    ),
                  Image.asset(
                    'assets/images/logo_servio.png',
                    width: 32,
                    height: 32,
                    excludeFromSemantics: true,
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Text('SERVIO', style: context.servioText.h3),
                  const Spacer(),
                  Flexible(
                    child: TextButton(
                      onPressed: _isLoading ? null : _enterGuestMode,
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                      ),
                      child: const Text(
                        'Masuk tamu',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.end,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              if (MediaQuery.sizeOf(context).height >= 680 &&
                  MediaQuery.viewInsetsOf(context).bottom == 0) ...[
                ClipRRect(
                  borderRadius: AppRadius.heroAll,
                  child: Image.asset(
                    'assets/images/onboarding_2.jpg',
                    height: 132,
                    fit: BoxFit.cover,
                    excludeFromSemantics: true,
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
              ],
              ServioStaggerItem(
                index: 1,
                child: Text(
                  'Masuk ke SERVIO',
                  textAlign: TextAlign.start,
                  style: context.servioText.h1.copyWith(
                    color: colors.textPrimary,
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
              ServioStaggerItem(
                index: 2,
                child: Text(
                  'Masuk untuk melanjutkan aktivitas dan mengelola pesananmu.',
                  textAlign: TextAlign.start,
                  style: context.servioText.bodySecondary.copyWith(
                    color: colors.textSecondary,
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              if (widget.session.isAuthenticated &&
                  !widget.session.isGuest) ...[
                Container(
                  key: const ValueKey('login_active_session_banner'),
                  margin: const EdgeInsets.only(bottom: AppSpacing.lg),
                  padding: AppSpacing.cardPadding,
                  decoration: BoxDecoration(
                    color: isDark ? colors.surfaceElevated : colors.skyLight,
                    borderRadius: AppRadius.cardAll,
                    border: Border.all(
                      color: primaryAccent.withValues(alpha: 0.3),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Sesi Aktif: ${widget.session.currentUser?.name ?? 'Pengguna'}',
                        style: context.servioText.bodyPrimary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        'Anda masih masuk (${widget.session.currentUser?.email ?? ''}). Lanjutkan tanpa login ulang.',
                        style: context.servioText.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      ServioButton.primary(
                        label: 'Lanjutkan ke Aplikasi',
                        onPressed: () =>
                            _navigateAfterAuth(widget.session.currentRole),
                      ),
                    ],
                  ),
                ),
              ],
              LoginFormSection(
                formKey: _formKey,
                emailController: _emailController,
                passwordController: _passwordController,
                isLoading: _isLoading,
                errorMessage: _errorMessage,
                onSubmit: _handleLogin,
                onForgotPassword: _openInlineForgotPasswordSheet,
              ),
              const SizedBox(height: AppSpacing.xl),
              _AuthLinkRow(
                prefix: 'Belum punya akun? ',
                actionLabel: 'Daftar',
                color: context.customerColors.textAccent,
                onTap: () => Navigator.of(context).pushNamed(
                  RouteNames.authDestination(
                    RouteNames.register,
                    widget.returnUrl,
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
            ],
          ),
        ),
      ),
    );
  }
}

class _AuthLinkRow extends StatelessWidget {
  const _AuthLinkRow({
    required this.prefix,
    required this.actionLabel,
    required this.color,
    required this.onTap,
  });

  final String prefix;
  final String actionLabel;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;

    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 48),
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.inputAll,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm,
            vertical: AppSpacing.md,
          ),
          child: Text.rich(
            TextSpan(
              text: prefix,
              style: context.servioText.bodySecondary.copyWith(
                color: colors.textSecondary,
              ),
              children: [
                TextSpan(
                  text: actionLabel,
                  style: context.servioText.bodySecondary.copyWith(
                    color: color,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            textAlign: TextAlign.center,
          ),
        ),
      ),
    );
  }
}
