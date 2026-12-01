import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/jorge/jorge_chat_tab.dart';

Widget chatSubject({bool responseAvailable = true, bool attachmentAvailable = true}) => MaterialApp(
  home: Scaffold(body: JorgeChatTab(responseAvailable: responseAvailable, attachmentAvailable: attachmentAvailable)),
);

void main() {
  testWidgets('Jorge se mueve desde la bienvenida hasta su respuesta al enviar', (tester) async {
    await tester.pumpWidget(chatSubject());
    await tester.pumpAndSettle();
    final portrait = find.bySemanticsLabel('Jorge, asistente de ServiPronto');
    final start = tester.getRect(portrait);
    await tester.enterText(find.byType(TextField), 'Necesito un plomero');
    expect(tester.getRect(portrait), start);
    await tester.tap(find.byTooltip('Enviar mensaje a Jorge'));
    await tester.pump();
    await tester.pump(); // El destino se mide después de distribuir los globos.
    await tester.pump(const Duration(milliseconds: 240));
    final middle = tester.getRect(portrait);
    await tester.pumpAndSettle();
    final end = tester.getRect(portrait);
    expect(middle.width, inExclusiveRange(end.width, start.width));
    expect(middle.left, inExclusiveRange(end.left, start.left));
    expect(end.width, 48);
    await tester.enterText(find.byType(TextField), 'Sigue perdiendo');
    await tester.tap(find.byTooltip('Enviar mensaje a Jorge'));
    await tester.pumpAndSettle();
    expect(find.byWidgetPredicate((w) => w is Image && w.image == const AssetImage('assets/brand/jorge.png')), findsOneWidget);
    expect(tester.getTopLeft(portrait).dy, greaterThan(tester.getBottomLeft(find.textContaining('Entiendo. Contame').last).dy));
    expect(find.text('Necesito un plomero'), findsOneWidget);
  });

  testWidgets(
    'convierte un mensaje del cliente en una orientación breve local',
    (tester) async {
      await tester.pumpWidget(chatSubject());

      await tester.enterText(
        find.bySemanticsLabel('Contale a Jorge qué pasó'),
        'Se me cortó la luz',
      );
      await tester.tap(find.byTooltip('Enviar mensaje a Jorge'));
      await tester.pumpAndSettle();

      expect(find.text('Se me cortó la luz'), findsOneWidget);
      expect(
        find.text('Entiendo. Contame si es en toda la casa o solo en un ambiente.'),
        findsOneWidget,
      );
    },
  );

  testWidgets('permite sumar un adjunto visual de muestra', (tester) async {
    await tester.pumpWidget(chatSubject());

    await tester.tap(find.byTooltip('Adjuntar foto de muestra'));
    await tester.pumpAndSettle();

    expect(find.bySemanticsLabel('Foto de muestra adjunta'), findsOneWidget);
    expect(find.text('Foto de muestra'), findsOneWidget);

    await tester.tap(find.text('Quitar foto'));
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Foto de muestra adjunta'), findsNothing);
  });

  testWidgets('explica un adjunto no disponible sin borrar el texto', (tester) async {
    await tester.pumpWidget(chatSubject(attachmentAvailable: false));
    await tester.enterText(
      find.bySemanticsLabel('Contale a Jorge qué pasó'),
      'Hay una mancha en la pared',
    );
    await tester.tap(find.byTooltip('Adjuntar foto de muestra'));
    await tester.pumpAndSettle();

    expect(find.textContaining('No pude preparar esa foto'), findsOneWidget);
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      'Hay una mancha en la pared',
    );
  });

  testWidgets('explica con honestidad cuando no puede responder', (tester) async {
    await tester.pumpWidget(chatSubject(responseAvailable: false));

    await tester.enterText(
      find.bySemanticsLabel('Contale a Jorge qué pasó'),
      'Tengo una pérdida de agua',
    );
    await tester.tap(find.byTooltip('Enviar mensaje a Jorge'));
    await tester.pumpAndSettle();

    expect(
      find.textContaining('Ahora no puedo responder desde acá.'),
      findsOneWidget,
    );
    expect(find.textContaining('No envié ninguna solicitud.'), findsOneWidget);
    expect(find.text('Reintentar'), findsOneWidget);
  });

  testWidgets('prioriza una salida segura ante posible riesgo físico', (tester) async {
    await tester.pumpWidget(chatSubject());

    await tester.enterText(
      find.bySemanticsLabel('Contale a Jorge qué pasó'),
      'Siento olor a gas y me mareo',
    );
    await tester.tap(find.byTooltip('Enviar mensaje a Jorge'));
    await tester.pumpAndSettle();

    expect(find.textContaining('alejate del lugar'), findsOneWidget);
    expect(find.textContaining('emergencias'), findsOneWidget);
    expect(find.textContaining('diagnóstico'), findsOneWidget);
  });

  testWidgets(
    'ofrece una recomendación orientativa y permite explorar sin crear solicitud',
    (tester) async {
      var openedExplore = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: JorgeChatTab(
              onExploreCategories: () => openedExplore = true,
            ),
          ),
        ),
      );

      await tester.enterText(
        find.bySemanticsLabel('Contale a Jorge qué pasó'),
        'Se me cortó la luz',
      );
      await tester.tap(find.byTooltip('Enviar mensaje a Jorge'));
      await tester.pumpAndSettle();

      expect(find.text('Podría ser electricidad'), findsOneWidget);
      expect(find.text('Explorar plomería'), findsOneWidget);
      expect(
        find.text('Es una orientación. No confirma disponibilidad ni crea una solicitud.'),
        findsWidgets,
      );

      await tester.tap(find.text('Ver electricidad'));

      expect(openedExplore, isTrue);
    },
  );
}
