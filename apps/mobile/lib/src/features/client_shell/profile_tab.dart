import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../client_access/client_profile_flow.dart';

import '../client_access/client_profile_banner.dart';

class ProfileTab extends StatefulWidget {
  const ProfileTab({super.key, this.api});
  final Dio? api;
  @override
  State<ProfileTab> createState() => _ProfileTabState();
}

class _ProfileTabState extends State<ProfileTab> {
  var _showsNextStep = false;
  @override
  Widget build(BuildContext context) {
    if (widget.api case final api?) return ClientProfileFlow(api: api);
    final theme = Theme.of(context);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 760),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
          children: [
            const ClientProfileBanner(),
            const SizedBox(height: 20),
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Empezá con tus datos básicos',
                      style: theme.textTheme.titleLarge,
                    ),
                    const SizedBox(height: 12),
                    if (_showsNextStep)
                      Semantics(
                        liveRegion: true,
                        child: ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: Icon(
                            Icons.phone_android_rounded,
                            color: theme.colorScheme.primary,
                          ),
                          title: Text(
                            'Próximo: confirmá tu teléfono',
                            style: theme.textTheme.titleMedium,
                          ),
                        ),
                      )
                    else
                      FilledButton.tonalIcon(
                        onPressed: () => setState(() => _showsNextStep = true),
                        icon: const Icon(Icons.arrow_forward_rounded),
                        label: const Text('Ver lo que falta'),
                      ),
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
