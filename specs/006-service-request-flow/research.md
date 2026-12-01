# Research: Solicitud manual de servicio

## Decision: conservar un borrador exclusivamente local durante esta entrega

**Rationale**: la especificación exige recuperar el avance dentro de la sesión, pero no habilita solicitudes reales. Mantenerlo en memoria permite probar la experiencia sin crear registros que parezcan trabajos, cobros o asignaciones.

**Alternatives considered**:

- Persistir en la API: se descarta hasta que exista el módulo de solicitudes y sus reglas de permisos e idempotencia.
- Usar almacenamiento local durable: se posterga porque agregaría retención de direcciones y contactos antes de definir sus controles.

## Decision: modelar compatibilidades por categoría en una configuración local

**Rationale**: cada rubro muestra solo urgencias, modalidades y preguntas que aplican. Una configuración por categoría evita crear subcategorías visibles y se puede reemplazar por catálogo real más adelante.

**Alternatives considered**:

- Un formulario único: se descarta porque exigiría dirección en clases online o preguntas irrelevantes.
- Lógica condicional repartida en widgets: se descarta porque dificulta probar el resumen y ampliar categorías.

## Decision: imágenes como adjuntos de muestra removibles

**Rationale**: el flujo debe expresar que puede llevar imágenes sin simular que ya existen cargas de producción. Cada adjunto se muestra como estado local y admite quitar/reintentar.

**Alternatives considered**:

- Integrar selector y almacenamiento real: queda fuera por falta de política de medios y API de solicitudes.
- Omitir adjuntos: se descarta porque perdería una necesidad central de diagnósticos del hogar.

## Decision: el envío termina en una confirmación honesta

**Rationale**: el botón final debe crear una intención inicial y dejar claro qué no ocurrió todavía. La pantalla final dice `Solicitud enviada` y explica que todavía no confirma una visita, proveedor, precio ni cobro.

**Alternatives considered**:

- Mantener el mensaje “todavía no se envía”: se descarta porque incumple el escenario de confirmación final.
- Simular una asignación: se descarta por ser engañoso y contrariar la constitución.
