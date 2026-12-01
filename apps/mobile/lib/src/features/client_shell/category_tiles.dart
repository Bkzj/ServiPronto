import 'package:flutter/material.dart';

class SampleCategory {
  const SampleCategory(
    this.name,
    this.slug,
    this.tint,
    this.searchTerms, {
    this.id,
  });

  final String? id;

  final String name;
  final String slug;
  final Color tint;
  final String searchTerms;

  String get asset =>
      slug.isEmpty ? 'assets/brand/jorge.png' : 'assets/categories/$slug.png';

  bool matches(String query) {
    final terms = _normalize('$name $searchTerms');
    return _normalize(query).split(RegExp(r'\s+')).every(terms.contains);
  }

  static String _normalize(String text) => text
      .toLowerCase()
      .trim()
      .replaceAll('á', 'a')
      .replaceAll('é', 'e')
      .replaceAll('í', 'i')
      .replaceAll('ó', 'o')
      .replaceAll('ú', 'u');
}

const sampleCategories = [
  SampleCategory(
    'Plomería',
    'plomeria',
    Color(0xffdff1fb),
    'plomero caño canilla',
  ),
  SampleCategory(
    'Electricidad',
    'electricidad',
    Color(0xffffe9c2),
    'electricista luz enchufe',
  ),
  SampleCategory(
    'Gas y calefacción',
    'gas',
    Color(0xffffe3d6),
    'gasista calefactor estufa',
  ),
  SampleCategory('Limpieza', 'limpieza', Color(0xffd9f0ed), 'limpiar hogar'),
  SampleCategory(
    'Jardinería',
    'jardineria',
    Color(0xffe0efd5),
    'jardinero pasto poda',
  ),
  SampleCategory(
    'Mudanzas y fletes',
    'mudanzas',
    Color(0xffffe6c8),
    'mudancero traslado',
  ),
  SampleCategory(
    'Clases particulares',
    'clases',
    Color(0xffe8e4fa),
    'profesor maestra apoyo escolar',
  ),
  SampleCategory(
    'Reparación técnica',
    'reparacion',
    Color(0xffdfe9f0),
    'tecnico equipos computadora',
  ),
  SampleCategory(
    'Aire acondicionado',
    'aire',
    Color(0xffd8f2f5),
    'instalacion split refrigeracion',
  ),
  SampleCategory(
    'Cámaras y seguridad',
    'camaras',
    Color(0xffe5e8fa),
    'instalador vigilancia',
  ),
  SampleCategory(
    'Mecánica a domicilio',
    'mecanica',
    Color(0xfff8dfcd),
    'mecanico auto automotor',
  ),
];

/// An illustrated service banner. The label can wrap when text is enlarged.
class ServiceCategoryBanner extends StatefulWidget {
  const ServiceCategoryBanner({
    super.key,
    required this.category,
    required this.onTap,
  });

  final SampleCategory category;
  final VoidCallback onTap;

  @override
  State<ServiceCategoryBanner> createState() => _ServiceCategoryBannerState();
}

class _ServiceCategoryBannerState extends State<ServiceCategoryBanner> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dark = theme.brightness == Brightness.dark;
    final category = widget.category;
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final ink = dark ? theme.colorScheme.onSurface : const Color(0xff16334a);
    final wash = dark
        ? Color.alphaBlend(
            category.tint.withValues(alpha: .12),
            theme.colorScheme.surface,
          )
        : category.tint;
    final shape = ContinuousRectangleBorder(
      borderRadius: BorderRadius.circular(38),
    );
    return Semantics(
      label: 'Categoría ${category.name}',
      button: true,
      onTap: widget.onTap,
      excludeSemantics: true,
      child: Material(
        clipBehavior: Clip.antiAlias,
        color: wash,
        shape: shape,
        child: InkWell(
          customBorder: shape,
          onTap: widget.onTap,
          onHighlightChanged: (value) => setState(() => _pressed = value),
          child: Stack(
            alignment: Alignment.center,
            children: [
              PositionedDirectional(
                end: 10,
                child: IgnorePointer(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white.withValues(alpha: dark ? .08 : .58),
                    ),
                    child: const SizedBox.square(dimension: 114),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 5, 14, 5),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        category.name,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: ink,
                          height: 1.1,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    AnimatedSlide(
                      duration: reduceMotion
                          ? Duration.zero
                          : const Duration(milliseconds: 150),
                      offset: _pressed && !reduceMotion
                          ? const Offset(-.045, 0)
                          : Offset.zero,
                      curve: Curves.easeOut,
                      child: Image.asset(
                        category.asset,
                        width: 88,
                        height: 74,
                        fit: BoxFit.contain,
                        excludeFromSemantics: true,
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 20, color: ink),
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

class CategoryBannerList extends StatelessWidget {
  const CategoryBannerList({
    super.key,
    required this.categories,
    required this.onSelected,
  });

  final Iterable<SampleCategory> categories;
  final ValueChanged<SampleCategory> onSelected;

  @override
  Widget build(BuildContext context) {
    return Column(
      spacing: 8,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final category in categories)
          ServiceCategoryBanner(
            key: ValueKey(category.id ?? category.slug),
            category: category,
            onTap: () => onSelected(category),
          ),
      ],
    );
  }
}
