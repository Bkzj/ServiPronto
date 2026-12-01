import 'package:flutter/widgets.dart';

class AppSessionScope extends InheritedWidget {
  const AppSessionScope({
    super.key,
    required this.signOut,
    required super.child,
  });
  final VoidCallback signOut;

  static VoidCallback? maybeSignOut(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AppSessionScope>()?.signOut;

  @override
  bool updateShouldNotify(AppSessionScope oldWidget) =>
      signOut != oldWidget.signOut;
}
