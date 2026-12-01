import 'package:dio/dio.dart';
import 'package:flutter/material.dart';

import '../../api/session_scope.dart';
import 'client_profile_banner.dart';

/// Cada paso conserva únicamente los datos confirmados por el servidor.
class ClientProfileFlow extends StatefulWidget {
  const ClientProfileFlow({super.key, required this.api});
  final Dio api;
  @override
  State<ClientProfileFlow> createState() => _ClientProfileFlowState();
}

enum _Field { name, surname, birth, address, summary }

class _ClientProfileFlowState extends State<ClientProfileFlow> {
  final value = TextEditingController(),
      number = TextEditingController(),
      city = TextEditingController();
  Map<String, dynamic>? data;
  var step = _Field.summary;
  bool busy = true, editing = false;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    value.dispose();
    number.dispose();
    city.dispose();
    super.dispose();
  }

  Future<void> load() async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final response = await widget.api.get<Map<String, dynamic>>(
        '/onboarding/client',
      );
      if (mounted) apply(response.data!);
    } on DioException {
      if (mounted) {
        setState(() {
          error = 'No pudimos cargar tu perfil.';
          busy = false;
        });
      }
    }
  }

  void apply(Map<String, dynamic> profile) {
    data = profile;
    final next = profile['firstName'] == null
        ? _Field.name
        : profile['lastName'] == null
        ? _Field.surname
        : profile['birthDate'] == null
        ? _Field.birth
        : profile['address'] == null
        ? _Field.address
        : _Field.summary;
    showStep(editing ? _Field.summary : next);
  }

  void showStep(_Field next) {
    final address = data?['address'] as Map?;
    setState(() {
      error = null;
      busy = false;
      step = next;
      editing = data?['isComplete'] == true && next != _Field.summary;
      value.text = switch (next) {
        _Field.name => data?['firstName'] ?? '',
        _Field.surname => data?['lastName'] ?? '',
        _Field.birth =>
          (data?['birthDate'] as String?)?.split('-').reversed.join('/') ?? '',
        _Field.address => address?['street'] ?? '',
        _Field.summary => '',
      };
      number.text = address?['number'] ?? '';
      city.text = address?['city'] ?? 'Tandil';
    });
  }

  Future<void> save() async {
    if (busy) return;
    final input = value.text.trim();
    if (input.isEmpty ||
        (step == _Field.address &&
            (number.text.trim().isEmpty || city.text.trim().isEmpty))) {
      setState(() => error = 'Completá los datos para continuar.');
      return;
    }
    if (step == _Field.birth) {
      final iso = input.split('/').reversed.join('-');
      final date = DateTime.tryParse(iso);
      if (!RegExp(r'^\d{2}/\d{2}/\d{4}$').hasMatch(input) ||
          date == null ||
          date.toIso8601String().split('T').first != iso ||
          date.isAfter(DateTime.now())) {
        setState(
          () => error = 'Ingresá una fecha válida en formato DD/MM/AAAA.',
        );
        return;
      }
    }
    final draft = switch (step) {
      _Field.name => {'firstName': input},
      _Field.surname => {'lastName': input},
      _Field.birth => {'birthDate': input.split('/').reversed.join('-')},
      _Field.address => {
        'address': {
          'street': input,
          'number': number.text.trim(),
          'city': city.text.trim(),
        },
      },
      _Field.summary => throw StateError('Paso no editable'),
    };
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final response = await widget.api.put<Map<String, dynamic>>(
        '/onboarding/client',
        data: draft,
      );
      if (mounted) apply(response.data!);
    } on DioException catch (e) {
      if (mounted) {
        setState(() {
          busy = false;
          error = e.response?.statusCode == 400
              ? 'Revisá el dato antes de guardar.'
              : 'No pudimos guardar. Volvé a intentar.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final profile = data;
    final theme = Theme.of(context);
    final logout = AppSessionScope.maybeSignOut(context);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            ClientProfileBanner(
              name: [
                profile?['firstName'],
                profile?['lastName'],
              ].whereType<String>().join(' '),
              city: profile?['address']?['city'] as String?,
            ),
            const SizedBox(height: 16),
            if (profile == null && busy) const LinearProgressIndicator(),
            if (error != null)
              Semantics(
                liveRegion: true,
                child: Text(
                  error!,
                  style: TextStyle(color: theme.colorScheme.error),
                ),
              ),
            if (profile == null && !busy)
              TextButton(
                onPressed: load,
                child: const Text('Volver a intentar'),
              ),
            if (profile != null && step != _Field.summary) ...[
              if (!editing) ...[
                Text(
                  'Paso ${step.index + 1} de 4',
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: theme.colorScheme.primary,
                  ),
                ),
                const SizedBox(height: 6),
                LinearProgressIndicator(
                  value: step.index / 4,
                  borderRadius: BorderRadius.circular(4),
                ),
                const SizedBox(height: 16),
              ],
              Text(switch (step) {
                _Field.name => 'Tu nombre',
                _Field.surname => 'Tu apellido',
                _Field.birth => 'Tu fecha de nacimiento',
                _ => 'Tu dirección',
              }, style: theme.textTheme.titleLarge),
              const SizedBox(height: 16),
              TextField(
                controller: value,
                enabled: !busy,
                keyboardType: step == _Field.birth
                    ? TextInputType.datetime
                    : TextInputType.text,
                decoration: InputDecoration(
                  labelText: switch (step) {
                    _Field.name => 'Nombre',
                    _Field.surname => 'Apellido',
                    _Field.birth => 'Fecha de nacimiento',
                    _ => 'Calle',
                  },
                  hintText: step == _Field.birth ? 'DD/MM/AAAA' : null,
                ),
              ),
              if (step == _Field.address) ...[
                const SizedBox(height: 10),
                TextField(
                  controller: number,
                  enabled: !busy,
                  decoration: const InputDecoration(labelText: 'Número'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: city,
                  enabled: !busy,
                  decoration: const InputDecoration(labelText: 'Ciudad'),
                ),
              ],
              const SizedBox(height: 18),
              FilledButton(
                onPressed: busy ? null : save,
                child: Text(
                  busy
                      ? 'Guardando…'
                      : editing
                      ? 'Guardar cambios'
                      : 'Guardar y continuar',
                ),
              ),
              if (editing)
                TextButton(
                  onPressed: busy ? null : () => showStep(_Field.summary),
                  child: const Text('Cancelar edición'),
                ),
            ],
            if (profile != null && step == _Field.summary) ...[
              Text('Datos de tu cuenta', style: theme.textTheme.titleLarge),
              const SizedBox(height: 10),
              Card(
                margin: EdgeInsets.zero,
                clipBehavior: Clip.antiAlias,
                child: Column(
                  children: [
                    for (final (field, label, content) in [
                      (_Field.name, 'Nombre', profile['firstName']),
                      (_Field.surname, 'Apellido', profile['lastName']),
                      (
                        _Field.birth,
                        'Nacimiento',
                        (profile['birthDate'] as String?)
                            ?.split('-')
                            .reversed
                            .join('/'),
                      ),
                      (
                        _Field.address,
                        'Dirección',
                        [
                          profile['address']?['street'],
                          profile['address']?['number'],
                          profile['address']?['city'],
                        ].whereType<String>().join(' '),
                      ),
                    ])
                      ListTile(
                        leading: Icon(switch (field) {
                          _Field.name ||
                          _Field.surname => Icons.person_outline_rounded,
                          _Field.birth => Icons.cake_outlined,
                          _ => Icons.home_outlined,
                        }, color: theme.colorScheme.primary),
                        subtitle: Text(label),
                        title: Text(
                          content?.toString() ?? '',
                          style: theme.textTheme.titleMedium,
                        ),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => showStep(field),
                      ),
                  ],
                ),
              ),
              if (profile['email'] != null || profile['phone'] != null) ...[
                const SizedBox(height: 22),
                Text('Datos de acceso', style: theme.textTheme.titleLarge),
                const SizedBox(height: 10),
                Card(
                  margin: EdgeInsets.zero,
                  child: Column(
                    children: [
                      if (profile['email'] != null)
                        ListTile(
                          leading: const Icon(Icons.alternate_email_rounded),
                          title: Text(profile['email'] as String),
                          subtitle: const Text('Correo de la cuenta'),
                        ),
                      if (profile['phone'] != null)
                        ListTile(
                          leading: const Icon(Icons.phone_android_rounded),
                          title: Text(profile['phone'] as String),
                          subtitle: const Text('Celular verificado'),
                        ),
                    ],
                  ),
                ),
              ],
            ],
            if (logout != null)
              TextButton(
                onPressed: busy ? null : logout,
                child: const Text('Cerrar sesión'),
              ),
          ],
        ),
      ),
    );
  }
}
