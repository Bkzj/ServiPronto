# Plan: solicitudes manuales persistentes

**Tecnología:** NestJS, Prisma, PostgreSQL, Vitest/Supertest. Mantener monolito modular. No introducir proveedor externo ni SDK de IA.

**Diseño:** módulo `service-requests` protegido por `AppAuthGuard`; servicio resuelve identidad y ClientAccount, aplica validación de dominio y persiste creación con clave idempotente bajo restricción única `(clientId, idempotencyKey)`. La transacción valida categoría y completitud del titular. Guardar huella SHA-256 del contenido normalizado, generada en servidor; ante colisión consultar el registro y comparar huella, sin revelar datos entre titulares. Respuestas de lista resumidas; detalle limitado a propietario.

**Almacenamiento:** tabla nueva `ServiceRequest` referida a `ClientAccount` y `ServiceCategory`, estado inicial, fecha y atributos de entrada acotados; migración aditiva sin borrar datos. No guardar precios ni archivos. Fechas de agenda como instantes UTC, conservar zona IANA elegida para mostrarla, validar rango y futuro de acuerdo con reloj controlable.

**Seguridad y privacidad:** rechazar campos adicionales; no registrar cuerpos, direcciones ni contactos; token APP y estado de identidad verificados. Cualquier acceso externo a datos personales requiere especificación y permisos propios. No usar la bandera persistida `isComplete` como única comprobación si los datos dejaron de estar completos.

**Constitución:** acceso manual, autorización explícita, contratación familiar, separación de roles y datos privados; no hay pagos ni herramientas IA. Prueba con PostgreSQL aislado obligatorio para verificar restricciones y concurrencia; pruebas simuladas no acreditan aislamiento.

**Límites de disponibilidad:** cuando Docker no esté disponible, correr pruebas unitarias y de contrato posibles y dejar sin marcar la integración real; no usar datos reales ni eliminar volúmenes existentes.
