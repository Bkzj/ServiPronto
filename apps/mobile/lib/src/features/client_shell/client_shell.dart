import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'category_tiles.dart';
import 'live_catalog.dart';

import '../activity/client_activity_tab.dart';
import 'explore_tab.dart';
import 'home_tab.dart';
import 'profile_tab.dart';
import '../jorge/jorge_chat_tab.dart';
import '../notifications/notification_center.dart';
import '../service_request/service_request_flow.dart';
import '../service_request/request_draft.dart';

enum ClientDestination {
  inicio('Inicio', 'Ir a Inicio', Icons.home_rounded),
  explorar('Explorar', 'Ir a Explorar', Icons.search_rounded),
  jorge('Jorge', 'Hablar con Jorge', Icons.auto_awesome_rounded),
  actividad('Actividad', 'Ir a Actividad', Icons.receipt_long_rounded),
  perfil('Perfil', 'Ir a Perfil', Icons.person_rounded);

  const ClientDestination(this.title, this.navigationLabel, this.icon);

  final String title;
  final String navigationLabel;
  final IconData icon;
}

class ClientShell extends StatefulWidget {
  const ClientShell({super.key, this.api});
  final Dio? api;

  @override
  State<ClientShell> createState() => _ClientShellState();
}

class _ClientShellState extends State<ClientShell> {
  var _selectedIndex = 0;
  var _exploreQuery = '';
  late Future<List<SampleCategory>> _catalog = loadCatalog(widget.api!);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(child: _page()),
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(10, 3, 10, 6),
        child: Material(
          color: const Color(0xff193951),
          elevation: 3,
          shadowColor: Colors.black26,
          clipBehavior: Clip.antiAlias,
          shape: ContinuousRectangleBorder(
            borderRadius: BorderRadius.circular(38),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 3, vertical: 4),
            child: Row(
              children: [
                for (final destination in ClientDestination.values)
                  Expanded(child: _navigationDestination(destination)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _page() {
    if (widget.api == null ||
        _selectedIndex > ClientDestination.explorar.index) {
      return _destinationBody(sampleCategories);
    }
    return FutureBuilder<List<SampleCategory>>(
      future: _catalog,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError) {
          return Center(
            child: TextButton.icon(
              onPressed: () =>
                  setState(() => _catalog = loadCatalog(widget.api!)),
              icon: const Icon(Icons.refresh),
              label: const Text('Reintentar cargar los servicios'),
            ),
          );
        }
        return _destinationBody(snapshot.requireData);
      },
    );
  }

  Widget _destinationBody(List<SampleCategory> categories) =>
      switch (ClientDestination.values[_selectedIndex]) {
        ClientDestination.inicio => HomeTab(
          categories: categories,
          onExplore: (query) {
            setState(() {
              _exploreQuery = query;
              _selectedIndex = ClientDestination.explorar.index;
            });
          },
          onOpenNotifications: _openNotifications,
        ),
        ClientDestination.explorar => ExploreTab(
          categories: categories,
          query: _exploreQuery,
          onQueryChanged: (query) => setState(() => _exploreQuery = query),
          onAskJorge: () =>
              setState(() => _selectedIndex = ClientDestination.jorge.index),
          onRequestCategory: _openServiceRequest,
        ),
        ClientDestination.jorge => JorgeChatTab(
          responseAvailable: widget.api == null,
          attachmentAvailable: widget.api == null,
          onExploreCategories: _openExplore,
          onSearchService: _openExplore,
        ),
        ClientDestination.actividad => ClientActivityTab(
          api: widget.api,
          onExplore: _openExplore,
        ),
        ClientDestination.perfil => ProfileTab(api: widget.api),
      };

  void _openExplore() =>
      setState(() => _selectedIndex = ClientDestination.explorar.index);

  void _openServiceRequest(SampleCategory category) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ServiceRequestFlow(
          api: widget.api,
          categoryId: category.id,
          onCreated: (_) {
            if (mounted) {
              setState(
                () => _selectedIndex = ClientDestination.actividad.index,
              );
            }
          },
          categoryName: category.name,
          categoryRules: RequestCategoryRules.forName(category.name),
          origin: const RequestOrigin.category(),
          onAskJorge: () {
            Navigator.of(context).pop();
            setState(() => _selectedIndex = ClientDestination.jorge.index);
          },
          onExplore: () => Navigator.of(context).pop(),
        ),
      ),
    );
  }

  void _openNotifications() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => NotificationCenter(showSamples: widget.api == null),
      ),
    );
  }

  Widget _navigationDestination(ClientDestination destination) {
    final theme = Theme.of(context);
    const accent = Color(0xffffb472);
    const muted = Color(0xffc5d8e5);
    final selected = destination.index == _selectedIndex;
    final isJorge = destination == ClientDestination.jorge;
    final duration = MediaQuery.disableAnimationsOf(context)
        ? Duration.zero
        : const Duration(milliseconds: 180);
    void select() => setState(() => _selectedIndex = destination.index);

    return Semantics(
      label: destination.navigationLabel,
      button: true,
      selected: selected,
      onTap: select,
      excludeSemantics: true,
      child: InkWell(
        onTap: select,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 3),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                height: 43,
                child: Center(
                  child: isJorge
                      ? AnimatedScale(
                          scale: selected ? 1 : 0.92,
                          duration: duration,
                          curve: Curves.easeOutCubic,
                          child: DecoratedBox(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: accent,
                            ),
                            child: Padding(
                              padding: const EdgeInsets.all(3),
                              child: selected
                                  ? SizedBox.square(
                                      dimension: 40,
                                      child: Icon(
                                        Icons.chat_bubble_outline_rounded,
                                        color: const Color(0xff193951),
                                      ),
                                    )
                                  : ClipOval(
                                      child: Image.asset(
                                        'assets/brand/jorge.png',
                                        width: 40,
                                        height: 40,
                                        fit: BoxFit.cover,
                                      ),
                                    ),
                            ),
                          ),
                        )
                      : AnimatedContainer(
                          duration: duration,
                          curve: Curves.easeOut,
                          width: selected ? 48 : 36,
                          height: 29,
                          decoration: ShapeDecoration(
                            color: selected
                                ? const Color(0xff335872)
                                : Colors.transparent,
                            shape: const StadiumBorder(),
                          ),
                          child: Icon(
                            destination.icon,
                            size: 23,
                            color: selected ? Colors.white : muted,
                          ),
                        ),
                ),
              ),
              Text(
                destination.title,
                textAlign: TextAlign.center,
                style: theme.textTheme.labelSmall?.copyWith(
                  fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                  color: selected ? accent : muted,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
