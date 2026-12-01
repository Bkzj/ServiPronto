import 'package:flutter/material.dart';
import 'package:dio/dio.dart';

import '../../api/service_requests_api.dart';
import '../client_shell/category_tiles.dart' show sampleCategories;
import 'request_confirmation.dart';
import 'request_draft.dart';

enum _RequestStep { description, timing, modality, location, review }

enum _SampleAttachmentState { none, uploading, ready, failed }

class ServiceRequestFlow extends StatefulWidget {
  const ServiceRequestFlow({
    super.key,
    required this.categoryName,
    this.api,
    this.categoryId,
    this.onCreated,
    this.preferredProviderName,
    this.categoryRules,
    this.origin,
    this.onAskJorge,
    this.onExplore,
    this.sampleAttachmentUploader,
  });

  final String categoryName;
  final Dio? api;
  final String? categoryId;
  final ValueChanged<String>? onCreated;
  final String? preferredProviderName;
  final RequestCategoryRules? categoryRules;
  final RequestOrigin? origin;
  final VoidCallback? onAskJorge;
  final VoidCallback? onExplore;
  final Future<bool> Function()? sampleAttachmentUploader;

  @override
  State<ServiceRequestFlow> createState() => _ServiceRequestFlowState();
}

class _ServiceRequestFlowState extends State<ServiceRequestFlow> {
  final _descriptionController = TextEditingController();
  final _detailOneController = TextEditingController();
  final _detailTwoController = TextEditingController();
  final _locationController = TextEditingController();
  final _numberController = TextEditingController();
  final _cityController = TextEditingController(text: 'Tandil');
  final _arrivalInstructionsController = TextEditingController();
  final _recipientNameController = TextEditingController();
  final _recipientContactController = TextEditingController();
  var _step = _RequestStep.description;
  RequestTiming? _timing;
  String? _scheduledWindow;
  RequestModality? _modality;
  var _sampleAttachmentState = _SampleAttachmentState.none;
  var _isForFamily = false;
  var _isSubmitted = false;
  var _isDiscarded = false;
  bool _sending = false;
  String? _submitError;
  DateTime? _scheduledDay;
  TimeOfDay _start = const TimeOfDay(hour: 18, minute: 0);
  TimeOfDay _end = const TimeOfDay(hour: 20, minute: 0);
  ServiceRequestsApi? get _api =>
      widget.api == null ? null : ServiceRequestsApi(widget.api!);
  bool get _live => widget.api != null;

  String get _sessionKey =>
      '${widget.categoryName}:${_preferredProviderName ?? 'category'}';

  @override
  void initState() {
    super.initState();
    if (_live) return;
    final snapshot = RequestDraftSession.read(_sessionKey);
    if (snapshot == null) return;
    _descriptionController.text = snapshot.description;
    _detailOneController.text = snapshot.detailOne;
    _detailTwoController.text = snapshot.detailTwo;
    _locationController.text = snapshot.address;
    _arrivalInstructionsController.text = snapshot.arrivalInstructions;
    _recipientNameController.text = snapshot.recipientName;
    _recipientContactController.text = snapshot.recipientContact;
    _timing = snapshot.timing;
    _scheduledWindow = snapshot.scheduledWindow;
    _modality = snapshot.modality;
    _sampleAttachmentState = snapshot.hasSampleAttachment
        ? _SampleAttachmentState.ready
        : _SampleAttachmentState.none;
    _isForFamily = snapshot.isForFamily;
  }

  void _saveSessionDraft() {
    RequestDraftSession.save(
      _sessionKey,
      RequestDraftSnapshot(
        description: _descriptionController.text,
        detailOne: _detailOneController.text,
        detailTwo: _detailTwoController.text,
        address: _locationController.text,
        arrivalInstructions: _arrivalInstructionsController.text,
        recipientName: _recipientNameController.text,
        recipientContact: _recipientContactController.text,
        timing: _timing,
        scheduledWindow: _scheduledWindow,
        modality: _modality,
        hasSampleAttachment:
            _sampleAttachmentState == _SampleAttachmentState.ready,
        isForFamily: _isForFamily,
      ),
    );
  }

