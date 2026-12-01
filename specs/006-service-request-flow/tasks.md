# Tasks: Solicitud manual de servicio

**Input**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/request-flow-ui.md`.

## Phase 1: Fundaciones del flujo

- [x] T001 Crear `apps/mobile/lib/src/features/service_request/request_draft.dart` con `RequestDraft`, `RequestOrigin`, `RequestCategoryRules`, validaciones por paso y transiciones `editing → review → submitted/discarded`.
- [x] T002 [P] Crear pruebas de reglas de categoría, urgencia, programación y modalidad en `apps/mobile/test/service_request_flow_test.dart`.
- [x] T003 Ajustar `apps/mobile/lib/src/features/service_request/service_request_flow.dart` para recibir el contrato `RequestOrigin` y `RequestCategoryRules`, conservando una sobrecarga de origen por categoría para el catálogo actual.

## Phase 2: User Story 1 — Iniciar un pedido manual (P1)

**Goal**: entrar desde categoría o proveedor de muestra sin afirmar una contratación.

**Independent Test**: abrir desde ambas fuentes, reconocer servicio y preferencia, volver o pedir ayuda sin perder el borrador.

- [x] T004 [P] [US1] Extender `apps/mobile/test/service_request_flow_test.dart` con inicio desde categoría y proveedor, incluyendo el texto `Preferencia solicitada`.
- [x] T005 [US1] Implementar encabezado de origen, salida a Explorar y acceso opcional a Jorge en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.
- [x] T006 [US1] Adaptar `apps/mobile/lib/src/features/client_shell/client_shell.dart` y `apps/mobile/lib/src/features/client_shell/explore_tab.dart` para abrir el flujo con origen tipado.

## Phase 3: User Story 2 — Explicar lo que necesita (P1)

**Goal**: capturar descripción, adjuntos locales y preguntas complementarias por rubro.

**Independent Test**: describir Plomería, Mudanza y Clase; agregar, retirar y reintentar adjuntos de muestra.

- [x] T007 [P] [US2] Agregar pruebas de descripción, adjuntos removibles y campos de Mudanzas/Clases en `apps/mobile/test/service_request_flow_test.dart`.
- [x] T008 [US2] Implementar la etapa de necesidad, adjuntos de muestra y campos complementarios en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.
- [x] T009 [US2] Mostrar en revisión solo los complementos aplicables y nunca convertirlos en subcategorías en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.

## Phase 4: User Story 3 — Definir cuándo y dónde (P1)

**Goal**: capturar alternativas compatibles de momento, modalidad, lugar y receptor.

**Independent Test**: completar urgente a domicilio, programado y clase online sin campo de dirección.

- [x] T010 [P] [US3] Agregar pruebas de urgencia, fecha/franja programada, modalidad online y receptor familiar en `apps/mobile/test/service_request_flow_test.dart`.
- [x] T011 [US3] Implementar la selección de momento y la fecha/franja programada en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.
- [x] T012 [US3] Implementar modalidades compatibles, dirección e indicaciones de llegada solo para domicilio, y receptor separado del titular en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.

## Phase 5: User Story 4 — Revisar y enviar (P1)

**Goal**: editar bloques y confirmar una intención de solicitud sin simular pasos comerciales.

**Independent Test**: editar un bloque desde revisión, enviar, ver `Solicitud enviada` y confirmar que no hay proveedor, visita, precio ni cobro.

- [x] T013 [P] [US4] Agregar pruebas de edición, descarte, reintento y confirmación honesta en `apps/mobile/test/service_request_flow_test.dart`.
- [x] T014 [US4] Implementar líneas de revisión editables, descarte explícito y recuperación del borrador de sesión en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.
- [x] T015 [US4] Crear `apps/mobile/lib/src/features/service_request/request_confirmation.dart` para mostrar la confirmación `Solicitud enviada` y sus límites comerciales.

## Phase 6: Calidad transversal

- [x] T016 Ajustar semántica, foco, texto al 200%, tema oscuro y movimiento reducido en `apps/mobile/lib/src/features/service_request/service_request_flow.dart`.
- [x] T017 Ejecutar `flutter test test/service_request_flow_test.dart`, `flutter test` y `flutter analyze` desde `apps/mobile`; corregir hallazgos del flujo.
- [x] T018 Actualizar `docs/FRONTEND_SPECS.md` y `ROADMAP.md` con el estado real de la entrega, sin declarar matching, pagos o solicitudes remotas como implementados.

## Dependencies & Execution Order

T001–T003 habilitan el resto. T004–T006 crean la entrada; T007–T009 y T010–T012 amplían datos del mismo borrador; T013–T015 necesita los datos previos. T016–T018 cierran el corte.

## Parallel Opportunities

- T002 puede avanzarse mientras se define el modelo de borrador.
- T004, T007 y T010 son pruebas de archivos compartidos: se hacen secuencialmente o en cambios coordinados.
- T006 puede prepararse mientras se completa T005.

## Implementation Strategy

Primero entregar US1 con una categoría y borrador local. Luego agregar la explicación y contexto de modalidad. Finalmente habilitar revisión editable y confirmación honesta. Cada fase debe mantener disponible el recorrido manual y no introducir operaciones comerciales inexistentes.
