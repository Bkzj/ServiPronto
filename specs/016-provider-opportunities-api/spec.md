# Oportunidades e interés no vinculante de proveedores

**Estado:** propuesta pendiente de implementación y revisión. **Roadmap:** R03/R04. **Dependencias bloqueantes:** 003 alta/revisión de proveedores; 013 catálogo público aprobado; 014 creación de solicitudes; 015 retiro transaccional; sesión APP y persistencia PostgreSQL verificados.

**Avance técnico:** servicios y controlador integrados y probados con PostgreSQL aislado; el guard mantiene la difusión cerrada por defecto y en producción. Antes de una beta con datos reales siguen pendientes la política de tratamiento y retención, la revisión de habilitación por categoría y la verificación del contrato y las migraciones en el entorno de destino.

## Alcance y criterio de producto

Un proveedor individual aprobado puede consultar oportunidades compatibles de forma manual y manifestar interés. El Cliente titular puede consultar intereses recibidos. El interés **no asigna**, no confirma disponibilidad, no es presupuesto, no abre chat ni crea un contrato; el Cliente conserva la elección futura y el Proveedor deberá aceptar cualquier compromiso posterior. No se envían notificaciones ni se despachan solicitudes de forma automática en este corte.

Publicar una solicitud a proveedores implica compartir información con terceros. Por eso, solo se admiten solicitudes cuyo Cliente haya autorizado explícitamente esa publicación al crearlas o mediante un endpoint posterior; las anteriores quedan privadas por defecto. La autorización no equivale a seleccionar proveedor ni contratarlo. Sin un mecanismo de consentimiento implementado, ninguna solicitud debe aparecer como oportunidad.

## Experiencias y garantías

1. Una persona autenticada con cuenta Proveedor `APPROVED` ve solo oportunidades publicadas y compatibles con su categoría inicial aprobada. Una cuenta suspendida, rechazada, incompleta o sin identidad activa y teléfono verificado recibe acceso denegado, aun con token emitido anteriormente.
2. Una oportunidad expone exclusivamente identificador opaco, nombre de categoría, urgencia/modalidad, franja aproximada cuando exista y ciudad; no expone descripción libre, nombre del Cliente, domicilio, indicaciones, coordenadas ni datos de receptor. Para online se informa la modalidad sin domicilio. La ciudad se entrega solo si fue provista por el Cliente y autorizó publicar la solicitud.
3. El proveedor puede registrar interés mediante una acción explícita. Una única pareja `(solicitud, proveedor)` evita duplicados. Repetir devuelve el mismo estado sin crear compromisos. La respuesta no revela datos privados ni asegura que el Cliente elegirá a nadie.
4. El titular consulta intereses de sus propias solicitudes con identificador del proveedor y solo los campos de perfil público ya aprobados en 013; sin correo, teléfono, domicilio, matrícula no verificada, documentos ni datos financieros. Solicitud ajena o inexistente devuelve 404.
5. Si el Cliente retira la solicitud antes de que se registre interés, desaparece de oportunidades. Si el retiro y el interés ocurren simultáneamente, debe producirse una sola secuencia coherente: o retiro sin interés registrado, o interés registrado y retiro impedido en esta etapa. Ni un proveedor suspendido ni una categoría deshabilitada puede registrar un interés nuevo.

## Requisitos funcionales

- **FR-001:** todas las consultas usan rol y titularidad resueltos del servidor; ninguna identidad o estado recibido del cliente otorga permisos.
- **FR-002:** publicación voluntaria requiere confirmación explícita, privada por defecto y revocable mientras la solicitud sea `SUBMITTED` y no tenga intereses. Guardar fecha, versión y actor de consentimiento; no inferir consentimiento del envío de 014 anterior a esta función.
- **FR-003:** solo categorías habilitadas y categoría aprobada del proveedor. Para domicilio, la cobertura inicial se limita a la ciudad declarada del proveedor comparada mediante normalización determinista; no se infiere distancia, geolocalización ni radio. Si falta ciudad/cobertura, no mostrar la oportunidad. Para online, mostrar solo donde la modalidad esté permitida por la categoría; no asumir disponibilidad personal ni inmediata.
- **FR-004:** lista paginada estable por fecha e ID, con límites y consulta independiente por cuenta. No incluir datos privados en resultados, errores, cursores ni logs. Mantener separación explícita entre información operativa y perfil público.
- **FR-005:** el interés se crea de forma atómica/idempotente, con unicidad por pareja y marca temporal, tras comprobar identidad, aprobación, categoría vigente, consentimiento y estado de solicitud en la misma transacción. No reutilizar una clave del Cliente para otorgar permisos al proveedor.
- **FR-006:** lectura de intereses restringida al propietario de la solicitud y devolución únicamente de proveedor públicamente elegible. No revelar solicitudes ajenas ni historial de intereses de otro proveedor. Un proveedor puede consultar su propio interés sin ver datos privados del Cliente.
- **FR-007:** serializar o bloquear la fila de solicitud tanto en retiro 015 como en publicación e interés, y verificar estado/consentimiento/vinculaciones bajo la misma protección. Restricciones únicas e invariantes no pueden depender solo de validaciones de interfaz. Concurrencia debe probarse contra PostgreSQL aislado, incluyendo suspensión/deshabilitación simultánea y reintentos.
- **FR-008:** auditar publicación, revocación e interés con fecha y actor mediante eventos mínimos; sin números telefónicos, direcciones, descripción libre ni receptor. Guardar historial sin borrado silencioso; la retención y disponibilidad en producción dependen de una política aprobada.
- **FR-009:** prohibir explícitamente asignación, reservas, chat, cambios de precio, presupuestos, pagos, comisiones, reputación y notificaciones. No indicar oferta real ni prometer cantidad/velocidad de respuesta.
- **FR-010:** pruebas automatizadas de aislamiento, autorización, consentimiento, exposición mínima, elegibilidad, idempotencia y carreras; OpenAPI y documentación de límites. Pruebas con mocks no sustituyen PostgreSQL real.

## Riesgos y decisiones diferidas

La autorización de oportunidades de una categoría es independiente de su habilitación para altas. El endpoint administrativo `PATCH /admin/categories/{id}/opportunities-authorization` registra el actor, estado anterior y nuevo, fecha y motivo opcional en una transacción. Repetir el mismo valor no crea un evento. Este control no habilita por sí solo la difusión en producción: el guard de oportunidades permanece cerrado hasta completar la validación operativa y regulatoria.

El interés podría dejar visible información de ciudad y momento a personas que luego son suspendidas; minimizar campos no elimina el riesgo y se debe revisar el tratamiento de datos antes de beta con personas reales. La comparativa de ciudad es una aproximación y no reemplaza radio de cobertura ni disponibilidad efectiva. Un historial de interés no se usa para ranking ni sanciones. La elegibilidad para rubros regulados no queda resuelta por la aprobación administrativa.

Ningún límite de interesados, ordenamiento comercial, ventana de difusión, selección por cercanía o cobro se define aquí; se documentará en una especificación independiente con las decisiones de producto y validaciones correspondientes.