  @override
  void dispose() {
    if (!_live && !_isSubmitted && !_isDiscarded) _saveSessionDraft();
    _numberController.dispose();
    _cityController.dispose();
    _descriptionController.dispose();
    _detailOneController.dispose();
    _detailTwoController.dispose();
    _locationController.dispose();
    _arrivalInstructionsController.dispose();
    _recipientNameController.dispose();
    _recipientContactController.dispose();
    super.dispose();
  }

  void _continue() {
    switch (_step) {
      case _RequestStep.description:
        if (_descriptionController.text.trim().isNotEmpty) {
          setState(() => _step = _RequestStep.timing);
        }
      case _RequestStep.timing:
        if (_timing != null &&
            (_timing != RequestTiming.scheduled || _scheduledWindow != null)) {
          setState(() => _step = _RequestStep.modality);
        }
      case _RequestStep.modality:
        if (_modality != null) {
          setState(
            () => _step = _modality == RequestModality.online
                ? _RequestStep.review
                : _RequestStep.location,
          );
        }
      case _RequestStep.location:
        if (_live &&
            (_numberController.text.trim().isEmpty ||
                _cityController.text.trim().isEmpty ||
                _locationController.text.trim().isEmpty ||
                (_isForFamily &&
                    (_recipientNameController.text.trim().isEmpty ||
                        _recipientContactController.text.trim().isEmpty)))) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Completá la dirección y los datos de quien recibe.',
              ),
            ),
          );
          return;
        }
        if (_locationController.text.trim().isNotEmpty) {
          setState(() => _step = _RequestStep.review);
        }
      case _RequestStep.review:
        break;
    }
  }

  void _back() {
    setState(() {
      _step = switch (_step) {
        _RequestStep.description => _RequestStep.description,
        _RequestStep.timing => _RequestStep.description,
        _RequestStep.modality => _RequestStep.timing,
        _RequestStep.location => _RequestStep.modality,
        _RequestStep.review =>
          _modality == RequestModality.online
              ? _RequestStep.modality
              : _RequestStep.location,
      };
    });
  }

  Future<void> _submit() async {
    if (_sending) return;
    final api = _api;
    if (api == null) {
      RequestDraftSession.remove(_sessionKey);
      setState(() => _isSubmitted = true);
      return;
    }
    setState(() {
      _sending = true;
      _submitError = null;
    });
    try {
      var payload = <String, Object?>{};
      if (!api.hasPending(widget.categoryName)) {
        final categoryId =
            widget.categoryId ?? await api.categoryIdFor(widget.categoryName);
        final description = [
          _descriptionController.text.trim(),
          for (final detail in _additionalDetails)
            if (detail.value.isNotEmpty) '${detail.label}: ${detail.value}',
        ].join('\n');
        if (description.length > 2000) {
          throw const RequestSubmissionException(
            'Acortá la descripción y los detalles a 2000 caracteres en total.',
          );
        }
        final day = _scheduledDay;
        final home = _modality == RequestModality.atHome;
        payload = {
          'categoryId': categoryId,
          'description': description,
          'timing': _timing == RequestTiming.scheduled ? 'SCHEDULED' : 'URGENT',
          'modality': home ? 'AT_HOME' : 'ONLINE',
          if (_timing == RequestTiming.scheduled && day != null) ...{
            'scheduledStart': DateTime.utc(
              day.year,
              day.month,
              day.day,
              _start.hour + 3,
              _start.minute,
            ).toIso8601String(),
            'scheduledEnd': DateTime.utc(
              day.year,
              day.month,
              day.day,
              _end.hour + 3,
              _end.minute,
            ).toIso8601String(),
            'timeZone': 'America/Argentina/Buenos_Aires',
          },
          if (home)
            'address': {
              'street': _locationController.text.trim(),
              'number': _numberController.text.trim(),
              'city': _cityController.text.trim(),
            },
          if (home && _arrivalInstructionsController.text.trim().isNotEmpty)
            'arrivalInstructions': _arrivalInstructionsController.text.trim(),
          if (home && _isForFamily) ...{
            'recipientName': _recipientNameController.text.trim(),
            'recipientContact': _recipientContactController.text.trim(),
          },
        };
      }
      final id = await api.submit(widget.categoryName, payload);
      if (!mounted) return;
      setState(() => _isSubmitted = true);
      widget.onCreated?.call(id);
    } on RequestSubmissionException catch (error) {
      if (mounted) setState(() => _submitError = error.message);
    } on DioException catch (error) {
      final data = error.response?.data;
      final message = data is Map ? data['message'] : null;
      if (mounted) {
        setState(
          () => _submitError =
              message is String && (error.response?.statusCode ?? 500) < 500
              ? message
              : 'No pudimos confirmar el envío. Revisá la conexión y reintentá.',
        );
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _pickDay() async {
    final now = DateTime.now().toUtc().subtract(const Duration(hours: 3));
    final today = DateTime(now.year, now.month, now.day);
    final date = await showDatePicker(
      context: context,
      initialDate: _scheduledDay == null || _scheduledDay!.isBefore(today)
          ? today
          : _scheduledDay,
      firstDate: today,
      lastDate: DateTime(today.year + 1, today.month, today.day),
    );
    if (date == null || !mounted) return;
    final start = await showTimePicker(
      context: context,
      initialTime: _start,
      helpText: 'Desde · hora de Tandil',
    );
    if (start == null || !mounted) return;
    final end = await showTimePicker(
      context: context,
      initialTime: _end,
      helpText: 'Hasta · hora de Tandil',
    );
    if (end == null || !mounted) return;
    final utcStart = DateTime.utc(
      date.year,
      date.month,
      date.day,
      start.hour + 3,
      start.minute,
    );
    if (!utcStart.isAfter(DateTime.now()) ||
        end.hour * 60 + end.minute <= start.hour * 60 + start.minute) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Elegí una franja futura que termine después del inicio.',
          ),
        ),
      );
      return;
    }
    String clock(TimeOfDay value) =>
        '${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}';
    setState(() {
      _scheduledDay = date;
      _start = start;
      _end = end;
      _scheduledWindow =
          '${date.day}/${date.month}/${date.year} · ${clock(start)} a ${clock(end)} h (Tandil)';
    });
  }

  Future<void> _uploadSampleAttachment() async {
    if (_sampleAttachmentState == _SampleAttachmentState.uploading) return;
    setState(() => _sampleAttachmentState = _SampleAttachmentState.uploading);
    try {
      final uploaded =
          await (widget.sampleAttachmentUploader?.call() ??
              Future<bool>.value(true));
      if (!mounted) return;
      setState(
        () => _sampleAttachmentState = uploaded
            ? _SampleAttachmentState.ready
            : _SampleAttachmentState.failed,
      );
    } catch (_) {
      if (mounted) {
        setState(() => _sampleAttachmentState = _SampleAttachmentState.failed);
      }
    }
  }

  Future<void> _confirmDiscard() async {
    final discard = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('¿Descartar borrador?'),
        content: const Text(
          'Vas a perder la información escrita en esta solicitud.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Descartar borrador'),
          ),
        ],
      ),
    );
    if (discard == true && mounted) {
      if (!_live) RequestDraftSession.remove(_sessionKey);
      setState(() => _isDiscarded = true);
    }
  }

  String get _guide => switch (widget.categoryName) {
    'Plomería' => 'Contá dónde aparece la pérdida o qué dejó de funcionar.',
    'Mudanzas y fletes' => 'Contá qué necesitás mover y entre qué zonas.',
    'Clases particulares' => 'Contá qué materia o tema querés practicar.',
    _ => 'Contá brevemente qué necesitás resolver.',
  };

  RequestCategoryRules get _rules =>
      widget.categoryRules ?? RequestCategoryRules.forName(widget.categoryName);

  String? get _preferredProviderName =>
      widget.origin?.preferredProviderName ?? widget.preferredProviderName;

  @override
  Widget build(BuildContext context) {
    if (_isSubmitted) {
      return Scaffold(
        body: RequestConfirmation(
          categoryName: widget.categoryName,
          live: _live,
        ),
      );
    }
    if (_api?.hasPending(widget.categoryName) == true && !_sending) {
      return Scaffold(
        appBar: AppBar(title: const Text('Confirmar envío')),
        body: SafeArea(
          child: _RequestStepLayout(
            title: 'Consultá tu envío pendiente',
            help:
                _submitError ??
                'Reintentá el envío anterior para confirmar que quedó registrado.',
            child: FilledButton(
              onPressed: _submit,
              child: const Text('Reintentar el mismo envío'),
            ),
          ),
        ),
      );
    }
    if (_sending) {
      return const PopScope(
        canPop: false,
        child: Scaffold(
          body: Center(
            child: CircularProgressIndicator(
              semanticsLabel: 'Enviando solicitud',
            ),
          ),
        ),
      );
    }
    if (_isDiscarded) {
      return const Scaffold(
        body: SafeArea(
          child: Center(
            child: Text('Borrador descartado', textAlign: TextAlign.center),
          ),
        ),
      );
    }
    final isFirstStep = _step == _RequestStep.description;
    final theme = Theme.of(context);
    final category = sampleCategories
        .where((entry) => entry.name == widget.categoryName)
        .firstOrNull;
    final tint = category?.tint ?? theme.colorScheme.primaryContainer;
    final labelSize = theme.textTheme.titleMedium?.fontSize ?? 16;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight:
            28 + MediaQuery.textScalerOf(context).scale(labelSize) * 2.5,
        backgroundColor: theme.brightness == Brightness.light
            ? tint
            : Color.alphaBlend(
                tint.withValues(alpha: .12),
                theme.colorScheme.surface,
              ),
        titleSpacing: 8,
        title: Row(
          children: [
            Image.asset(
              category?.asset ?? 'assets/brand/jorge.png',
              height: 48,
              width: 48,
              excludeFromSemantics: true,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'Solicitud de ${widget.categoryName}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.titleMedium,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            onPressed: _confirmDiscard,
            tooltip: 'Descartar borrador',
            icon: const Icon(Icons.delete_outline_rounded),
          ),
        ],
        leading: isFirstStep
            ? null
            : IconButton(
                onPressed: _back,
                tooltip: 'Volver',
                icon: const Icon(Icons.arrow_back_rounded),
              ),
      ),
      body: SafeArea(
        top: false,
        child: AnimatedSwitcher(
          duration: MediaQuery.disableAnimationsOf(context)
              ? Duration.zero
              : const Duration(milliseconds: 180),
          child: switch (_step) {
            _RequestStep.description => _DescriptionStep(
              key: const ValueKey('request-description'),
              controller: _descriptionController,
              guide: _guide,
              details: _categoryDetails(),
              preferredProviderName: _live ? null : _preferredProviderName,
              onAskJorge: widget.onAskJorge,
              onExplore: widget.onExplore,
              attachmentState: _sampleAttachmentState,
              onAddAttachment: _live ? null : _uploadSampleAttachment,
              onRemoveAttachment: () => setState(
                () => _sampleAttachmentState = _SampleAttachmentState.none,
              ),
              onContinue: _continue,
            ),
            _RequestStep.timing => _TimingStep(
              key: const ValueKey('request-timing'),
              selected: _timing,
              allowsUrgent: _rules.allowsUrgent,
              onSelected: (value) => setState(() => _timing = value),
              scheduledWindow: _scheduledWindow,
              onScheduledWindowSelected: (value) =>
                  setState(() => _scheduledWindow = value),
              onPickDay: _live ? _pickDay : null,
              onContinue: _continue,
            ),
            _RequestStep.modality => _ModalityStep(
              key: const ValueKey('request-modality'),
              selected: _modality,
              allowsOnline: _rules.modalities.contains(RequestModality.online),
              onSelected: (value) => setState(() => _modality = value),
              onContinue: _continue,
            ),
            _RequestStep.location => _LocationStep(
              key: const ValueKey('request-location'),
              controller: _locationController,
              number: _live ? _numberController : null,
              city: _live ? _cityController : null,
              arrivalInstructionsController: _arrivalInstructionsController,
              isForFamily: _isForFamily,
              recipientNameController: _recipientNameController,
              recipientContactController: _recipientContactController,
              onFamilyChanged: (value) => setState(() => _isForFamily = value),
              onContinue: _continue,
            ),
            _RequestStep.review => _ReviewStep(
              key: const ValueKey('request-review'),
              categoryName: widget.categoryName,
              description: _descriptionController.text.trim(),
              timing: _timing!,
              scheduledWindow: _scheduledWindow,
              modality: _modality!,
              location: _live
                  ? '${_locationController.text.trim()} ${_numberController.text.trim()}, ${_cityController.text.trim()}'
                  : _locationController.text.trim(),
              arrivalInstructions: _modality == RequestModality.atHome
                  ? _arrivalInstructionsController.text.trim()
                  : '',
              recipient: _isForFamily && _modality == RequestModality.atHome
                  ? _Recipient(
                      name: _recipientNameController.text.trim(),
                      contact: _recipientContactController.text.trim(),
                    )
                  : null,
              additionalDetails: _additionalDetails,
              onEditDescription: () =>
                  setState(() => _step = _RequestStep.description),
              onEditDetails: () =>
                  setState(() => _step = _RequestStep.description),
              onEditTiming: () => setState(() => _step = _RequestStep.timing),
              onEditLocation: () => setState(
                () => _step = _modality == RequestModality.online
                    ? _RequestStep.modality
                    : _RequestStep.location,
              ),
              onEditRecipient: () =>
                  setState(() => _step = _RequestStep.location),
              onSubmit: _submit,
              submitError: _submitError,
            ),
          },
        ),
      ),
    );
  }

  Widget? _categoryDetails() => switch (widget.categoryName) {
    'Mudanzas y fletes' => Column(
      children: [
        const SizedBox(height: 12),
        TextField(
          controller: _detailOneController,
          decoration: const InputDecoration(labelText: 'Qué necesitás mover'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _detailTwoController,
          decoration: const InputDecoration(labelText: 'Origen y destino'),
        ),
      ],
    ),
    'Clases particulares' => Column(
      children: [
        const SizedBox(height: 12),
        TextField(
          controller: _detailOneController,
          decoration: const InputDecoration(labelText: 'Materia o tema'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _detailTwoController,
          decoration: const InputDecoration(labelText: 'Nivel que buscás'),
        ),
      ],
    ),
    _ => null,
  };

  List<_ReviewDetail> get _additionalDetails => switch (widget.categoryName) {
    'Mudanzas y fletes' => [
      _ReviewDetail('Qué necesitás mover', _detailOneController.text.trim()),
      _ReviewDetail('Origen y destino', _detailTwoController.text.trim()),
    ],
    'Clases particulares' => [
      _ReviewDetail('Materia o tema', _detailOneController.text.trim()),
      _ReviewDetail('Nivel que buscás', _detailTwoController.text.trim()),
    ],
    _ => const [],
  };
}

class _RequestStepLayout extends StatelessWidget {
  const _RequestStepLayout({
    required this.title,
    required this.help,
    required this.child,
    this.action,
  });

  final String title;
  final String help;
  final Widget child;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 28, 24, 24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Semantics(
              header: true,
              child: Text(
                title,
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(help),
            const SizedBox(height: 28),
            child,
            if (action != null) ...[const SizedBox(height: 28), action!],
          ],
        ),
      ),
    );
  }
}

