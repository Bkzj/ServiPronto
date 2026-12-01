# Frontera interna para herramientas de Jorge

El ejecutor interno recibe solicitudes completas de herramientas registradas explícitamente. La identidad y permisos proceden exclusivamente del servidor; los argumentos propuestos por un modelo no pueden reemplazarlos. Cada herramienta valida sus argumentos y comprueba autorización antes de ejecutarse. Los fallos devuelven un estado genérico sin revelar errores internos.

Este corte solo admite registrar herramientas declaradas de lectura, no registra herramientas comerciales, no realiza llamadas a modelos ni habilita endpoints. Las herramientas con efectos necesitan confirmaciones, idempotencia y reglas adicionales antes de incorporarse. La declaración de lectura es un contrato interno, no un mecanismo automático que impida efectos dentro de una implementación incorrecta.
