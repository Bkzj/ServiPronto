# Acceso social en Android e iOS

ServiPronto usa el navegador del sistema y AppAuth para obtener una identidad de Google, Apple o Facebook mediante Auth0 y Authorization Code con PKCE. La API valida el token y mantiene la verificación del teléfono de la cuenta activa asociada al correo verificado. Si el correo verificado es nuevo, la app pide elegir cliente o proveedor y confirmar el celular. El servidor toma el correo del token validado. El alta social no requiere contraseña; para volver a entrar se elige el proveedor de identidad.

## Configuración

1. En Auth0, registrar una aplicación de tipo **Native**, habilitar **Authorization Code** y elegir **None** como método de autenticación del endpoint de tokens.
2. Agregar `ar.com.servipronto.servipronto:/oauth/callback` en **Allowed Callback URLs** de la aplicación. Android e iOS usan la misma URI exacta.
3. En **Authentication → Social**, habilitar las conexiones `google-oauth2`, `apple` y `facebook` para esa aplicación. Para cada proveedor, cargar en Auth0 las credenciales de ServiPronto y registrar en su consola la URL de retorno indicada por Auth0.
4. Configurar `AUTH0_DOMAIN` (solo el host) y `AUTH0_CLIENT_ID` en el entorno de la API y reiniciar su proceso. Compilar Flutter con los mismos valores públicos desde `apps/mobile`.

```shell
flutter run --dart-define=AUTH0_DOMAIN=tu-tenant.region.auth0.com --dart-define=AUTH0_CLIENT_ID=tu_client_id_publico
```

Los secretos de los proveedores se cargan únicamente en la consola de Auth0. Para validar la configuración, iniciar sesión con una cuenta de prueba cuyo correo verificado coincida con una cuenta activa de ServiPronto y completar el código telefónico. Si Apple usa un correo privado, debe coincidir con el registrado en ServiPronto.

[AppAuth para Flutter](https://pub.dev/packages/flutter_appauth) · [Aplicaciones móviles y conexiones sociales en Auth0](https://developer.auth0.com/resources/guides/mobile/flutter/basic-authentication)
