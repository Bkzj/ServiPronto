import 'dart:math';

import 'package:dio/dio.dart';

class RequestSubmissionException implements Exception {
  const RequestSubmissionException(this.message);
  final String message;
}

class ServiceRequestsApi {
  ServiceRequestsApi(this.dio);
  final Dio dio;

  // An uncertain delivery stays attached to this authenticated session, even
  // if the form is closed. Retrying uses the identical body and key.
  static final _sessions = Expando<Map<String, _Submission>>();
  static void clearSession(Dio dio) => _sessions[dio] = null;
  Map<String, _Submission> get _pending => _sessions[dio] ??= {};
  bool hasPending(String category) => _pending.containsKey(category);

  Future<String> categoryIdFor(String name) async {
    final response = await dio.get<List<dynamic>>('/catalog/categories');
    final expected = name == 'Reparación técnica'
        ? 'Reparación técnica a domicilio'
        : name;
    for (final row in response.data ?? const []) {
      if (row is Map && row['name'] == expected && row['id'] is String) {
        return row['id'] as String;
      }
    }
    throw const RequestSubmissionException(
      'Esta categoría ya no recibe solicitudes.',
    );
  }

  Future<String> submit(String category, Map<String, Object?> payload) async {
    final pending = _pending;
    final attempt = pending.putIfAbsent(
      category,
      () => _Submission(_uuid(), payload),
    );
    try {
      final response = await dio.post<Map<String, dynamic>>(
        '/service-requests',
        data: attempt.payload,
        options: Options(headers: {'Idempotency-Key': attempt.key}),
      );
      final id = response.data?['id'];
      if (id is! String || id.isEmpty) {
        throw const RequestSubmissionException(
          'No pudimos confirmar la recepción. Reintentá el mismo envío.',
        );
      }
      pending.remove(category);
      return id;
    } on DioException catch (error) {
      final status = error.response?.statusCode;
      if (status == 400 || status == 403 || status == 404 || status == 409) {
        pending.remove(category);
      }
      rethrow;
    }
  }

  static String _uuid() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }
}

class _Submission {
  const _Submission(this.key, this.payload);
  final String key;
  final Map<String, Object?> payload;
}