class _DescriptionStep extends StatelessWidget {
  const _DescriptionStep({
    super.key,
    required this.controller,
    required this.guide,
    required this.details,
    required this.preferredProviderName,
    required this.onAskJorge,
    required this.onExplore,
    required this.attachmentState,
    required this.onAddAttachment,
    required this.onRemoveAttachment,
    required this.onContinue,
  });

  final TextEditingController controller;
  final String guide;
  final Widget? details;
  final String? preferredProviderName;
  final VoidCallback? onAskJorge;
  final VoidCallback? onExplore;
  final _SampleAttachmentState attachmentState;
  final Future<void> Function()? onAddAttachment;
  final VoidCallback onRemoveAttachment;
  final VoidCallback onContinue;

  @override
  Widget build(BuildContext context) => _RequestStepLayout(
    title: 'Contanos qué necesitás',
    help: guide,
    action: FilledButton(onPressed: onContinue, child: const Text('Continuar')),
    child: Column(
      children: [
        if (preferredProviderName case final providerName?) ...[
          Text(
            'Preferencia solicitada: $providerName',
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
              color: Theme.of(context).colorScheme.primary,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 12),
        ],
        TextField(
          controller: controller,
          minLines: 4,
          maxLines: 6,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(
            labelText: 'Contanos qué necesitás',
            alignLabelWithHint: true,
          ),
        ),
        ?details,
        const SizedBox(height: 12),
        if (attachmentState == _SampleAttachmentState.ready)
          Row(
            children: [
              const Icon(Icons.image_outlined),
              const SizedBox(width: 8),
              const Expanded(child: Text('Imagen de muestra 1')),
              TextButton(
                onPressed: onRemoveAttachment,
                child: const Text('Quitar imagen'),
              ),
            ],
          )
        else if (attachmentState == _SampleAttachmentState.uploading)
          Semantics(
            liveRegion: true,
            child: Row(
              children: [
                SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                SizedBox(width: 12),
                Text('Cargando imagen…'),
              ],
            ),
          )
        else if (attachmentState == _SampleAttachmentState.failed)
          Semantics(
            liveRegion: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('No se pudo cargar la imagen.'),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: onAddAttachment,
                  child: const Text('Reintentar'),
                ),
                TextButton(
                  onPressed: onRemoveAttachment,
                  child: const Text('Quitar imagen'),
                ),
              ],
            ),
          )
        else if (onAddAttachment != null)
          TextButton.icon(
            onPressed: onAddAttachment,
            icon: const Icon(Icons.add_photo_alternate_outlined),
            label: const Text('Agregar imagen de muestra'),
          ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          children: [
            TextButton(
              onPressed: onAskJorge,
              child: const Text('Hablar con Jorge'),
            ),
            TextButton(
              onPressed: onExplore,
              child: const Text('Volver a Explorar'),
            ),
          ],
        ),
      ],
    ),
  );
}

