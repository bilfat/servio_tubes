import 'package:flutter/foundation.dart';

import 'package:servio_mobile/core/network/api_exception.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/session_persistence_store.dart';
import 'package:servio_mobile/core/utils/form_validators.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/auth/services/auth_api_service.dart';

/// Unified outcome payload returned by auth/profile actions on [AppSessionController].
class AuthActionResult {
  const AuthActionResult({
    required this.isSuccess,
    this.role,
    this.user,
    this.message,
    this.requiresVerification = false,
  });

  const AuthActionResult.success({
    this.role,
    this.user,
    this.message,
  }) : isSuccess = true,
       requiresVerification = false;

  const AuthActionResult.failure(
    this.message, {
    this.requiresVerification = false,
  }) : isSuccess = false,
       role = null,
       user = null;

  final bool isSuccess;
  final ServioRole? role;
  final AppUser? user;
  final String? message;
  final bool requiresVerification;
}

/// Manages session state, onboarding flag, and live Identity Service (`:8001`) auth flows.
class AppSessionController extends ChangeNotifier {
  AppSessionController({
    AuthApiService? authService,
    TokenStorage? tokenStorage,
  }) : _tokenStorage = tokenStorage ?? TokenStorage(),
       _authService =
           authService ??
           AuthApiService(tokenStorage: tokenStorage ?? TokenStorage());

  static const String onboardingStorageKey =
      SessionPersistenceStore.onboardingKey;
  static const String sessionUserStorageKey =
      SessionPersistenceStore.sessionUserKey;
  static const String sessionRoleStorageKey =
      SessionPersistenceStore.sessionRoleKey;
  static const String pendingRegStorageKey =
      SessionPersistenceStore.pendingRegKey;

  final TokenStorage _tokenStorage;
  final AuthApiService _authService;
  final SessionPersistenceStore _store = const SessionPersistenceStore();

  AppUser? _currentUser;
  bool _hasSeenOnboarding = false;
  bool _isInitialized = false;
  bool _hasStoredToken = false;

  PendingCustomerRegistration? _pendingRegistration;
  int _registrationResendCount = 0;

  String? _pendingResetEmail;
  String? _pendingResetGrant;
  bool _isResetOtpVerified = false;

  AppUser? get currentUser => _currentUser;
  ServioRole get currentRole => _currentUser?.role ?? ServioRole.guest;
  bool get hasSeenOnboarding => _hasSeenOnboarding;
  bool get isInitialized => _isInitialized;
  bool get isLiveAuth => true;
  bool get hasLiveSessionToken => _hasStoredToken;
  AuthApiService get authService => _authService;
  bool get isGuest => currentRole == ServioRole.guest;
  bool get isCustomer => currentRole == ServioRole.customer;
  bool get isWorker => currentRole == ServioRole.worker;
  bool get isAuthenticated => currentRole != ServioRole.guest;
  String? get pendingRegistrationEmail => _pendingRegistration?.email;
  String? get pendingRegistrationPhone => _pendingRegistration?.phone;
  String? get pendingResetEmail => _pendingResetEmail;
  bool get isResetOtpVerified => _isResetOtpVerified;
  int get registrationResendCount => _registrationResendCount;

  /// Loads onboarding status, cached session user, and refreshes `/auth/me` if a token exists.
  Future<void> loadInitialState() async {
    _hasSeenOnboarding = await _store.readHasSeenOnboarding();
    _currentUser = await _store.readCachedUser();
    _pendingRegistration = await _store.readPendingRegistration();

    final token = await _tokenStorage.readToken();
    _hasStoredToken = token != null && token.isNotEmpty;
    if (_hasStoredToken) {
      try {
        final freshUser = await _authService.fetchMe();
        if (freshUser.role != ServioRole.guest) {
          _currentUser = freshUser;
          await _store.saveUser(freshUser);
        } else {
          await _clearAuthenticatedSession();
        }
      } on ApiException catch (e) {
        if (e.isUnauthorized) {
          await _clearAuthenticatedSession();
        }
      } catch (_) {
        // Keep cached user when network is unavailable.
      }
    }

    _isInitialized = true;
    notifyListeners();
  }

  /// Clears active session state when the backend rejects a Bearer token with 401.
  Future<void> handleUnauthorized() async {
    await _clearAuthenticatedSession();
    notifyListeners();
  }

