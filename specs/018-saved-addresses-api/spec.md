# Direcciones guardadas del Cliente

**Roadmap:** R05. Una identidad activa y con teléfono verificado que tenga cuenta Cliente puede guardar direcciones para volver a usarlas, incluso para servicios a familiares en Tandil.

El titular se resuelve en el servidor. Las direcciones son privadas y se listan o eliminan solo por su titular; un identificador ajeno devuelve 404. Guardar una dirección no crea solicitudes, comparte datos con proveedores ni verifica cobertura o GPS. La dirección de perfil y las direcciones capturadas en solicitudes previas no se modifican.

Se admiten etiqueta, calle, número, ciudad e indicaciones breves opcionales. Las cadenas son validadas y recortadas; se rechazan campos no declarados. La eliminación aplica únicamente a la dirección guardada, sin cambiar solicitudes ya creadas. Las políticas de retención deben revisarse antes de usar datos reales.

Cada cuenta puede conservar hasta 50 direcciones; la creación comprueba el límite en una transacción serializable. Listar y eliminar comprueban la identidad dentro de su propia transacción: las operaciones iniciadas simultáneamente con una suspensión pueden ordenarse antes de ella; una operación iniciada tras la suspensión confirmada debe rechazarse.