class _TimingStep extends StatelessWidget {
  const _TimingStep({
    super.key,
    required this.selected,
    required this.allowsUrgent,
    required this.onSelected,
    required this.scheduledWindow,
    required this.onScheduledWindowSelected,
    this.onPickDay,
    required this.onContinue,
  });

  final RequestTiming? selected;
  final bool allowsUrgent;
  final ValueChanged<RequestTiming> onSelected;
  final String? scheduledWindow;
  final ValueChanged<String> onScheduledWindowSelected;
  final VoidCallback? onPickDay;
  final VoidCallback onContinue;

  @override
  Widget build(BuildContext context) => _RequestStepLayout(
    title: '¿Cuándo lo necesitás?',
    help: 'Elegí la urgencia. No confirma disponibilidad.',
    action: FilledButton(onPressed: onContinue, child: const Text('Continuar')),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (allowsUrgent) ...[
          _ChoiceButton(
            label: 'Urgente',
            description: 'Lo antes posible',
            selected: selected == RequestTiming.urgent,
            onPressed: () => onSelected(RequestTiming.urgent),
          ),
          const SizedBox(height: 12),
        ],
        _ChoiceButton(
          label: 'Programado',
          description: 'Elegís un momento más adelante',
          selected: selected == RequestTiming.scheduled,
          onPressed: () => onSelected(RequestTiming.scheduled),
        ),
        if (selected == RequestTiming.scheduled) ...[
          const SizedBox(height: 12),
          _ChoiceButton(
            label: onPickDay == null
                ? 'Mañana · 18 a 20 h'
                : scheduledWindow ?? 'Elegí un día',
            description: onPickDay == null
                ? 'Fecha y franja de muestra'
                : 'Elegí fecha y franja en la hora de Tandil',
            selected: scheduledWindow != null,
            onPressed:
                onPickDay ??
                () => onScheduledWindowSelected('Mañana · 18 a 20 h'),
          ),
        ],
      ],
    ),
  );
}

