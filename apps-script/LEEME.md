# Respaldo en una hoja de Google

La app guarda todo en el celular y funciona sin esto. Con el respaldo conectado, cada comida, cambio o borrado se copia también a una hoja de Google, y desde ahí se recupera en un celular nuevo.

## Instalar (una sola vez, desde una computadora)

1. Abre la hoja de respaldo y entra a **Extensiones > Apps Script**.
2. Borra lo que haya en el editor, pega todo `Codigo.gs` y toca **Guardar**.
3. Toca **Implementar > Nueva implementación**. En el engranaje elige **Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
4. Toca **Implementar** y autoriza el acceso con tu cuenta. Google avisa que la app no está verificada porque es tuya: entra en **Configuración avanzada** y sigue.
5. Toca la dirección que aparece al final. Debe decir "Listo".

## Conectar el celular

1. Abre la hoja en el celular, pestaña **Conexión**, y copia el código.
2. En la app, **Ajustes > Respaldo en Google**, pégalo y toca **Conectar**.

## Qué conviene saber

- "Cualquier usuario" permite que la app llegue al script sin iniciar sesión en Google. El script no entrega ni guarda nada sin la clave, que va dentro del código de conexión. Quien tenga ese código puede leer y cambiar los registros: no lo compartas ni lo subas al repositorio.
- La app manda y la hoja copia: lo que cambies a mano en la hoja no llega a la app.
- No borres ni muevas las columnas A y B (están ocultas). La B guarda el registro completo para poder recuperarlo.
- Para cambiar la clave: en Apps Script, **Configuración del proyecto > Propiedades del script**, borra `CLAVE`, abre otra vez la dirección del script y conecta el celular con el código nuevo.
- Si cambias el código, usa **Implementar > Administrar implementaciones > Editar > Nueva versión** para conservar la dirección.
