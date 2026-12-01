import 'package:flutter/material.dart';

import 'category_tiles.dart';
import 'home_sponsors.dart';
import 'weekly_professionals.dart';

class HomeTab extends StatelessWidget {
  const HomeTab({
    super.key,
    required this.onExplore,
    this.categories = sampleCategories,
    required this.onOpenNotifications,
  });

  final ValueChanged<String> onExplore;
  final List<SampleCategory> categories;
  final VoidCallback onOpenNotifications;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final titleStyle = theme.textTheme.headlineSmall?.copyWith(
      fontWeight: FontWeight.w900,
      letterSpacing: -0.8,
    );

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 780),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 32),
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Semantics(
                        header: true,
                        child: Text.rich(
                          TextSpan(
                            children: [
                              TextSpan(
                                text: 'Servi',
                                style: TextStyle(color: colors.primary),
                              ),
                              TextSpan(
                                text: 'Pronto',
                                style: TextStyle(color: colors.secondary),
                              ),
                            ],
                          ),
                          style: theme.textTheme.headlineMedium?.copyWith(
                            fontWeight: FontWeight.w900,
                            letterSpacing: -1.6,
                            height: 1.1,
                          ),
                        ),
                      ),
                      const SizedBox(height: 3),
                      Row(
                        children: [
                          Icon(
                            Icons.location_on_rounded,
                            size: 14,
                            color: colors.primary,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              'Tandil',
                              style: theme.textTheme.labelLarge,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                IconButton.filledTonal(
                  onPressed: onOpenNotifications,
                  tooltip: 'Ver avisos',
                  icon: const Icon(Icons.notifications_none_rounded),
                ),
              ],
            ),
            const SizedBox(height: 20),
            TextField(
              textInputAction: TextInputAction.search,
              onSubmitted: onExplore,
              decoration: const InputDecoration(
                hintText: 'Buscá un servicio',
                prefixIcon: Icon(Icons.search_rounded),
              ),
            ),
            const SizedBox(height: 16),
            const HomeSponsors(),
            const SizedBox(height: 18),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Semantics(
                  header: true,
                  child: Text('Categorías', style: titleStyle),
                ),
                TextButton(
                  onPressed: () => onExplore(''),
                  child: const Text('Ver más'),
                ),
              ],
            ),
            const SizedBox(height: 6),
            if (categories.isEmpty)
              const Text('Todavía no hay servicios habilitados en Tandil.'),
            CategoryBannerList(
              categories: categories.take(4),
              onSelected: (category) => onExplore(category.name),
            ),
            const SizedBox(height: 28),
            const WeeklyProfessionals(),
          ],
        ),
      ),
    );
  }
}
