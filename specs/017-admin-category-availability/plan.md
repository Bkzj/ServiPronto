# Plan: disponibilidad administrativa de categorías

Se reutiliza `ServiceCategory.enabled` para controlar el catálogo de categorías, el alta de proveedores y la creación de solicitudes. Se agregan controlador y servicio NestJS protegidos por `AdminAuthGuard`, con DTO estricto y UUID validado. El módulo no modifica la protección de publicación de perfiles, ni incorpora archivos o información sensible. Se prueban permisos y validación HTTP con persistencia simulada y la transición en el servicio. La verificación de PostgreSQL queda pendiente hasta contar con la instancia aislada.
