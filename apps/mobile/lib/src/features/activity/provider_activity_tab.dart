import 'package:flutter/material.dart';
import '../provider/provider_theme.dart';
import 'work_detail_sheet.dart';
import 'activity_models.dart';

/// Agenda local de demostración. No representa disponibilidad ni trabajos reales.
class ProviderActivityTab extends StatefulWidget {
  const ProviderActivityTab({super.key});

  @override
  State<ProviderActivityTab> createState() => _ProviderActivityTabState();
}

class _ProviderActivityTabState extends State<ProviderActivityTab> {
  var _tomorrow = false;

  @override
  Widget build(BuildContext context) => ProviderTheme(builder: _buildAgenda);

  Widget _buildAgenda(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return SafeArea(
      child: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Material(
                color: colors.primaryContainer,
                shape: ContinuousRectangleBorder(
                  borderRadius: BorderRadius.circular(38),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 18, 10, 18),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Semantics(
                              header: true,
                              child: Text(
                                'Tu agenda',
                                style: theme.textTheme.headlineMedium?.copyWith(
                                  color: colors.onPrimaryContainer,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Contenido de muestra · todavía no modifica tu disponibilidad.',
                              style: theme.textTheme.bodyMedium?.copyWith(
                                color: colors.onPrimaryContainer,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Image.asset(
                        'assets/categories/plomeria.png',
                        width: 74,
                        height: 82,
                        excludeFromSemantics: true,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      _tomorrow
                          ? 'Miércoles · Sin compromisos'
                          : 'Hoy · Martes',
                      style: theme.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _tomorrow = !_tomorrow),
                    child: Text(_tomorrow ? 'Volver a hoy' : 'Mañana'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (_tomorrow)
                const Text('Tenés el día libre en esta agenda de muestra.')
              else ...[
                _AgendaItem(
                  label: 'Esperando respuesta',
                  detail: 'Plomería · Centro',
                  icon: Icons.schedule_rounded,
                  color: colors.surface,
                ),
                const SizedBox(height: 12),
                _AgendaItem(
                  label: '16:30 · Visita programada',
                  detail:
                      '${scheduledWorkSample.service} · ${scheduledWorkSample.zone}',
                  icon: Icons.event_available_rounded,
                  color: colors.secondaryContainer,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _AgendaItem extends StatelessWidget {
  const _AgendaItem({
    required this.label,
    required this.detail,
    required this.icon,
    required this.color,
  });
  final String label;
  final String detail;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) => Semantics(
    label: '$label. $detail. Agenda de muestra.',
    button: true,
    child: Material(
      color: color,
      shape: ContinuousRectangleBorder(borderRadius: BorderRadius.circular(32)),
      child: InkWell(
        onTap: () => showWorkDetail(context, viewer: ActivityViewer.provider),
        customBorder: ContinuousRectangleBorder(
          borderRadius: BorderRadius.circular(32),
        ),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: Theme.of(context).colorScheme.primaryContainer,
                foregroundColor: Theme.of(
                  context,
                ).colorScheme.onPrimaryContainer,
                child: Icon(icon),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(detail),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const Icon(Icons.chevron_right_rounded),
            ],
          ),
        ),
      ),
    ),
  );
}
