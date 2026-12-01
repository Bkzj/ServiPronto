import 'package:flutter/material.dart';

class RequestConfirmation extends StatelessWidget {
  const RequestConfirmation({
    super.key,
    required this.categoryName,
    this.live = false,
  });

  final String categoryName;
  final bool live;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Stack(
                  alignment: Alignment.bottomRight,
                  children: [
                    ClipOval(
                      child: Image.asset(
                        'assets/brand/jorge.png',
                        width: 92,
                        height: 92,
                        excludeFromSemantics: true,
                      ),
                    ),
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: theme.colorScheme.primary,
                      child: Icon(
                        Icons.check_rounded,
                        color: theme.colorScheme.onPrimary,
                        size: 23,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                Semantics(
                  header: true,
                  child: Text(
                    'Solicitud enviada',
                    style: theme.textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.w900,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  live
                      ? 'Podés ver tu pedido de $categoryName en Actividad.'
                      : 'Guardamos tu pedido de $categoryName para continuar cuando estén disponibles las siguientes etapas.',
                  style: theme.textTheme.bodyLarge,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                Text(
                  'Todavía no confirma visita, proveedor, precio ni cobro.',
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: theme.colorScheme.primary,
                    fontWeight: FontWeight.w800,
                  ),
                  textAlign: TextAlign.center,
                ),
                if (live) ...[
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Ver en Actividad'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
