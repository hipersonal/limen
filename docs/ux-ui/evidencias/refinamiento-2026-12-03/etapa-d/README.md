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

Las filas ya no repiten una tarjeta elevada por actividad. El título se combina con un único distintivo de estado; “Trueque” o “Transacción”, el participante y la fecha forman metadatos de menor peso. “Ver conversación” se alinea a la derecha con menos énfasis, sin separarse del registro. En la muestra observada, siete filas ocupan 927 px de página móvil frente a 1180 px antes (aprox. 21 % menos); título y cabecera se conservan.

## Mensajes

- Antes: [desktop claro](07-mensajes-desktop-claro-antes.png), [móvil claro](08-mensajes-mobile-claro-antes.png), [móvil oscuro](09-mensajes-mobile-oscuro-antes.png).
- Después: [desktop claro](19-mensajes-desktop-claro-despues.png), [desktop oscuro](20-mensajes-desktop-oscuro-despues.png), [móvil claro](21-mensajes-mobile-claro-despues.png), [móvil oscuro](22-mensajes-mobile-oscuro-despues.png).

Los mensajes escritos conservan sus burbujas y alineación; los eventos informativos (aceptación y confirmaciones) pasan a una marca lateral liviana y lectura temporal. Los eventos actuales que requieren confirmar o responder conservan una superficie y controles reconocibles. Así el timeline distingue conversación de hechos del trueque sin multiplicar cajas. Se elevó también el contraste del texto temporal dentro de burbujas propias.

## Evaluación automatizada y visual

Son mediciones separadas:

- **axe-core:** las 12 combinaciones de las tres rutas (desktop/móvil y claro/oscuro) terminaron sin violaciones. Antes de D, Mensajes informaba un contraste insuficiente en el texto temporal de una burbuja propia; el cambio se comprobó en las cuatro combinaciones finales de Mensajes. Los informes dejan 1–3 reglas incompletas por vista, que requieren juicio manual y no se presentan como aprobaciones automáticas.
- **Consola y runtime:** 0 errores de consola y 0 excepciones de página en todas las capturas finales autenticadas.
- **Lectura visual:** el antes y después de Mis publicaciones deja claro el orden de lectura en móvil; el encabezado distribuye sus tareas en tres franjas y ya no las superpone. En Transacciones, un distintivo por fila reduce el ruido de etiquetas y los metadatos dejan el estado visual en segundo plano; la acción se mantiene próxima y se lee bien en desktop y móvil. En Mensajes se reconoce mejor qué texto fue escrito y qué cambió en el trueque. En escritorio se mantiene la amplitud del hilo, sin extender el nuevo ritmo del móvil a una plantilla global.
- **Interacción:** cambio de formato y filtro en Mis publicaciones; enlace de transacción a Mensajes. No se envió ningún mensaje, ni se confirmó/canceló una transacción, ni se alteró una publicación.

Estas decisiones son locales a las vistas de D. No agregan mandatos al sistema de diseño. El diagnóstico fuente es [V-05 de la auditoría](../../../AUDITORIA-VISUAL-2026-12-03.md#v-05-mis-publicaciones-transacciones-y-mensajes-en-móvil).

## Verificación técnica y despliegue

Node 22.13.1; typecheck, ESLint dirigido, 17 pruebas web y build de producción con `VITE_BASE=/` pasaron. El build conserva la advertencia conocida de chunk grande de MapLibre. Una primera copia usó por error la base `/demo/`; la comprobación de browser la detectó inmediatamente, se corrigió a `/` y la verificación final confirma carga correcta. El index actual de staging tiene SHA-256 `5276c53d0f771f62c5e02274e1a5241c99d7a3183d380b64783dcf7bcc59eda1`.
