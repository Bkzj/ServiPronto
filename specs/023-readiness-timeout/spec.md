# Disponibilidad de API con límite de espera

El control de preparación responde en un máximo aproximado de tres segundos cuando PostgreSQL no contesta. Informa indisponibilidad sin detalles internos y mantiene el control de proceso vivo independiente. El límite no garantiza la cancelación física de una consulta ya enviada.
