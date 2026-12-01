import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/activity/client_activity_tab.dart';
import 'package:servipronto/src/features/activity/activity_models.dart';

void main() {
  testWidgets(
    'muestra un pendiente de ejemplo, historial vacío y permite explorar servicios',
    (tester) async {
      var explored = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ClientActivityTab(onExplore: () => explored = true),
          ),
        ),
      );

      expect(find.text('Actividad'), findsOneWidget);
      expect(find.text('Pendientes'), findsOneWidget);
      expect(find.text('Muestra: coordiná tu visita'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Todavía no terminaste servicios'), 200);
      expect(find.text('Historial'), findsOneWidget);
      expect(find.text('Todavía no terminaste servicios'), findsOneWidget);

      await tester.scrollUntilVisible(find.text('Explorar servicios'), 200);
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Explorar servicios'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Explorar servicios'));

      expect(explored, isTrue);
    },
  );

  testWidgets(
    'abre una agenda y detalle de muestra sin presentar acciones reales',
    (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(body: ClientActivityTab(onExplore: _doNothing)),
        ),
      );

      expect(find.text('Agenda de muestra'), findsOneWidget);
      expect(find.text('Martes · 16:30'), findsOneWidget);
      expect(find.text('Visita programada'), findsOneWidget);

      await tester.tap(find.text('Ver detalle'));
      await tester.pumpAndSettle();

      expect(find.text('Detalle de muestra'), findsOneWidget);
      expect(find.text('No es una contratación real'), findsOneWidget);
    },
  );

  testWidgets('el detalle identifica contraparte y una reprogramación pendiente', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: ClientActivityTab(onExplore: _doNothing)),
      ),
    );

    await tester.tap(find.text('Ver detalle'));
    await tester.pumpAndSettle();

    expect(find.text('Proveedor: Mateo Ruiz'), findsOneWidget);
    expect(find.text('Reprogramación propuesta'), findsOneWidget);
    expect(find.text('Esperando acuerdo'), findsOneWidget);
    expect(find.text('Ver alternativas'), findsOneWidget);

    await tester.tap(find.text('Ver alternativas'));
    await tester.pumpAndSettle();
    expect(find.text('Demostración: la visita no se modificó.'), findsOneWidget);
  });

  testWidgets('explica estados locales sin ocultar una salida útil', (tester) async {
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: ClientActivityTab(
      onExplore: _doNothing,
      contentState: ActivityContentState.error,
    ))));
    expect(find.text('No pudimos actualizar tu actividad.'), findsOneWidget);
    expect(find.text('Reintentar'), findsOneWidget);
  });

  testWidgets('muestra todos los estados locales requeridos', (tester) async {
    for (final state in [
      ActivityContentState.empty,
      ActivityContentState.loading,
      ActivityContentState.stale,
      ActivityContentState.unscheduled,
    ]) {
      await tester.pumpWidget(MaterialApp(home: Scaffold(body: ClientActivityTab(onExplore: _doNothing, contentState: state))));
      expect(find.byType(FilledButton), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });
}

void _doNothing() {}
