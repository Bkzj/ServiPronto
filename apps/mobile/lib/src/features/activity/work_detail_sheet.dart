import 'package:flutter/material.dart';

enum ActivityViewer { client, provider }

void showWorkDetail(BuildContext context, {required ActivityViewer viewer}) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    builder: (_) => _WorkDetailSheet(viewer: viewer),
  );
}

class _WorkDetailSheet extends StatelessWidget {
  const _WorkDetailSheet({required this.viewer});
  final ActivityViewer viewer;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Semantics(header: true, child: Text('Detalle de muestra', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800))),
        const SizedBox(height: 12),
        const Text('Plomería · Martes, 16:30'),
        const Text('Visita programada · Barrio del Lago'),
        const SizedBox(height: 10),
        Text(viewer == ActivityViewer.client ? 'Proveedor: Mateo Ruiz' : 'Cliente: Sofía López'),
        const SizedBox(height: 18),
        const Text('Reprogramación propuesta'),
        const Text('Mateo propuso miércoles · 10:00.'),
        const Text('Esperando acuerdo'),
        const SizedBox(height: 12),
        FilledButton(onPressed: () => ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Demostración: la visita no se modificó.'))), child: const Text('Ver alternativas')),
        const SizedBox(height: 16),
        const Text('No es una contratación real'),
      ]),
    ),
  );
}