  /// Marks onboarding as completed and persists the flag locally.
  Future<void> markOnboardingSeen() async {
    _hasSeenOnboarding = true;
    notifyListeners();
    await _store.markOnboardingSeen();
  }

  /// Clears any authenticated user and activates Guest browsing mode.
  Future<void> enterGuestMode() async {
    _clearPendingAuthFlows();
    await _clearAuthenticatedSession();
    notifyListeners();
  }

  /// Test-only harness helper to switch authenticated session state without network calls.
  @visibleForTesting
  Future<void> setAuthenticatedUserForTest(
    AppUser user, {
    String? bearerToken,
  }) async {
    if (user.role == ServioRole.guest) {
      await enterGuestMode();
      return;
    }
    if (bearerToken != null && bearerToken.isNotEmpty) {
      await _tokenStorage.saveToken(bearerToken);
    } else {
      await _tokenStorage.clearToken();
    }
    await _activateUserSession(user);
  }

  /// Stores a pending verification email (e.g. after 403 `IDENTITY_VERIFICATION_REQUIRED`).
  Future<void> setPendingVerificationEmail(
    String email, {
    String password = '',
  }) async {
    final normalized = email.trim().toLowerCase();
    if (normalized.isEmpty) return;
    final pending = PendingCustomerRegistration(
      fullName: '',
      email: normalized,
      phone: '',
      password: password,
      createdAtMs: DateTime.now().millisecondsSinceEpoch,
    );
    _pendingRegistration = pending;
    _registrationResendCount = 0;
    notifyListeners();
    await _store.savePendingRegistration(pending);
  }

  /// Authenticates Customer or Worker via 1-door login (`POST /auth/login`).
  Future<AuthActionResult> loginWithCredentials({
    required String email,
    required String password,
  }) async {
    final emailError = FormValidators.validateEmail(email);
    if (emailError != null) return AuthActionResult.failure(emailError);
    final passwordError = FormValidators.validateRequired(password, 'Kata sandi');
    if (passwordError != null) return AuthActionResult.failure(passwordError);

    final normalizedEmail = email.trim().toLowerCase();
    try {
      final payload = await _authService.login(
        identifier: normalizedEmail,
        password: password,
      );
      await _activateUserSession(payload.user);
      return AuthActionResult.success(
        role: payload.user.role,
        user: payload.user,
        message: 'Berhasil masuk sebagai ${payload.user.name}',
      );
    } on ApiException catch (e) {
      final needsOtp = e.code == 'IDENTITY_VERIFICATION_REQUIRED';
      if (needsOtp) {
        await setPendingVerificationEmail(
          normalizedEmail,
          password: password,
        );
      }
      return AuthActionResult.failure(
        e.message,
        requiresVerification: needsOtp,
      );
    }
  }

  /// Step 1 of Customer registration: validates fields and requests OTP via `:8001`.
  Future<AuthActionResult> startCustomerRegistration({
    required String fullName,
    required String email,
    required String phone,
    required String password,
  }) async {
    final nameError = FormValidators.validateRequired(fullName, 'Nama lengkap');
    if (nameError != null) return AuthActionResult.failure(nameError);
    if (fullName.trim().length < 2) {
      return const AuthActionResult.failure('Nama lengkap minimal 2 karakter');
    }

    final emailError = FormValidators.validateEmail(email);
    if (emailError != null) return AuthActionResult.failure(emailError);

    final phoneError = FormValidators.validatePhone(phone);
    if (phoneError != null) return AuthActionResult.failure(phoneError);

    final passwordError = FormValidators.validatePassword(password);
    if (passwordError != null) return AuthActionResult.failure(passwordError);

    final normalizedEmail = email.trim().toLowerCase();
    String? challengeId;

    try {
      final challenge = await _authService.registerCustomer(
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        password: password,
      );
      challengeId = challenge.challengeId;
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }

    final pending = PendingCustomerRegistration(
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: password,
      createdAtMs: DateTime.now().millisecondsSinceEpoch,
      challengeId: challengeId,
    );
    _pendingRegistration = pending;
    _registrationResendCount = 0;
    notifyListeners();
    await _store.savePendingRegistration(pending);

    return AuthActionResult.success(
      message: 'Kode OTP telah dikirim ke $normalizedEmail via Servio Mail',
    );
  }

