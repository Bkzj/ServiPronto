import 'package:dio/dio.dart';

import '../config/app_config.dart';
import 'service_requests_api.dart';

class AppSession {
  final Dio api;
  String? _bearer;

  AppSession({Dio? transport, required void Function() onExpired})
    : api =
          transport ??
          Dio(
            BaseOptions(
              baseUrl: AppConfig.apiBaseUrl,
              connectTimeout: const Duration(seconds: 8),
              receiveTimeout: const Duration(seconds: 15),
            ),
          ) {
    api.interceptors.add(
      InterceptorsWrapper(
        onError: (error, handler) {
          if (_bearer != null &&
              error.response?.statusCode == 401 &&
              error.requestOptions.headers['Authorization'] == _bearer) {
            clear();
            onExpired();
          }
          handler.next(error);
        },
      ),
    );
  }

  Future<String> challenge({
    required bool register,
    required String email,
    required String password,
    required String phone,
    bool provider = false,
    bool loginByPhone = false,
  }) async {
    final result = await api.post<Map<String, dynamic>>(
      register
          ? '/app-auth/register'
          : loginByPhone
          ? '/app-auth/login-phone'
          : '/app-auth/login',
      data: {
        if (register || !loginByPhone)
          'email': email.trim()
        else
          'phone': email.trim().replaceAll(RegExp(r'[\s()-]'), ''),
        'password': password,
        if (register) 'phone': phone.trim(),
        if (register && provider) 'accountType': 'PROVIDER',
      },
    );
    final id = result.data?['challengeId'];
    if (id is! String || id.isEmpty) {
      throw const FormatException('Desafío inválido');
    }
    return id;
  }

  /// A verified identity with no active account needs explicit registration.
  Future<String?> socialChallenge(
    String idToken, {
    String? phone,
    bool provider = false,
  }) async {
    final response = await api.post<Map<String, dynamic>>(
      phone == null ? '/app-auth/social-login' : '/app-auth/social-register',
      data: {
        'idToken': idToken,
        if (phone != null) ...{
          'phone': phone,
          'accountType': provider ? 'PROVIDER' : 'CLIENT',
        },
      },
    );
    if (phone == null && response.data?['registrationRequired'] == true) {
      return null;
    }
    final id = response.data?['challengeId'];
    if (id is! String || id.isEmpty) {
      throw const FormatException('Desafío inválido');
    }
    return id;
  }

  Future<void> verify({
    required bool register,
    required String id,
    required String code,
  }) async {
    final result = await api.post<Map<String, dynamic>>(
      register ? '/app-auth/verify-registration' : '/app-auth/verify-login',
      data: {'challengeId': id, 'code': code},
    );
    final token = result.data?['accessToken'];
    if (token is! String || token.isEmpty) {
      throw const FormatException('Sesión inválida');
    }
    _bearer = 'Bearer $token';
    api.options.headers['Authorization'] = _bearer;
  }

  void clear() {
    ServiceRequestsApi.clearSession(api);
    _bearer = null;
    api.options.headers.remove('Authorization');
  }
}
