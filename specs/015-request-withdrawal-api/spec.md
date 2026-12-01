# Retiro de una solicitud aún sin asignación

**Estado:** diseño propuesto; no implementado. **Roadmap:** R04. **Dependencias:** 014-service-request-api (creación autenticada, propiedad e idempotencia), 003 (identidad APP verificada y cuenta Cliente). La implementación exige que 014 esté integrada y verificada antes de habilitar este corte.

## Alcance

El Cliente titular puede retirar explícitamente una solicitud registrada que todavía no tenga despacho, proveedor aceptado, visita, compromiso ni pago. La operación conserva el historial, modifica su estado a `WITHDRAWN` y no cobra ni penaliza: las solicitudes del alcance de 014 no generan por sí mismas obligaciones económicas. No se aplica ni se redefine la política de cancelación de visitas confirmadas, que requiere una especificación separada.

## Escenarios y requisitos

- **FR-001:** `POST /service-requests/{id}/withdraw` exige sesión APP activa, teléfono verificado y una cuenta Cliente del titular. El identificador de titular procede exclusivamente de la sesión. Una solicitud ajena o inexistente devuelve 404.
- **FR-002:** únicamente `SUBMITTED → WITHDRAWN`. La solicitud se conserva con fecha del retiro y registro auditable de la transición; no se borra y permanece visible en el historial del titular.
- **FR-003:** repetir el retiro de la misma solicitud propia devuelve éxito con el estado ya retirado, sin agregar otra transición ni duplicar efectos. No se necesitan pagos, reembolsos, notificaciones ni acciones de proveedores.
- **FR-004:** operación atómica y controlada por compare-and-set de estado; si otra operación modifica el estado antes de la transición, devolver 409 o devolver éxito si el resultado vigente es `WITHDRAWN`. A futuro, vincular despachos y aceptación de proveedores al mismo control transaccional antes de permitir cualquier retiro.
- **FR-005:** en este corte de 014 no existe asignación ni despacho; si el modelo incorpora uno antes de implementar 015, la operación debe verificar su ausencia de modo transaccional. Nunca retirar un compromiso, una visita o un trabajo confirmado desde esta ruta.
- **FR-006:** crear/listar/detalle de 014 presentan el estado actualizado; reintentar la creación idempotente original devuelve el registro existente con su estado actual, sin volverlo a `SUBMITTED`.
- **FR-007:** la respuesta confirma únicamente el retiro de la solicitud; no afirma que un proveedor haya recibido aviso ni que se haya cancelado una visita. No exponer datos familiares ni domicilio en el evento o logs.
- **FR-008:** pruebas de propiedad, autenticación, idempotencia, estados no habilitados, concurrencia y persistencia de historial; pruebas contra PostgreSQL real con base aislada para restricciones y carreras.

## Exclusiones y decisiones pendientes

Desistimiento de visita confirmada, política de 3 horas/cargo parcial/cargo total, excepciones por rubro, sanciones, reembolsos y notificaciones se tratan al implementar compromisos, pagos y soporte. No existe publicación de solicitudes a proveedores en este corte. `WITHDRAWN` es una propuesta técnica reversible que representa retiro por titular; no equivale a una cancelación de servicio confirmado.
