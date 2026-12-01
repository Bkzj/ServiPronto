# Tareas: retiro de solicitud propia

- [ ] T001 Verificar integración y pruebas de 014 y ausencia de asignación o despachos; bloquear entrega si no puede garantizarse el precompromiso.
- [ ] T002 Preparar migración aditiva para estado WITHDRAWN, fecha y evento de transición con FK e índices; no modificar ni eliminar historial anterior.
- [ ] T003 Escribir pruebas de dominio: propietario, ajeno, sesión suspendida, retiro repetido, estado incompatible y creación idempotente posterior al retiro.
- [ ] T004 Implementar transición condicional y evento atómico con aislamiento apropiado; proteger creación previa y resolver reintentos concurrentes sin eventos duplicados.
- [ ] T005 Exponer endpoint autenticado y actualizar OpenAPI de 014 y estado de lista/detalle sin aceptar titular ni estado en el cuerpo.
- [ ] T006 Probar a nivel HTTP permisos y errores, sin revelar existencia de solicitudes de otros clientes; verificar logs sin datos privados.
- [ ] T007 Ejecutar prueba de concurrencia con PostgreSQL aislado y transacciones reales, incluida carrera con cualquier operación que impida el retiro.
- [ ] T008 Ejecutar pruebas API y análisis estático; actualizar ROADMAP y documentar claramente las exclusiones y validaciones pendientes.