class _ModalityStep extends StatelessWidget {
  const _ModalityStep({
    super.key,
    required this.selected,
    required this.allowsOnline,
    required this.onSelected,
    required this.onContinue,
  });

  final RequestModality? selected;
  final bool allowsOnline;
  final ValueChanged<RequestModality> onSelected;
  final VoidCallback onContinue;

  @override
  Widget build(BuildContext context) => _RequestStepLayout(
    title: '¿Cómo querés resolverlo?',
    help: allowsOnline
        ? 'Elegí cómo preferís resolver la clase.'
        : 'Para este servicio, la atención es en tu domicilio.',
    action: FilledButton(onPressed: onContinue, child: const Text('Continuar')),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ChoiceButton(
          label: 'A domicilio',
          description: 'Solo se comparte para coordinar la visita',
          selected: selected == RequestModality.atHome,
          onPressed: () => onSelected(RequestModality.atHome),
        ),
        if (allowsOnline) ...[
          const SizedBox(height: 12),
          _ChoiceButton(
            label: 'Online',
            description: 'La coordinación se define después',
            selected: selected == RequestModality.online,
            onPressed: () => onSelected(RequestModality.online),
          ),
        ],
      ],
    ),
  );
}

class _LocationStep extends StatelessWidget {
  const _LocationStep({
    super.key,
    required this.controller,
    this.number,
    this.city,
    required this.arrivalInstructionsController,
    required this.isForFamily,
    required this.recipientNameController,
    required this.recipientContactController,
    required this.onFamilyChanged,
    required this.onContinue,
  });

