import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../core/router/route_names.dart';
import '../../../core/router/route_guards.dart';
import '../../../core/state/app_session_controller.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/form_validators.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../../../shared/widgets/servio_media_picker.dart';
import '../../../shared/widgets/servio_text_field.dart';
import '../../../shared/widgets/status_badge.dart';
import '../widgets/otp_verification_step.dart';
import '../widgets/register_account_form.dart';
import '../widgets/register_step_indicator.dart';

/// 2-step Customer Opsi B registration screen (`SCR-04`).
class RegisterCustomerScreen extends StatefulWidget {
  const RegisterCustomerScreen({
    super.key,
    required this.session,
    this.returnUrl,
  });

  final AppSessionController session;
  final String? returnUrl;

  @override
  State<RegisterCustomerScreen> createState() => _RegisterCustomerScreenState();
}

class _RegisterCustomerScreenState extends State<RegisterCustomerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _fullNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _kycNikController = TextEditingController();
  final _kycAddressController = TextEditingController();

  int _step = 1;
  bool _termsAgreed = false;
  bool _isLoading = false;
  String? _errorMessage;
  String? _ktpFileLabel;

  @override
  void initState() {
    super.initState();
    final pendingEmail = widget.session.pendingRegistrationEmail;
    final pendingPhone = widget.session.pendingRegistrationPhone;
    if (pendingEmail != null && pendingEmail.isNotEmpty) {
      _emailController.text = pendingEmail;
      if (pendingPhone != null) _phoneController.text = pendingPhone;
      _step = 2;
    }
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _kycNikController.dispose();
    _kycAddressController.dispose();
    super.dispose();
  }

  Future<void> _submitStep1() async {
    FocusScope.of(context).unfocus();
    setState(() => _errorMessage = null);

    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _isLoading = true);
    final result = await widget.session.startCustomerRegistration(
      fullName: _fullNameController.text,
      email: _emailController.text,
      phone: _phoneController.text,
      password: _passwordController.text,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess) {
      setState(() => _step = 2);
      FloatingToast.show(
        context,
        message: result.message ?? 'Kode OTP telah dikirim.',
        type: ToastType.info,
      );
      return;
    }

    setState(() => _errorMessage = result.message);
  }

  Future<void> _verifyOtp(String otp) async {
    final nikText = _kycNikController.text.trim();
    if (nikText.isNotEmpty) {
      final nikErr = FormValidators.validateNik(nikText);
      if (nikErr != null) {
        setState(() => _errorMessage = nikErr);
        return;
      }
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });
    final result = await widget.session.verifyRegistrationOtp(
      otp,
      optionalNik: nikText.isEmpty ? null : nikText,
      optionalKtpLabel: widget.session.isLiveAuth ? null : _ktpFileLabel,
      optionalKycAddress: widget.session.isLiveAuth
          ? null
          : _kycAddressController.text.trim(),
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.isSuccess) {
      FloatingToast.show(
        context,
        message: result.message ?? 'Selamat datang di Servio!',
        type: ToastType.success,
      );
      final targetRoute = widget.session.isAuthenticated
          ? RouteGuards.resolveAuthenticatedHome(
              widget.session.currentRole,
              returnUrl: widget.returnUrl,
            )
          : RouteNames.authDestination(RouteNames.login, widget.returnUrl);
      Navigator.of(context).pushNamedAndRemoveUntil(targetRoute, (_) => false);
      return;
    }

    setState(() => _errorMessage = result.message);
  }

  Future<void> _resendOtp() async {
    final res = await widget.session.resendRegistrationOtp();
    if (!mounted) return;
    FloatingToast.show(
      context,
      message: res.message ?? 'Kode verifikasi telah dikirim ke email kamu.',
      type: res.isSuccess ? ToastType.info : ToastType.error,
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.servioColors;
    final isDark = context.isDarkMode;
    final targetEmail =
        widget.session.pendingRegistrationEmail ?? _emailController.text.trim();
    final targetPhone =
        widget.session.pendingRegistrationPhone ?? _phoneController.text.trim();
    final destinationText = targetPhone.isNotEmpty
        ? '$targetEmail / $targetPhone'
        : targetEmail;

    final showBackBtn = _step == 2 || Navigator.of(context).canPop();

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
                  if (showBackBtn)
                    IconButton(
                      key: const ValueKey('auth_header_back_btn'),
                      onPressed: _step == 2
                          ? () => setState(() {
                              _step = 1;
                              _errorMessage = null;
                            })
                          : () => Navigator.of(context).maybePop(),
                      constraints: const BoxConstraints(
                        minWidth: 48,
                        minHeight: 48,
                      ),
                      tooltip: 'Kembali',
                      icon: Container(
                        width: 38,
                        height: 38,
                        decoration: BoxDecoration(
                          color: colors.surfaceCard,
                          shape: BoxShape.circle,
                          border: Border.all(color: colors.border),
                        ),
                        child: Icon(
                          PhosphorIconsRegular.arrowLeft,
                          size: 18,
                          color: colors.textPrimary,
                        ),
                      ),
                    )
                  else
                    const SizedBox(width: 48),
                  Expanded(
                    child: Text(
                      'Daftar',
                      textAlign: TextAlign.center,
                      style: context.servioText.h2.copyWith(
                        color: colors.textPrimary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 48),
                ],
              ),
              const SizedBox(height: AppSpacing.lg),
              RegisterStepIndicator(
                currentStep: _step,
                stepTitles: const ['Data Akun', 'Verifikasi OTP'],
              ),
              const SizedBox(height: AppSpacing.xl),
              if (_step == 1)
                RegisterAccountForm(
                  formKey: _formKey,
                  fullNameController: _fullNameController,
                  emailController: _emailController,
                  phoneController: _phoneController,
                  passwordController: _passwordController,
                  confirmPasswordController: _confirmPasswordController,
                  termsAgreed: _termsAgreed,
                  onTermsChanged: (value) =>
                      setState(() => _termsAgreed = value),
                  isLoading: _isLoading,
                  errorMessage: _errorMessage,
                  onSubmit: _submitStep1,
                )
              else ...[
                OtpVerificationStep(
                  targetDestination: destinationText,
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
                const SizedBox(height: AppSpacing.md),
                Container(
                  key: const ValueKey('register_otp_ttl_notice'),
                  padding: AppSpacing.cardPadding,
                  decoration: BoxDecoration(
                    color: isDark ? colors.surfaceElevated : colors.skyLight,
                    borderRadius: AppRadius.cardAll,
                    border: Border.all(color: colors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const StatusBadge(
                        label: 'Opsional · Dapat diisi nanti',
                        tone: StatusBadgeTone.info,
                        compact: true,
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Text(
                        'Identitas Tambahan (Opsional)',
                        style: context.servioText.bodySecondary.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        'Tidak wajib diisi saat daftar. Kamu bisa melewatkan bagian ini dan melengkapinya nanti bila dibutuhkan.',
                        style: context.servioText.caption.copyWith(
                          color: colors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      ServioTextField(
                        key: const ValueKey('register_kyc_nik_field'),
                        controller: _kycNikController,
                        label: 'NIK e-KTP 16 Digit (Opsional)',
                        hint: 'Lewati jika ingin dilengkapi di profil',
                        keyboardType: TextInputType.number,
                        prefixIcon: PhosphorIconsRegular.identificationCard,
                      ),
                      if (!widget.session.isLiveAuth) ...[
                        const SizedBox(height: AppSpacing.sm),
                        ServioTextField(
                          key: const ValueKey('register_kyc_address_field'),
                          controller: _kycAddressController,
                          label: 'Alamat Lengkap Domisili (Opsional)',
                          hint: 'Nama jalan, kelurahan, kota',
                          prefixIcon: PhosphorIconsRegular.houseLine,
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        OutlinedButton.icon(
                          key: const ValueKey('register_kyc_upload_btn'),
                          onPressed: () async {
                            final source =
                                await ServioMediaPicker.promptImageSource(
                                  context,
                                  title: 'Unggah Foto e-KTP',
                                  subtitle: 'Maks. 5 MB · JPG, PNG, atau WEBP',
                                );
                            if (source == null || !context.mounted) {
                              return;
                            }
                            final picked =
                                await ServioMediaPicker.pickImageBytes(source);
                            if (!context.mounted) return;
                            if (picked.unsupported) {
                              FloatingToast.show(
                                context,
                                message:
                                    'Kamera/galeri tidak tersedia di perangkat ini.',
                                type: ToastType.warning,
                              );
                              return;
                            }
                            if (picked.bytes == null || picked.name == null) {
                              return;
                            }
                            setState(() => _ktpFileLabel = picked.name!);
                            FloatingToast.show(
                              context,
                              message: 'Foto e-KTP "${picked.name!}" dipilih.',
                              type: ToastType.success,
                            );
                          },
                          icon: Icon(
                            _ktpFileLabel != null
                                ? PhosphorIconsFill.checkCircle
                                : PhosphorIconsRegular.camera,
                          ),
                          label: Text(
                            _ktpFileLabel != null
                                ? '$_ktpFileLabel Terlampir ✓'
                                : 'Unggah Foto e-KTP (Opsional)',
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
