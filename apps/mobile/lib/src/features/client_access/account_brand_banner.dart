import 'package:flutter/material.dart';

/// Cabecera de marca para el acceso y el alta progresiva del cliente.
class AccountBrandBanner extends StatelessWidget {
  const AccountBrandBanner({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Material(
      shape: ContinuousRectangleBorder(borderRadius: BorderRadius.circular(38)),
      color: theme.brightness == Brightness.light
          ? const Color(0xffe0edfb)
          : colors.surfaceContainerHigh,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
        child: Row(
          children: [
            Expanded(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: 'Servi',
                        style: TextStyle(color: colors.primary),
                      ),
                      TextSpan(
                        text: 'Pronto',
                        style: TextStyle(
                          color: theme.brightness == Brightness.light
                              ? const Color(0xffa5470c)
                              : colors.secondary,
                        ),
                      ),
                    ],
                  ),
                  semanticsLabel: 'ServiPronto',
                  style: theme.textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            ClipOval(
              child: Image.asset(
                'assets/brand/jorge.png',
                width: 56,
                height: 56,
                excludeFromSemantics: true,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