  final TextEditingController controller;
  final TextEditingController? number;
  final TextEditingController? city;
  final TextEditingController arrivalInstructionsController;
  final bool isForFamily;
  final TextEditingController recipientNameController;
  final TextEditingController recipientContactController;
  final ValueChanged<bool> onFamilyChanged;
  final VoidCallback onContinue;

  @override
  Widget build(BuildContext context) => _RequestStepLayout(
    title: '¿Dónde lo necesitás?',
    help: 'Usamos esta referencia solo para coordinar el servicio.',
    action: FilledButton(
      onPressed: onContinue,
      child: const Text('Revisar solicitud'),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: controller,
          textCapitalization: TextCapitalization.words,
          maxLength: number == null ? null : 120,
          decoration: InputDecoration(
            labelText: number == null ? 'Zona o dirección aproximada' : 'Calle',
            hintText: number == null ? 'Ej.: Centro, Tandil' : null,
            counterText: '',
          ),
        ),
        if (number != null) ...[
          const SizedBox(height: 12),
          TextField(
            controller: number,
            maxLength: 120,
            decoration: const InputDecoration(
              labelText: 'Número',
              counterText: '',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: city,
            maxLength: 120,
            decoration: const InputDecoration(
              labelText: 'Ciudad',
              counterText: '',
            ),
          ),
        ],
        const SizedBox(height: 12),
        TextField(
          controller: arrivalInstructionsController,
          maxLength: 500,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(
            labelText: 'Indicaciones para llegar',
          ),
        ),
        const SizedBox(height: 20),
        SwitchListTile.adaptive(
          contentPadding: EdgeInsets.zero,
          title: const Text('Es para otra persona'),
          subtitle: const Text('Sumá un contacto para coordinar'),
          value: isForFamily,
          onChanged: onFamilyChanged,
        ),
        if (isForFamily) ...[
          const SizedBox(height: 12),
          TextField(
            controller: recipientNameController,
            maxLength: 120,
            textCapitalization: TextCapitalization.words,
            decoration: const InputDecoration(
              labelText: 'Nombre de quien recibe el servicio',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: recipientContactController,
            maxLength: 120,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(
              labelText: 'Contacto de quien recibe el servicio',
            ),
          ),
        ],
      ],
    ),
  );
}

