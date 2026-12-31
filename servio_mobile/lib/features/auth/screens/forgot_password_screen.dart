import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/utils/form_validators.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../widgets/otp_verification_step.dart';
import '../widgets/register_step_indicator.dart';
import '../widgets/reset_password_form.dart';

/// 4-step OTP password recovery screen (`SCR-05`).
class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key, required this.session});

  final AppSessionController session;

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _emailFormKey = GlobalKey<FormState>();
  final _resetFormKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  int _step = 1;
  bool _isLoading = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    final pendingEmail = widget.session.pendingResetEmail;
    if (pendingEmail != null && pendingEmail.isNotEmpty) {
      _emailController.text = pendingEmail;
      _step = 2;
    }
  }

  @override
  void dispose() {
    _emailController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _submitEmail() async {
    FocusScope.of(context).unfocus();
    setState(() => _errorMessage = null);

    if (!(_emailFormKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _isLoading = true);
    final result = await widget.session.startPasswordReset(
      _emailController.text,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess) {
      setState(() => _step = 2);
      FloatingToast.show(
        context,
        message: result.message ?? 'Kode pemulihan telah dikirim.',
        type: ToastType.info,
      );
      return;
    }

    setState(() => _errorMessage = result.message);
  }

  Future<void> _verifyOtp(String otp) async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });
    final result = await widget.session.verifyPasswordResetOtp(otp);
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess) {
      setState(() => _step = 3);
      return;
    }

    setState(() => _errorMessage = result.message);
  }

  Future<void> _resendOtp() async {
    final res = await widget.session.startPasswordReset(
      widget.session.pendingResetEmail ?? _emailController.text,
    );
    if (!mounted) return;
    FloatingToast.show(
      context,
      message:
          res.message ??
          'Kode verifikasi dikirim ulang ke email kamu.',
      type: res.isSuccess ? ToastType.info : ToastType.error,
    );
  }

  Future<void> _submitNewPassword() async {
    FocusScope.of(context).unfocus();
    setState(() => _errorMessage = null);

    if (!(_resetFormKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _isLoading = true);
    final result = await widget.session.completePasswordReset(
      _newPasswordController.text,
      confirmPassword: _confirmPasswordController.text,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess) {
      setState(() => _step = 4);
      return;
    }

    setState(() => _errorMessage = result.message);
  }

  @override
  Widget build(BuildContext context) {
    return FocusedPageScaffold(
      title: 'Lupa Kata Sandi',
      onBack: (_step == 2 || _step == 3)
          ? () => setState(() {
              _step -= 1;
              _errorMessage = null;
            })
          : null,
      body: SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              RegisterStepIndicator(
                currentStep: _step,
                stepTitles: const [
                  'Email',
                  'Verifikasi',
                  'Sandi Baru',
                  'Selesai',
                ],
              ),
              const SizedBox(height: AppSpacing.xl),
              switch (_step) {
                1 => _EmailRecoveryStep(
                  formKey: _emailFormKey,
                  emailController: _emailController,
                  isLoading: _isLoading,
                  errorMessage: _errorMessage,
                  onSubmit: _submitEmail,
                ),
                2 => OtpVerificationStep(
                  targetDestination:
                      widget.session.pendingResetEmail ??
                      _emailController.text.trim(),
                  submitLabel: 'Verifikasi Kode',
                  changeAccountLabel: 'Ganti Email Akun',
                  isLoading: _isLoading,
                  errorMessage: _errorMessage,
                  showSimulationHint: !widget.session.isLiveAuth,
                  onVerifyOtp: _verifyOtp,
                  onResendOtp: _resendOtp,
                  onChangeAccount: () => setState(() {
                    _step = 1;
                    _errorMessage = null;
                  }),
                ),
                3 => ResetPasswordForm(
                  formKey: _resetFormKey,
                  newPasswordController: _newPasswordController,
                  confirmPasswordController: _confirmPasswordController,
                  isLoading: _isLoading,
                  errorMessage: _errorMessage,
                  onSubmit: _submitNewPassword,
                ),
                _ => _RecoverySuccessStep(
                  onGoToLogin: () => Navigator.of(
                    context,
                  ).pushReplacementNamed(RouteNames.login),
                ),
              },
            ],
          ),
        ),
      ),
    );
  }
}

class _EmailRecoveryStep extends StatelessWidget {
  const _EmailRecoveryStep({
    required this.formKey,
    required this.emailController,
    required this.isLoading,
    required this.onSubmit,
    this.errorMessage,
  });

  final GlobalKey<FormState> formKey;
  final TextEditingController emailController;
  final bool isLoading;
  final VoidCallback onSubmit;
  final String? errorMessage;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Pulihkan Akses Akun',
            style: CustomerTypeTokens.heading1.copyWith(color: c.textPrimary),
          ),
          const SizedBox(height: CustomerSpace.s2),
          Text(
            'Masukkan email akun SERVIO kamu untuk menerima kode verifikasi pemulihan.',
            style: CustomerTypeTokens.body.copyWith(color: c.textSecondary),
          ),
          const SizedBox(height: CustomerSpace.s5),
          if (errorMessage != null && errorMessage!.isNotEmpty) ...[
            CustomerInlineNotice(
              message: errorMessage!,
              kind: CustomerStatusKind.error,
            ),
            const SizedBox(height: CustomerSpace.s4),
          ],
          ServioTextField(
            controller: emailController,
            label: 'Email Terdaftar',
            hint: 'nama@email.com',
            prefixIcon: PhosphorIconsRegular.envelopeSimple,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.done,
            enabled: !isLoading,
            validator: FormValidators.validateEmail,
            onFieldSubmitted: (_) => onSubmit(),
          ),
          const SizedBox(height: CustomerSpace.s5),
          CustomerPrimaryButton(
            label: 'Kirim Kode Pemulihan',
            isLoading: isLoading,
            onPressed: onSubmit,
          ),
        ],
      ),
    );
  }
}

class _RecoverySuccessStep extends StatelessWidget {
  const _RecoverySuccessStep({required this.onGoToLogin});

  final VoidCallback onGoToLogin;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return Container(
      padding: const EdgeInsets.all(CustomerSpace.s6),
      decoration: BoxDecoration(
        color: c.surfaceDefault,
        borderRadius: CustomerRadius.lgAll,
        border: Border.all(color: c.lineSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: c.statusSuccess.background,
                shape: BoxShape.circle,
              ),
              child: Icon(
                PhosphorIconsFill.checkCircle,
                size: 36,
                color: c.statusSuccess.foreground,
              ),
            ),
          ),
          const SizedBox(height: CustomerSpace.s5),
          Text(
            'Kata Sandi Berhasil Diperbarui',
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.heading2.copyWith(color: c.textPrimary),
          ),
          const SizedBox(height: CustomerSpace.s2),
          Text(
            'Kamu sekarang bisa masuk kembali memakai kata sandi baru.',
            textAlign: TextAlign.center,
            style: CustomerTypeTokens.body.copyWith(color: c.textSecondary),
          ),
          const SizedBox(height: CustomerSpace.s6),
          CustomerPrimaryButton(
            label: 'Masuk Sekarang',
            onPressed: onGoToLogin,
          ),
        ],
      ),
    );
  }
}
