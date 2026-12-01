import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../../api/session_scope.dart';
import '../provider/provider_inbox.dart';
import '../provider/provider_application.dart';
import 'client_shell.dart';

/// El perfil lo determina el servidor después de verificar la sesión.
class SessionHome extends StatefulWidget {
  const SessionHome({super.key, required this.api});
  final Dio api;
  @override
  State<SessionHome> createState() => _SessionHomeState();
}

class _SessionHomeState extends State<SessionHome> {
  late var profile = _load();
  Future<Map<String, dynamic>> _load() async =>
      (await widget.api.get<Map<String, dynamic>>(
        '/onboarding/provider',
      )).data!;

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: profile,
    builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) {
        return const Scaffold(body: Center(child: CircularProgressIndicator()));
      }
      final data = snapshot.data;
      if (data != null && data['id'] == null) {
        return ClientShell(api: widget.api);
      }
      if (data?['status'] == 'APPROVED') return ProviderInbox(api: widget.api);
      if (data != null &&
          ['INCOMPLETE', 'CHANGES_REQUIRED'].contains(data['status'])) {
        return ProviderApplication(
          api: widget.api,
          profile: data,
          onSubmitted: () => setState(() => profile = _load()),
        );
      }
      final status = switch (data?['status']) {
        'IN_REVIEW' => 'Tu perfil profesional está en revisión.',
        'CHANGES_REQUIRED' => 'Tu perfil necesita correcciones.',
        'SUSPENDED' => 'Tu cuenta profesional está suspendida.',
        'REJECTED' => 'Tu perfil profesional fue rechazado.',
        'INCOMPLETE' => 'Tu perfil profesional está incompleto.',
        _ => 'No pudimos cargar tu perfil.',
      };
      return Scaffold(
        body: SafeArea(
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(status, textAlign: TextAlign.center),
                TextButton(
                  onPressed: () => setState(() => profile = _load()),
                  child: const Text('Volver a consultar'),
                ),
                TextButton(
                  onPressed: AppSessionScope.maybeSignOut(context),
                  child: const Text('Cerrar sesión'),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}
