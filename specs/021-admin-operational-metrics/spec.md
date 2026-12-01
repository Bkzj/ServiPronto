# Métricas operativas administrativas

Una sesión administrativa activa consulta una vista agregada con cantidad de clientes con perfil completo, proveedores por estado, solicitudes por estado y categorías habilitadas. Se trata de cantidades de registros, no de servicios efectivamente realizados ni de indicadores económicos. No se exponen identificadores, nombres, domicilios, teléfonos ni datos de pago.

Las métricas se calculan en el servidor y se obtienen en una transacción de lectura coherente. Las cuentas APP y sesiones vencidas o suspendidas no pueden acceder. El corte no incluye filtros por persona, exportaciones, panel gráfico ni pagos.
