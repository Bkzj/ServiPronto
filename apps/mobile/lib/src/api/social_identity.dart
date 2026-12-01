import 'package:flutter/foundation.dart';
import 'package:flutter_appauth/flutter_appauth.dart';

const _domain = String.fromEnvironment('AUTH0_DOMAIN');
const _clientId = String.fromEnvironment('AUTH0_CLIENT_ID');
const _redirect = 'ar.com.servipronto.servipronto:/oauth/callback';
const _connections = {'google-oauth2', 'apple', 'facebook'};

bool get socialLoginConfigured =>
    !kIsWeb &&
    (defaultTargetPlatform == TargetPlatform.android ||
        defaultTargetPlatform == TargetPlatform.iOS) &&
    _clientId.isNotEmpty &&
    RegExp(r'^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$').hasMatch(_domain);

/// Opens the provider in the system browser. The backend verifies this token
/// before issuing its own phone challenge. Cancellation returns null.
Future<String?> acquireSocialIdToken(String connection) async {
  if (!_connections.contains(connection)) {
    throw ArgumentError.value(connection, 'connection');
  }
  if (!socialLoginConfigured) {
    throw StateError('El ingreso social está pendiente de configuración.');
  }
  try {
    final response = await const FlutterAppAuth().authorizeAndExchangeCode(
      AuthorizationTokenRequest(
        _clientId,
        _redirect,
        discoveryUrl: 'https://$_domain/.well-known/openid-configuration',
        scopes: const ['openid', 'email'],
        additionalParameters: {'connection': connection},
      ),
    );
    final token = response.idToken;
    if (token == null || token.isEmpty) {
      throw const FormatException('Falta la verificación del proveedor.');
    }
    return token;
  } on FlutterAppAuthUserCancelledException {
    return null;
  }
}