  /// Step 2 of Customer registration: verifies 6-digit OTP and activates session.
  Future<AuthActionResult> verifyRegistrationOtp(
    String otp, {
    String? optionalNik,
    String? optionalKtpLabel,
    String? optionalKycAddress,
  }) async {
    final pending = _pendingRegistration;
    if (pending == null) {
      return const AuthActionResult.failure(
        'Sesi pendaftaran tidak ditemukan. Silakan isi data pendaftaran kembali.',
      );
    }

    final otpError = FormValidators.validateOtp(otp);
    if (otpError != null) return AuthActionResult.failure(otpError);

    final cleanNik = optionalNik?.trim();
    if (cleanNik != null && cleanNik.isNotEmpty) {
      final nikErr = FormValidators.validateNik(cleanNik);
      if (nikErr != null) return AuthActionResult.failure(nikErr);
    }

    try {
      await _authService.verifyRegistrationOtp(
        identifier: pending.email,
        otp: otp.trim(),
        challengeId: pending.challengeId,
      );
      _pendingRegistration = null;
      _registrationResendCount = 0;
      await _store.clearPendingRegistration();

      if (pending.password.isEmpty) {
        notifyListeners();
        return const AuthActionResult.success(
          message: 'Akun berhasil diverifikasi! Silakan masuk.',
        );
      }

      final payload = await _authService.login(
        identifier: pending.email,
        password: pending.password,
      );
      var activeUser = payload.user;
      if (cleanNik != null && cleanNik.isNotEmpty) {
        try {
          final maskedNik = await _authService.submitCustomerNik(cleanNik);
          activeUser = activeUser.copyWith(nik: maskedNik);
        } catch (_) {
          // Registration succeeded; NIK can be completed later in Profile.
        }
      }
      await _activateUserSession(activeUser);
      return AuthActionResult.success(
        role: activeUser.role,
        user: activeUser,
        message: 'Pendaftaran berhasil! Selamat datang di Servio.',
      );
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }
  }

  /// Resends the 6-digit registration OTP via `:8001`.
  Future<AuthActionResult> resendRegistrationOtp() async {
    final pending = _pendingRegistration;
    if (pending == null) {
      return const AuthActionResult.failure('Sesi pendaftaran tidak ditemukan.');
    }

    try {
      final nextId = await _authService.resendOtp(
        identifier: pending.email,
        challengeId: pending.challengeId,
      );
      if (nextId != null && nextId.isNotEmpty) {
        _pendingRegistration = pending.copyWith(challengeId: nextId);
        await _store.savePendingRegistration(_pendingRegistration!);
      }
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }

    _registrationResendCount += 1;
    notifyListeners();
    return const AuthActionResult.success(
      message: 'Kode OTP telah dikirim ke email Anda via Servio Mail.',
    );
  }

  /// Step 1 of password reset: validates email and requests recovery OTP.
  Future<AuthActionResult> startPasswordReset(String email) async {
    final emailError = FormValidators.validateEmail(email);
    if (emailError != null) return AuthActionResult.failure(emailError);

    final normalizedEmail = email.trim().toLowerCase();
    try {
      await _authService.requestPasswordReset(identifier: normalizedEmail);
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }

    _pendingResetEmail = normalizedEmail;
    _pendingResetGrant = null;
    _isResetOtpVerified = false;
    notifyListeners();
    return AuthActionResult.success(
      message: 'Kode pemulihan telah dikirim ke $normalizedEmail',
    );
  }

  /// Step 2 of password reset: verifies 6-digit recovery OTP and caches `reset_grant`.
  Future<AuthActionResult> verifyPasswordResetOtp(String otp) async {
    final targetEmail = _pendingResetEmail;
    if (targetEmail == null) {
      return const AuthActionResult.failure(
        'Sesi pemulihan kata sandi tidak ditemukan.',
      );
    }

    final otpError = FormValidators.validateOtp(otp);
    if (otpError != null) return AuthActionResult.failure(otpError);

    try {
      _pendingResetGrant = await _authService.verifyPasswordResetOtp(
        identifier: targetEmail,
        otp: otp.trim(),
      );
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }

    _isResetOtpVerified = true;
    notifyListeners();
    return const AuthActionResult.success(
      message: 'Kode OTP berhasil diverifikasi.',
    );
  }

