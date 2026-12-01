import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../../api/session_scope.dart';
import 'provider_theme.dart';

class ProviderInbox extends StatefulWidget {
  const ProviderInbox({super.key, required this.api});
  final Dio api;
  @override
  State<ProviderInbox> createState() => _ProviderInboxState();
}

class _ProviderInboxState extends State<ProviderInbox> {
  int tab = 0;
  int generation = 0;
  bool loading = true;
  String? error, cursor;
  final rows = <Map<String, dynamic>>[];
  final interests = <String>{}, sending = <String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool more = false}) async {
    final version = ++generation;
    setState(() {
      loading = true;
      error = null;
      if (!more) {
        rows.clear();
        cursor = null;
      }
    });
    try {
      final response = await widget.api.get<Map<String, dynamic>>(
        tab == 0 ? '/opportunities' : '/jobs',
        queryParameters: {if (more) 'cursor': cursor},
      );
      if (!mounted || generation != version) return;
      final page = response.data!;
      setState(() {
        rows.addAll((page['items'] as List).cast<Map<String, dynamic>>());
        cursor = page['nextCursor'] as String?;
      });
    } on DioException catch (e) {
      if (mounted && generation == version) {
        setState(
          () => error = e.response?.statusCode == 503
              ? 'La difusión de oportunidades está deshabilitada en este entorno.'
              : 'No pudimos cargar la bandeja.',
        );
      }
    } finally {
      if (mounted && generation == version) setState(() => loading = false);
    }
  }

  Future<void> _interest(String id) async {
    if (!sending.add(id)) return;
    setState(() {});
    try {
      await widget.api.post('/opportunities/$id/interest');
      if (mounted) setState(() => interests.add(id));
    } on DioException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              e.response?.statusCode == 404
                  ? 'La oportunidad ya no está disponible.'
                  : 'No pudimos registrar tu interés. Volvé a intentarlo.',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => sending.remove(id));
    }
  }

  @override
  Widget build(BuildContext context) => ProviderTheme(
    builder: (context) => Scaffold(
      appBar: AppBar(
        title: const Text('Mi trabajo'),
        actions: [
          IconButton(
            onPressed: () => _load(),
            icon: const Icon(Icons.refresh),
            tooltip: 'Actualizar',
          ),
          IconButton(
            onPressed: AppSessionScope.maybeSignOut(context),
            icon: const Icon(Icons.logout),
            tooltip: 'Cerrar sesión',
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text(
              tab == 0 ? 'Oportunidades' : 'Trabajos elegidos',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 16),
            for (final row in rows) _row(row),
            if (loading) const Center(child: CircularProgressIndicator()),
            if (error != null) ...[
              Text(error!),
              TextButton(
                onPressed: () => _load(more: rows.isNotEmpty),
                child: const Text('Reintentar'),
              ),
            ],
            if (!loading && error == null && rows.isEmpty)
              Text(
                tab == 0
                    ? 'Todavía no hay pedidos para tu servicio y zona.'
                    : 'Cuando un cliente te elija, vas a ver el trabajo acá.',
              ),
            if (!loading && error == null && cursor != null)
              TextButton(
                onPressed: () => _load(more: true),
                child: const Text('Ver más'),
              ),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (index) {
          if (index != tab) {
            tab = index;
            _load();
          }
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.search),
            label: 'Oportunidades',
          ),
          NavigationDestination(
            icon: Icon(Icons.work_outline),
            label: 'Trabajos',
          ),
        ],
      ),
    ),
  );

  Widget _row(Map<String, dynamic> row) {
    final id = (row['id'] ?? row['requestId']) as String;
    final category = row['category'];
    final interested = interests.contains(id) || row['interested'] == true;
    final info = [
      if (tab == 1) 'Pendiente de coordinación',
      row['modality'] == 'ONLINE' ? 'Online' : 'A domicilio',
      if (row['city'] is String) row['city'],
      row['timing'] == 'URGENT' ? 'Urgente' : 'Programado',
    ].join(' · ');
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              category is String ? category : category['name'] as String,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            Text(info),
            if (tab == 0)
              TextButton(
                onPressed: interested || sending.contains(id)
                    ? null
                    : () => _interest(id),
                child: Text(interested ? 'Interés registrado' : 'Me interesa'),
              ),
          ],
        ),
      ),
    );
  }
}
