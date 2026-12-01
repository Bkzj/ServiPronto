# Seleccionar una dirección guardada en una solicitud

**Estado:** diseño propuesto; no implementado. **Roadmap:** R04/R05. **Dependencias:** sesión y cuenta Cliente de 003, solicitudes persistentes de 014 y direcciones privadas de 018.

## Alcance

Al crear una solicitud a domicilio, el Cliente puede elegir una de sus direcciones guardadas. El servidor resuelve su titularidad y copia calle, número, ciudad e indicaciones a la solicitud. La copia conserva el lugar acordado aun cuando la dirección guardada se elimine después. El receptor puede ser otra persona; el titular continúa siendo el Cliente autenticado.

No se agrega disponibilidad, geocodificación, proveedores, despacho, reserva ni pagos. No se infiere autorización para compartir el domicilio fuera del Cliente. Las indicaciones guardadas son datos sensibles y no aparecen en listados ni logs.

## Requisitos y casos de aceptación

- **FR-001:** `POST /service-requests` admite `savedAddressId` como alternativa a `address` e `arrivalInstructions`, sin reemplazar el recorrido manual existente. Una solicitud a domicilio debe contener exactamente una de las dos opciones. Con `ONLINE` no se admite ninguna dirección ni indicaciones.
- **FR-002:** La identidad y cuenta Cliente provienen exclusivamente de la sesión. La dirección se consulta por `id` y `clientId` dentro de la misma transacción que crea la solicitud. Un ID ajeno o inexistente responde 404 idéntico, sin registrar solicitud ni revelar existencia.
- **FR-003:** La copia incluye calle, número, ciudad e indicaciones que existían al crear. No se conserva una FK de la solicitud hacia la dirección guardada: una eliminación posterior no altera ni borra la solicitud ni su copia. El endpoint de detalle muestra la copia solo a su propietario; la lista no expone dirección ni indicaciones.
- **FR-004:** La clave idempotente sigue siendo por Cliente. La huella representa la entrada normalizada, incluido el UUID de dirección guardada, y distingue el camino manual del guardado. Consultar la operación existente **antes** de resolver la dirección permite repetirla incluso si la dirección se eliminó después. Misma clave y mismo cuerpo devuelve la solicitud original; cuerpo diferente produce 409. Solicitudes ya existentes bajo el contrato 014 continúan siendo reproducibles con su huella original.
- **FR-005:** La resolución, creación y copia son atómicas y serializables frente a una eliminación concurrente. El resultado debe equivaler a una secuencia: se copia antes de eliminar o se rechaza como no encontrada; nunca queda una solicitud parcial o una referencia rota. Reintentos por conflictos de serialización son acotados.
- **FR-006:** Rechazar campos de titular, precio, proveedor y estado; mantener las reglas de categoría, tiempo, modalidad y receptor de 014. No aceptar simultáneamente `savedAddressId` y domicilio manual o indicaciones manuales, evitando ambigüedad sobre qué fue confirmado.
- **FR-007:** Cubrir pruebas unitarias, HTTP y PostgreSQL aislado de titular propio/ajeno, dirección eliminada, repetición después de eliminar, conflicto idempotente, compatibilidad manual y carrera entre creación y eliminación. Verificar que no se expongan domicilios en la lista o logs.

## Privacidad y límites

El domicilio se copia a la solicitud porque representa el lugar de la prestación; borrar el acceso rápido no equivale a eliminar un historial de solicitud. La política de conservación/eliminación de ese historial queda pendiente y debe definirse antes de trabajar con datos reales. La copia no implica consentimiento para difusión a proveedores: 016 mantiene publicación privada por defecto.
