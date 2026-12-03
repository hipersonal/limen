# Merkado · Estándar UX/UI
v1.0 · 3 de diciembre de 2026 · Web pública y web adaptable. La implementación Flutter queda fuera de este trabajo.

## 1. Propósito y reglas de decisión

Merkado ayuda a que alguien encuentre, ofrezca o intercambie bienes y servicios cerca de su comunidad. La experiencia debe ser útil para quien compra, quien ofrece y quien todavía no sabe cómo resolver una necesidad. Medir finalización de tareas, tiempo hasta el primer resultado útil, errores, retrocesos y expulsiones involuntarias del flujo. No usar permanencia, volumen de notificaciones o conversión comercial como objetivos aislados.

Orden de decisión: **privacidad y accesibilidad → integridad de la operación → claridad y consistencia → estética**. Conservar identidad, paleta, voseo y componentes actuales salvo un problema verificable. No adoptar ninguna biblioteca visual nueva como requisito.

La experiencia está dirigida a personas con distintos niveles de familiaridad digital; no se debe presuponer conocimiento técnico. Usabilidad, ergonomía y minimalismo son criterios permanentes: cada pantalla debe ayudar a reconocer qué se puede hacer, qué ocurrió y cuál es el siguiente paso, con el menor esfuerzo razonable. Preferir palabras cotidianas, acciones visibles y consistentes, agrupación por tarea y revelación progresiva de opciones secundarias. Evitar jerga, abreviaturas sin explicar, controles redundantes y adornos que compitan con el contenido. Minimalismo no significa quitar instrucciones necesarias, estados, privacidad ni caminos de recuperación.

## 2. Arquitectura y recorrido

| Área | Tarea más importante | Contrato de interfaz |
|---|---|---|
| Inicio / explorar | Buscar qué hay cerca | Buscador y resultados disponibles incluso sin mapa, geolocalización ni sesión. Mostrar área y alcance activos. |
| Publicación | Decidir si vale la pena contactar | En el primer bloque: título, modalidad/precio, ubicación aproximada, estado y acción principal. Conservar búsqueda y scroll al volver. |
| Publicar / editar | Ofrecer algo de forma segura | Identificar tipo, modalidad, disponibilidad y qué ve el público. Mantener datos al volver o reintentar. |
| Oportunidades | Comunicar una necesidad o recibir coincidencias útiles | Distinguir recibidas, mis necesidades, mis capacidades e intereses; explicar qué es privado y por qué llegó cada aviso. |
| Mensajes e intercambios | Continuar un acuerdo con el contexto correcto | La conversación muestra persona, publicación/necesidad, estado y próximo actor. La acción crítica no se confunde con un mensaje. |
| Cuenta | Controlar sesión, permisos y confianza | Concentrar ajustes e invitaciones. Separar el acceso de miembros del de operadores en ruta, lenguaje y expectativas. |

Una acción primaria por área de decisión; las acciones auxiliares no compiten con ella. En pantalla estrecha, mantener visibles «Explorar», «Publicar» y el acceso a «Mensajes»; ubicar funciones poco frecuentes en Cuenta. El destino activo se distingue por icono, texto y semántica; no solo por color. Evitar distintos rótulos que prometen lo mismo o un mismo rótulo para tareas distintas. El botón Atrás recupera estado, foco y scroll. En enlaces profundos y después del ingreso, conservar la intención original cuando sea seguro.

## 3. Sistema visual y componentes

