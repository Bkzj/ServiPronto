import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../../api/session_scope.dart';
import '../client_shell/category_tiles.dart';
import '../client_shell/live_catalog.dart';
import 'provider_theme.dart';

/// Borrador del proveedor guardado por pasos en la API.
class ProviderApplication extends StatefulWidget {
  const ProviderApplication({
    super.key,
    required this.api,
    required this.profile,
    required this.onSubmitted,
  });
  final Dio api;
  final Map<String, dynamic> profile;
  final VoidCallback onSubmitted;
  @override
  State<ProviderApplication> createState() => _ProviderApplicationState();
}

class _ProviderApplicationState extends State<ProviderApplication> {
  late final fields = <String, TextEditingController>{
    for (final name in [
      'firstName',
      'lastName',
      'tasks',
      'city',
      'availability',
      'experience',
      'hourlyRate',
    ])
      name: TextEditingController(
        text: switch (name) {
          'city' => widget.profile['coverage']?['city'] as String? ?? 'Tandil',
          'tasks' => (widget.profile[name] as List? ?? []).join(', '),
          _ => widget.profile[name]?.toString() ?? '',
        },
      ),
  };
  late var categories = loadCatalog(widget.api);
  late String? categoryId = widget.profile['initialCategoryId'] as String?;
  late String modality = widget.profile['modality'] as String? ?? 'A domicilio';
  int step = 0;
  bool busy = false;
  String? error;
  @override
  void dispose() {
    for (final c in fields.values) {
      c.dispose();
    }
    super.dispose();
  }

  String value(String key) => fields[key]!.text.trim();

  Future<void> advance() async {
    if (busy) return;
    final tasks = value(
      'tasks',
    ).split(',').map((s) => s.trim()).where((s) => s.isNotEmpty).toList();
    final price = double.tryParse(value('hourlyRate').replaceAll(',', '.'));
    final valid = switch (step) {
      0 =>
        value('firstName').isNotEmpty &&
            value('lastName').isNotEmpty &&
            categoryId != null,
      1 =>
        tasks.isNotEmpty &&
            value('city').isNotEmpty &&
            value('availability').isNotEmpty,
      2 =>
        value('experience').isNotEmpty &&
            price != null &&
            price.isFinite &&
            price >= 0,
      _ => true,
    };
    if (!valid) {
      setState(() => error = 'Revisá los datos de este paso.');
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (step == 3) {
        await widget.api.post('/onboarding/provider/submit');
        if (mounted) widget.onSubmitted();
        return;
      }
      await widget.api.put(
        '/onboarding/provider',
        data: switch (step) {
          0 => {
            'firstName': value('firstName'),
            'lastName': value('lastName'),
            'categoryId': categoryId,
          },
          1 => {
            'tasks': tasks,
            'coverage': {'city': value('city')},
            'availability': value('availability'),
            'modality': modality,
          },
          _ => {'experience': value('experience'), 'hourlyRate': price},
        },
      );
      if (mounted) setState(() => step++);
    } on DioException catch (e) {
      if (mounted) {
        setState(
          () => error = e.response?.statusCode == 400
              ? 'Revisá los datos antes de continuar.'
              : 'No pudimos confirmar el cambio. Volvé a consultar tu perfil.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Widget field(String name, String label, {bool numeric = false}) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextField(
      controller: fields[name],
      enabled: !busy,
      keyboardType: numeric
          ? const TextInputType.numberWithOptions(decimal: true)
          : TextInputType.text,
      decoration: InputDecoration(labelText: label),
    ),
  );

  @override
  Widget build(BuildContext context) => ProviderTheme(
    builder: (context) => Scaffold(
      appBar: AppBar(
        title: const Text('Perfil profesional'),
        actions: [
          IconButton(
            onPressed: AppSessionScope.maybeSignOut(context),
            icon: const Icon(Icons.logout),
            tooltip: 'Cerrar sesión',
          ),
        ],
      ),
      body: FutureBuilder(
        future: categories,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(
              child: TextButton(
                onPressed: () =>
                    setState(() => categories = loadCatalog(widget.api)),
                child: const Text('Volver a cargar servicios'),
              ),
            );
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final catalog = snapshot.requireData;
          final selected = catalog.where((c) => c.id == categoryId).firstOrNull;
          return ListView(
            padding: const EdgeInsets.all(20),
            children: [
              if (widget.profile['status'] == 'CHANGES_REQUIRED')
                Text(
                  'Revisá tu presentación. ${(widget.profile['reviewDecisions'] as List?)?.firstOrNull?['reason'] ?? ''}',
                ),
              LinearProgressIndicator(value: (step + 1) / 4),
              const SizedBox(height: 18),
              Text(
                [
                  'Tu nombre y servicio',
                  'Zona y disponibilidad',
                  'Experiencia y tarifa',
                  'Revisá tu presentación',
                ][step],
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 16),
              if (step == 0) ...[
                field('firstName', 'Nombre'),
                field('lastName', 'Apellido'),
                if (catalog.isEmpty)
                  const Text('Todavía no hay categorías habilitadas.'),
                if (selected != null)
                  Text('Servicio elegido: ${selected.name}'),
                CategoryBannerList(
                  categories: catalog,
                  onSelected: (c) {
                    if (!busy) setState(() => categoryId = c.id);
                  },
                ),
              ],
              if (step == 1) ...[
                field('tasks', 'Trabajos que ofrecés, separados por coma'),
                field('city', 'Ciudad'),
                field('availability', 'Disponibilidad'),
                DropdownButton<String>(
                  value: modality,
                  items: {modality, 'A domicilio', 'Online', 'En mi espacio'}
                      .map((m) => DropdownMenuItem(value: m, child: Text(m)))
                      .toList(),
                  onChanged: busy ? null : (m) => setState(() => modality = m!),
                ),
              ],
              if (step == 2) ...[
                field('experience', 'Experiencia'),
                field('hourlyRate', 'Tarifa por hora en pesos', numeric: true),
              ],
              if (step == 3) ...[
                Text(
                  '${value('firstName')} ${value('lastName')} · ${selected?.name ?? ''}',
                ),
                Text(value('tasks')),
                Text('${value('city')} · $modality'),
                Text(value('availability')),
                Text(value('experience')),
                Text('Tarifa por hora (ARS): ${value('hourlyRate')}'),
              ],
              if (error != null) ...[
                Text(error!),
                TextButton(
                  onPressed: widget.onSubmitted,
                  child: const Text('Consultar estado'),
                ),
              ],
              const SizedBox(height: 12),
              FilledButton(
                onPressed: busy || (step == 0 && selected == null)
                    ? null
                    : advance,
                child: Text(
                  step == 3 ? 'Enviar a revisión' : 'Guardar y continuar',
                ),
              ),
              if (step > 0)
                TextButton(
                  onPressed: busy ? null : () => setState(() => step--),
                  child: const Text('Volver'),
                ),
            ],
          );
        },
      ),
    ),
  );
}
