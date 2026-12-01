import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/service_request/service_request_flow.dart';
import 'package:servipronto/src/api/service_requests_api.dart';

void main() {
  testWidgets(
    'envía la dirección real y reintenta con la misma clave tras una respuesta perdida',
    (tester) async {
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost/api/v1'));
      final attempts = <RequestOptions>[];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            attempts.add(options);
            if (attempts.length == 1) {
              handler.reject(
                DioException(
                  requestOptions: options,
                  type: DioExceptionType.receiveTimeout,
                ),
              );
            } else {
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 201,
                  data: {'id': 'persistida'},
                ),
              );
            }
          },
        ),
      );
      String? created;
      Widget flow() => MaterialApp(
        home: ServiceRequestFlow(
          api: dio,
          categoryId: 'id-del-catalogo',
          categoryName: 'Plomería',
          onCreated: (id) => created = id,
        ),
      );
      await tester.pumpWidget(flow());
      Future<void> tap(String text) async {
        await tester.ensureVisible(find.text(text));
        await tester.tap(find.text(text));
        await tester.pumpAndSettle();
      }

      expect(find.text('Agregar imagen de muestra'), findsNothing);
      await tester.enterText(find.byType(TextField), 'Pierde la canilla');
      await tap('Continuar');
      await tap('Urgente');
      await tap('Continuar');
      await tap('A domicilio');
      await tap('Continuar');
      await tester.enterText(find.bySemanticsLabel('Calle'), 'Mitre');
      await tester.enterText(find.bySemanticsLabel('Número'), '24');
      await tap('Revisar solicitud');
      await tap('Enviar solicitud');
      expect(created, isNull);
      expect(find.text('Solicitud enviada'), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(flow());
      await tap('Reintentar el mismo envío');
      expect(find.text('Solicitud enviada'), findsOneWidget);
      expect(created, 'persistida');
      expect(attempts, hasLength(2));
      expect(attempts.first.uri.path, '/api/v1/service-requests');
      expect(
        attempts.first.headers['Idempotency-Key'],
        matches(RegExp(r'^[a-f0-9-]{36}$')),
      );
      expect(
        attempts.last.headers['Idempotency-Key'],
        attempts.first.headers['Idempotency-Key'],
      );
      expect(attempts.last.data, attempts.first.data);
      expect(attempts.last.data, {
        'categoryId': 'id-del-catalogo',
        'description': 'Pierde la canilla',
        'timing': 'URGENT',
        'modality': 'AT_HOME',
        'address': {'street': 'Mitre', 'number': '24', 'city': 'Tandil'},
      });
    },
  );

  test(
    'solo resuelve categorías que devuelve el catálogo habilitado',
    () async {
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost/api/v1'));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (o, h) {
            expect(o.uri.path, '/api/v1/catalog/categories');
            h.resolve(
              Response(
                requestOptions: o,
                statusCode: 200,
                data: [
                  {'id': 'tecnica', 'name': 'Reparación técnica a domicilio'},
                ],
              ),
            );
          },
        ),
      );
      final api = ServiceRequestsApi(dio);
      expect(await api.categoryIdFor('Reparación técnica'), 'tecnica');
      await expectLater(
        api.categoryIdFor('Plomería'),
        throwsA(isA<RequestSubmissionException>()),
      );
    },
  );
}
