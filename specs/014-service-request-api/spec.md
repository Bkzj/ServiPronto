# Solicitudes manuales persistentes

**Estado:** especificación propuesta para implementación. **Roadmap:** R04, primer corte backend. **Dependencias:** 003 (sesión APP y perfil Cliente), categorías habilitadas; 006 define el recorrido visual.

## Alcance

Una persona con identidad activa, teléfono verificado y perfil Cliente completo puede confirmar explícitamente una solicitud manual y consultar sus solicitudes propias. El servidor registra únicamente la intención inicial; no distribuye oportunidades, confirma proveedores, agenda visitas, procesa pagos ni realiza acciones de Jorge. El borrador de 006 continúa local; este corte no incorpora archivos ni adjuntos.

## Escenarios

1. Cliente completo envía una categoría habilitada, descripción, urgencia o programación, modalidad y lugar cuando corresponda; recibe identificador, estado `SUBMITTED` y datos confirmados.
2. Un reintento de la misma operación con la misma clave idempotente y el mismo contenido devuelve la solicitud original, aun tras interrupción. La misma clave con contenido distinto devuelve conflicto; dos clientes no comparten claves.
3. Cliente consulta sus solicitudes y el detalle de una solicitud propia. Otra identidad no puede leerla ni inferir su existencia: se responde 404.
4. Contratación para otra persona guarda nombre y contacto por separado; la identidad titular sigue siendo la del Cliente que envía. No se requiere cuenta del receptor.
5. Categoría deshabilitada, campos incompatibles o perfil incompleto rechazan el envío sin persistir datos. Una solicitud urgente no contiene franja; una programada necesita inicio y fin válidos con zona horaria explícita. Online no contiene domicilio; a domicilio lo requiere.

## Requisitos

- **FR-001:** solo sesión APP válida de identidad activa y teléfono verificado; resolver titular desde el token, nunca desde cuerpo o parámetros.
- **FR-002:** exigir cuenta Cliente existente y completa; verificar en la misma transacción que registra la solicitud.
- **FR-003:** verificar categoría habilitada al crear. Reglas de modalidad y urgencia se aplican en servidor; para Clases particulares se admite domicilio y online, solo programada; demás categorías iniciales admiten domicilio y urgente o programada. Estas reglas son un punto de partida revisable, no disponibilidad profesional.
- **FR-004:** descripción de 1 a 2000 caracteres tras recorte, dirección estructurada para domicilio, indicaciones opcionales, receptor opcional completo, fecha/franja explícita para programación. Validar tipos, límites, campos desconocidos y combinaciones; jamás aceptar estado, titular, precio ni proveedor asignado desde entrada.
- **FR-005:** crear `SUBMITTED` de forma transaccional y exigir clave idempotente UUID por titular; huella del cuerpo normalizado y restricción única en base. Concurrencia y reintentos no duplican; ante colisión con otro contenido responder 409.
- **FR-006:** lista paginada estable por `createdAt` e `id` descendentes con límite máximo 50; detalle y lista filtran por titular desde la base de datos. El detalle no revela registros ajenos.
- **FR-007:** dirección/contacto del receptor son datos privados: no incluirlos en logs ni listados públicos; no existe acceso de proveedores en este corte. Definir políticas de retención antes de operar con usuarios reales.
- **FR-008:** no generar asignación, chat, pagos, notificaciones, ubicación GPS, adjuntos ni acciones automáticas. No afirmar disponibilidad, aceptación ni contratación.
- **FR-009:** respuestas y validaciones documentadas con OpenAPI; pruebas de permisos, validación, aislamiento de titulares, idempotencia y concurrencia real con PostgreSQL.

## Fuera de alcance y decisiones pendientes

No se implementa preferencia de proveedor hasta contar con perfil público y reglas de elegibilidad; se rechaza el campo en vez de ignorarlo. Las tareas específicas de Mudanzas/Clases requieren contrato tipado y privacidad antes de conectarse; en este corte la descripción es el único detalle. Geocodificación, cobertura real y selección de proveedor quedan para especificaciones posteriores. No se decide política legal de retención ni se habilita beta pública por esta implementación.
