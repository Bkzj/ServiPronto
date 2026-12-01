# Tareas: API de solicitudes manuales

## Fundaciones

- [ ] T001 Crear migración Prisma aditiva para `ServiceRequest`, enums, índice propietario y restricción de idempotencia; no alterar volúmenes ni migraciones previas.
- [ ] T002 Definir DTOs, validación de campos y reglas por categoría/modalidad, entradas sin titular/estado/proveedor ni archivos.
- [ ] T003 Definir contrato OpenAPI de creación, lista y detalle, con seguridad APP, paginación, respuestas 400/401/404/409 e idempotencia.

## Creación y privacidad

- [ ] T004 Escribir pruebas de servicio de identidad activa/verificada, perfil Cliente completo, categoría habilitada y reglas de solicitud.
- [ ] T005 Implementar servicio de creación con titular derivado de sesión, transacción serializable y copia de datos de receptor, sin matching ni cobros.
- [ ] T006 Implementar clave idempotente y huella canónica, retorno de creación previa y 409 si cambia el cuerpo; cubrir carrera y reintento.
- [ ] T007 Implementar lista paginada estable y detalle por titular; probar 404 para otro propietario y ausencia de datos privados en lista.
- [ ] T008 Registrar controlador y módulo con validación estricta, guardia APP, respuestas y errores del contrato; rechazar campos desconocidos y credenciales administrativas.

## Verificación

- [ ] T009 Agregar pruebas HTTP de creación/listado/detalle y entradas inválidas, incluyendo permisos y datos familiares.
- [ ] T010 Ejecutar pruebas de concurrencia e idempotencia contra PostgreSQL aislado y migrado; documentar cualquier imposibilidad de ejecución.
- [ ] T011 Ejecutar pruebas API, typecheck y lint; revisar redacción de logs y privacidad; actualizar roadmap con estado real y exclusiones.