- **Fuente de verdad:** `packages/ui/tokens/**`. Usar el recorrido componente → semántico → primitivo; `packages/ui/src/styles/globals.css` enlaza las variables shadcn con los tokens. No editar `tokens.css` a mano: regenerar con `npm run build:tokens --workspace @workspace/ui` cuando cambie la fuente. Revisar el diff generado; una modificación de tokens compartidos requiere revisión por su alcance, no una tarea Flutter.
- **Jerarquía:** un H1 descriptivo por pantalla, H2 para secciones; después título de tarjeta, datos decisivos y metadatos. Conservar tipografía del tema; usar tokens de encabezado, cuerpo y etiquetas. Objetivo de cuerpo de 16 px CSS y altura de línea de 1,45–1,6 para lectura; no reducir texto primario para meter más tarjetas. No truncar precios, estados o errores esenciales.
- **Color:** usar roles `surface/on-surface`, `primary/on-primary`, error, borde y anillo, no hex dispersos. Verificar cada combinación en claro, oscuro y sistema. Contraste WCAG AA: 4,5:1 para texto ordinario, 3:1 para texto grande según WCAG y 3:1 para información visual necesaria de controles/estados contra colores adyacentes. Estados con texto o forma además de color.
- **Espaciado y tamaño:** adoptar escala de tokens existente; como guía de composición usar 4/8 para elementos relacionados, 16 dentro de bloques y 24/32 entre grupos, sin redefinir todo el tema. Márgenes sugeridos 16 px en compacto, 24 px en medio y 32 px en expandido. Blanco funcional: agrupar por tarea, no por adornos.
- **Iconos:** usar el conjunto compartido, tamaño y trazo coherentes. No reemplazar rótulos decisivos por iconos. Si el icono queda solo, dar nombre accesible específico y, cuando aporta, tooltip visible también con teclado. «Más acciones de esta propuesta» es mejor que «⋯».
- **Reutilización:** Button, Field/Label, Badge, Dialog/Sheet, Tabs, Skeleton, Alert y estados vacíos desde `@workspace/ui` antes de crear variantes. Definir variantes por intención (principal, secundaria, peligrosa, responsable de estado), no por pantalla.
- **Tarjetas:** título, imagen con texto alternativo cuando aporte, zona aproximada, modalidad, precio si aplica y estado. Mantener lectura al ampliar. El enlace principal y Guardar tienen focos distintos y no son controles interactivos anidados.

## 4. Adaptación, formularios y estados

- **Mobile-first:** una columna funcional en 320–599 px, reorganizar según contenido alrededor de 600 y 1024 px, preservar los breakpoints ya vigentes si cumplen la tarea. Probar 320, 390×844, 768 y 1366 CSS px. En móvil, lista↔mapa es una elección; en escritorio, comparar paneles si hay espacio. En mensajes, móvil abre lista y conversación en etapas; volver conserva contacto, borrador y contexto. Controles fijos no tapan acción ni foco con teclado virtual abierto.
- **Formularios:** etiqueta visible persistente, requisitos antes de escribir; lo opcional se declara. Error junto al campo con corrección accionable, y resumen enfocable en errores múltiples. No borrar borrador al fallar una solicitud; confirmar salida solo si hay cambios sin guardar. Para carga de fotos: formatos y límite antes de elegir; mostrar portada, progreso y error por archivo. Para categorías: aclarar principal vs adicionales y el límite exacto; evitar selección duplicada.
- **Carga:** representar estructura con skeleton y estado accesible; no mostrar 0 como resultado antes de tener datos. Al terminar, diferenciar ausencia real, permiso denegado, error de red y sesión vencida. En un fallo parcial conservar lo que sí cargó. Mostrar «Reintentar» donde restablece la tarea, no exigir recargar toda la aplicación.
- **Éxito:** confirmar qué se guardó, qué ve la otra persona y qué pasa ahora; enlace contextual si sirve. Usar anuncio propio del estado, no solo toast. En nuevas acciones sensibles, prevenir doble envío y evitar que el usuario repita una operación cuyo resultado aún es incierto.
- **Vacío:** dar una salida pertinente: ampliar radio, quitar filtro, explorar una categoría o crear interés. No activar avisos ni cambiar filtros silenciosamente. Distinguir «No hay coincidencias» de «No pudimos cargar las coincidencias».
- **Microcopy es-AR:** voseo sin modismos opacos y lenguaje llano para personas que no conocen términos informáticos. Explicar qué hace una opción antes de pedir una decisión; presentar una acción por vez cuando el proceso lo permita. «Ingresá a Merkado», «Mostrá hasta dónde buscás», «No pudimos cargar las publicaciones. Reintentá»; evitar mensajes de consola, jerga, inglés sin traducir y contadores sin plural localizado. «Buscar» y «Guardar búsqueda» son acciones distintas.

## 5. Accesibilidad y privacidad

Estándar de aceptación **WCAG 2.2 AA**, que incluye criterios A. Revisar 1.3.1 estructura; 1.4.1 color; 1.4.3/1.4.11 contraste; 1.4.4 texto al 200%; 1.4.10 reflow a 320 CSS px sin scroll horizontal general; 2.1.1 teclado; 2.4.3/2.4.7/2.4.11 orden, visibilidad y no ocultamiento del foco; 2.5.7 alternativa a arrastre; 2.5.8 objetivos de 24×24 CSS px o separación/excepción admitida; 3.3.1/3.3.2/3.3.3 errores; 3.3.8 autenticación accesible; 4.1.2 nombre, rol, valor y 4.1.3 mensajes de estado. Objetivo interno para controles táctiles frecuentes: **44×44 px CSS**, no confundirlo con el mínimo AA. Permitir pegar contraseñas y gestores. Probar con teclado, zoom y lector de pantalla; un escaneo automático no acredita cumplimiento. Respetar reducción de movimiento.

