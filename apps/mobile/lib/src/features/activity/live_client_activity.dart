import 'package:flutter/material.dart';
import '../../api/client_activity_api.dart';

class LiveClientActivity extends StatefulWidget {
  const LiveClientActivity({
    super.key,
    required this.api,
    required this.onExplore,
  });
  final ClientActivityApi api;
  final VoidCallback onExplore;

  @override
  State<LiveClientActivity> createState() => _LiveClientActivityState();
}

class _LiveClientActivityState extends State<LiveClientActivity> {
  bool _jobs = false;
  int _generation = 0;
  bool _loading = true;
  Object? _error;
  String? _cursor;
  List<ActivityJson> _rows = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool append = false}) async {
    final generation = ++_generation;
    setState(() {
      _loading = true;
      _error = null;
      if (!append) {
        _rows = [];
        _cursor = null;
      }
    });
    try {
      final page = await widget.api.page(
        jobs: _jobs,
        cursor: append ? _cursor : null,
      );
      if (!mounted || generation != _generation) return;
      setState(() {
        _rows = [..._rows, ...page.items];
        _cursor = page.nextCursor;
      });
    } catch (error) {
      if (mounted && generation == _generation) setState(() => _error = error);
    } finally {
      if (mounted && generation == _generation) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _open(ActivityJson row) async {
    final id = (_jobs ? row['requestId'] : row['id']) as String;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            ActivityDetailScreen(api: widget.api, id: id, job: _jobs),
      ),
    );
    if (mounted) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          Text('Actividad', style: theme.textTheme.headlineMedium),
          const SizedBox(height: 16),
          SegmentedButton<bool>(
            style: const ButtonStyle(
              side: WidgetStatePropertyAll(BorderSide.none),
            ),
            segments: const [
              ButtonSegment(value: false, label: Text('Solicitudes')),
              ButtonSegment(value: true, label: Text('Trabajos')),
            ],
            selected: {_jobs},
            onSelectionChanged: (selected) {
              _jobs = selected.single;
              _load();
            },
          ),
          const SizedBox(height: 18),
          for (final row in _rows)
            Card(
              child: ListTile(
                title: Text(
                  _jobs
                      ? row['category']['name'] as String
                      : row['description'] as String,
                ),
                subtitle: Text(
                  _jobs ? 'Pendiente de coordinación' : _requestStatus(row),
                ),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => _open(row),
              ),
            ),
          if (_loading)
            const Center(child: CircularProgressIndicator())
          else if (_error != null) ...[
            Text(activityError(_error)),
            TextButton(
              onPressed: () => _load(append: _rows.isNotEmpty),
              child: const Text('Reintentar'),
            ),
          ] else if (_rows.isEmpty) ...[
            Text(
              _jobs
                  ? 'Todavía no tenés trabajos para coordinar.'
                  : 'Todavía no enviaste solicitudes.',
            ),
            TextButton(
              onPressed: widget.onExplore,
              child: const Text('Explorar servicios'),
            ),
          ] else if (_cursor != null)
            TextButton(
              onPressed: () => _load(append: true),
              child: const Text('Ver más'),
            ),
        ],
      ),
    );
  }
}

String _requestStatus(ActivityJson row) => row['status'] == 'WITHDRAWN'
    ? 'Solicitud retirada'
    : row['published'] == true
    ? 'Publicada'
    : 'Solicitud registrada';

class ActivityDetailScreen extends StatefulWidget {
  const ActivityDetailScreen({
    super.key,
    required this.id,
    required this.api,
    required this.job,
  });
  final String id;
  final ClientActivityApi api;
  final bool job;

  @override
  State<ActivityDetailScreen> createState() => _ActivityDetailScreenState();
}