  /// Step 3 of password reset: updates password using the verified `reset_grant`.
  Future<AuthActionResult> completePasswordReset(
    String newPassword, {
    String? confirmPassword,
  }) async {
    final resetEmail = _pendingResetEmail;
    if (resetEmail == null || !_isResetOtpVerified) {
      return const AuthActionResult.failure(
        'Silakan verifikasi kode OTP terlebih dahulu.',
      );
    }

    final passwordError = FormValidators.validatePassword(newPassword);
    if (passwordError != null) return AuthActionResult.failure(passwordError);

    final grant = _pendingResetGrant;
    if (grant == null || grant.isEmpty) {
      return const AuthActionResult.failure(
        'Token pemulihan kata sandi tidak ditemukan.',
      );
    }
    try {
      await _authService.resetPassword(
        resetGrant: grant,
        newPassword: newPassword,
        confirmPassword: confirmPassword ?? newPassword,
      );
      _clearResetFlow();
      notifyListeners();
      return const AuthActionResult.success(
        message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.',
      );
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }
  }

  /// Direct token-based reset used by `/auth/reset-password`.
  Future<AuthActionResult> completeDirectPasswordReset({
    required String email,
    required String newPassword,
    required String resetToken,
  }) async {
    final pwdError = FormValidators.validatePassword(newPassword);
    if (pwdError != null) return AuthActionResult.failure(pwdError);

    if (resetToken.trim().isEmpty) {
      return const AuthActionResult.failure(
        'Token reset kata sandi wajib diisi.',
      );
    }
    try {
      await _authService.resetPassword(
        resetGrant: resetToken.trim(),
        newPassword: newPassword,
        confirmPassword: newPassword,
      );
      _clearResetFlow();
      notifyListeners();
      return const AuthActionResult.success(
        message: 'Kata sandi berhasil diatur ulang. Silakan masuk kembali.',
      );
    } on ApiException catch (e) {
      return AuthActionResult.failure(e.message);
    }
  }

  /// Checks whether a non-empty Bearer token is currently persisted.
  Future<bool> hasStoredAuthToken() async {
    final token = await _tokenStorage.readToken();
    _hasStoredToken = token != null && token.isNotEmpty;
    return _hasStoredToken;
  }

  /// Refreshes the authenticated user's profile from `GET /profiles/me`.
  Future<AuthActionResult> refreshProfile() {
    return _runAuthorizedAction(
      unauthenticatedMessage: 'Silakan masuk terlebih dahulu.',
      action: (user) async {
        final remote = await _authService.fetchMyProfile(
          fallbackRole: user.role,
        );
        final merged = SessionPersistenceStore.mergeRemoteUser(remote, user);
        _currentUser = merged;
        notifyListeners();
        await _store.saveUser(merged);
        return AuthActionResult.success(role: merged.role, user: merged);
      },
    );
  }

  /// Updates editable profile metadata (`PATCH /profiles/me`).
  Future<AuthActionResult> updateProfile({
    required String displayName,
    String? phone,
    String? bio,
    String? gender,
    String? birthDate,
    String? emergencyContact,
    String? avatarLabel,
    bool clearAvatarLabel = false,
    bool clearAvatar = false,
  }) {
    return _runAuthorizedAction(
      unauthenticatedMessage: 'Silakan masuk untuk memperbarui profil.',
      action: (user) async {
        final nameError = FormValidators.validateRequired(
          displayName,
          'Nama tampilan',
        );
        if (nameError != null) return AuthActionResult.failure(nameError);

        if (phone != null) {
          final phoneError = FormValidators.validatePhone(phone);
          if (phoneError != null) return AuthActionResult.failure(phoneError);
        }

        final remote = await _authService.updateMyProfile(
          displayName: displayName,
          phone: phone,
          bio: bio,
          gender: gender,
          birthDate: birthDate,
          emergencyContact: emergencyContact,
          clearAvatar: clearAvatar,
          fallbackRole: user.role,
        );
        final merged = SessionPersistenceStore.mergeRemoteUser(
          remote,
          user,
          avatarLabel: avatarLabel,
          clearAvatarLabel: clearAvatarLabel,
        ).copyWith(clearAvatarUrl: clearAvatar);
        await _activateUserSession(merged);
        return AuthActionResult.success(
          role: merged.role,
          user: merged,
          message: 'Profil berhasil diperbarui.',
        );
      },
    );
  }

