import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../../api/client_activity_api.dart';
import 'live_client_activity.dart';

import 'schedule_preview.dart';
import 'activity_models.dart';

/// Actividad local de demostración. No representa contrataciones ni cambios
/// reales: prepara la jerarquía visual hasta conectar el módulo de trabajos.
class ClientActivityTab extends StatelessWidget {
  const ClientActivityTab({
    super.key,
    required this.onExplore,
    this.api,
    this.contentState = ActivityContentState.content,
  });

  final VoidCallback onExplore;
  final Dio? api;
  final ActivityContentState contentState;

  @override
  Widget build(BuildContext context) {
    if (api != null) {
      return LiveClientActivity(
        key: ObjectKey(api),
        api: ClientActivityApi(api!),
        onExplore: onExplore,
      );
    }
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    if (contentState != ActivityContentState.content) {
      final message = switch (contentState) {
        ActivityContentState.empty => 'Todavía no tenés actividad',
        ActivityContentState.loading => 'Cargando actividad…',
        ActivityContentState.stale =>
          'Mostrando la última actividad disponible.',
        ActivityContentState.error => 'No pudimos actualizar tu actividad.',
        ActivityContentState.unscheduled => 'Horario a confirmar',
        ActivityContentState.content => '',
      };
      return SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Semantics(
                  liveRegion: true,
                  child: Text(
                    message,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: onExplore,
                  child: Text(
                    contentState == ActivityContentState.error
                        ? 'Reintentar'
                        : 'Explorar servicios',
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }
    return Semantics(
      label: 'Actividad',
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
        children: [
          Semantics(
            header: true,
            child: Text(
              'Actividad',
              style: theme.textTheme.headlineMedium?.copyWith(
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 20),
          Semantics(
            header: true,
            child: Text(
              'Próximos',
              style: theme.textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 12),
          const SchedulePreview(work: scheduledWorkSample),
          const SizedBox(height: 28),
          Semantics(
            header: true,
            child: Text(
              'Pendientes',
              style: theme.textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Material(
            color: colors.primaryContainer,
            shape: ContinuousRectangleBorder(
              borderRadius: BorderRadius.circular(34),
            ),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Semantics(
                label: 'Muestra: coordiná tu visita. Solicitud pendiente.',
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Muestra: coordiná tu visita',
                      style: theme.textTheme.titleMedium?.copyWith(
                        color: colors.onPrimaryContainer,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Cuando envíes una solicitud, su próximo paso aparece acá.',
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: colors.onPrimaryContainer,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 28),
          Semantics(
            header: true,
            child: Text(
              'Historial',
              style: theme.textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            'Todavía no terminaste servicios',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 6),
          const Text('Tus servicios finalizados van a quedar guardados acá.'),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: onExplore,
            icon: const Icon(Icons.search_rounded),
            label: const Text('Explorar servicios'),
          ),
        ],
      ),
    );
  }
}