class _ActivityDetailScreenState extends State<ActivityDetailScreen> {
  ActivityJson? _detail;
  ActivityJson? _selection;
  List<ActivityJson> _providers = [];
  Object? _error;
  bool _busy = true;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  Future<void> _refresh() async {
    setState(() {
      _busy = true;
      _error = null;
      _detail = null;
      _selection = null;
      _providers = [];
    });
    try {
      final detail = await widget.api.detail(widget.id, job: widget.job);
      if (!mounted) return;
      setState(() => _detail = detail);
      if (widget.job || detail['status'] == 'WITHDRAWN') return;
      final selection = await widget.api.selection(widget.id);
      if (!mounted) return;
      setState(() => _selection = selection);
      if (selection == null && detail['published'] == true) {
        final providers = await widget.api.providers(widget.id);
        if (mounted) setState(() => _providers = providers);
      }
    } catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<bool> _confirm(String title, String body, String action) async =>
      await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          scrollable: true,
          title: Text(title),
          content: Text(body),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Volver'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(action),
            ),
          ],
        ),
      ) ??
      false;

  Future<void> _act({ActivityJson? provider}) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      if (provider == null) {
        final consent = await widget.api.consent();
        if (!mounted ||
            !await _confirm(
              'Publicar solicitud',
              consent['text'] as String,
              'Acepto y publico',
            ) ||
            !mounted) {
          return;
        }
        await widget.api.publish(widget.id, consent['version'] as String);
      } else {
        final name = _name(provider);
        if (!await _confirm(
              'Elegir profesional',
              '¿Querés coordinar este trabajo con $name?',
              'Confirmar elección',
            ) ||
            !mounted) {
          return;
        }
        await widget.api.choose(widget.id, provider['id'] as String);
      }
      if (mounted) await _refresh();
    } catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _name(ActivityJson provider) {
    final name = [
      provider['firstName'],
      provider['lastName'],
    ].whereType<String>().join(' ').trim();
    return name.isEmpty ? 'Profesional' : name;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final data = _detail;
    final start = DateTime.tryParse(
      data?['scheduledStart'] as String? ?? '',
    )?.toLocal();
    final localizations = MaterialLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(widget.job ? 'Trabajo' : 'Solicitud')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          if (data != null) ...[
            Text(
              widget.job
                  ? data['category']['name'] as String
                  : data['description'] as String,
              style: theme.textTheme.titleLarge,
            ),
            Text(
              widget.job || _selection != null
                  ? 'Pendiente de coordinación'
                  : _requestStatus(data),
            ),
            const SizedBox(height: 12),
            Text(data['modality'] == 'ONLINE' ? 'Online' : 'A domicilio'),
            if (data['provider'] case final ActivityJson provider)
              Text('Profesional: ${_name(provider)}'),
            if (start != null)
              Text(
                'Inicio solicitado · ${localizations.formatMediumDate(start)} · ${localizations.formatTimeOfDay(TimeOfDay.fromDateTime(start))}',
              ),
            const SizedBox(height: 16),
          ],
          if (_busy)
            const LinearProgressIndicator()
          else if (_error != null) ...[
            Text(activityError(_error)),
            TextButton(onPressed: _refresh, child: const Text('Reintentar')),
          ] else if (data != null &&
              !widget.job &&
              data['status'] == 'SUBMITTED' &&
              _selection == null)
            if (data['published'] != true)
              FilledButton(
                onPressed: _act,
                child: const Text('Publicar solicitud'),
              )
            else ...[
              Text(
                'Profesionales interesados',
                style: theme.textTheme.titleMedium,
              ),
              if (_providers.isEmpty) const Text('Todavía no hay interesados.'),
              for (final provider in _providers)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _name(provider),
                          style: theme.textTheme.titleMedium,
                        ),
                        if (provider['experience'] case final String experience)
                          Text(experience),
                        if (provider['tasks'] case final List tasks
                            when tasks.isNotEmpty)
                          Text(tasks.join(' · ')),
                        TextButton(
                          onPressed: () => _act(provider: provider),
                          child: const Text('Elegir profesional'),
                        ),
                      ],
                    ),
                  ),
                ),
              TextButton(
                onPressed: _refresh,
                child: const Text('Actualizar interesados'),
              ),
            ],
        ],
      ),
    );
  }
}
