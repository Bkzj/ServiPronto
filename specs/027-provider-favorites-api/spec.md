# Favoritos de proveedores

**Producto:** EX-08, guardar proveedores y volver a encontrarlos. **Estado:** base privada y sujeta a la habilitación del catálogo.

Una cuenta Cliente autenticada puede guardar o quitar un proveedor que sea elegible para el catálogo y consultar una lista privada. La identidad se obtiene de la sesión. La operación es idempotente por pareja cliente/proveedor y no constituye una contratación, disponibilidad ni evaluación.

Solo se permite agregar cuando el proveedor está aprobado, su identidad está activa y verificada y su categoría habilitada. La autorización de publicación y las restricciones del catálogo se aplican también a favoritos. Si el proveedor deja de ser elegible, su perfil no se muestra; el registro se conserva hasta que el cliente lo quite. No se devuelven teléfono, dirección, correo ni credenciales declaradas. Una identidad suspendida no accede a sus favoritos. La lista está acotada, sin ranking pagado.

Producción permanece cerrada mientras el catálogo esté bloqueado. Pruebas contra PostgreSQL deben cubrir duplicados, aislamiento y cambios de elegibilidad. No se modifica el ciclo de contratación ni se crean notificaciones.
