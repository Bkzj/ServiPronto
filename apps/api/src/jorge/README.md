# Límite actual de Jorge

El orquestador valida la versión del contrato, el identificador, mensajes no vacíos con roles conocidos y capacidades reconocidas antes de consultar el gateway. El gateway solo acepta combinaciones declaradas por el adaptador. El adaptador actual informa indisponibilidad y no realiza llamadas externas.

Esta validación es estructural: limita el historial a 50 mensajes, 4.000 caracteres por mensaje y 20.000 en total; la respuesta se limita a 5.000 caracteres. Estos valores son límites internos iniciales, no límites comerciales. Todavía no autentica conversaciones, no separa instrucciones confiables de entradas externas mediante una API pública ni permite imágenes o herramientas reales. No debe exponerse a usuarios reales hasta definir y verificar esos controles y la política de datos.

El gateway limita cada ejecución a 30 segundos y acepta una señal de cancelación del llamador. Propaga una señal cooperativa al adaptador y descarta resultados tardíos. Un adaptador que ignore la señal puede seguir ejecutándose: la cancelación de la operación externa solo se garantiza cuando su implementación y proveedor la soportan y se verifica específicamente.
