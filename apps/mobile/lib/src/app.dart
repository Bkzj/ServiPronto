import 'package:dio/dio.dart';
import 'package:flutter/material.dart';

import 'api/app_session.dart';
import 'api/session_scope.dart';
import 'features/client_access/client_access_flow.dart';
import 'features/client_shell/session_home.dart';
import 'theme/app_theme.dart';

class ServiProntoApp extends StatefulWidget {
  const ServiProntoApp({super.key, this.transport});
  final Dio? transport;
  @override
  State<ServiProntoApp> createState() => _ServiProntoAppState();
}

class _ServiProntoAppState extends State<ServiProntoApp> {
  late final _session = AppSession(
    transport: widget.transport,
    onExpired: _signOut,
  );
  var _authenticated = false;

  void _signOut() {
    if (!mounted) return;
    _session.clear();
    setState(() => _authenticated = false);
  }

  @override
  void dispose() {
    _session.clear();
    if (widget.transport == null) _session.api.close(force: true);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppSessionScope(
      signOut: _signOut,
      child: MaterialApp(
        key: ValueKey(_authenticated),
        title: 'ServiPronto',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: ThemeMode.system,
        home: _authenticated
            ? SessionHome(api: _session.api)
            : ClientAccessFlow(
                session: _session,
                onConfirmed: () => setState(() => _authenticated = true),
              ),
      ),
    );
  }
}
