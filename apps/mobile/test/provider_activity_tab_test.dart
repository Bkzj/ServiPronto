import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/activity/provider_activity_tab.dart';
import 'package:servipronto/src/theme/app_theme.dart';

void main() {
  testWidgets('muestra agenda diaria y decisiones pendientes del proveedor', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: ProviderActivityTab())));

    expect(find.text('Tu agenda'), findsOneWidget);
    expect(find.text('Hoy · Martes'), findsOneWidget);
    expect(find.text('Esperando respuesta'), findsOneWidget);
    expect(find.text('16:30 · Visita programada'), findsOneWidget);

    await tester.tap(find.text('16:30 · Visita programada'));
    await tester.pumpAndSettle();
    expect(find.text('Cliente: Sofía López'), findsOneWidget);
    expect(find.text('Detalle de muestra'), findsOneWidget);
  });

  testWidgets('muestra un día libre y permite volver a hoy', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: ProviderActivityTab())));

    await tester.tap(find.text('Mañana'));
    await tester.pumpAndSettle();

    expect(find.text('Miércoles · Sin compromisos'), findsOneWidget);
    expect(find.text('Volver a hoy'), findsOneWidget);
  });

  testWidgets('con texto al 200 por ciento conserva agenda y acción', (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.dark,
      home: MediaQuery(
        data: MediaQueryData(textScaler: TextScaler.linear(2), disableAnimations: true),
        child: Scaffold(body: ProviderActivityTab()),
      ),
    ));
    await tester.ensureVisible(find.text('Mañana'));
    expect(find.text('Tu agenda'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