- **Ubicación:** explicar de forma constante «zona aproximada» y «nadie ve tu dirección exacta». La zona de búsqueda guardada es privada. Ofrecer ciudad/radio manual sin pedir GPS en la primera pantalla. No exponer coordenadas exactas en DOM, enlaces, metadatos de fotos o respuestas públicas; probarlo con fixtures, sin recolectar direcciones reales. No reutilizar texto libre de dirección como etiqueta pública.
- **Mapa:** lista sincronizada y operable de forma independiente; despliegue del mapa diferido y aislado con fallback. Pan/zoom con botones o teclado, alternativa sin arrastrar, leyenda clara y atribución accesible y reabrible. Mantener el foco y los filtros al cambiar de vista. «Mapa no disponible» no significa «no hay publicaciones».
- **Confianza:** mostrar con precisión lo verificable, sin insignias que aparenten certificación. Reportar y silenciar donde ocurre el problema, explicar qué efecto tiene y mantener privado quién reportó. Invitaciones: caducidad, destinatario y revocación explícitos; nunca repetir el token en un mensaje público.
- **Notificaciones:** preferencias granulares y voluntarias, apagadas salvo política explícita. Distinguir coincidencia con mi interés, necesidad compatible con mis publicaciones y ofertas nuevas cerca de una zona guardada. Mostrar motivo, origen y acción posterior; respetar cambios de preferencias, bloqueos y límites. No prometer push del sistema operativo si solo existe aviso interno. Separar o coordinar con claridad Mensajes y Oportunidades sin duplicar contadores.
- **Negociación:** mostrar lado A/B por nombre, ambas publicaciones, próxima acción y estado del acuerdo. «Enviaste una propuesta», «Esperando respuesta», «Falta confirmar recepción» y «Intercambio completado» describen momentos distintos. Previsualizar la consecuencia de aceptar, contraofertar, cancelar o confirmar; pedir confirmación para cambios irreversibles. Conservar historial privado y opción de recuperación donde el negocio lo admita. No asumir que un servicio continuo se retira tras un acuerdo ni que dos confirmaciones equivalen a calificaciones.

## 6. Cómo se acepta un cambio

Para cada entrada del backlog: registrar ruta, estado y fixture; probar casos exitoso/error/vacío, visitante/miembro cuando aplique, 390 y 1366 px, teclado y claro/oscuro. Capturas antes/después sin credenciales ni datos privados. Probar render de componentes y recorrido E2E representativo. Informar qué quedó sin probar; no presentar una revisión heurística como test de usuarios ni como certificación. Contrastar después con personas reales en tareas cortas, no por encuesta estética.

## 7. Referencias de origen y aplicación

- [NN/g: diez heurísticas](https://www.nngroup.com/articles/ten-usability-heuristics/) y [método de evaluación](https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/): estado, lenguaje, control, consistencia, prevención, reconocimiento, eficiencia, diseño sobrio, recuperación y ayuda. Son criterios de diagnóstico, no normas legales.
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/): criterios verificables y excepciones; prevalece en accesibilidad.
- [Material Design 3: fundamentos](https://m3.material.io/foundations), [adaptación](https://developer.android.com/codelabs/adaptive-material-guidance) y [tema accesible](https://developer.android.com/codelabs/m3-design-theming): roles de color, jerarquía, estados y adaptación. Se adopta el principio, no la estética Android.
- [Baymard: búsqueda](https://baymard.com/research/ecommerce-search), [persistencia de la consulta](https://baymard.com/research-articles/persist-search-queries) y [sin resultados](https://baymard.com/research-articles/no-results-page): descubrimiento y recuperación. Transferencia razonada desde comercio electrónico, no evidencia directa sobre usuarios de Merkado.
- [Laws of UX](https://lawsofux.com/): agrupar, reducir carga cognitiva y apuntar a blancos táctiles fáciles. Son guías, no umbrales de conformidad.
- [shadcn/ui: tematización](https://ui.shadcn.com/docs/theming) y [código local de tokens](https://github.com/Interspock/Merkado/tree/594cae249d511e0f6fea002fdf6bd8a37f22db9d/packages/ui): preservar los componentes y su identidad configurada.