  /// Uploads a profile avatar (`POST /profiles/me/avatar`).
  Future<AuthActionResult> uploadProfileAvatar({
    required List<int> bytes,
    required String filename,
    String? avatarLabel,
  }) {
    return _runAuthorizedAction(
      unauthenticatedMessage: 'Silakan masuk untuk mengunggah foto profil.',
      action: (user) async {
        final nextAvatarUrl = await _authService.uploadAvatar(
          bytes: bytes,
          filename: filename,
        );
        final updated = user.copyWith(
          avatarUrl: nextAvatarUrl,
          avatarLabel: avatarLabel ?? user.avatarLabel,
        );
        await _activateUserSession(updated);
        return AuthActionResult.success(
          role: updated.role,
          user: updated,
          message: 'Foto profil berhasil diperbarui.',
        );
      },
    );
  }

  /// Permanently stores 16-digit NIK once (`POST /identity/customer/nik`).
  Future<AuthActionResult> completeNik(String nik) {
    return _runAuthorizedAction(
      unauthenticatedMessage: 'Silakan masuk untuk melengkapi NIK.',
      action: (user) async {
        if (user.nik != null && user.nik!.trim().isNotEmpty) {
          return const AuthActionResult.failure(
            'NIK sudah tersimpan permanen dan tidak dapat diubah.',
          );
        }
        final nikError = FormValidators.validateNik(nik);
        if (nikError != null) return AuthActionResult.failure(nikError);

        final storedNik = await _authService.submitCustomerNik(nik.trim());
        final updated = user.copyWith(nik: storedNik);
        await _activateUserSession(updated);
        return AuthActionResult.success(
          role: updated.role,
          user: updated,
          message: 'NIK berhasil diverifikasi dan dikunci permanen.',
        );
      },
    );
  }

  /// Changes the authenticated user's password (`POST /auth/password/change`).
  Future<AuthActionResult> changePassword({
    required String oldPassword,
    required String newPassword,
  }) {
    return _runAuthorizedAction(
      unauthenticatedMessage: 'Silakan masuk untuk mengganti kata sandi.',
      action: (_) async {
        final pwdError = FormValidators.validatePassword(newPassword);
        if (pwdError != null) return AuthActionResult.failure(pwdError);

        await _authService.changePassword(
          currentPassword: oldPassword,
          newPassword: newPassword,
        );
        return const AuthActionResult.success(
          message: 'Kata sandi diperbarui. Sesi perangkat lain dicabut.',
        );
      },
    );
  }

  /// Logs out the current user (`POST /auth/logout`) and returns to Guest.
  Future<void> logout() async {
    if (_hasStoredToken) {
      try {
        await _authService.logout();
      } catch (_) {
        // Always complete local logout even if network or server session expired.
      }
    }
    await _clearAuthenticatedSession();
    _clearPendingAuthFlows();
    notifyListeners();
  }

  Future<AuthActionResult> _runAuthorizedAction({
    required String unauthenticatedMessage,
    required Future<AuthActionResult> Function(AppUser user) action,
  }) async {
    final user = _currentUser;
    if (user == null || isGuest) {
      return AuthActionResult.failure(unauthenticatedMessage);
    }
    try {
      return await action(user);
    } on ApiException catch (e) {
      if (e.isUnauthorized) {
        await _clearAuthenticatedSession();
        notifyListeners();
      }
      return AuthActionResult.failure(e.message);
    }
  }

  Future<void> _activateUserSession(AppUser user) async {
    _currentUser = user;
    _clearPendingAuthFlows();
    await hasStoredAuthToken();
    notifyListeners();
    await _store.saveUser(user);
  }

  Future<void> _clearAuthenticatedSession() async {
    _currentUser = null;
    _hasStoredToken = false;
    await _tokenStorage.clearToken();
    await _store.clearUser();
  }

  void _clearPendingAuthFlows() {
    _pendingRegistration = null;
    _registrationResendCount = 0;
    _clearResetFlow();
  }

  void _clearResetFlow() {
    _pendingResetEmail = null;
    _pendingResetGrant = null;
    _isResetOtpVerified = false;
  }
}
