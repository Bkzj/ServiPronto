# Quickstart: Solicitud manual de servicio

## Prerrequisitos

- Flutter disponible.
- Dependencias instaladas en `apps/mobile` con `flutter pub get`.

## Validación automatizada

```powershell
Set-Location apps/mobile
flutter test test/service_request_flow_test.dart
flutter analyze
```

Se espera que las pruebas cubran: inicio desde categoría, descripción, urgencia, programación, modalidad online y a domicilio, receptor familiar, revisión, edición, descarte y confirmación sin asignación comercial.

## Recorrido manual

1. Abrir la app y entrar en **Explorar**.
2. Elegir **Plomería** y describir una pérdida de agua.
3. Seleccionar **Urgente**, **A domicilio**, cargar una dirección de Tandil y abrir la revisión.
4. Verificar que la acción diga **Enviar solicitud** y que el texto no nombre proveedor, visita, precio ni cobro.
5. Volver a editar la urgencia; confirmar que los demás datos se conservan.
6. Repetir con **Clases particulares**, elegir modalidad online y comprobar que no se exige dirección.
7. Activar **Es para otra persona** y comprobar que titular y receptor aparecen diferenciados en el resumen.
