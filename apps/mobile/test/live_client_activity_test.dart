import 'package:dio/dio.dart';
import 'package:servipronto/src/features/activity/live_client_activity.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/activity/client_activity_tab.dart';

void main() {
  testWidgets(
    'publica con consentimiento, compara y elige antes de mostrar el trabajo',
    (tester) async {
      var published = false;
      var chosen = false;
      final writes = <dynamic>[];
      final dio = Dio()
        ..interceptors.add(
          InterceptorsWrapper(
            onRequest: (req, handler) {
              final detail = {
                'id': 'r',
                'description': 'Reparar la canilla',
                'status': 'SUBMITTED',
                'modality': 'AT_HOME',
                'published': published,
              };
              final job = {
                'requestId': 'r',
                'category': {'name': 'Plomería'},
                'modality': 'AT_HOME',
                'status': 'AWAITING_COORDINATION',
              };
              Object? data;
              switch (req.path) {
                case '/service-requests':
                  data = {
                    'items': [detail],
                    'nextCursor': null,
                  };
                case '/service-requests/r':
                  data = detail;
                case '/opportunities/r/selection':
                  if (!chosen) {
                    handler.reject(
                      DioException(
                        requestOptions: req,
                        response: Response(
                          requestOptions: req,
                          statusCode: 404,
                        ),
                      ),
                    );
                    return;
                  }
                  data = {'providerId': 'p'};
                case '/opportunities/publication-consent':
                  data = {
                    'version': 'v1',
                    'text': 'Permito compartir el rubro y la ciudad.',
                  };
                case '/opportunities/r/publish':
                  writes.add(req.data);
                  published = true;
                  data = {'published': true};
                case '/opportunities/r/interests':
                  data = [
                    {
                      'provider': {
                        'id': 'p',
                        'firstName': 'Ana',
                        'lastName': 'Pérez',
                        'experience': 'Ocho años',
                        'tasks': ['Grifería'],
                      },
                    },
                  ];
                case '/opportunities/r/select':
                  writes.add(req.data);
                  chosen = true;
                  data = {'providerId': 'p'};
                case '/jobs':
                  data = {
                    'items': [job],
                    'nextCursor': null,
                  };
                case '/jobs/r':
                  data = job;
                default:
                  throw StateError('Ruta inesperada ${req.path}');
              }
              handler.resolve(
                Response(requestOptions: req, statusCode: 200, data: data),
              );
            },
          ),
        );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ClientActivityTab(api: dio, onExplore: () {}),
          ),
        ),
      );
      await tester.pumpAndSettle();
      Future<void> tap(String text) async {
        await tester.tap(find.text(text).last);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        await tester.pump();
      }

      await tap('Reparar la canilla');
      await tap('Publicar solicitud');
      expect(
        find.text('Permito compartir el rubro y la ciudad.'),
        findsOneWidget,
      );
      await tap('Volver');
      expect(writes, isEmpty);
      await tap('Publicar solicitud');
      await tap('Acepto y publico');
      expect(find.text('Ana Pérez'), findsOneWidget);
      expect(find.text('Grifería'), findsOneWidget);
      await tap('Elegir profesional');
      expect(writes, [
        {'confirmed': true, 'version': 'v1'},
      ]);
      await tap('Confirmar elección');
      expect(writes.last, {'providerId': 'p'});
      expect(find.text('Pendiente de coordinación'), findsOneWidget);
      await tester.pageBack();
      await tester.pumpAndSettle();
      await tap('Trabajos');
      await tap('Plomería');
      expect(
        find.descendant(
          of: find.byType(ActivityDetailScreen),
          matching: find.text('Pendiente de coordinación'),
        ),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'un entorno sin difusión explica el estado y mantiene accesibles las solicitudes',
    (tester) async {
      final dio = Dio()
        ..interceptors.add(
          InterceptorsWrapper(
            onRequest: (req, handler) {
              if (req.path == '/jobs') {
                handler.reject(
                  DioException(
                    requestOptions: req,
                    response: Response(requestOptions: req, statusCode: 503),
                  ),
                );
              } else {
                handler.resolve(
                  Response(
                    requestOptions: req,
                    statusCode: 200,
                    data: {'items': [], 'nextCursor': null},
                  ),
                );
              }
            },
          ),
        );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ClientActivityTab(api: dio, onExplore: () {}),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Trabajos'));
      await tester.pumpAndSettle();
      expect(find.textContaining('deshabilitada'), findsOneWidget);
      expect(find.textContaining('de muestra'), findsNothing);
      await tester.tap(find.text('Solicitudes'));
      await tester.pumpAndSettle();
      expect(find.text('Todavía no enviaste solicitudes.'), findsOneWidget);
    },
  );
}
