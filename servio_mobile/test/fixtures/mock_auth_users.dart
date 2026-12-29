import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:servio_mobile/core/network/api_client.dart';
import 'package:servio_mobile/core/network/token_storage.dart';
import 'package:servio_mobile/core/state/app_session_controller.dart';
import 'package:servio_mobile/features/auth/models/app_user.dart';
import 'package:servio_mobile/features/auth/services/auth_api_service.dart';

/// Deterministic test-only account fixtures and session harness helpers.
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

  /// Creates an [AuthApiService] backed by an in-memory `:8001` HTTP test double.
  static AuthApiService createFakeAuthService({
    TokenStorage? tokenStorage,
    AppUser? initialUser,
  }) {
    final storage = tokenStorage ?? TokenStorage();
    final currentPasswords = <String, String>{
      demoCustomerEmail: demoPassword,
      demoWorkerEmail: demoPassword,
    };
    final users = <String, AppUser>{
      demoCustomerEmail: demoCustomer,
      demoWorkerEmail: demoWorker,
    };
    var activeUser = initialUser ?? demoCustomer;
    String? pendingEmail;

    Map<String, dynamic> userJson(AppUser u) => <String, dynamic>{
      'id': u.id,
      'fullName': u.name,
      'displayName': u.name,
      'email': u.email,
      'phone': u.phone,
      'role': u.role == ServioRole.worker ? 'WORKER_TECHNICIAN' : 'CUSTOMER',
      'status': 'ACTIVE',
      if (u.bio != null) 'bio': u.bio,
      if (u.gender != null) 'gender': u.gender,
      if (u.birthDate != null) 'birthDate': u.birthDate,
      if (u.nik != null) 'nikMasked': u.nik,
      if (u.avatarUrl != null) 'photo_url': u.avatarUrl,
      if (u.employeeId != null) 'employee_id': u.employeeId,
      if (u.organizationName != null) 'organization_name': u.organizationName,
    };

    final mockClient = MockClient((request) async {
      final path = request.url.path;
      var body = <String, dynamic>{};
      if (request is! http.MultipartRequest && request.body.isNotEmpty) {
        final trimmed = request.body.trimLeft();
        if (trimmed.startsWith('{')) {
          body = jsonDecode(trimmed) as Map<String, dynamic>;
        }
      }

      if (path.endsWith('/auth/login')) {
        final id = (body['identifier'] ?? '').toString().trim().toLowerCase();
        final pwd = (body['password'] ?? '').toString();
        final user = users[id];
        if (user == null || currentPasswords[id] != pwd) {
          return http.Response(
            jsonEncode({
              'success': false,
              'code': 'IDENTITY_INVALID_CREDENTIALS',
              'message': 'Email atau kata sandi tidak sesuai',
            }),
            401,
          );
        }
        activeUser = user;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'token': 'test_jwt_${user.id}', 'user': userJson(user)},
          }),
          200,
        );
      }

      if (path.endsWith('/auth/register')) {
        final email = (body['email'] ?? '').toString().trim().toLowerCase();
        final name =
            (body['name'] ?? body['fullName'] ?? 'Pelanggan').toString();
        final phone = (body['phone'] ?? '').toString();
        final pwd = (body['password'] ?? '').toString();
        pendingEmail = email;
        users[email] = AppUser(
          id: 'usr-reg-${users.length + 1}',
          name: name,
          email: email,
          phone: phone,
          role: ServioRole.customer,
          isVerified: true,
        );
        currentPasswords[email] = pwd;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'user_id': users[email]!.id,
              'status': 'VERIFICATION_REQUIRED',
              'verification': {
                'challenge_id': 'chl-test-1',
                'destination': email,
              },
            },
          }),
          201,
        );
      }

      if (path.endsWith('/auth/verification/verify') ||
          (path.contains('/otp/challenges/') && path.endsWith('/verify'))) {
        final code = (body['otp'] ?? body['code'] ?? '').toString().trim();
        if (code != demoOtpCode) {
          return http.Response(
            jsonEncode({
              'success': false,
              'code': 'IDENTITY_OTP_INVALID',
              'message': 'Kode OTP tidak valid.',
            }),
            422,
          );
        }
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'verified': true,
              'next_step': 'CUSTOMER_ACTIVE',
              'account_status': 'ACTIVE',
            },
          }),
          200,
        );
      }

      if (path.endsWith('/auth/verification/send') ||
          (path.contains('/otp/challenges/') && path.endsWith('/resend'))) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'challenge_id': 'chl-test-resend'},
          }),
          200,
        );
      }

      if (path.endsWith('/auth/forgot-password') ||
          path.endsWith('/auth/password/forgot')) {
        final id = (body['identifier'] ?? '').toString().trim().toLowerCase();
        if (!users.containsKey(id)) {
          return http.Response(
            jsonEncode({
              'success': false,
              'message': 'Akun dengan email tersebut tidak ditemukan.',
            }),
            404,
          );
        }
        pendingEmail = id;
        return http.Response(jsonEncode({'success': true, 'data': {}}), 202);
      }

      if (path.endsWith('/auth/password/verify-otp')) {
        final code = (body['code'] ?? '').toString().trim();
        if (code != demoOtpCode) {
          return http.Response(
            jsonEncode({
              'success': false,
              'message': 'Kode OTP tidak valid.',
            }),
            422,
          );
        }
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'verified': true, 'reset_grant': 'grant_test_001'},
          }),
          200,
        );
      }

      if (path.endsWith('/auth/reset-password') ||
          path.endsWith('/auth/password/reset')) {
        final email = pendingEmail ?? demoCustomerEmail;
        currentPasswords[email] = (body['new_password'] ?? '').toString();
        return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
      }

      if (path.endsWith('/auth/me') || path.endsWith('/profiles/me')) {
        if (request.method == 'PATCH') {
          activeUser = activeUser.copyWith(
            name:
                (body['display_name'] ??
                        body['displayName'] ??
                        activeUser.name)
                    .toString(),
            phone: body['phone']?.toString() ?? activeUser.phone,
            bio: body['bio']?.toString() ?? activeUser.bio,
            gender: body['gender']?.toString() ?? activeUser.gender,
            birthDate:
                (body['birth_date'] ?? body['birthDate'])?.toString() ??
                activeUser.birthDate,
            emergencyContact:
                (body['emergency_contact'] ?? body['emergencyContact'])
                    ?.toString() ??
                activeUser.emergencyContact,
            clearAvatarUrl: body['clear_avatar'] == true,
          );
          users[activeUser.email] = activeUser;
        }
        return http.Response(
          jsonEncode({'success': true, 'data': userJson(activeUser)}),
          200,
        );
      }

      if (path.endsWith('/profiles/me/avatar')) {
        activeUser = activeUser.copyWith(
          avatarUrl: '/storage/avatars/test_avatar.png',
        );
        users[activeUser.email] = activeUser;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'photo_url': '/storage/avatars/test_avatar.png'},
          }),
          200,
        );
      }

      if (path.endsWith('/identity/customer/nik') ||
          path.endsWith('/auth/customer/onboarding/nik')) {
        final nik = (body['nik'] ?? '').toString();
        activeUser = activeUser.copyWith(nik: nik);
        users[activeUser.email] = activeUser;
        return http.Response(
          jsonEncode({'success': true, 'data': {'nik': nik}}),
          200,
        );
      }

      if (path.endsWith('/auth/password/change')) {
        final oldPwd = (body['current_password'] ?? '').toString();
        final newPwd = (body['new_password'] ?? '').toString();
        if (currentPasswords[activeUser.email] != oldPwd) {
          return http.Response(
            jsonEncode({
              'success': false,
              'message': 'Kata sandi lama tidak sesuai.',
            }),
            422,
          );
        }
        currentPasswords[activeUser.email] = newPwd;
        return http.Response(jsonEncode({'success': true, 'data': {}}), 200);
      }

      if (path.endsWith('/auth/logout')) {
        return http.Response(jsonEncode({'success': true, 'data': {}}), 204);
      }

      return http.Response('{}', 404);
    });

    return AuthApiService(
      client: ApiClient(httpClient: mockClient, tokenStorage: storage),
      tokenStorage: storage,
      baseUrl: 'http://127.0.0.1:8001/api/v1',
    );
  }

  /// Creates an [AppSessionController] wired to the `:8001` test HTTP service.
  static AppSessionController createFakeSession({
    TokenStorage? tokenStorage,
    AppUser? initialUser,
  }) {
    final storage = tokenStorage ?? TokenStorage();
    return AppSessionController(
      authService: createFakeAuthService(
        tokenStorage: storage,
        initialUser: initialUser,
      ),
      tokenStorage: storage,
    );
  }
}

/// Test-only helper extension so existing widget tests can switch role state cleanly.
extension MockAuthSessionExtension on AppSessionController {
  Future<void> loginDemoRole(ServioRole role) {
    return switch (role) {
      ServioRole.guest => enterGuestMode(),
      ServioRole.customer => setAuthenticatedUserForTest(
        MockAuthUsers.demoCustomer,
      ),
      ServioRole.worker => setAuthenticatedUserForTest(
        MockAuthUsers.demoWorker,
      ),
    };
  }
}
