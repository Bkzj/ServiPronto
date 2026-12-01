import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/app.dart';
import 'package:servipronto/src/features/client_access/client_profile_flow.dart';
import 'package:servipronto/src/api/app_session.dart';
import 'package:servipronto/src/features/client_access/client_access_flow.dart';

Dio transport(Future<Response<dynamic>> Function(RequestOptions) callback) {
  final dio = Dio(BaseOptions(baseUrl: 'https://fixture.test/api/v1'));
  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (req, handler) async {
        final res = await callback(req);
        if (res.statusCode! >= 400) {
          handler.reject(
            DioException.badResponse(
              statusCode: res.statusCode!,
              requestOptions: req,
              response: res,
            ),
            true,
          );
        } else {
          handler.resolve(res);
        }
      },
    ),
  );
  return dio;
}

Future<void> tap(WidgetTester tester, String text) async {
  await tester.ensureVisible(find.text(text).last);
  await tester.tap(find.text(text).last);
  await tester.pumpAndSettle();
}

void main() {
  for (final method in ['Google', 'Apple', 'Facebook']) {
    testWidgets('primer ingreso con $method, reenvío y verificación', (
      tester,
    ) async {
      var browserCalls = 0;
      var confirmed = false;
      final calls = <RequestOptions>[];
      final session = AppSession(
        transport: transport((request) async {
          calls.add(request);
          return Response(
            requestOptions: request,
            statusCode: 200,
            data: switch (request.path) {
              '/app-auth/social-login' => {'registrationRequired': true},
              '/app-auth/social-register' => {
                'challengeId': 'challenge-${calls.length}',
              },
              '/app-auth/verify-registration' => {'accessToken': 'fixture'},
              _ => throw StateError('Endpoint inesperado'),
            },
          );
        }),
        onExpired: () {},
      );
      await tester.pumpWidget(
        MaterialApp(
          home: ClientAccessFlow(
            session: session,
            acquireIdentity: (_) async {
              browserCalls++;
              return 'verified-fixture';
            },
            onConfirmed: () => confirmed = true,
          ),
        ),
      );
      await tap(tester, 'Continuar con $method');
      await tap(tester, 'Crear cuenta de cliente');
      expect(find.bySemanticsLabel('Contraseña'), findsNothing);
      await tester.enterText(
        find.bySemanticsLabel('Teléfono'),
        '+5492494000000',
      );
      await tap(tester, 'Pedir código');
      expect(calls.last.data, {
        'idToken': 'verified-fixture',
        'phone': '+5492494000000',
        'accountType': 'CLIENT',
      });
      await tap(tester, 'Pedir otro código');
      expect(browserCalls, 1);
      expect(confirmed, false);
      await tester.enterText(
        find.bySemanticsLabel('Código temporal'),
        '123456',
      );
      await tap(tester, 'Confirmar código');
      expect(calls.last.data['challengeId'], 'challenge-3');
      expect(confirmed, true);
    });
  }
  for (final register in [false, true]) {
    testWidgets(
      register
          ? 'registra un cliente y verifica su código en la API'
          : 'inicia sesión, reenvía el código y verifica en la API',
      (tester) async {
        final calls = <RequestOptions>[];
        var verified = false;
        final dio = transport((req) async {
          calls.add(req);
          final verify = req.path.contains('verify-');
          final wrong = verify && req.data['code'] == '111111';
          return Response(
            requestOptions: req,
            statusCode: wrong ? 401 : 200,
            data: wrong
                ? {}
                : verify
                ? {'accessToken': 'valid-token'}
                : {'challengeId': 'challenge-${calls.length}'},
          );
        });
        final session = AppSession(transport: dio, onExpired: () {});
        await tester.pumpWidget(
          MaterialApp(
            home: ClientAccessFlow(
              session: session,
              onConfirmed: () => verified = true,
            ),
          ),
        );
        await tap(tester, 'Otro método');
        await tester.enterText(
          find.bySemanticsLabel('Correo o celular'),
          'ana@example.test',
        );
        if (register) {
          await tap(tester, 'Crear cuenta');
          await tap(tester, 'Crear cuenta de cliente');
        }
        await tester.enterText(
          find.bySemanticsLabel('Contraseña'),
          'secret-for-test',
        );
        if (register) {
          await tester.enterText(
            find.bySemanticsLabel('Teléfono'),
            '+5492494000000',
          );
        }
        await tap(tester, 'Pedir código');
        expect(
          calls.single.path,
          register ? '/app-auth/register' : '/app-auth/login',
        );
        expect(calls.single.data.containsKey('phone'), register);
        await tester.enterText(
          find.bySemanticsLabel('Código temporal'),
          '111111',
        );
        await tap(tester, 'Confirmar código');
        expect(find.textContaining('Código inválido'), findsOneWidget);
        expect(verified, isFalse);
        expect(dio.options.headers['Authorization'], isNull);
        await tap(tester, 'Pedir otro código');
        await tester.enterText(
          find.bySemanticsLabel('Código temporal'),
          '123456',
        );
        await tap(tester, 'Confirmar código');
        expect(calls.last.data, {
          'challengeId': 'challenge-3',
          'code': '123456',
        });
        expect(
          calls.last.path,
          register ? '/app-auth/verify-registration' : '/app-auth/verify-login',
        );
        expect(dio.options.headers['Authorization'], 'Bearer valid-token');
        expect(verified, isTrue);
      },
    );
  }

  testWidgets(
    'el acceso ofrece los tres proveedores y conserva el ingreso por celular',
    (tester) async {
      final requests = <RequestOptions>[];
      final session = AppSession(
        transport: transport((request) async {
          requests.add(request);
          return Response(
            requestOptions: request,
            statusCode: 200,
            data: {'challengeId': 'test-id'},
          );
        }),
        onExpired: () {},
      );
      await tester.pumpWidget(
        MaterialApp(
          home: ClientAccessFlow(session: session, onConfirmed: () {}),
        ),
      );
      for (final name in ['Google', 'Apple', 'Facebook']) {
        expect(find.text('Continuar con $name'), findsOneWidget);
      }
      await tap(tester, 'Otro método');
      await tester.enterText(
        find.bySemanticsLabel('Correo o celular'),
        '+54 9 249 1234567',
      );
      await tester.enterText(
        find.bySemanticsLabel('Contraseña'),
        'secret-for-test',
      );
      await tap(tester, 'Pedir código');
      expect(requests.single.path, '/app-auth/login-phone');
      expect(requests.single.data, {
        'phone': '+5492491234567',
        'password': 'secret-for-test',
      });
      expect(find.text('Confirmá tu teléfono'), findsOneWidget);
    },
  );

  testWidgets('la app entra por la pantalla de acceso real', (tester) async {
    await tester.pumpWidget(const ServiProntoApp());
    expect(find.byType(ClientAccessFlow), findsOneWidget);
    expect(find.text('Entrar sin código (prueba local)'), findsNothing);
  });

  testWidgets(
    'retoma el perfil del servidor y guarda fecha y domicilio por separado',
    (tester) async {
      final current = <String, dynamic>{
        'email': 'ana@example.test',
        'phone': '+5492491234567',
        'firstName': 'Ana',
        'lastName': 'Pérez',
        'birthDate': null,
        'address': null,
        'isComplete': false,
      };
      final drafts = <dynamic>[];
      final dio = transport((req) async {
        expect(req.path, '/onboarding/client');
        if (req.method == 'PUT') {
          drafts.add(req.data);
          current.addAll(req.data);
          current['isComplete'] = current['address'] != null;
        }
        return Response(
          requestOptions: req,
          statusCode: 200,
          data: {...current},
        );
      });
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: ClientProfileFlow(api: dio)),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Paso 3 de 4'), findsOneWidget);
      await tester.enterText(
        find.bySemanticsLabel('Fecha de nacimiento'),
        '31/02/1998',
      );
      await tap(tester, 'Guardar y continuar');
      expect(find.textContaining('fecha válida'), findsOneWidget);
      expect(drafts, isEmpty);
      await tester.enterText(
        find.bySemanticsLabel('Fecha de nacimiento'),
        '12/10/1998',
      );
      await tap(tester, 'Guardar y continuar');
      await tester.enterText(find.bySemanticsLabel('Calle'), 'Belgrano');
      await tester.enterText(find.bySemanticsLabel('Número'), '24');
      await tap(tester, 'Guardar y continuar');
      expect(drafts, [
        {'birthDate': '1998-10-12'},
        {
          'address': {'street': 'Belgrano', 'number': '24', 'city': 'Tandil'},
        },
      ]);
      expect(find.text('Datos de tu cuenta'), findsOneWidget);
      expect(find.text('Ana Pérez'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Celular verificado'), 180);
      expect(find.text('ana@example.test'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Apellido'), -180);
      await tap(tester, 'Apellido');
      await tester.enterText(find.bySemanticsLabel('Apellido'), 'López');
      await tap(tester, 'Guardar cambios');
      expect(drafts.last, {'lastName': 'López'});
      expect(find.text('Ana López'), findsOneWidget);
    },
  );
}
