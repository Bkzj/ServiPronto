# Elección del profesional y bandeja de trabajos

El cliente publica una solicitud con consentimiento, compara los perfiles interesados y elige uno. El dueño y el profesional elegido ven el trabajo pendiente de coordinación. Expresar interés y acordar un precio o una visita son decisiones distintas.

La elección requiere un interesado aprobado, con identidad vigente, categoría habilitada y cobertura compatible en el momento de confirmar. Solo existe una elección por solicitud. Repetirla devuelve la fecha original. Una elección rival devuelve conflicto. La oportunidad sale de la difusión y conserva su historial.

El detalle y la bandeja solo exponen categoría, modalidad, horario solicitado e identificadores del acuerdo a sus participantes. Se mantienen las condiciones del entorno de prueba para oportunidades.

## Contrato para Flutter

Todas las rutas cuelgan de `/api/v1` y requieren sesión APP. En desarrollo y pruebas, la difusión requiere `OPPORTUNITIES_TEST_ENABLED=true` y autorización de la categoría.

| Acción | Ruta | Resultado |
| --- | --- | --- |
| Comparar interesados | GET /opportunities/:id/interests | Perfiles candidatos para el titular |
| Elegir | POST /opportunities/:id/select | Enviar `{"providerId":"<uuid>"}`. Devuelve requestId, providerId y selectedAt |
| Ver elección | GET /opportunities/:id/selection | La misma confirmación para sus participantes |
| Ver trabajos propios | GET /jobs?limit=20 | items y nextCursor. Enviar el cursor como parámetro cursor para continuar |
| Abrir trabajo | GET /jobs/:id | Trabajo en estado AWAITING_COORDINATION. El ID es el de la solicitud |

El horario devuelto es el solicitado por el cliente. El interés del proveedor y la elección del cliente todavía dejan por acordar el importe y la visita.