class _ReviewStep extends StatelessWidget {
  const _ReviewStep({
    super.key,
    required this.categoryName,
    required this.description,
    required this.timing,
    required this.scheduledWindow,
    required this.modality,
    required this.location,
    required this.arrivalInstructions,
    required this.recipient,
    required this.additionalDetails,
    required this.onEditDescription,
    required this.onEditDetails,
    required this.onEditTiming,
    required this.onEditLocation,
    required this.onEditRecipient,
    required this.onSubmit,
    this.submitError,
  });

  final String categoryName;
  final String description;
  final RequestTiming timing;
  final String? scheduledWindow;
  final RequestModality modality;
  final String location;
  final String arrivalInstructions;
  final _Recipient? recipient;
  final List<_ReviewDetail> additionalDetails;
  final VoidCallback onEditDescription;
  final VoidCallback onEditDetails;
  final VoidCallback onEditTiming;
  final VoidCallback onEditLocation;
  final VoidCallback onEditRecipient;
  final VoidCallback onSubmit;
  final String? submitError;

  @override
  Widget build(BuildContext context) => _RequestStepLayout(
    title: 'Revisá tu solicitud',
    help: 'Revisá lo que contaste antes de seguir.',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ReviewLine(label: 'Servicio', value: categoryName),
        _ReviewLine(
          label: 'Necesidad',
          value: description,
          onEdit: onEditDescription,
        ),
        for (final detail in additionalDetails)
          if (detail.value.isNotEmpty)
            _ReviewLine(
              label: detail.label,
              value: detail.value,
              onEdit: onEditDetails,
            ),
        _ReviewLine(
          label: 'Momento',
          value: timing == RequestTiming.urgent
              ? 'Urgente · Lo antes posible'
              : 'Programado · $scheduledWindow',
          onEdit: onEditTiming,
        ),
        _ReviewLine(
          label: modality == RequestModality.online ? 'Canal' : 'Lugar',
          value: modality == RequestModality.online
              ? 'Online · Se coordina después'
              : 'A domicilio · $location',
          onEdit: onEditLocation,
        ),
        if (arrivalInstructions.isNotEmpty)
          _ReviewLine(label: 'Indicaciones', value: arrivalInstructions),
        if (recipient != null)
          _ReviewLine(
            label: 'Recibe el servicio',
            value: '${recipient!.name} · ${recipient!.contact}',
            onEdit: onEditRecipient,
          ),
        const SizedBox(height: 20),
        Semantics(
          liveRegion: true,
          child: Text(
            'Todavía no se envía ni se contrata nada.',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              color: Theme.of(context).colorScheme.primary,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: onSubmit,
          child: const Text('Enviar solicitud'),
        ),
        if (submitError != null)
          Semantics(liveRegion: true, child: Text(submitError!)),
      ],
    ),
  );
}

