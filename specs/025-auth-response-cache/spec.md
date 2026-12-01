# Protección de respuestas de acceso

Las respuestas exitosas de inicio de sesión y desafíos de acceso APP y ADMIN deben indicar `Cache-Control: no-store`. Esta directiva evita que cachés compatibles almacenen tokens, perfiles y desafíos. No reemplaza el cifrado de transporte ni las políticas de registro de datos.
