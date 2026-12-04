# Etapa D · publicaciones, transacciones y Mensajes

Incremento revisado en staging el 4 de diciembre de 2026 con Playwright/Chromium, autenticada como María (miembro). La comparación corresponde al mismo usuario, datos y rutas antes y después. Las capturas muestran 1440×1000 y 390×844, tema claro y oscuro. Se conservaron aparte en `/srv/limen/backups/refinement-stage-d-*/www` los webroots previos de cada publicación; no se modificaron datos, API ni base de datos.

## Mis publicaciones

- Antes: [desktop claro](01-publicaciones-desktop-claro-antes.png), [móvil claro](02-publicaciones-mobile-claro-antes.png), [móvil oscuro](03-publicaciones-mobile-oscuro-antes.png).
- Después: [desktop claro](11-publicaciones-desktop-claro-despues.png), [desktop oscuro](12-publicaciones-desktop-oscuro-despues.png), [móvil claro](13-publicaciones-mobile-claro-despues.png), [móvil oscuro](14-publicaciones-mobile-oscuro-despues.png).
- [Refinado interactivo por texto en móvil](23-refinado-interactivo-mobile.png).

En la captura anterior, título y controles compartían una franja que se partía y se montaba en 390 px. El encabezado ahora ordena título y publicación, mapa/recuento/orden/formato y búsqueda en franjas breves y legibles. El mapa conserva su acceso visible; el recuento mantiene nombre accesible completo aunque use una cifra compacta. La lista conserva sus filas, fotos y acciones de edición/pausa, con espacio legible entre registros. Cambiar a Tarjetas y volver a Lista y refinar por “Zapas” actualizó el resultado sin errores. No se editó ni pausó ninguna publicación.

## Transacciones

- Antes: [desktop claro](04-transacciones-desktop-claro-antes.png), [móvil claro](05-transacciones-mobile-claro-antes.png), [móvil oscuro](06-transacciones-mobile-oscuro-antes.png).
- Después: [desktop claro](15-transacciones-desktop-claro-despues.png), [desktop oscuro](16-transacciones-desktop-oscuro-despues.png), [móvil claro](17-transacciones-mobile-claro-despues.png), [móvil oscuro](18-transacciones-mobile-oscuro-despues.png).
- [Apertura de conversación desde una transacción](24-transaccion-a-conversacion-mobile.png): abrió `/messages?contact=5`.

Las filas ya no repiten una tarjeta elevada por actividad. Después de la revisión del propietario, la lista y su encabezado se concentraron en una columna centrada (máximo 56 rem) y el bloque se equilibra verticalmente en desktop. Se conservaron las pastillas de estado. Tipo, participante y fecha quedan en segundo nivel; fecha y “Ver conversación” comparten una línea, con la acción alineada a la derecha. La separación entre cada divisor y el título siguiente es de 16 px; el primer registro mantiene su proximidad al encabezado. En móvil, los siete registros ocupan 1027 px frente a 1180 px antes (aprox. 13 % menos), sin cambiar su orden ni su contenido.

## Mensajes

- Antes: [desktop claro](07-mensajes-desktop-claro-antes.png), [móvil claro](08-mensajes-mobile-claro-antes.png), [móvil oscuro](09-mensajes-mobile-oscuro-antes.png).
- Después: [desktop claro](19-mensajes-desktop-claro-despues.png), [desktop oscuro](20-mensajes-desktop-oscuro-despues.png), [móvil claro](21-mensajes-mobile-claro-despues.png), [móvil oscuro](22-mensajes-mobile-oscuro-despues.png).

Los mensajes escritos conservan sus burbujas y alineación; los eventos informativos (aceptación y confirmaciones) pasan a una marca lateral liviana y lectura temporal. Los eventos actuales que requieren confirmar o responder conservan una superficie y controles reconocibles. Así el timeline distingue conversación de hechos del trueque sin multiplicar cajas. Se elevó también el contraste del texto temporal dentro de burbujas propias.

## Evaluación automatizada y visual

Son mediciones separadas:

- **axe-core:** las 12 combinaciones de las tres rutas (desktop/móvil y claro/oscuro) terminaron sin violaciones. Antes de D, Mensajes informaba un contraste insuficiente en el texto temporal de una burbuja propia; el cambio se comprobó en las cuatro combinaciones finales de Mensajes. Los informes dejan 1–3 reglas incompletas por vista, que requieren juicio manual y no se presentan como aprobaciones automáticas.
- **Consola y runtime:** 0 errores de consola y 0 excepciones de página en todas las capturas finales autenticadas.
- **Lectura visual:** el antes y después de Mis publicaciones deja claro el orden de lectura en móvil; el encabezado distribuye sus tareas en tres franjas y ya no las superpone. En Transacciones, la columna centrada y equilibrada reduce la dispersión; las pastillas diferencian estados, los metadatos tienen menos peso y fecha/acción quedan agrupadas con la acción alineada a la derecha. La separación de los divisores se revisó tras la observación del propietario. En Mensajes se reconoce mejor qué texto fue escrito y qué cambió en el trueque. No se extendió esta composición local a otras vistas.
- **Interacción:** cambio de formato y filtro en Mis publicaciones; enlace de transacción a Mensajes. No se envió ningún mensaje, ni se confirmó/canceló una transacción, ni se alteró una publicación.

Estas decisiones son locales a las vistas de D. No agregan mandatos al sistema de diseño. El diagnóstico fuente es [V-05 de la auditoría](../../../AUDITORIA-VISUAL-2026-12-03.md#v-05-mis-publicaciones-transacciones-y-mensajes-en-móvil).

## Verificación técnica y despliegue

Node 22.13.1; typecheck, ESLint dirigido, 17 pruebas web y build de producción con `VITE_BASE=/` pasaron. El build conserva la advertencia conocida de chunk grande de MapLibre. Una primera copia usó por error la base `/demo/`; la comprobación de browser la detectó inmediatamente y se corrigió a `/`. En las cuatro combinaciones finales de Transacciones (desktop/móvil y claro/oscuro), axe informó 0 violaciones y consola/errores de página 0. El index actual de staging tiene SHA-256 `d5af10450ea3a2c7726b2fc855e37ea16336a61aab69b81b357cf2697313b5d0`.