class _Recipient {
  const _Recipient({required this.name, required this.contact});

  final String name;
  final String contact;
}

class _ReviewDetail {
  const _ReviewDetail(this.label, this.value);

  final String label;
  final String value;
}

class _ReviewLine extends StatelessWidget {
  const _ReviewLine({required this.label, required this.value, this.onEdit});

  final String label;
  final String value;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 20),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: Theme.of(context).textTheme.labelLarge),
              const SizedBox(height: 4),
              Text(
                value,
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
            ],
          ),
        ),
        if (onEdit != null)
          Semantics(
            container: true,
            button: true,
            label: 'Editar ${label.toLowerCase()}',
            onTap: onEdit,
            child: ExcludeSemantics(
              child: TextButton(onPressed: onEdit, child: const Text('Editar')),
            ),
          ),
      ],
    ),
  );
}

class _ChoiceButton extends StatelessWidget {
  const _ChoiceButton({
    required this.label,
    required this.description,
    required this.selected,
    required this.onPressed,
  });

  final String label;
  final String description;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Semantics(
      selected: selected,
      button: true,
      label: '$label. $description',
      child: Material(
        color: selected ? colors.primaryContainer : colors.surface,
        shape: ContinuousRectangleBorder(
          borderRadius: BorderRadius.circular(28),
        ),
        child: InkWell(
          onTap: onPressed,
          customBorder: ContinuousRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 72),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          label,
                          style: Theme.of(context).textTheme.titleMedium
                              ?.copyWith(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 2),
                        Text(description),
                      ],
                    ),
                  ),
                  if (selected)
                    Icon(Icons.check_circle_rounded, color: colors.primary),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
