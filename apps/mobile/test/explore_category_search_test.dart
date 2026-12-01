import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/client_shell/category_tiles.dart';
import 'package:servipronto/src/features/client_shell/explore_tab.dart';

void main() {
  testWidgets('cada oficio ocupa un banner horizontal de ancho completo', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: CategoryBannerList(
              categories: sampleCategories.take(2),
              onSelected: (_) {},
            ),
          ),
        ),
      ),
    );
    final banners = find.byType(ServiceCategoryBanner);
    final first = tester.getRect(banners.first);
    final second = tester.getRect(banners.last);
    expect(first.width, 350);
    expect(first.width, greaterThan(first.height * 2));
    expect(second.left, first.left);
    expect(second.top, greaterThan(first.bottom));
  });

  testWidgets(
    'Explorar muestra la consulta que llega desde Inicio y permite cambiar de rubro',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(320, 640);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);

      var query = 'plomeria';
      SampleCategory? selected;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MediaQuery(
              data: const MediaQueryData(textScaler: TextScaler.linear(1.8)),
              child: StatefulBuilder(
                builder: (context, setState) => ExploreTab(
                  query: query,
                  onQueryChanged: (value) => setState(() => query = value),
                  onRequestCategory: (category) => selected = category,
                  onAskJorge: () {},
                ),
              ),
            ),
          ),
        ),
      );
      expect(
        tester.widget<TextField>(find.byType(TextField)).controller!.text,
        'plomeria',
      );
      expect(find.text('Plomería'), findsOneWidget);
      expect(find.text('Electricidad'), findsNothing);

      await tester.tap(find.byTooltip('Limpiar búsqueda'));
      await tester.pumpAndSettle();
      expect(find.text('Todas las categorías'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'gasista');
      await tester.pumpAndSettle();
      await tester.tap(find.bySemanticsLabel('Categoría Gas y calefacción'));
      expect(selected?.name, 'Gas y calefacción');
      expect(tester.takeException(), isNull);
    },
  );
}
