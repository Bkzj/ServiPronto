# Administración de disponibilidad de categorías

Administración autenticada consulta categorías y habilita o deshabilita su uso para altas y solicitudes. El cambio conserva proveedores y solicitudes existentes y no autoriza la publicación de perfiles ni acredita habilitación profesional. El catálogo público de proveedores mantiene sus propios controles y permanece cerrado en producción.

Cada cambio requiere una decisión explícita (`enabled` booleano), identificador UUID válido y acceso administrativo. Categorías inexistentes responden 404. La operación repetida devuelve el estado actual y no crea categorías ni altera su nombre. Las pruebas deben cubrir permisos, validación, actualización, ausencia y preservar el control separado de publicación. Validar contra PostgreSQL aislado antes de producción.
