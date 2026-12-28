import 'package:servio_mobile/features/auth/models/app_user.dart';

/// Credential record pairing a mock [AppUser] with its simulated login password.
class MockAuthAccountRecord {
  const MockAuthAccountRecord({
    required this.user,
    required this.password,
  });

  final AppUser user;
  final String password;

  MockAuthAccountRecord copyWith({
    AppUser? user,
    String? password,
  }) {
    return MockAuthAccountRecord(
      user: user ?? this.user,
      password: password ?? this.password,
    );
  }
}

/// Deterministic mock accounts and OTP code for unit tests.
class MockAuthUsers {
  const MockAuthUsers._();

  static const String demoOtpCode = '123456';
  static const String demoCustomerEmail = 'customer@servio.id';
  static const String demoWorkerEmail = 'ahmad.teknisi@servio.id';
  static const String demoPassword = '12345678';

  static const AppUser demoCustomer = AppUser(
    id: 'usr-cust-001',
    name: 'Rina Pelanggan',
    email: demoCustomerEmail,
    phone: '081234567890',
    role: ServioRole.customer,
    isVerified: true,
    loyaltyTier: 'Gold',
  );

  static const AppUser demoWorker = AppUser(
    id: 'usr-wrk-001',
    name: 'Ahmad Teknisi',
    email: demoWorkerEmail,
    phone: '081298765432',
    role: ServioRole.worker,
    isVerified: true,
    employeeId: 'WRK-001',
    organizationName: 'PT Servio Mandiri Teknik',
    gender: 'LAKI_LAKI',
    birthDate: '1995-08-17',
  );

  /// Returns a fresh mutable map of seeded mock accounts keyed by lowercase email.
  static Map<String, MockAuthAccountRecord> createSeededAccounts() {
    return {
      demoCustomerEmail: const MockAuthAccountRecord(
        user: demoCustomer,
        password: demoPassword,
      ),
      demoWorkerEmail: const MockAuthAccountRecord(
        user: demoWorker,
        password: demoPassword,
      ),
    };
  }
}
