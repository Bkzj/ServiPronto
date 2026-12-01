# Auditoría de disponibilidad de categorías

Cada cambio efectivo de disponibilidad de una categoría registra en la misma transacción el administrador autenticado, la categoría, los valores anterior y nuevo y la fecha. El administrador puede adjuntar un motivo opcional breve. Repetir el mismo estado no genera un evento. El historial se conserva aunque cambie la categoría y no autoriza publicar proveedores. Si falla el registro del evento, el cambio tampoco se confirma.

El endpoint existente conserva su respuesta; solo acepta `enabled` y `reason` opcional. La identidad del actor se obtiene exclusivamente de la sesión ADMIN. Los cambios concurrentes deben serializarse y conservar una secuencia coherente. Este corte no implementa un panel de consulta del historial ni elimina datos anteriores.
