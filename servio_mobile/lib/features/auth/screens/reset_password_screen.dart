import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/utils/form_validators.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../widgets/reset_password_form.dart';

/// Token-based password reset page matching web `/auth/reset-password` route.
class ResetPasswordScreen extends StatefulWidget {
  const ResetPasswordScreen({
    super.key,
    required this.session,
    this.token,
    this.email,
  });

  final AppSessionController session;
  final String? token;
  final String? email;

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _tokenController;
  late final TextEditingController _emailController;
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  bool _isLoading = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    final defaultToken = '';
    final defaultEmail = widget.session.pendingResetEmail ?? '';
    _tokenController = TextEditingController(
      text: widget.token?.trim().isNotEmpty == true
          ? widget.token!.trim()
          : defaultToken,
    );
    _emailController = TextEditingController(
      text: widget.email?.trim().isNotEmpty == true
          ? widget.email!.trim()
          : defaultEmail,
    );
  }

  @override
  void dispose() {
    _tokenController.dispose();
    _emailController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _submitReset() async {
    FocusScope.of(context).unfocus();
    setState(() => _errorMessage = null);
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() => _isLoading = true);
    final result = await widget.session.completeDirectPasswordReset(
      email: _emailController.text,
      newPassword: _newPasswordController.text,
      resetToken: _tokenController.text,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess) {
      FloatingToast.show(
        context,
        message: result.message ?? 'Kata sandi diperbarui.',
        type: ToastType.success,
      );
      Navigator.of(context).pushNamedAndRemoveUntil(
        RouteNames.login,
        (route) => false,
      );
      return;
    }

    setState(() => _errorMessage = result.message);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;

    return FocusedPageScaffold(
      title: 'Atur Ulang Kata Sandi',
      body: SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(CustomerSpace.s5),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CustomerInlineNotice(
                message:
                    'Pastikan kode pemulihan dan email sesuai dengan tautan yang kamu terima.',
                kind: CustomerStatusKind.info,
              ),
              const SizedBox(height: CustomerSpace.s4),
              Container(
                padding: const EdgeInsets.all(CustomerSpace.s4),
                decoration: BoxDecoration(
                  color: c.surfacePage,
                  borderRadius: CustomerRadius.lgAll,
                  border: Border.all(color: c.lineSubtle),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Verifikasi Tautan Reset',
                      style: CustomerTypeTokens.heading3.copyWith(
                        color: c.textPrimary,
                      ),
                    ),
                    const SizedBox(height: CustomerSpace.s3),
                    ServioTextField(
                      key: const ValueKey('reset_token_field'),
                      controller: _tokenController,
                      label: 'Kode Reset Kata Sandi',
                      prefixIcon: PhosphorIconsRegular.key,
                      validator: (v) => FormValidators.validateRequired(
                        v,
                        'Kode reset kata sandi',
                      ),
                    ),
                    const SizedBox(height: CustomerSpace.s3),
                    ServioTextField(
                      key: const ValueKey('reset_email_field'),
                      controller: _emailController,
                      label: 'Email Terdaftar',
                      prefixIcon: PhosphorIconsRegular.envelope,
                      keyboardType: TextInputType.emailAddress,
                      validator: FormValidators.validateEmail,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: CustomerSpace.s5),
              ResetPasswordForm(
                formKey: _formKey,
                newPasswordController: _newPasswordController,
                confirmPasswordController: _confirmPasswordController,
                isLoading: _isLoading,
                errorMessage: _errorMessage,
                onSubmit: _submitReset,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
