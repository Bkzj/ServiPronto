import 'package:dio/dio.dart';

typedef ActivityJson = Map<String, dynamic>;

class ActivityPage {
  const ActivityPage(this.items, this.nextCursor);
  final List<ActivityJson> items;
  final String? nextCursor;
}

class ClientActivityApi {
  const ClientActivityApi(this.dio);
  final Dio dio;

  Future<ActivityPage> page({required bool jobs, String? cursor}) async {
    final response = await dio.get<ActivityJson>(
      jobs ? '/jobs' : '/service-requests',
      queryParameters: {'cursor': ?cursor},
    );
    final data = response.data!;
    return ActivityPage(
      (data['items'] as List).cast<ActivityJson>(),
      data['nextCursor'] as String?,
    );
  }

  Future<ActivityJson> detail(String id, {required bool job}) async =>
      (await dio.get<ActivityJson>(
        '/${job ? 'jobs' : 'service-requests'}/$id',
      )).data!;

  Future<ActivityJson> consent() async =>
      (await dio.get<ActivityJson>('/opportunities/publication-consent')).data!;

  Future<void> publish(String id, String version) async {
    await dio.post(
      '/opportunities/$id/publish',
      data: {'version': version, 'confirmed': true},
    );
  }

  Future<ActivityJson?> selection(String id) async {
    try {
      return (await dio.get<ActivityJson>(
        '/opportunities/$id/selection',
      )).data!;
    } on DioException catch (error) {
      if (error.response?.statusCode == 404) return null;
      rethrow;
    }
  }

  Future<List<ActivityJson>> providers(String id) async {
    final rows = (await dio.get<List<dynamic>>(
      '/opportunities/$id/interests',
    )).data!;
    return rows
        .map((row) => (row as ActivityJson)['provider'] as ActivityJson)
        .toList();
  }

  Future<void> choose(String id, String providerId) async {
    await dio.post(
      '/opportunities/$id/select',
      data: {'providerId': providerId},
    );
  }
}

String activityError(Object? error) {
  if (error is DioException) {
    if (error.response?.statusCode == 503) {
      return 'La consulta de profesionales y trabajos está deshabilitada en este entorno.';
    }
    final body = error.response?.data;
    if (body is Map &&
        body['message'] is String &&
        (error.response?.statusCode ?? 500) < 500) {
      return body['message'] as String;
    }
  }
  return 'No pudimos actualizar la información. Volvé a intentarlo.';
}
