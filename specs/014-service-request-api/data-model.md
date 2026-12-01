# Modelo propuesto

`ServiceRequest`: UUID; `clientId` FK; `categoryId` FK; `status` fijo `SUBMITTED` en este corte; `description`; `timing` (`URGENT`/`SCHEDULED`); `modality` (`AT_HOME`/`ONLINE`); `scheduledStart`, `scheduledEnd`, `timeZone` opcionales según timing; dirección estructurada e indicaciones opcionales según modalidad; `recipientName` y `recipientContact` ambos presentes o ambos ausentes; `createdAt`; `idempotencyKey` UUID y `requestHash` calculado por servidor.

Restricción única `(clientId, idempotencyKey)`, índice de paginación `(clientId, createdAt, id)` y claves foráneas restrictivas. Ningún campo de proveedor, pago o estado externo. Guardar los datos familiares y domicilio como privados; los listados devuelven solo identificador, categoría, descripción abreviada, estado, modalidad, momento y fecha de creación. Detalle propio devuelve datos completos de solicitud.
