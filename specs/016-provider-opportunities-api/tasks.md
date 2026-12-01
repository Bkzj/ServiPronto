# Tareas: oportunidades e interés

- [ ] T001 Comprobar que 003, 013, 014 y 015 están integradas y verificadas, y que sus contratos permiten serializar retiro con interés sin compromisos ya existentes.
- [ ] T002 Definir texto y versión de consentimiento de publicación en lenguaje claro, sin inferir consentimiento de solicitudes históricas; documentar tratamiento de datos para beta antes de habilitar usuarios reales.
- [x] T003 Crear migración aditiva de publicación privada por defecto, interés único y eventos mínimos; mantener datos existentes.
- [x] T004 Escribir pruebas de autorización y privacidad: proveedor aprobado versus suspendido, solicitud propia/ajena, ausencia de campos sensibles y cobertura desconocida.
- [x] T005 Implementar política de elegibilidad por categoría, modalidad y ciudad con consultas paginadas; no afirmar cercanía ni disponibilidad.
- [x] T006 Implementar publicación y revocación explícitas por titular, registrando versión de consentimiento y fecha transaccionalmente.
- [ ] T007 Implementar interés idempotente por pareja, verificación transaccional de estados y lectura de intereses propios mediante DTO público 013.
- [x] T008 Adaptar retiro 015 a la precondición de ausencia de interés y al mecanismo común de bloqueo; documentar 409 y no alterar compromisos inexistentes.
- [ ] T009 Agregar pruebas HTTP de autenticación, permisos, DTOs públicos y duplicados; validar OpenAPI y registrar solo datos mínimos.
- [x] T010 Probar con PostgreSQL aislado concurrencia de interés/retiro, interés duplicado, revocación/interés y suspensión/interés; verificar que nunca se incumplan invariantes.
- [ ] T011 Ejecutar pruebas API, typecheck, lint y análisis de privacidad; actualizar roadmap sin declarar matching, contratación o notificaciones completados.

## Preparación aislada (sin habilitar endpoints)

- [x] T012 Definir y probar política pura de elegibilidad con consentimiento del titular, categoría, identidad y ciudad/modalidad; no sustituye controles transaccionales de T005/T007.
- [x] T013 Validar confirmación explícita frente a una versión vigente suministrada por servidor, rechazando campos inesperados; no constituye aún registro de consentimiento.
- [ ] T014 Integrar T012 y T013 solo tras cumplir T001–T003; verificar que los datos sean leídos del servidor bajo la misma transacción, sin confiar en valores enviados por terceros.
- [ ] T015 Verificar fechas, versión y actor del consentimiento persistido, revocación e historial sin datos privados, incluyendo solicitudes históricas privadas por defecto.

## Preparación de acceso (producción bloqueada)

- [x] T016 Separar autorización de difusión por categoría de la habilitación de altas, con valor inicial cerrado y prueba PostgreSQL.
- [x] T017 Preparar e integrar controlador con autenticación, validación de cuerpo y bloqueo por defecto y en producción; verificar 503 desde AppModule.
- [x] T018 Definir y verificar autorización administrativa auditada por categoría antes de habilitar producción.
- [x] T019 Comprobar en PostgreSQL limpio que la migración de secuencia se aplica sin eventos y falla con eventos preexistentes; no reconstruir su orden arbitrariamente.
- [x] T020 Revisar rotación de la clave del cursor y confirmar que cursors antiguos fallen de forma segura sin exponer identificadores.
