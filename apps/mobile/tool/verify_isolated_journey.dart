// Invocado por mobile-journey.postgres-spec.ts contra una API efímera.
import 'dart:io';
import 'dart:math';
import 'package:dio/dio.dart';
import 'package:servipronto/src/api/app_session.dart';
import 'package:servipronto/src/api/client_activity_api.dart';
import 'package:servipronto/src/api/service_requests_api.dart';

void check(bool ok, String message) {
  if (!ok) throw StateError(message);
}

Future<void> main() async {
  final env = Platform.environment;
  final url = env['SP_TEST_API']!;
  check(
    Uri.parse(url).host == '127.0.0.1' &&
        env['DATABASE_URL']?.endsWith('/servipronto_isolated_test') == true,
    'Usar el entorno aislado',
  );
  Dio transport() => Dio(BaseOptions(baseUrl: url));
  Future<AppSession> register(bool provider) async {
    final suffix = List.generate(10, (_) => Random.secure().nextInt(10)).join();
    final phone = '+549$suffix';
    final session = AppSession(
      transport: transport(),
      onExpired: () => throw StateError('Sesión vencida'),
    );
    final id = await session.challenge(
      register: true,
      provider: provider,
      email: '$suffix@example.test',
      password: 'fixture-$suffix',
      phone: phone,
    );
    final code = await File('${env['SP_TEST_DELIVERY']}/$phone').readAsString();
    await session.verify(register: true, id: id, code: code);
    return session;
  }

  final client = await register(false), provider = await register(true);
  final category = env['SP_TEST_CATEGORY']!;
  final address = {
    'street': 'Calle de prueba',
    'number': '12',
    'city': 'Tandil',
  };
  final setup = (await provider.api.get('/onboarding/provider')).data;
  check(
    setup['status'] == 'INCOMPLETE' && setup['id'] != null,
    'Alta profesional',
  );
  await client.api.put(
    '/onboarding/client',
    data: {
      'firstName': 'Ana',
      'lastName': 'Prueba',
      'birthDate': '1995-04-10',
      'address': address,
    },
  );
  await provider.api.put(
    '/onboarding/provider',
    data: {
      'firstName': 'José',
      'lastName': 'Prueba',
      'categoryId': category,
      'tasks': ['Reparación'],
      'coverage': {'city': 'Tandil'},
      'modality': 'A domicilio',
      'availability': 'Lunes',
      'experience': 'Cinco años',
      'hourlyRate': 1000,
    },
  );
  final submitted = (await provider.api.post(
    '/onboarding/provider/submit',
  )).data;
  final admin = transport()
    ..options.headers['Authorization'] = 'Bearer ${env['SP_TEST_ADMIN']}';
  await admin.post(
    '/admin/provider-reviews/${submitted['id']}/decision',
    data: {
      'status': 'APPROVED',
      'presentationVersion': submitted['presentationVersion'],
    },
  );
  final request = await ServiceRequestsApi(client.api).submit('Prueba', {
    'categoryId': category,
    'description': 'Prueba móvil',
    'timing': 'URGENT',
    'modality': 'AT_HOME',
    'address': address,
  });
  final activity = ClientActivityApi(client.api);
  check(
    (await activity.page(jobs: false)).items.any((r) => r['id'] == request),
    'Solicitud en historial',
  );
  await activity.publish(
    request,
    (await activity.consent())['version'] as String,
  );
  await provider.api.post('/opportunities/$request/interest');
  final options =
      (await provider.api.get('/opportunities')).data['items'] as List;
  check(
    options.any((r) => r['id'] == request && r['interested'] == true),
    'Interés persistido',
  );
  final interested = await activity.providers(request);
  await activity.choose(request, interested.single['id'] as String);
  for (final api in [client.api, provider.api]) {
    final work = await ClientActivityApi(api).detail(request, job: true);
    check(
      work['provider']['firstName'] == 'José' &&
          work['status'] == 'AWAITING_COORDINATION',
      'Trabajo privado',
    );
  }
  stdout.writeln('recorrido verificado');
}
