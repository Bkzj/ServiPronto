import 'package:flutter/material.dart';

import 'comic_bubble.dart';

class JorgeChatTab extends StatefulWidget {
  const JorgeChatTab({
    super.key,
    this.onExploreCategories,
    this.onSearchService,
    this.responseAvailable = true,
    this.attachmentAvailable = true,
  });

  final VoidCallback? onExploreCategories;
  final VoidCallback? onSearchService;
  final bool responseAvailable;
  final bool attachmentAvailable;

  @override
  State<JorgeChatTab> createState() => _JorgeChatTabState();
}

class _JorgeChatTabState extends State<JorgeChatTab> {
  final _messageController = TextEditingController();
  final List<_ChatEntry> _entries = [];
  final _stage = GlobalKey();
  final _portraitSlot = GlobalKey();
  Rect? _portraitRect;

  void _measurePortrait() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final stage = _stage.currentContext?.findRenderObject() as RenderBox?;
      final slot =
          _portraitSlot.currentContext?.findRenderObject() as RenderBox?;
      if (stage == null || slot == null || !slot.hasSize) return;
      final target =
          slot.localToGlobal(Offset.zero, ancestor: stage) & slot.size;
      if (target != _portraitRect) setState(() => _portraitRect = target);
    });
  }

  final _latest = GlobalKey();
  var _hasSampleAttachment = false;
  var _showRecommendation = false;
  String? _attachmentError;

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  void _sendMessage() {
    final message = _messageController.text.trim();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = _latest.currentContext;
      if (mounted && target != null && _entries.length > 2) {
        Scrollable.ensureVisible(
          target,
          alignment: .2,
          duration: MediaQuery.disableAnimationsOf(context)
              ? Duration.zero
              : const Duration(milliseconds: 240),
        );
      }
    });
    if (message.isEmpty) {
      setState(
        () => _entries.add(
          const _ChatEntry.error('Contame qué pasó en una frase corta.'),
        ),
      );
      return;
    }

    setState(() {
      _entries.add(_ChatEntry.client(message));
      _messageController.clear();
      final normalized = message.toLowerCase();
      if (normalized.contains('olor a gas') ||
          normalized.contains('me mareo')) {
        _entries.add(
          const _ChatEntry.jorge(
            'Por seguridad, alejate del lugar y llamá a emergencias o a un servicio de gas habilitado. No puedo hacer un diagnóstico.',
          ),
        );
        return;
      }
      if (!widget.responseAvailable) {
        _entries.add(
          const _ChatEntry.error(
            'Ahora no puedo responder desde acá.\nNo envié ninguna solicitud.',
          ),
        );
        return;
      }
      _entries.add(
        const _ChatEntry.jorge(
          'Entiendo. Contame si es en toda la casa o solo en un ambiente.',
        ),
      );
      _showRecommendation = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    final latestReply = _entries.lastIndexWhere(
      (entry) => entry.kind != _ChatEntryKind.client,
    );
    _measurePortrait();
    final dark = theme.brightness == Brightness.dark;
    return ColoredBox(
      color: dark ? const Color(0xff172331) : const Color(0xfffffaf4),
      child: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: CustomPaint(
                painter: ComicPaper(colors.onSurface.withValues(alpha: .08)),
                child: LayoutBuilder(
                  builder: (context, bounds) => SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
                    child: NotificationListener<SizeChangedLayoutNotification>(
                      onNotification: (_) {
                        _measurePortrait();
                        return false;
                      },
                      child: Stack(
                        key: _stage,
                        clipBehavior: Clip.none,
                        children: [
                          SizeChangedLayoutNotifier(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                if (latestReply < 0)
                                  _WelcomeScene(
                                    height: bounds.maxHeight,
                                    slot: _portraitSlot,
                                    compact:
                                        _hasSampleAttachment ||
                                        _attachmentError != null,
                                  ),
                                if (_attachmentError case final error?) ...[
                                  const SizedBox(height: 12),
                                  _MessageBubble(
                                    entry: _ChatEntry.error(error),
                                  ),
                                ],
                                if (_hasSampleAttachment) ...[
                                  const SizedBox(height: 12),
                                  _SampleAttachment(
                                    onRemove: () => setState(
                                      () => _hasSampleAttachment = false,
                                    ),
                                  ),
                                ],
                                for (final (i, entry) in _entries.indexed) ...[
                                  const SizedBox(height: 12),
                                  if (i == _entries.length - 1)
                                    SizedBox(key: _latest),
                                  _MessageBubble(
                                    key: ValueKey(i),
                                    entry: entry,
                                  ),
                                  if (i == latestReply)
                                    Align(
                                      alignment: Alignment.centerLeft,
                                      child: SizedBox.square(
                                        key: _portraitSlot,
                                        dimension: 48,
                                      ),
                                    ),
                                ],
                                if (_showRecommendation) ...[
                                  const SizedBox(height: 12),
                                  Text(
                                    'Es una orientación. No confirma disponibilidad ni crea una solicitud.',
                                    style: theme.textTheme.bodySmall,
                                  ),
                                  const SizedBox(height: 8),
                                  _RecommendationCard(
                                    onExplore: widget.onExploreCategories,
                                  ),
                                  const SizedBox(height: 8),
                                  _RecommendationCard(
                                    title: 'También podés explorar plomería',
                                    actionLabel: 'Explorar plomería',
                                    illustration:
                                        'assets/categories/plomeria.png',
                                    onExplore: widget.onExploreCategories,
                                  ),
                                ],
                                if (_entries.any(
                                  (entry) => entry.kind == _ChatEntryKind.error,
                                ))
                                  TextButton(
                                    onPressed: () {
                                      setState(
                                        () => _entries.removeWhere(
                                          (entry) =>
                                              entry.kind ==
                                              _ChatEntryKind.error,
                                        ),
                                      );
                                    },
                                    child: const Text('Reintentar'),
                                  ),
                                if (widget.onExploreCategories != null ||
                                    widget.onSearchService != null) ...[
                                  const SizedBox(height: 12),
                                  Wrap(
                                    alignment: WrapAlignment.center,
                                    spacing: 8,
                                    runSpacing: 4,
                                    children: [
                                      if (widget.onExploreCategories != null)
                                        FilledButton.tonalIcon(
                                          icon: const Icon(
                                            Icons.grid_view_rounded,
                                            size: 17,
                                          ),
                                          onPressed: widget.onExploreCategories,
                                          label: const Text(
                                            'Explorar categorías',
                                          ),
                                        ),
                                      if (widget.onSearchService != null)
                                        TextButton(
                                          onPressed: widget.onSearchService,
                                          child: const Text(
                                            'Buscar un servicio',
                                          ),
                                        ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          ),
                          if (_portraitRect case final rect?)
                            AnimatedPositioned.fromRect(
                              rect: rect,
                              duration: MediaQuery.disableAnimationsOf(context)
                                  ? Duration.zero
                                  : const Duration(milliseconds: 460),
                              curve: Curves.easeInOutCubic,
                              child: IgnorePointer(
                                child: ClipOval(
                                  child: Image.asset(
                                    'assets/brand/jorge.png',
                                    fit: BoxFit.contain,
                                    semanticLabel:
                                        'Jorge, asistente de ServiPronto',
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
              child: DecoratedBox(
                decoration: ShapeDecoration(
                  color: colors.surface,
                  shadows: [
                    BoxShadow(
                      color: colors.shadow.withValues(alpha: .12),
                      blurRadius: 14,
                      offset: const Offset(0, 3),
                    ),
                  ],
                  shape: ContinuousRectangleBorder(
                    borderRadius: BorderRadius.circular(28),
                  ),
                ),
                child: Row(
                  children: [
                    IconButton(
                      onPressed: () => setState(() {
                        if (widget.attachmentAvailable) {
                          _hasSampleAttachment = true;
                          _attachmentError = null;
                        } else {
                          _attachmentError =
                              'No pude preparar esa foto. Podés seguir escribiendo o intentar otra.';
                        }
                      }),
                      tooltip: 'Adjuntar foto de muestra',
                      icon: const Icon(Icons.add_photo_alternate_outlined),
                    ),
                    Expanded(
                      child: Semantics(
                        label: 'Contale a Jorge qué pasó',
                        textField: true,
                        child: TextField(
                          controller: _messageController,
                          style: TextStyle(
                            fontFamily: 'PatrickHand',
                            fontSize: 22,
                            height: 1.25,
                            letterSpacing: 0,
                            color: colors.onSurface,
                          ),
                          minLines: 1,
                          maxLines: 3,
                          textInputAction: TextInputAction.send,
                          onSubmitted: (_) => _sendMessage(),
                          decoration: const InputDecoration(
                            hintText: 'Contale qué pasó',
                            filled: false,
                            border: InputBorder.none,
                          ),
                        ),
                      ),
                    ),
                    IconButton.filled(
                      onPressed: _sendMessage,
                      tooltip: 'Enviar mensaje a Jorge',
                      icon: const Icon(Icons.arrow_upward_rounded),
                    ),
                    const SizedBox(width: 4),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WelcomeScene extends StatelessWidget {
  const _WelcomeScene({
    required this.height,
    required this.slot,
    required this.compact,
  });
  final double height;
  final Key slot;
  final bool compact;
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final size = compact
        ? 48.0
        : (height * (height < 520 ? .25 : .39)).clamp(104.0, 252.0);
    return Column(
      children: [
        if (!compact) ...[
          SizedBox(height: height * (height < 520 ? .015 : .08)),
          ComicBubble(
            centerTail: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Hola, soy Jorge',
                  style: theme.textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  '¿Qué necesitás resolver? Contame y te ayudo a encontrar el oficio indicado.',
                ),
              ],
            ),
          ),
        ],
        Align(
          alignment: compact ? Alignment.centerLeft : Alignment.center,
          child: SizedBox.square(key: slot, dimension: size),
        ),
        const SizedBox(height: 14),
      ],
    );
  }
}

class _RecommendationCard extends StatelessWidget {
  const _RecommendationCard({
    this.onExplore,
    this.title = 'Podría ser electricidad',
    this.actionLabel = 'Ver electricidad',
    this.illustration = 'assets/categories/electricidad.png',
  });

  final VoidCallback? onExplore;
  final String title;
  final String actionLabel;
  final String illustration;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    return Semantics(
      container: true,
      label: 'Recomendación orientativa de Jorge',
      child: DecoratedBox(
        decoration: ShapeDecoration(
          color: colors.surfaceContainerHigh,
          shape: ContinuousRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    if (onExplore != null)
                      TextButton.icon(
                        onPressed: onExplore,
                        icon: const Icon(Icons.search_rounded),
                        label: Text(actionLabel),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Image.asset(
                illustration,
                width: 62,
                height: 62,
                excludeFromSemantics: true,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _JorgeBubble extends StatelessWidget {
  const _JorgeBubble({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Align(
      alignment: Alignment.centerLeft,
      child: DecoratedBox(
        decoration: ShapeDecoration(
          color: colors.secondaryContainer,
          shape: ContinuousRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
        ),
        child: Padding(padding: const EdgeInsets.all(16), child: child),
      ),
    );
  }
}

class _MessageBubble extends StatelessWidget {
  const _MessageBubble({super.key, required this.entry});
  final _ChatEntry entry;
  @override
  Widget build(BuildContext context) => ComicBubble(
    client: entry.kind == _ChatEntryKind.client,
    error: entry.kind == _ChatEntryKind.error,
    child: Text(entry.message),
  );
}

class _SampleAttachment extends StatelessWidget {
  const _SampleAttachment({required this.onRemove});

  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Semantics(
      label: 'Foto de muestra adjunta',
      image: true,
      child: ExcludeSemantics(
        child: _JorgeBubble(
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.image_outlined, color: colors.secondary),
              const SizedBox(width: 10),
              const Text('Foto de muestra'),
              TextButton(onPressed: onRemove, child: const Text('Quitar foto')),
            ],
          ),
        ),
      ),
    );
  }
}

enum _ChatEntryKind { client, jorge, error }

class _ChatEntry {
  const _ChatEntry.client(this.message) : kind = _ChatEntryKind.client;
  const _ChatEntry.jorge(this.message) : kind = _ChatEntryKind.jorge;
  const _ChatEntry.error(this.message) : kind = _ChatEntryKind.error;

  final String message;
  final _ChatEntryKind kind;
}
