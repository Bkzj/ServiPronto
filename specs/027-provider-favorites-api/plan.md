# Plan

Implementar tabla `ProviderFavorite` con clave única por pareja e índices; servicio independiente usa transacciones para titularidad y elegibilidad. Controlador requiere APP y la misma barrera de publicación del catálogo. Los datos de salida se proyectan explícitamente. Pruebas unitarias, HTTP y PostgreSQL aislado, sin activar catálogo en producción.
