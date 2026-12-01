import 'package:flutter/material.dart';
import 'work_detail_sheet.dart';
import 'activity_models.dart';

/// Agenda local de demostración. Su contenido no representa una reserva,
/// disponibilidad ni una modificación real de un servicio.
class SchedulePreview extends StatelessWidget {
  const SchedulePreview({super.key, required this.work});

  final ActivityWorkSample work;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    return Semantics(
      button: true,
      label: 'Agenda de muestra. ${work.dayTime}. ${work.state.label}.',
      child: Material(
        color: colors.secondaryContainer,
        shape: ContinuousRectangleBorder(
          borderRadius: BorderRadius.circular(34),
        ),
        child: InkWell(
          onTap: () => _openDetail(context),
          customBorder: ContinuousRectangleBorder(
            borderRadius: BorderRadius.circular(34),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 112),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Agenda de muestra',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: colors.onSecondaryContainer,
                          ),
                        ),
                        Text(
                          work.service,
                          style: theme.textTheme.labelLarge?.copyWith(
                            color: colors.onSecondaryContainer,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          work.dayTime,
                          style: theme.textTheme.titleMedium?.copyWith(
                            color: colors.onSecondaryContainer,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          work.state.label,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: colors.onSecondaryContainer,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Ver detalle',
                          style: theme.textTheme.labelLarge?.copyWith(
                            color: colors.onSecondaryContainer,
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  if (work.service == 'Plomería')
                    Image.asset(
                      'assets/categories/plomeria.png',
                      width: 80,
                      height: 80,
                      excludeFromSemantics: true,
                    )
                  else
                    Icon(
                      Icons.event_available_rounded,
                      color: colors.onSecondaryContainer,
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _openDetail(BuildContext context) {
    showWorkDetail(context, viewer: ActivityViewer.client);
  }
}
