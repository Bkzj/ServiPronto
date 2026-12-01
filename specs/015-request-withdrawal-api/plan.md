# Plan: retiro de solicitud propia

API NestJS y Prisma sobre PostgreSQL; nuevo endpoint en módulo de solicitudes de 014. Migración aditiva incorpora `WITHDRAWN`, `withdrawnAt` y `ServiceRequestEvent` (`requestId`, actor ClientAccount, tipo, `createdAt`), sin almacenar motivo libre, datos de domicilio ni receptor. Retener `SUBMITTED` al crear; registrar evento inicial de forma atómica solo si el historial de 014 lo habilita en la migración, sin reconstruir hechos anteriores inexistentes.

Resolver identidad y propiedad por consulta filtrada. Actualizar con `updateMany` condicionado por ID, titular, estado `SUBMITTED` y ausencia de vinculaciones posteriores; insertar un evento de retiro en la misma transacción. Si la actualización devuelve cero, releer bajo el mismo control de propietario: `WITHDRAWN` es éxito idempotente y otros estados dan 409. Aislamiento y restricciones deben demostrar seguridad en PostgreSQL, no solo en mocks.

La fecha del evento es generada por servidor. Las salidas de lista/detalle no exponen actores internos ni datos de otros usuarios; los logs no incluyen cuerpos o datos sensibles. Mantener compatibilidad de la clave idempotente de creación: una creación repetida nunca reactiva el registro.

Verificar primero contrato 014 y existencia real de entidad de despacho. Si surge una vinculación que la transacción no puede comprobar, no habilitar la ruta hasta tener su restricción. No asumir que una cancelación posterior tiene costo cero.
