# Del alta al trabajo en la app

Flutter usa sesiones APP verificadas, consulta las categorías habilitadas y guarda los pasos del perfil en PostgreSQL. Una cuenta profesional nueva genera un borrador al confirmar el teléfono. El panel revisa la versión presentada. Solo un profesional aprobado entra en la bandeja de oportunidades.

El cliente confirma el envío de su solicitud. Una respuesta ambigua permite reintentar con la misma clave y contenido durante la sesión. En Actividad, publicar requiere aceptar la versión vigente del consentimiento. El proveedor registra su interés, el titular revisa su presentación y elige. Ambos recuperan el trabajo privado pendiente de coordinación.

## Prueba local

En el emulador Android, el APK de depuración consulta `http://10.0.2.2:3000/api/v1`. Para otro destino se usa `--dart-define=API_BASE_URL=...`. El panel está en `http://localhost:5173`. El registro de la app y el acceso administrativo usan cuentas distintas.

En Docker de desarrollo, `PHONE_VERIFICATION_LOCAL_ENABLED=true` y `LOG_LEVEL=debug` permiten consultar el código temporal en los logs locales del servicio api. La difusión de prueba requiere `OPPORTUNITIES_TEST_ENABLED=true`, categoría habilitada y autorización por rubro. La sesión móvil vence o se cierra al reiniciar la app. Los perfiles, las solicitudes, los intereses y la elección se recuperan al volver a ingresar.

## Verificación

La prueba de integración en `apps/api/test/postgres/mobile-journey.postgres-spec.ts` inicia NestJS en un puerto efímero y llama al cliente Dart contra PostgreSQL descartable. Para incluirla en el runner `apps/api/test/postgres/run-isolated.ps1`, definir `FLUTTER_DART_BIN` con la ruta absoluta al ejecutable del SDK de Dart y ejecutar previamente `flutter pub get` en el proyecto móvil. La entrega del código telefónico se simula solo en esa prueba.
