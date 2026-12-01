import 'package:flutter/material.dart';

// Visual fixtures for the closed beta until bookings are available.
const _sampleWeek = [
  (name: 'Lucía Fernández', initials: 'LF', service: 'Limpieza', bookings: 12),
  (name: 'Martín Suárez', initials: 'MS', service: 'Plomería', bookings: 10),
  (
    name: 'Carolina Paz',
    initials: 'CP',
    service: 'Clases particulares',
    bookings: 8,
  ),
  (name: 'Diego Méndez', initials: 'DM', service: 'Electricidad', bookings: 7),
];

class WeeklyProfessionals extends StatelessWidget {
  const WeeklyProfessionals({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Más contratados esta semana',
            style: theme.textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.w900,
              letterSpacing: -0.8,
              height: 1.12,
            ),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          'Contrataciones · datos de muestra',
          style: theme.textTheme.bodySmall?.copyWith(
            color: colors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 12),
        Material(
          color: theme.cardTheme.color ?? colors.surfaceContainerLow,
          shape: ContinuousRectangleBorder(
            borderRadius: BorderRadius.circular(32),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Column(
              children: [
                for (final professional in _sampleWeek.take(4))
                  Semantics(
                    container: true,
                    label:
                        '${professional.name}, ${professional.service}, ${professional.bookings} contrataciones de muestra',
                    child: ExcludeSemantics(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        child: Row(
                          children: [
                            CircleAvatar(
                              backgroundColor: colors.primaryContainer,
                              foregroundColor: colors.onPrimaryContainer,
                              child: Text(
                                professional.initials,
                                style: theme.textTheme.labelLarge?.copyWith(
                                  fontWeight: FontWeight.w800,
                                  color: colors.onPrimaryContainer,
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    professional.name,
                                    style: theme.textTheme.titleMedium
                                        ?.copyWith(fontWeight: FontWeight.w800),
                                  ),
                                  Text(
                                    professional.service,
                                    style: theme.textTheme.bodyMedium?.copyWith(
                                      color: colors.onSurfaceVariant,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '${professional.bookings}',
                              style: theme.textTheme.titleLarge?.copyWith(
                                color: colors.primary,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
