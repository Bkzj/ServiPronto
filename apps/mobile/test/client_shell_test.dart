import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/app.dart';
import 'package:servipronto/src/features/client_shell/client_shell.dart';
import 'package:servipronto/src/features/client_shell/home_sponsors.dart';
import 'package:servipronto/src/features/client_shell/category_tiles.dart';
import 'package:servipronto/src/features/client_shell/weekly_professionals.dart';
import 'package:servipronto/src/theme/app_theme.dart';

Widget subject() => const MaterialApp(home: ClientShell());

void main() {
  testWidgets('Inicio limita el catálogo y el banner cambia solo', (
    tester,
  ) async {
    await tester.pumpWidget(subject());
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(find.byType(ServiceCategoryBanner), findsNWidgets(4));
    expect(find.bySemanticsLabel('Materiales Tandil'), findsOneWidget);
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Aqua Sanitarios'), findsOneWidget);
    await tester.tap(find.text('Ver más'));
    await tester.pumpAndSettle();
    expect(find.text('Todas las categorías'), findsOneWidget);
  });

  testWidgets('opens in Inicio and exposes the five client destinations', (
    tester,
  ) async {
    await tester.pumpWidget(subject());

    expect(find.text('Inicio'), findsWidgets);
    for (final destination in ClientDestination.values) {
      expect(
        find.bySemanticsLabel(destination.navigationLabel),
        findsOneWidget,
      );
    }

    final inicio = tester.getSemantics(
      find.bySemanticsLabel(ClientDestination.inicio.navigationLabel),
    );
    expect(inicio.flagsCollection.isSelected.toBoolOrNull(), isTrue);
  });

  testWidgets('changes the selected destination from the lower navigation', (
    tester,
  ) async {
    await tester.pumpWidget(subject());

    for (final destination in ClientDestination.values.skip(1)) {
      final target = find.bySemanticsLabel(destination.navigationLabel);
      await tester.tap(target);
      await tester.pumpAndSettle();

      expect(find.text(destination.title), findsWidgets);
      final semantics = tester.getSemantics(target);
      expect(semantics.flagsCollection.isSelected.toBoolOrNull(), isTrue);
    }
  });

  testWidgets('keeps Jorge as the centered accessible action', (tester) async {
    await tester.pumpWidget(subject());

    final jorge = find.bySemanticsLabel('Hablar con Jorge');
    expect(jorge, findsOneWidget);
    expect(tester.getSize(jorge).width, greaterThanOrEqualTo(48));
    expect(tester.getSize(jorge).height, greaterThanOrEqualTo(48));

    await tester.tap(jorge);
    await tester.pumpAndSettle();

    expect(find.text('Jorge'), findsWidgets);
  });

  testWidgets(
    'Inicio shows the local sponsors, illustrated categories and four sample professionals',
    (tester) async {
      await tester.pumpWidget(subject());

      expect(find.byType(TextField), findsOneWidget);
      expect(find.bySemanticsLabel('Materiales Tandil'), findsOneWidget);
      await tester.tap(find.byTooltip('Ver publicidad de Aqua Sanitarios'));
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Aqua Sanitarios'), findsOneWidget);
      expect(find.text('Categorías'), findsOneWidget);
      expect(find.text('Plomería'), findsWidgets);
      await tester.scrollUntilVisible(
        find.text('Diego Méndez'),
        180,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Más contratados esta semana'), findsOneWidget);
      expect(find.text('Contrataciones · datos de muestra'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(WeeklyProfessionals),
          matching: find.byType(CircleAvatar),
        ),
        findsNWidgets(4),
      );
    },
  );

  testWidgets(
    'Explorar filters sample categories and offers Jorge when empty',
    (tester) async {
      await tester.pumpWidget(subject());

      await tester.tap(find.bySemanticsLabel('Ir a Explorar'));
      await tester.pumpAndSettle();

      expect(find.text('Todas las categorías'), findsOneWidget);
      expect(find.text('Electricidad').hitTestable(), findsNothing);
      await tester.tap(find.text('Instalaciones y reparaciones'));
      await tester.pumpAndSettle();
      expect(find.text('Electricidad').hitTestable(), findsOneWidget);

      await tester.enterText(find.byType(TextField), 'cerrajería');
      await tester.pumpAndSettle();

      expect(find.text('No encontramos una categoría'), findsOneWidget);
      expect(find.text('Hablar con Jorge'), findsOneWidget);
    },
  );

  testWidgets(
    'sponsor paging remains usable with large text on a narrow phone',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 590));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(
        const MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(textScaler: TextScaler.linear(3)),
            child: Scaffold(
              body: Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: HomeSponsors(),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.byTooltip('Ver publicidad de Aqua Sanitarios'));
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Aqua Sanitarios'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('Jorge offers concise manual ways to continue', (tester) async {
    await tester.pumpWidget(subject());

    await tester.tap(find.bySemanticsLabel('Hablar con Jorge'));
    await tester.pumpAndSettle();

    expect(find.text('Hola, soy Jorge'), findsOneWidget);
    expect(find.text('Explorar categorías'), findsOneWidget);
    expect(find.text('Buscar un servicio'), findsOneWidget);

    await tester.ensureVisible(find.text('Explorar categorías'));
    await tester.tap(find.text('Explorar categorías'));
    await tester.pumpAndSettle();
    expect(find.text('Todas las categorías'), findsOneWidget);
  });

  testWidgets(
    'Actividad shows a sample pending state and useful explore action',
    (tester) async {
      await tester.pumpWidget(subject());

      await tester.tap(find.bySemanticsLabel('Ir a Actividad'));
      await tester.pumpAndSettle();

      expect(find.text('Muestra: coordiná tu visita'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Todavía no terminaste servicios'),
        200,
      );
      expect(find.text('Todavía no terminaste servicios'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Explorar servicios'), 200);
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Explorar servicios'));
      await tester.pumpAndSettle();
      expect(find.text('Explorar servicios'), findsOneWidget);

      await tester.tap(find.text('Explorar servicios'));
      await tester.pumpAndSettle();
      expect(find.text('Todas las categorías'), findsOneWidget);
    },
  );

  testWidgets('Perfil shows gradual progress and its next step', (
    tester,
  ) async {
    await tester.pumpWidget(subject());

    await tester.tap(find.bySemanticsLabel('Ir a Perfil'));
    await tester.pumpAndSettle();

    expect(find.text('Tu perfil'), findsOneWidget);
    expect(find.text('Empezá con tus datos básicos'), findsOneWidget);
    expect(find.text('Ver lo que falta'), findsOneWidget);

    await tester.tap(find.text('Ver lo que falta'));
    await tester.pumpAndSettle();
    expect(find.text('Próximo: confirmá tu teléfono'), findsOneWidget);
  });

  test('uses a lighter semantic primary color in dark mode', () {
    expect(
      AppTheme.dark.colorScheme.primary.computeLuminance(),
      greaterThan(AppTheme.light.colorScheme.primary.computeLuminance()),
    );
  });

  testWidgets('keeps manual text actions at a 48 dp tap target', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: Scaffold(
          body: TextButton(
            onPressed: () {},
            child: const Text('Acción manual'),
          ),
        ),
      ),
    );

    final target = find.byType(TextButton);
    expect(tester.getSize(target).width, greaterThanOrEqualTo(48));
    expect(tester.getSize(target).height, greaterThanOrEqualTo(48));
  });

  testWidgets('renders the access screen with the system dark theme', (
    tester,
  ) async {
    tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
    addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);

    await tester.pumpWidget(const ServiProntoApp());

    final context = tester.element(find.text('Elegí cómo querés ingresar'));
    expect(Theme.of(context).brightness, Brightness.dark);
    expect(
      Theme.of(context).scaffoldBackgroundColor,
      AppTheme.dark.scaffoldBackgroundColor,
    );
  });
}
