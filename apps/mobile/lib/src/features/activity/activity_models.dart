enum ActivityState {
  pending('Solicitud pendiente'),
  awaitingResponse('Esperando respuesta'),
  scheduled('Visita programada'),
  inProgress('En curso'),
  quotePending('Presupuesto pendiente'),
  awaitingAgreement('Esperando acuerdo'),
  completed('Finalizado'),
  cancelled('Cancelado'),
  rescheduleProposed('Reprogramación propuesta');

  const ActivityState(this.label);

  final String label;
}

enum ActivityContentState { content, empty, loading, stale, error, unscheduled }

/// Referencia exclusivamente visual: no es una contratación ni un registro.
class ActivityWorkSample {
  const ActivityWorkSample({
    required this.id,
    required this.service,
    required this.state,
    required this.dayTime,
    required this.zone,
  });

  final String id;
  final String service;
  final ActivityState state;
  final String dayTime;
  final String zone;
}

const scheduledWorkSample = ActivityWorkSample(
  id: 'work-demo-1',
  service: 'Plomería',
  state: ActivityState.scheduled,
  dayTime: 'Martes · 16:30',
  zone: 'Barrio del Lago',
);
