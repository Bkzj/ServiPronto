# Plan: edición de direcciones

Reutilizar DTO y proyección de direcciones guardadas. Actualizar únicamente por `id` y cliente autenticado dentro de una transacción serializable; responder 404 si no hay coincidencia. Cubrir aislamiento, validación HTTP y conservación de snapshots con pruebas de servicio y PostgreSQL aislado.
