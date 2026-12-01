# ServiPronto

Marketplace de servicios para hogares, con lanzamiento inicial en Tandil y Jorge, el castor de la marca, como asistente opcional para clientes y proveedores.

**Estado al 14 de septiembre de 2026:** descubrimiento inicial cerrado y primera base técnica implementada. El entorno local incluye API NestJS, PostgreSQL persistente y panel React en Docker; la aplicación Flutter comparte proyecto Android/iOS. Hay acceso administrativo real, límites iniciales de módulos y un gateway desacoplado para Jorge. Esto es una fundación demostrable, no el marketplace completo ni una beta pública.

## Empezar por acá

- [Documento central del producto](docs/PRODUCTO.md): visión, experiencias, reglas de negocio, diseño y alcance.
- [Decisiones, evolución y pendientes](docs/DECISIONES.md): qué confirmó el fundador, qué cambió, qué sigue como propuesta y qué requiere investigación.
- [Arquitectura independiente de Jorge](docs/ARQUITECTURA_JORGE.md): contrato propio, gateway, adaptadores de IA, preparación, orquestadores y verificaciones necesarias.
- [Hoja de ruta de especificaciones](ROADMAP.md): división propuesta del trabajo para avanzar con GitHub Spec Kit.
- [Constitución del proyecto](.specify/memory/constitution.md): principios de producto y desarrollo derivados del descubrimiento.

No hace falta responder más tandas para comenzar las especificaciones por funcionalidad. Los detalles reversibles se resuelven con criterio y las hipótesis se validan en la beta. Las consultas futuras al fundador deben ser breves y surgir de una decisión concreta que no pueda resolverse con esta documentación.

## Acuerdos principales

