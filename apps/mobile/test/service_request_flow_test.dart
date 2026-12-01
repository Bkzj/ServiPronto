import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/client_shell/client_shell.dart';
import 'package:servipronto/src/features/service_request/request_draft.dart';
import 'package:servipronto/src/features/service_request/service_request_flow.dart';
import 'package:servipronto/src/theme/app_theme.dart';

Widget subject({Future<bool> Function()? sampleAttachmentUploader}) {
  return MaterialApp(
    theme: AppTheme.light,
    home: ServiceRequestFlow(
      categoryName: 'Plomería',
      sampleAttachmentUploader: sampleAttachmentUploader,
    ),
  );
}

Widget accessibleSubject() {
  return MaterialApp(
    theme: AppTheme.dark,
    home: MediaQuery(
      data: const MediaQueryData(
        textScaler: TextScaler.linear(2),
        disableAnimations: true,
      ),
      child: const ServiceRequestFlow(categoryName: 'Plomería'),
    ),
  );
}

void main() {
  setUp(RequestDraftSession.clear);

  test('recupera un borrador solamente durante la sesión actual', () {
    const snapshot = RequestDraftSnapshot(
      description: 'Pierde agua en la cocina.',
      detailOne: '',
      detailTwo: '',
      address: 'Centro, Tandil',
      arrivalInstructions: '',
      recipientName: '',
      recipientContact: '',
      timing: RequestTiming.urgent,
      scheduledWindow: null,
      modality: RequestModality.atHome,
      hasSampleAttachment: false,
      isForFamily: false,
    );

    RequestDraftSession.save('Plomería:category', snapshot);

    expect(
      RequestDraftSession.read('Plomería:category')?.description,
      'Pierde agua en la cocina.',
    );

    RequestDraftSession.remove('Plomería:category');
    expect(RequestDraftSession.read('Plomería:category'), isNull);
  });

  test(
    'una clase online no requiere dirección y una visita a domicilio sí',
    () {
      final onlineClass = RequestDraft.forCategory('Clases particulares')
        ..description = 'Necesito ayuda con funciones.'
        ..timing = RequestTiming.scheduled
        ..scheduledWindow = const ScheduledWindow('Mañana', '18 a 20 h')
        ..modality = RequestModality.online;
      final homeVisit = RequestDraft.forCategory('Plomería')
        ..description = 'Pierde agua debajo de la pileta.'
        ..timing = RequestTiming.urgent
        ..modality = RequestModality.atHome;

      expect(onlineClass.canReview, isTrue);
      expect(homeVisit.canReview, isFalse);

      homeVisit.address = 'Centro, Tandil';
      expect(homeVisit.canReview, isTrue);
    },
  );

  testWidgets('recupera la necesidad al volver al mismo borrador local', (
    tester,
  ) async {
    await tester.pumpWidget(subject());
    await tester.enterText(
      find.bySemanticsLabel('Contanos qué necesitás'),
      'Pierde agua en la cocina.',
    );

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(subject());

    expect(
      tester.widget<TextField>(find.byType(TextField).last).controller?.text,
      'Pierde agua en la cocina.',
    );
  });

  testWidgets('con texto al 200% conserva la acción principal en modo oscuro', (
    tester,
  ) async {
    await tester.pumpWidget(accessibleSubject());

    await tester.ensureVisible(find.text('Continuar'));

    expect(find.text('Contanos qué necesitás'), findsWidgets);
    expect(find.text('Continuar'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'conserva la categoría y deja revisar una solicitud antes de enviarla',
    (tester) async {
      await tester.pumpWidget(subject());

      expect(find.text('Solicitud de Plomería'), findsOneWidget);
      expect(find.bySemanticsLabel('Contanos qué necesitás'), findsWidgets);

      await tester.enterText(
        find.byType(TextField),
        'Pierde agua debajo de la pileta.',
      );
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();

      expect(find.text('¿Cuándo lo necesitás?'), findsOneWidget);
      await tester.tap(find.text('Urgente'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();

      expect(find.text('¿Cómo querés resolverlo?'), findsOneWidget);
      await tester.tap(find.text('A domicilio'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();

      await tester.enterText(
        find.bySemanticsLabel('Zona o dirección aproximada'),
        'Centro, Tandil',
      );
      await tester.drag(
        find.byType(SingleChildScrollView),
        const Offset(0, -240),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Revisar solicitud'));
      await tester.pumpAndSettle();

      expect(find.text('Revisá tu solicitud'), findsOneWidget);
      expect(find.text('Urgente · Lo antes posible'), findsOneWidget);
      expect(find.text('A domicilio · Centro, Tandil'), findsOneWidget);
      expect(
        find.text('Todavía no se envía ni se contrata nada.'),
        findsOneWidget,
      );
      expect(find.text('Enviar solicitud'), findsOneWidget);
    },
  );

  testWidgets(
    'abre una solicitud desde Explorar y permite sumar un receptor familiar',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(theme: AppTheme.light, home: const ClientShell()),
      );

      await tester.tap(find.bySemanticsLabel('Ir a Explorar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Instalaciones y reparaciones'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.bySemanticsLabel('Categoría Plomería'));
      await tester.tap(find.bySemanticsLabel('Categoría Plomería'));
      await tester.pumpAndSettle();

      expect(find.text('Solicitud de Plomería'), findsOneWidget);

      await tester.enterText(
        find.byType(TextField),
        'Pierde agua en la cocina.',
      );
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Urgente'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('A domicilio'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Es para otra persona'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.bySemanticsLabel('Nombre de quien recibe el servicio'),
        'Rosa Pérez',
      );
      await tester.enterText(
        find.bySemanticsLabel('Contacto de quien recibe el servicio'),
        '249 400 0000',
      );
      await tester.enterText(
        find.bySemanticsLabel('Zona o dirección aproximada'),
        'Centro, Tandil',
      );
      await tester.drag(
        find.byType(SingleChildScrollView),
        const Offset(0, -320),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Revisar solicitud'));
      await tester.pumpAndSettle();

      expect(find.text('Recibe el servicio'), findsOneWidget);
      expect(find.text('Rosa Pérez · 249 400 0000'), findsOneWidget);
    },
  );

  testWidgets(
    'enviar solicitud muestra una confirmación sin proveedor ni cobro',
    (tester) async {
      await tester.pumpWidget(subject());

      await tester.enterText(
        find.byType(TextField),
        'Pierde agua debajo de la pileta.',
      );
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Urgente'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('A domicilio'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.bySemanticsLabel('Zona o dirección aproximada'),
        'Centro, Tandil',
      );
      await tester.tap(find.text('Revisar solicitud'));
      await tester.pumpAndSettle();

      await tester.drag(
        find.byType(SingleChildScrollView),
        const Offset(0, -240),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar solicitud'));
      await tester.pumpAndSettle();

      expect(find.text('Solicitud enviada'), findsOneWidget);
      expect(
        find.text('Todavía no confirma visita, proveedor, precio ni cobro.'),
        findsOneWidget,
      );
    },
  );

  testWidgets('una clase online se programa sin pedir dirección', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: const ServiceRequestFlow(categoryName: 'Clases particulares'),
      ),
    );

    await tester.enterText(
      find.bySemanticsLabel('Contanos qué necesitás'),
      'Necesito ayuda con funciones.',
    );
    await tester.drag(
      find.byType(SingleChildScrollView),
      const Offset(0, -260),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();

    expect(find.text('Urgente'), findsNothing);
    await tester.tap(find.text('Programado'));
    await tester.pumpAndSettle();
    expect(find.text('Mañana · 18 a 20 h'), findsOneWidget);
    await tester.tap(find.text('Mañana · 18 a 20 h'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Online'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();

    expect(find.text('Revisá tu solicitud'), findsOneWidget);
    expect(find.textContaining('dirección'), findsNothing);
  });

  testWidgets('muestra ayudas específicas para mudanzas y clases', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: const ServiceRequestFlow(categoryName: 'Mudanzas y fletes'),
      ),
    );
    expect(find.text('Qué necesitás mover'), findsOneWidget);
    expect(find.text('Origen y destino'), findsOneWidget);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: const ServiceRequestFlow(categoryName: 'Clases particulares'),
      ),
    );
    expect(find.text('Materia o tema'), findsOneWidget);
    expect(find.text('Nivel que buscás'), findsOneWidget);
  });

  testWidgets('muestra un proveedor como preferencia, no como aceptación', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: const ServiceRequestFlow(
          categoryName: 'Plomería',
          preferredProviderName: 'Carla Gómez',
        ),
      ),
    );

    expect(find.text('Preferencia solicitada: Carla Gómez'), findsOneWidget);
    expect(find.textContaining('aceptó'), findsNothing);
  });

  testWidgets('acepta reglas y origen tipados para iniciar el borrador', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: ServiceRequestFlow(
          categoryName: 'Plomería',
          categoryRules: const RequestCategoryRules(
            name: 'Plomería',
            allowsUrgent: true,
            modalities: {RequestModality.atHome},
          ),
          origin: const RequestOrigin.provider('Carla Gómez'),
        ),
      ),
    );

    expect(find.text('Preferencia solicitada: Carla Gómez'), findsOneWidget);
  });

  testWidgets('ofrece ayuda de Jorge sin bloquear la solicitud manual', (
    tester,
  ) async {
    await tester.pumpWidget(subject());

    expect(find.text('Hablar con Jorge'), findsOneWidget);
    expect(find.text('Volver a Explorar'), findsOneWidget);
  });

  testWidgets('permite agregar y quitar una imagen de muestra', (tester) async {
    await tester.pumpWidget(subject());

    await tester.tap(find.text('Agregar imagen de muestra'));
    await tester.pumpAndSettle();
    expect(find.text('Imagen de muestra 1'), findsOneWidget);

    await tester.tap(find.text('Quitar imagen'));
    await tester.pumpAndSettle();
    expect(find.text('Imagen de muestra 1'), findsNothing);
  });

  testWidgets('identifica un adjunto fallido y permite reintentarlo', (
    tester,
  ) async {
    var attempts = 0;
    await tester.pumpWidget(
      subject(sampleAttachmentUploader: () async => ++attempts > 1),
    );

    await tester.tap(find.text('Agregar imagen de muestra'));
    await tester.pumpAndSettle();

    expect(find.text('No se pudo cargar la imagen.'), findsOneWidget);
    expect(find.text('Reintentar'), findsOneWidget);

    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();

    expect(find.text('Imagen de muestra 1'), findsOneWidget);
    expect(find.text('No se pudo cargar la imagen.'), findsNothing);
  });

  testWidgets(
    'la revisión permite editar la necesidad sin borrar el borrador',
    (tester) async {
      await tester.pumpWidget(subject());
      await tester.enterText(
        find.bySemanticsLabel('Contanos qué necesitás'),
        'Pierde agua debajo de la pileta.',
      );
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Urgente'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('A domicilio'));
      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.bySemanticsLabel('Zona o dirección aproximada'),
        'Centro, Tandil',
      );
      await tester.tap(find.text('Revisar solicitud'));
      await tester.pumpAndSettle();

      await tester.tap(find.bySemanticsLabel('Editar necesidad'));
      await tester.pumpAndSettle();

      expect(find.text('Contanos qué necesitás'), findsWidgets);
      expect(find.byType(TextField), findsOneWidget);
    },
  );

  testWidgets('la revisión permite editar el momento elegido', (tester) async {
    await tester.pumpWidget(subject());
    await tester.enterText(
      find.bySemanticsLabel('Contanos qué necesitás'),
      'Pierde agua debajo de la pileta.',
    );
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Urgente'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('A domicilio'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.bySemanticsLabel('Zona o dirección aproximada'),
      'Centro, Tandil',
    );
    await tester.tap(find.text('Revisar solicitud'));
    await tester.pumpAndSettle();

    await tester.tap(find.bySemanticsLabel('Editar momento'));
    await tester.pumpAndSettle();
    expect(find.text('¿Cuándo lo necesitás?'), findsOneWidget);
  });

  testWidgets('conserva indicaciones de llegada en la revisión', (
    tester,
  ) async {
    await tester.pumpWidget(subject());
    await tester.enterText(
      find.bySemanticsLabel('Contanos qué necesitás'),
      'Pierde agua debajo de la pileta.',
    );
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Urgente'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('A domicilio'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.bySemanticsLabel('Zona o dirección aproximada'),
      'Centro, Tandil',
    );
    await tester.enterText(
      find.bySemanticsLabel('Indicaciones para llegar'),
      'Timbre blanco al fondo.',
    );
    await tester.drag(
      find.byType(SingleChildScrollView),
      const Offset(0, -240),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Revisar solicitud'));
    await tester.pumpAndSettle();

    expect(find.text('Indicaciones'), findsOneWidget);
    expect(find.text('Timbre blanco al fondo.'), findsOneWidget);
  });

  testWidgets('descartar el borrador requiere una decisión explícita', (
    tester,
  ) async {
    await tester.pumpWidget(subject());

    await tester.tap(find.byTooltip('Descartar borrador'));
    await tester.pumpAndSettle();
    expect(find.text('Descartar borrador'), findsOneWidget);

    await tester.tap(find.text('Descartar borrador'));
    await tester.pumpAndSettle();
    expect(find.text('Borrador descartado'), findsOneWidget);
  });
}
