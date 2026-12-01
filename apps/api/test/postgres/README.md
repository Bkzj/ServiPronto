# Pruebas con PostgreSQL aislado

Ejecutar `./apps/api/test/postgres/run-isolated.ps1` desde la raíz con Docker disponible. Se utiliza el proyecto Compose `servipronto-isolated-test`, puerto local 55439 y PostgreSQL con almacenamiento temporal en memoria. No se usa el archivo `.env` ni el volumen de desarrollo.

El script aplica las migraciones a la base descartable y ejecuta las pruebas de idempotencia, retiro, propiedad del evento, revisión concurrente y conservación de presentaciones de proveedor. La prueba aborta si `DATABASE_URL` no coincide exactamente con el destino aislado. La contraseña es fija y exclusivamente para esta instancia local descartable.

El contenedor de prueba queda disponible para inspección. Para detenerlo cuando ya no se necesite, ejecutar `docker compose -f docker-compose.test.yml down`; se perderán los datos temporales de esa instancia. No ejecutar `down` sobre el Compose de desarrollo.