- Una aplicación, con cuentas independientes de cliente y proveedor; un panel web privado para administración.
- Búsqueda y contratación tradicionales completas, más Jorge como ayuda opcional.
- Jorge independiente de la empresa de IA: formatos externos aislados en adaptadores y reglas de negocio propias; cambiar de proveedor no debe exigir reescribir la aplicación.
- Castor presente en la identidad; azul dominante para cliente y naranja para proveedor; esquinas de curvatura continua G2; modos sistema, claro y oscuro.
- Categorías generales y habilitación gradual según oferta real.
- Proveedores aprobados antes de aparecer en búsquedas; reputación ganada y publicidad sin compra de posiciones orgánicas.
- Visitas cobrables antes de concurrir, con valor propio; presupuestos y continuaciones por etapas dentro del mismo trabajo.
- Mercado Pago como único procesador inicial, costos de procesamiento a cargo del proveedor y comisión de ServiPronto del 0% durante la beta.
- Contratación para familiares desde otra ciudad, sin exigir cuenta a quien recibe el servicio.
- Chat de texto e imágenes, sin audios, con lectura e historial.
- Administración, revisión de casos y métricas desde la beta.
- Flutter + Dart como base móvil compartida, condicionado a validar las integraciones necesarias; NestJS + TypeScript para el backend propio, con Python como alternativa si surge una razón concreta. PostgreSQL autoadministrado y acceso a una Mac. Railway es la preferencia inicial de alojamiento. La instrucción actual prioriza calidad y mantenibilidad sin limitar este análisis al presupuesto histórico de US$5/mes; no autoriza gastos. Ver [decisiones técnicas](docs/DECISIONES.md#decisiones-de-stack).

## Instalación local para desarrollo y Codex

Desde un clon nuevo, ejecutá los bloques en orden. Docker levanta PostgreSQL, la API NestJS y el panel React. La app Flutter corre en el emulador del equipo. Los ejemplos usan PowerShell 7.

### 1. Preparar el entorno

Instalá Git y Docker con Compose. Para probar Android, necesitás también Flutter (probado con 3.38.1 y Dart 3.10), Android SDK y un dispositivo virtual creado en Android Studio. En Windows iniciá Docker Desktop con contenedores Linux.

```powershell
git clone https://github.com/Bkzj/ServiPronto.git
Set-Location ServiPronto
docker info --format '{{.ServerVersion}}'
```

Si Codex ya tiene abierto el repositorio, empezá en su raíz. Este bloque crea el archivo local de configuración solo cuando falta. Genera claves distintas para cada instalación y habilita los logs del código de prueba.

```powershell
if (!(Test-Path -LiteralPath .env)) {
    function New-LocalSecret {
        [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    }
    $config = Get-Content -Raw .env.example
    $config = $config.Replace('change-this-local-password', (New-LocalSecret))
    $config = $config.Replace('replace-with-at-least-32-random-characters', (New-LocalSecret))
    $config = $config.Replace('replace-with-a-strong-local-password', (New-LocalSecret))
    Set-Content -LiteralPath .env -Value $config -Encoding utf8
}
```

### 2. Levantar API, base y panel

```powershell
docker compose up --build -d --wait
docker compose ps
Invoke-RestMethod http://localhost:3000/api/v1/health/ready
```

El primer arranque instala dependencias, aplica migraciones y carga el administrador y once categorías iniciales. Abrí el [panel](http://localhost:5173) con los valores de `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD` del archivo local. Los contratos HTTP están en [Swagger](http://localhost:3000/api/docs). Para ver categorías en una base nueva, habilitá las que quieras probar mediante la API administrativa (`GET /api/v1/admin/categories` y `PATCH /api/v1/admin/categories/{id}/availability` con `{"enabled":true}` y token administrativo).

### 3. Abrir la app Android

```powershell
Set-Location apps/mobile
flutter doctor
flutter pub get
flutter emulators
# Si no hay un emulador en ejecución, reemplazá ID_AVD por uno de la lista.
flutter emulators --launch ID_AVD
flutter devices
# Usá el ID que muestre flutter devices.
flutter run -d emulator-5554
```

Android Emulator llega a la API del equipo mediante `http://10.0.2.2:3000/api/v1`, valor predeterminado del proyecto. En un simulador iOS sobre macOS, ejecutá `flutter run -d ID_SIMULADOR --dart-define=API_BASE_URL=http://127.0.0.1:3000/api/v1`.

### 4. Entrar por primera vez

En la app, elegí **Otro método → Crear cuenta → Crear cuenta de cliente**, cargá un correo y celular de prueba en formato internacional y elegí una contraseña de 12 a 128 caracteres. Pedí el código. Desde la raíz del repositorio, consultá el último mensaje de verificación de tu prueba:

```powershell
docker compose logs --since 5m api | Select-String 'Código local de verificación' | Select-Object -Last 1
```

Ingresá el código de seis dígitos en la app. Este adaptador de desarrollo escribe en el log con `PHONE_VERIFICATION_LOCAL_ENABLED=true` y `LOG_LEVEL=debug`. Las cuentas móviles se crean en la base de cada instalación. Google, Apple y Facebook requieren [configurar el acceso social](docs/ACCESO_SOCIAL.md).

### 5. Verificar y detener

Desde `apps/mobile`, ejecutá `flutter analyze` y `flutter test`. Para validar API y panel fuera de Docker, desde la raíz usá Node 24.15 o superior y npm 11.6 o superior:

```powershell
npm ci
docker compose -f docker-compose.test.yml up -d --wait
$env:DATABASE_URL = "postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test"
$env:SEED_ADMIN_EMAIL = "admin@example.test"
$env:SEED_ADMIN_PASSWORD = "local-fixture-only"
npm run db:generate --workspace @servipronto/api
npm run db:deploy --workspace @servipronto/api
npm run check
Remove-Item Env:DATABASE_URL, Env:SEED_ADMIN_EMAIL, Env:SEED_ADMIN_PASSWORD
docker compose -f docker-compose.test.yml down
```

Para diagnosticar un arranque, usá `docker compose logs --tail 100 api admin postgres`. Para detener los servicios conservando los datos, ejecutá `docker compose down` desde la raíz.

## Uso de GitHub Spec Kit

El fundador eligió [GitHub Spec Kit](https://github.com/github/spec-kit) como metodología. La documentación presente prepara su etapa de principios y definición. La hoja de ruta sigue la convención de un [mapa de especificaciones](https://github.com/github/spec-kit/blob/main/docs/concepts/spec-of-specs.md).

La CLI oficial de Spec Kit 1.0.6 está instalada y su estructura fue inicializada preservando la constitución y la documentación. El repositorio de desarrollo es [Bkzj/ServiPronto](https://github.com/Bkzj/ServiPronto) y la rama principal es `main`. Las primeras especificaciones ejecutadas son [001-development-foundation](specs/001-development-foundation/spec.md) y [002-modular-product-base](specs/002-modular-product-base/spec.md).

El flujo posterior será principios → especificación acotada → aclaraciones necesarias → plan → tareas → análisis → implementación y verificación. El fundador no quiere aprobar cada documento ni cada paso rutinario.

## Cómo mantener la documentación

Las respuestas explícitas más recientes del fundador prevalecen sobre recomendaciones anteriores. Una sugerencia del asistente no se considera aprobada solo porque se haya continuado la conversación. Consultar las etiquetas y pendientes de [DECISIONES](docs/DECISIONES.md) antes de convertir una hipótesis en comportamiento de la app.

Esta documentación conserva el contexto en el proyecto. No implica que otras conversaciones ajenas a esta carpeta lo carguen automáticamente.
