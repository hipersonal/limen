# Etapa C · detalle de publicación y perfil del vendedor

El “antes” corresponde a staging con Chromium autenticado como María, miembro que abre publicaciones de Pedro. Las capturas visuales “después” corresponden al incremento desplegado en `91ebabc`; el commit final `6801659` conserva esa composición e incorpora el retorno al perfil, probado después en staging. Se revisaron `listings/533` y `/vendors/2`; las acciones que podrían crear datos (guardar, enviar, reportar o silenciar) no se ejecutaron. El index final de staging (build limpio `6801659`) tiene SHA-256 `9af8b4b3927d253fdbf8665f4a27e30892c7067f164c21dc01cf74e514987012`.

La [auditoría base](../../../AUDITORIA-VISUAL-2026-12-03.md#v-02-marcador-detalle-y-acceso-a-perfil) describía grandes claros entre imagen, contenido y acciones del detalle, y tarjetas altas con texto de prueba repetido en el perfil.

## Detalle · comparativas

- [Desktop claro antes](01-detalle-desktop-claro-antes.png) / [después](03-detalle-desktop-claro-despues.png).
- [Móvil claro antes](02-detalle-mobile-claro-antes.png) / [después](04-detalle-mobile-claro-despues.png).
- [Desktop oscuro antes](05-detalle-desktop-oscuro-antes.png) / [después](07-detalle-desktop-oscuro-despues.png).
- [Móvil oscuro antes](06-detalle-mobile-oscuro-antes.png) / [después](08-detalle-mobile-oscuro-despues.png).
- [Ancho compacto 320 px](20-detalle-mobile-320.png).

La composición dejó de forzar una tarjeta de altura máxima y un cuerpo que absorbe el espacio sobrante. La tarjeta toma la altura del contenido, centra el conjunto en el espacio disponible y ajusta la imagen al mismo bloque visual que título, descripción, precio y acciones. El precio y “Enviar mensaje / Trueque / Reportar / Guardar” ahora forman una secuencia de decisión continua; se eliminó el separador que cortaba esa relación. En 320 px las acciones envuelven a más de una línea sin desbordar.

## Perfil · comparativas

- [Desktop claro antes](09-perfil-desktop-claro-antes-full.png) / [después](10-perfil-desktop-claro-despues-full.png), página completa.
- [Móvil claro antes](11-perfil-mobile-claro-antes.png) / [después](12-perfil-mobile-claro-despues.png).
- [Desktop oscuro antes](13-perfil-desktop-oscuro-antes-full.png) / [después](14-perfil-desktop-oscuro-despues-full.png), página completa.
- [Móvil oscuro antes](15-perfil-mobile-oscuro-antes.png) / [después](16-perfil-mobile-oscuro-despues.png).
- [Ancho compacto 320 px, oscuro](21-perfil-mobile-320-oscuro.png).

Se conserva la cuadrícula de tres columnas en escritorio y una en teléfono. El perfil reutiliza la variante mediana `rg` de la tarjeta existente: reduce relleno y limita la descripción repetitiva a dos líneas, manteniendo foto, título, precio, categoría, ubicación y enlace explícito al detalle. En los datos actuales, el alto total capturado bajó de 4334 a 3554 px en desktop y de 12155 a 9915 px en 390 px móvil (aprox. 18 %). Las descripciones truncadas conservan “Ver publicación” como salida clara al contenido completo.

Al recorrer el perfil se detectó que abrir una publicación y cerrar el detalle llevaba a Inicio. `ListingDetailLink` ahora conserva el origen `/vendors/...`; la secuencia real perfil → detalle → cerrar retorna a `/vendors/2` y mantiene la cuadrícula.

## Interacciones observadas

- [Diálogo de mensaje](17-dialogo-mensaje.png), [oferta de trueque](18-dialogo-trueque.png) y [reporte](19-dialogo-reporte.png). Se abrieron y cerraron sin enviar información.
- No se presionó “Guardar”, no se silenció a Pedro y no se modificó ninguna publicación.
- Playwright y axe en las combinaciones de 1440 × 1000 / 390 × 844 y ambos temas: 0 violaciones en detalle y perfil; también 0 en los tres diálogos. En 320 px, 0 violaciones para ambas vistas. Los reportes indicaron 1 regla incompleta en pantallas y 2 en diálogos; requieren juicio manual. Consola y errores de página: 0 en sesiones autenticadas.

## Lectura y alcance

La decisión es local a estas dos composiciones: no cambia tokens ni agrega directivas globales. La tarjeta del vendedor mantiene una grilla deliberadamente regular porque facilita comparar publicaciones; limitar el texto evita que cada bloque de datos ocupe el mismo peso vertical sin convertir la variante en obligación para otros contextos. El fondo blanco de las fotos es parte de los recursos de producto y continúa siendo visible en tema oscuro.

Etapa C queda desplegada para revisión del propietario. D (Mis publicaciones, transacciones y Mensajes) no comenzó.
