import 'package:flutter/material.dart';

/// Variante cálida para las superficies de trabajo del proveedor.
class ProviderTheme extends StatelessWidget {
  const ProviderTheme({super.key, required this.builder});

  final WidgetBuilder builder;

  @override
  Widget build(BuildContext context) {
    final base = Theme.of(context);
    final dark = base.brightness == Brightness.dark;
    final colors = base.colorScheme.copyWith(
      primary: dark ? const Color(0xffffb779) : const Color(0xff9f4300),
      onPrimary: dark ? const Color(0xff432001) : Colors.white,
      primaryContainer: dark
          ? const Color(0xff603616)
          : const Color(0xffffdfbd),
      onPrimaryContainer: dark
          ? const Color(0xffffdfbd)
          : const Color(0xff4b270c),
      secondary: dark ? const Color(0xff93ceff) : const Color(0xff175c92),
      secondaryContainer: dark
          ? const Color(0xff1b3d54)
          : const Color(0xffdeeffc),
      onSecondaryContainer: dark
          ? const Color(0xffdeeffc)
          : const Color(0xff173a52),
    );
    return Theme(
      data: base.copyWith(
        colorScheme: colors,
        scaffoldBackgroundColor: dark
            ? const Color(0xff211e1b)
            : const Color(0xfffff8f1),
      ),
      child: Builder(builder: builder),
    );
  }
}
