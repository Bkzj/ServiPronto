# Data Model: Solicitud manual de servicio

## RequestDraft

| Campo | Regla |
| --- | --- |
| `origin` | `category` o `provider`; el proveedor solo expresa preferencia. |
| `categoryName` | obligatorio; categoría general visible. |
| `preferredProviderName` | opcional; nunca representa aceptación o disponibilidad. |
| `description` | obligatorio y no vacío al continuar. |
| `attachments` | lista local opcional; cada elemento puede estar listo, fallido o retirado. |
| `details` | datos complementarios según categoría: mudanza o clase. |
| `timing` | `urgent` o `scheduled`, según compatibilidad. |
| `scheduledWindow` | obligatorio solo con `scheduled`; contiene fecha y franja. |
| `modality` | `atHome` u `online`, según compatibilidad. |
| `address` | obligatorio solo con `atHome`; no se expone en catálogo. |
| `arrivalInstructions` | opcional y solo con `atHome`. |
| `recipient` | opcional; contiene nombre y contacto cuando el titular contrata para otra persona. |
| `step` | descripción, detalle, momento, modalidad, ubicación/receptor o revisión. |

## Draft state transitions

```text
editing → review → submitted
editing ↔ review
editing → discarded
review → editing
```

- `submitted` solo se alcanza al seleccionar la acción final explícita.
- Un borrador descartado no aparece como actividad ni como solicitud de un proveedor.
- La acción de volver conserva todos los campos ya confirmados en sesión.

## CategoryRequestRules

Define por categoría: guía de descripción, si admite adjuntos, preguntas complementarias, urgencia, modalidades y etiquetas de cada opción. Las categorías de muestra mínimas son Plomería, Mudanzas y fletes, y Clases particulares.
