# Plan: dirección guardada en solicitud

Extender `CreateServiceRequestDto`, la validación y `ServiceRequestService.create` de 014. La única nueva entrada es `savedAddressId` UUID; la referencia se busca con titular dentro de la transacción serializable. El `address` JSON y `arrivalInstructions` existentes son la copia definitiva; no hace falta migración. No introducir dependencias de los servicios de IA, pagos ni catálogo público.

La huella de operaciones manuales existentes se conserva byte por byte: agregar el campo `savedAddressId` solo cuando se haya proporcionado, sin añadir claves nulas al objeto previo. Para solicitudes con dirección guardada, la huella captura el ID normalizado y la modalidad; no incluye una copia mutable consultada después. Primero consultar el resultado idempotente previo, luego resolver categoría y dirección propia y crear.

La prueba real de carrera debe usar únicamente `docker-compose.test.yml` y confirmar creación con copia íntegra o 404, sin suponer orden de los procesos. `P2034` se reintenta de forma acotada y agotamiento devuelve 409 seguro. Actualizar contrato 014 sin inventar respuestas ni marcar completitud antes de verificar.

## Estado de verificación

Implementado en la API, con pruebas de validación, exclusividad de modalidades, huella manual anterior, aislamiento, copia y repetición tras borrar la dirección. La carrera de creación y borrado pasó sobre PostgreSQL aislado. El recorrido aún no está conectado a Flutter y la retención de direcciones copiadas en solicitudes debe definirse antes de usar datos reales. La verificación integral de la API se registra aparte, ya que se desarrollan otros módulos concurrentemente.
