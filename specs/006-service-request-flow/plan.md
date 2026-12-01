# Implementation Plan: Solicitud manual de servicio

**Branch**: `006-service-request-flow` | **Date**: 2026-09-29 | **Spec**: [spec.md](spec.md)

## Summary

Completar el recorrido móvil que permite a un Cliente preparar, revisar y enviar una intención de servicio desde una categoría o proveedor de muestra. La confirmación visual registra una solicitud local con estado `Solicitud enviada`; no inicia matching, visita, pago, contratación ni conversación con un proveedor.

## Technical Context

**Language/Version**: Dart 3.10 / Flutter estable configurado en `apps/mobile`  
**Primary Dependencies**: Flutter Material 3, `flutter_test`  
**Storage**: borrador en memoria de la sesión; no persiste ni llega a PostgreSQL en este corte  
**Testing**: `flutter test`, `flutter analyze`  
**Target Platform**: Android e iOS  
**Project Type**: aplicación móvil  
**Performance Goals**: transición de paso perceptible en hasta 180 ms; interfaz usable con texto a 200%  
**Constraints**: sin API de solicitudes, pagos, despacho, GPS, archivos reales, chat ni resultados de proveedores; objetivos táctiles de 48 dp  
**Scale/Scope**: una pantalla de flujo reutilizable desde Explorar y una fuente de proveedor de muestra; categorías generales de Tandil

## Constitution Check

| Principio | Comprobación |
| --- | --- |
| I. Operación pequeña | Pasa: estado local y recorrido acotado, sin infraestructura comercial. |
| II. Camino manual y Jorge opcional | Pasa: la solicitud se completa manualmente; Jorge abre una ayuda sin ejecutar acciones. |
| III. Acuerdos explícitos | Pasa: la confirmación no afirma proveedor, visita, precio, cobro ni contratación. |
| V. Contratación familiar | Pasa: titular y receptor se muestran por separado. |
| VII. Identidad visual | Pasa: tema Cliente, G2, superficies limpias, texto breve y accesibilidad. |

No hay violaciones que justifiquen complejidad adicional.

## Project Structure

```text
apps/mobile/
├── lib/src/features/
│   ├── client_shell/
│   │   ├── client_shell.dart          # entrada al flujo desde catálogo
│   │   └── explore_tab.dart           # categorías y fuente de origen
│   └── service_request/
│       ├── service_request_flow.dart  # orquestación y UI del flujo
│       ├── request_draft.dart         # estado, compatibilidades y validación local
│       └── request_confirmation.dart  # estado final no contractual
└── test/
    └── service_request_flow_test.dart # recorridos y accesibilidad crítica
```

**Structure Decision**: el flujo conserva sus reglas locales en `service_request/`. El shell solo declara el origen y navega, para que el futuro módulo de solicitudes pueda sustituir el almacenamiento local sin reescribir las pantallas.

## Design Artifacts

- [Research](research.md): decisiones de alcance y experiencia.
- [Data model](data-model.md): contrato de borrador local y sus estados.
- [UI contract](contracts/request-flow-ui.md): entradas, salidas y mensajes que otros módulos pueden esperar.
- [Quickstart](quickstart.md): validación manual y automatizada.
