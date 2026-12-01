# Catálogo de proveedores aprobados: API

**Estado:** base interna preparada; habilitación pública y revisión regulatoria pendientes.

La aplicación autenticada puede consultar categorías habilitadas y una lista acotada de proveedores aprobados en categorías habilitadas. La respuesta contiene nombre, categoría, tareas, modalidad y experiencia declaradas. No expone teléfono, correo, dirección, identidad de acceso ni historial de revisión, ni afirma disponibilidad o verificaciones.

La aprobación es revisión administrativa, no habilitación profesional. Antes de publicar tareas reguladas debe validarse la normativa aplicable. La lista limita el resultado a 100 y el orden alfabético no representa reputación ni asignación. Búsqueda geográfica, paginación, disponibilidad y ranking quedan fuera de este corte.

La publicación de perfiles está cerrada por defecto mediante `CATALOG_PUBLICATION_ENABLED=false`. La bandera solo habilita pruebas fuera de producción; en producción permanece cerrada incluso si se activa. Antes de abrirla se necesita autorización individual por categoría y revisión legal para los oficios aplicables.
