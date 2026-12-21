import 'package:servio_mobile/data/mock/mock_auth_users.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';

/// Result returned by authentication, registration, and password reset actions.
class AuthActionResult {
  const AuthActionResult._({
    required this.isSuccess,
    this.message,
    this.role,
    this.user,
    this.requiresVerification = false,
  });

  const AuthActionResult.success({
    String? message,
    ServioRole? role,
    AppUser? user,
  }) : this._(
         isSuccess: true,
         message: message,
         role: role,
         user: user,
       );

  const AuthActionResult.failure(
    String message, {
    bool requiresVerification = false,
  }) : this._(
         isSuccess: false,
         message: message,
         requiresVerification: requiresVerification,
       );

  final bool isSuccess;
  final String? message;
  final ServioRole? role;
  final AppUser? user;
  final bool requiresVerification;
}

/// Offline and prototype mock authentication handler backed by [MockAuthUsers].
class LocalMockAuthDelegate {
  final Map<String, MockAuthAccountRecord> accounts =
      MockAuthUsers.createSeededAccounts();

  AuthActionResult loginWithCredentials({
    required String email,
    required String password,
  }) {
    final normalizedEmail = email.trim().toLowerCase();
    final record = accounts[normalizedEmail];
    if (record == null || record.password != password) {
      return const AuthActionResult.failure('Email atau kata sandi tidak sesuai');
    }

    if (!record.user.isVerified) {
      return const AuthActionResult.failure(
        'Akun belum terverifikasi. Silakan selesaikan verifikasi OTP.',
        requiresVerification: true,
      );
    }

    return AuthActionResult.success(
      role: record.user.role,
      user: record.user,
      message: 'Berhasil masuk sebagai ${record.user.name}',
    );
  }

  AppUser resolveGoogleSimulationUser(String email) {
    final normalized = email.trim().toLowerCase();
    final existing = accounts[normalized]?.user ?? MockAuthUsers.demoCustomer;
    final linked = existing.copyWith(googleLinked: true);
    if (accounts.containsKey(normalized)) {
      accounts[normalized] = accounts[normalized]!.copyWith(user: linked);
    }
    return linked;
  }

  AppUser resolveDemoRoleUser(ServioRole role) {
    return switch (role) {
      ServioRole.customer =>
        accounts[MockAuthUsers.demoCustomerEmail]?.user ??
            MockAuthUsers.demoCustomer,
      ServioRole.worker =>
        accounts[MockAuthUsers.demoWorkerEmail]?.user ??
            MockAuthUsers.demoWorker,
      ServioRole.guest => MockAuthUsers.demoCustomer,
    };
  }

  bool isVerifiedRegisteredEmail(String normalizedEmail) {
    final existing = accounts[normalizedEmail];
    return existing != null && existing.user.isVerified;
  }

  AuthActionResult verifyRegistrationOtp({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required String otp,
    String? optionalNik,
    String? optionalKtpLabel,
    String? optionalKycAddress,
  }) {
    if (otp.trim() != MockAuthUsers.demoOtpCode) {
      return const AuthActionResult.failure(
        'Kode OTP tidak valid. Gunakan 123456 untuk simulasi.',
      );
    }

    final cleanNik = optionalNik?.trim();
    final newUser = AppUser(
      id: 'usr-cust-${DateTime.now().millisecondsSinceEpoch}',
      name: fullName,
      email: email,
      phone: phone,
      role: ServioRole.customer,
      isVerified: true,
      loyaltyTier: 'Bronze',
      nik: (cleanNik == null || cleanNik.isEmpty) ? null : cleanNik,
      ktpFileLabel: optionalKtpLabel?.trim().isEmpty == true
          ? null
          : optionalKtpLabel?.trim(),
      kycAddress: optionalKycAddress?.trim().isEmpty == true
          ? null
          : optionalKycAddress?.trim(),
    );

    accounts[email] = MockAuthAccountRecord(user: newUser, password: password);

    return AuthActionResult.success(
      role: ServioRole.customer,
      user: newUser,
      message: 'Pendaftaran berhasil! Selamat datang di Servio.',
    );
  }

  bool hasAccount(String normalizedEmail) =>
      accounts.containsKey(normalizedEmail);

  AuthActionResult completePasswordReset({
    required String email,
    required String newPassword,
  }) {
    final record = accounts[email];
    if (record == null) {
      return const AuthActionResult.failure('Akun tidak ditemukan.');
    }
    accounts[email] = record.copyWith(password: newPassword);
    return const AuthActionResult.success(
      message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.',
    );
  }

  AuthActionResult completeDirectPasswordReset({
    required String email,
    required String newPassword,
    required String resetToken,
  }) {
    if (resetToken.trim().length < 4) {
      return const AuthActionResult.failure(
        'Token reset kata sandi tidak valid atau kedaluwarsa.',
      );
    }
    final normalized = email.trim().toLowerCase();
    final targetEmail = accounts.containsKey(normalized)
        ? normalized
        : MockAuthUsers.demoCustomerEmail;
    final record = accounts[targetEmail];
    if (record != null) {
      accounts[targetEmail] = record.copyWith(password: newPassword);
    }
    return AuthActionResult.success(
      message: 'Kata sandi untuk $targetEmail berhasil diatur ulang.',
    );
  }

  void syncUserRecord(AppUser updated) {
    final emailKey = updated.email.trim().toLowerCase();
    final existing = accounts[emailKey];
    if (existing != null) {
      accounts[emailKey] = existing.copyWith(user: updated);
    }
  }

  /// Applies profile metadata updates locally for offline and demo sessions.
  AppUser updateProfile({
    required AppUser user,
    required String displayName,
    String? phone,
    String? bio,
    String? gender,
    String? birthDate,
    String? emergencyContact,
    String? avatarLabel,
    bool clearAvatarLabel = false,
  }) {
    final trimmedBio = bio?.trim();
    final trimmedEmergency = emergencyContact?.trim();
    final updated = user.copyWith(
      name: displayName.trim(),
      phone: phone ?? user.phone,
      bio: (trimmedBio == null || trimmedBio.isEmpty) ? null : trimmedBio,
      gender: gender ?? user.gender,
      birthDate: birthDate?.trim() ?? user.birthDate,
      emergencyContact:
          (trimmedEmergency == null || trimmedEmergency.isEmpty)
          ? null
          : trimmedEmergency,
      avatarLabel: avatarLabel ?? user.avatarLabel,
      clearAvatarLabel: clearAvatarLabel,
    );
    syncUserRecord(updated);
    return updated;
  }

  AuthActionResult changePassword({
    required AppUser user,
    required String oldPassword,
    required String newPassword,
  }) {
    final emailKey = user.email.trim().toLowerCase();
    final record = accounts[emailKey];
    if (record == null || record.password != oldPassword) {
      return const AuthActionResult.failure('Kata sandi lama tidak sesuai.');
    }
    accounts[emailKey] = record.copyWith(password: newPassword);
    return const AuthActionResult.success(
      message: 'Kata sandi diperbarui. Sesi perangkat lain dicabut.',
    );
  }
}
