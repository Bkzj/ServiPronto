# UI Contract: Request flow

## Entrada

```dart
ServiceRequestFlow({
  required RequestOrigin origin,
  required RequestCategoryRules category,
})
```

- `RequestOrigin.category(name)` inicia desde el catálogo.
- `RequestOrigin.provider(name, categoryName)` registra una preferencia no vinculante.
- El llamador no pasa precio, disponibilidad, dirección de proveedor ni estado de contratación.

## Salida

```dart
typedef RequestFlowResult = RequestSubmitted | RequestDraftDiscarded | RequestFlowCancelled;
```

- `RequestSubmitted` incluye una copia de `RequestDraft` solo para el estado local de confirmación.
- `RequestDraftDiscarded` confirma una decisión explícita de eliminar el borrador.
- `RequestFlowCancelled` no borra el borrador de sesión.

## Textos de estado obligatorios

| Situación | Texto esperado |
| --- | --- |
| urgencia | `Lo antes posible` y ninguna promesa de llegada. |
| proveedor de origen | `Preferencia solicitada`, sin afirmar aceptación. |
| revisión | `Enviar solicitud` como acción final. |
| confirmación | `Solicitud enviada`; aclara que aún no confirma visita, proveedor, precio ni cobro. |
| error de adjunto | identifica el adjunto y ofrece `Reintentar` o `Quitar`. |
