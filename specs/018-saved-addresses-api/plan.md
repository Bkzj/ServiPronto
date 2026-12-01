# Plan: direcciones guardadas

Agregar tabla `SavedAddress` con FK a Cliente e índice de titular; módulo NestJS independiente protegido por `AppAuthGuard`. DTO estricto, proyección explícita y filtros por titular. La creación valida identidad y límite de 50 direcciones dentro de una transacción serializable; lista y borrado comprueban el estado del titular en sus transacciones.

## Verificación y límites

El módulo está registrado en la API. Las pruebas HTTP cubren autorización, validación y aislamiento. Las pruebas en PostgreSQL aislado cubren eliminación ajena, suspensión confirmada y límite frente a creación concurrente. La suspensión simultánea se puede serializar antes o después de una operación en curso, sin revocación retroactiva. La política de retención para datos reales permanece pendiente.
