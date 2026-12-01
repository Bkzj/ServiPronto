import 'package:flutter/material.dart';

import 'category_tiles.dart';

export 'category_tiles.dart' show SampleCategory;

const _groups = [
  (
    title: 'Instalaciones y reparaciones',
    tone: Color(0xff204871),
    night: Color(0xff203951),
    slugs: ['plomeria', 'electricidad', 'gas', 'aire'],
  ),
  (
    title: 'Limpieza y jardín',
    tone: Color(0xffcce8d5),
    night: Color(0xff26453b),
    slugs: ['limpieza', 'jardineria'],
  ),
  (
    title: 'Tecnología y seguridad',
    tone: Color(0xffdedff5),
    night: Color(0xff383953),
    slugs: ['reparacion', 'camaras'],
  ),
  (
    title: 'Mudanzas y vehículos',
    tone: Color(0xfff9dec0),
    night: Color(0xff503c30),
    slugs: ['mudanzas', 'mecanica'],
  ),
  (
    title: 'Clases y aprendizaje',
    tone: Color(0xffcee6f1),
    night: Color(0xff284452),
    slugs: ['clases'],
  ),
];
final _groupedSlugs = _groups.expand((group) => group.slugs).toSet();

class ExploreTab extends StatefulWidget {
  const ExploreTab({
    super.key,
    required this.query,
    this.categories = sampleCategories,
    required this.onQueryChanged,
    required this.onAskJorge,
    required this.onRequestCategory,
  });

  final String query;
  final List<SampleCategory> categories;
  final ValueChanged<String> onQueryChanged;
  final VoidCallback onAskJorge;
  final ValueChanged<SampleCategory> onRequestCategory;

  @override
  State<ExploreTab> createState() => _ExploreTabState();
}

class _ExploreTabState extends State<ExploreTab> {
  late final _search = TextEditingController(text: widget.query);

  @override
  void didUpdateWidget(ExploreTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_search.text != widget.query) {
      _search.value = TextEditingValue(
        text: widget.query,
        selection: TextSelection.collapsed(offset: widget.query.length),
      );
    }
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final categories = widget.categories
        .where((category) => category.matches(widget.query))
        .toList();
    final theme = Theme.of(context);

    return Semantics(
      label: 'Explorar',
      child: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            children: [
              Semantics(
                header: true,
                child: Text(
                  'Explorar',
                  style: theme.textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _search,
                onChanged: widget.onQueryChanged,
                textInputAction: TextInputAction.search,
                decoration: InputDecoration(
                  hintText: 'Buscá una categoría',
                  prefixIcon: const Icon(Icons.search_rounded),
                  suffixIcon: widget.query.isEmpty
                      ? null
                      : IconButton(
                          tooltip: 'Limpiar búsqueda',
                          icon: const Icon(Icons.close_rounded),
                          onPressed: () {
                            _search.clear();
                            widget.onQueryChanged('');
                          },
                        ),
                ),
              ),
              const SizedBox(height: 24),
              if (categories.isNotEmpty) ...[
                Semantics(
                  header: true,
                  child: Text(
                    widget.query.trim().isEmpty
                        ? 'Todas las categorías'
                        : 'Resultados',
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                if (widget.query.trim().isEmpty)
                  _CategoryGroups(
                    categories: categories,
                    onSelected: widget.onRequestCategory,
                  )
                else
                  CategoryBannerList(
                    categories: categories,
                    onSelected: widget.onRequestCategory,
                  ),
              ] else
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 24),
                  child: Column(
                    children: [
                      Text(
                        'No encontramos una categoría',
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'Contale a Jorge qué necesitás.',
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      FilledButton(
                        onPressed: widget.onAskJorge,
                        child: const Text('Hablar con Jorge'),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CategoryGroups extends StatelessWidget {
  const _CategoryGroups({required this.categories, required this.onSelected});

  final List<SampleCategory> categories;
  final ValueChanged<SampleCategory> onSelected;

  @override
  Widget build(BuildContext context) {
    final sections = [
      for (final group in _groups)
        (
          title: group.title,
          tone: group.tone,
          night: group.night,
          items: categories
              .where((item) => group.slugs.contains(item.slug))
              .toList(),
        ),
      (
        title: 'Otros servicios',
        tone: const Color(0xffdae3e9),
        night: const Color(0xff34424a),
        items: categories
            .where((item) => !_groupedSlugs.contains(item.slug))
            .toList(),
      ),
    ];
    return Column(
      spacing: 12,
      children: [
        for (final section in sections)
          if (section.items.isNotEmpty)
            _GroupBanner(
              title: section.title,
              tone: Theme.of(context).brightness == Brightness.dark
                  ? section.night
                  : section.tone,
              items: section.items,
              onSelected: onSelected,
            ),
      ],
    );
  }
}

class _GroupBanner extends StatelessWidget {
  const _GroupBanner({
    required this.title,
    required this.tone,
    required this.items,
    required this.onSelected,
  });

  final String title;
  final Color tone;
  final List<SampleCategory> items;
  final ValueChanged<SampleCategory> onSelected;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final ink = tone.computeLuminance() < .24
        ? Colors.white
        : const Color(0xff19334a);
    final shape = ContinuousRectangleBorder(
      borderRadius: BorderRadius.circular(40),
    );
    return Material(
      color: tone,
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: ExpansionTile(
        key: PageStorageKey(title),
        tilePadding: const EdgeInsetsDirectional.fromSTEB(0, 0, 14, 0),
        iconColor: ink,
        collapsedIconColor: ink,
        shape: shape,
        collapsedShape: shape,
        title: Row(
          children: [
            SizedBox(
              width: 94,
              height: 94,
              child: Stack(
                alignment: Alignment.bottomCenter,
                children: [
                  PositionedDirectional(
                    start: -14,
                    bottom: -26,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: .28),
                        shape: BoxShape.circle,
                      ),
                      child: const SizedBox.square(dimension: 108),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(5, 5, 3, 4),
                    child: Image.asset(
                      items.first.asset,
                      fit: BoxFit.contain,
                      excludeFromSemantics: true,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: theme.textTheme.titleLarge?.copyWith(
                        fontSize: 20,
                        height: 1.08,
                        letterSpacing: -.4,
                        fontWeight: FontWeight.w900,
                        color: ink,
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      items.length == 1
                          ? '1 categoría'
                          : '${items.length} categorías',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: ink.withValues(alpha: .82),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        childrenPadding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
        children: [
          Material(
            color: theme.colorScheme.surface,
            shape: shape,
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                for (final item in items)
                  ListTile(
                    key: ValueKey(item.id ?? item.slug),
                    leading: Image.asset(
                      item.asset,
                      width: 42,
                      height: 44,
                      excludeFromSemantics: true,
                    ),
                    title: Text(
                      item.name,
                      semanticsLabel: 'Categoría ${item.name}',
                      style: theme.textTheme.titleMedium,
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded, size: 20),
                    onTap: () => onSelected(item),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
