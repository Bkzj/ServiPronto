import 'package:flutter/material.dart';

enum SocialMethod {
  google('Google', 'google-oauth2'),
  apple('Apple', 'apple'),
  facebook('Facebook', 'facebook');

  const SocialMethod(this.label, this.connection);
  final String label;
  final String connection;
}

class AccessMethods extends StatelessWidget {
  const AccessMethods({
    super.key,
    required this.onSocial,
    required this.onOther,
    required this.busy,
    this.error,
  });
  final ValueChanged<SocialMethod> onSocial;
  final VoidCallback onOther;
  final bool busy;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 20),
      children: [
        Semantics(
          header: true,
          child: Text(
            'Elegí cómo querés ingresar',
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineSmall,
          ),
        ),
        const SizedBox(height: 18),
        for (final method in SocialMethod.values) ...[
          FilledButton.icon(
            onPressed: busy ? null : () => onSocial(method),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
              backgroundColor: switch (method) {
                SocialMethod.google => Colors.white,
                SocialMethod.apple => Colors.black,
                SocialMethod.facebook => const Color(0xff1864d8),
              },
              foregroundColor: method == SocialMethod.google
                  ? const Color(0xff202124)
                  : Colors.white,
              shape: const StadiumBorder(),
            ),
            icon: switch (method) {
              SocialMethod.google => Image.asset(
                'assets/brands/google_signin.png',
                width: 24,
                height: 24,
                excludeFromSemantics: true,
              ),
              SocialMethod.apple => const Icon(Icons.apple, size: 26),
              SocialMethod.facebook => const Icon(Icons.facebook, size: 25),
            },
            label: Text('Continuar con ${method.label}'),
          ),
          const SizedBox(height: 9),
        ],
        FilledButton.tonal(
          onPressed: busy ? null : onOther,
          style: FilledButton.styleFrom(
            shape: const StadiumBorder(),
            minimumSize: const Size.fromHeight(52),
            foregroundColor: theme.colorScheme.onSurface,
            backgroundColor: theme.colorScheme.surfaceContainerHighest,
          ),
          child: const Text('Otro método'),
        ),
        if (busy)
          const Padding(
            padding: EdgeInsets.only(top: 12),
            child: LinearProgressIndicator(),
          ),
        if (error != null)
          Semantics(
            liveRegion: true,
            child: Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(
                error!,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.error,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
