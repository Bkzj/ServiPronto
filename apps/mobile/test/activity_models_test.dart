import 'package:flutter_test/flutter_test.dart';
import 'package:servipronto/src/features/activity/activity_models.dart';

void main() {
  test('los estados de actividad tienen etiquetas comprensibles', () {
    expect(ActivityState.scheduled.label, 'Visita programada');
    expect(ActivityState.awaitingAgreement.label, 'Esperando acuerdo');
    expect(ActivityState.rescheduleProposed.label, 'Reprogramación propuesta');
  });
}
