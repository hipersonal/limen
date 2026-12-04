# Merkado · Auditoría UX/UI de staging
3 de diciembre de 2026 · revisión heurística independiente, v1.0 · Consultar también [estándar](UX-UI-STANDARD.md) y [backlog](UX-UI-BACKLOG.md).

**Complemento visual:** la [auditoría visual de staging](AUDITORIA-VISUAL-2026-12-03.md) agrega evidencia de Chromium, vistas desktop/móvil y revisión estética independiente. Sus recomendaciones son propuestas para el propietario, no reglas aprobadas ni cierres automáticos de los hallazgos de esta auditoría.

## Resumen ejecutivo

**Primero, que Merkado siga siendo utilizable si falla algo.** En Chrome de escritorio sin WebGL2, la portada llegó a dibujarse y después quedó completamente en blanco; se reprodujo tras una recarga. Es un fallo crítico en esa condición, no evidencia de que todos los usuarios vean la página en blanco. En otras rutas hubo respuestas 503 durante la sesión; no se determinó si procedían de la aplicación, del proxy o de otra dependencia. Separar su diagnóstico operativo de la recuperación en interfaz.

**Segundo, separar el lenguaje del mercado del de la administración.** Desde Favoritos, el ingreso de un miembro se presenta como «Panel de administración»; el acceso funcionó con una cuenta de prueba, pero otra solicitud terminó con un 503 y un mensaje técnico. Oportunidades y detalle también necesitan recuperar la tarea sin dejar al usuario sin una acción posible.

**Qué conservar:** el progreso de publicación en tres pasos, la previsión de privacidad en el paso de ubicación, el contexto de cada acuerdo en Mensajes y la política de invitaciones explicada antes de emitirlas.

**Cobertura:** observación efectiva de staging en Chrome 1363×936 CSS px nominales (capturas de 1348×926 a 1363×936). Se recorrieron sesiones de invitado y miembro; se inició con éxito una sesión y se comprobó el error de red de la segunda. Móvil no verificado: el navegador no expuso cambio de viewport y el atajo probado no cambió sus dimensiones. Tampoco se probaron dispositivos físicos ni Flutter. La evidencia no permite declarar conformidad WCAG o cerrar una evaluación integral. No se publicaron datos, no se emitieron invitaciones, no se enviaron mensajes y no se cambió el código ni se desplegó. Borrador local de prueba descartado antes de enviar.

Repositorio consultado: [rama, revisión observada 594cae2](https://github.com/Interspock/Merkado/tree/594cae249d511e0f6fea002fdf6bd8a37f22db9d), [visión](https://github.com/Interspock/Merkado/blob/594cae249d511e0f6fea002fdf6bd8a37f22db9d/docs/PRODUCT-VISION.md), [progreso](https://github.com/Interspock/Merkado/blob/594cae249d511e0f6fea002fdf6bd8a37f22db9d/docs/GOAL-PROGRESS.md) y [roadmap](https://github.com/Interspock/Merkado/blob/594cae249d511e0f6fea002fdf6bd8a37f22db9d/ROADMAP.md). La revisión del repo no certifica que staging sirva ese mismo commit. No confundir percepción heurística con investigación con usuarios.

## Hallazgos

Escala: 0 = sin problema en la tarea probada; 1 = cosmético; 2 = menor; 3 = importante; 4 = impide completar una tarea o compromete privacidad, seguridad o accesibilidad esencial. Gravedad en el escenario probado, no estimación de frecuencia en la población.

### UX-001 · La portada desaparece sin WebGL2 · 4 · funcional y recuperación
- **Dónde / contexto:** portada `/`, Chrome de escritorio de la compu de Cacho, visitante y también al volver a Inicio. [E01](evidencias/E01-portada.jpg).
- **Reproducción y evidencia:** abrir Inicio con Chrome sin WebGL2 disponible; el título aparece y el documento queda sin controles en el árbol accesible. Recargar y observar lo mismo. Consola: `GPUInitializationError: WebGL2 is required to display this map.` El HTML de la portada respondió 200. Favoritos y Mensajes sí pudieron renderizar por sus rutas. No hay evidencia de caída general.
- **Impacto y referencia:** la persona pierde búsqueda, categorías, resultados e ingreso desde Inicio. NN/g estado y recuperación; estándar §§2, 4, 5. El escenario no constituye por sí solo un dictamen de WCAG.
- **Mejora:** aislar carga e inicialización del mapa, mantener la lista y el encabezado operables sin mapa. Ofrecer ciudad/radio manual y estado explícito.
- **Aceptación:** en E2E con WebGL2 no disponible o con constructor de mapa fallando, Inicio mantiene buscador, filtros, listado y acceso a cuenta; muestra «Mapa no disponible» y permite abrir un detalle. Con WebGL2 normal, mapa y atribución siguen funcionando. Probar acceso directo y volver desde otra ruta. Archivos: `apps/web/src/pages/home.tsx`, `App.tsx`, bloque de mapa que monta MapLibre; repetir prueba en selector de ubicación y vista mapa de Favoritos antes de generalizar.

### UX-002 · Ingresar como miembro aparenta abrir gestión · 3 · experiencia y microcopy
- **Reproducción original:** sin sesión, ir a Favoritos → «Ingresá para continuar». En `/admin/login` se veía «Panel de administración / Ingresá a la consola de gestión». La primera cuenta válida volvió a Favoritos; otro intento recibió 503 y mostró «No se puede conectar con el servidor. ¿Está corriendo la API?». La respuesta no demostraba credenciales inválidas. [E08, campos vacíos](evidencias/E08-ingreso.jpg).
- **Impacto / principios:** una persona invitada puede creer que tomó el camino equivocado; ante la falla recibe una pregunta que no puede resolver. NN/g lenguaje y recuperación; estándar §§2 y 4.
- **Mejora / aceptación:** el acceso del miembro muestra «Ingresá a Merkado», devuelve al destino válido de origen y no pide privilegios de operador. Un 503 muestra «No pudimos conectarnos. Reintentá en un momento», sin confundirlo con credenciales incorrectas; un error 401 tiene mensaje distinto. Mantener entrada administrativa y segundo factor de operadores sin cambios de seguridad. Archivos: `apps/web/src/pages/admin/login.tsx`, `App.tsx`, `site-header` e i18n.
- **Estado 2026-12-03:** implementado y desplegado en staging. Los enlaces y guardas de miembro usan `/login`; el retorno interno preserva ruta, búsqueda, fragmento y estado de navegación, y descarta destinos de administración o externos. Los errores HTTP 401, 429 y 5xx tienen mensajes distintos. `/admin/login` conserva TOTP, puede continuar el segundo factor iniciado desde `/login` y ofrece un enlace de regreso al ingreso de miembros. Rutas y assets verificadas por HTTPS; falta revisión interactiva en navegador.

### UX-003 · Un detalle vinculado falla y no ofrece recuperación local · 3 · funcional contextual / experiencia
- **Reproducción:** con sesión, Favoritos muestra una publicación; abrirla. El detalle termina en «No se pudo cargar la publicación», sin Reintentar ni volver a resultados dentro del panel. Se observó 503 en el pedido de detalle y otro 503 en el contador de no leídos, en ese momento. [E02](evidencias/E02-favoritos.jpg), [E03](evidencias/E03-detalle.jpg).
- **Impacto / principios:** interrumpe evaluación y contacto; no permite saber si la publicación existe, fue retirada o no cargó. NN/g estado/recuperación; estándar §§2 y 4.
- **Mejora / aceptación:** distinguir 404/retirada, 503/red y sesión requerida. Reintentar localmente o volver a Favoritos/restaurar filtros, scroll y foco. Simular 503→200 y 404 con fixtures; comprobar que una falla de contador no tumba detalle ni encabezado. Archivos: `apps/web/src/pages/listing-detail.tsx`, `App.tsx`, cliente API e i18n. No inferir que todos los detalles fallan.

### UX-004 · Un fallo en Oportunidades parece una operación global fallida · 3 · recuperación
- **Reproducción:** desde la cuenta autenticada, menú → Oportunidades. Se vio «No se pudo completar la operación», controles de aviso deshabilitados y sin explicación local ni Reintentar; el pedido de necesidades devolvió 503. «Mis necesidades» seguía abriendo el formulario. [E04](evidencias/E04-oportunidades.jpg).
- **Impacto / principios:** no distingue un fallo de carga de «No hay oportunidades» o de avisos desactivados; imposibilita decidir qué corregir. NN/g estado e identificación/recuperación; estándar §§4 y 5.
- **Mejora / aceptación:** carga y fallo independientes por bloque (recibidas, necesidades y preferencias); identificar qué falló y reintentar solo ese pedido. Con fallo de necesidades y preferencias sanas, las preferencias siguen mostrando el estado real. Probar que un 503 no guarda ni cambia visualmente un opt-in, y que reintentar no duplica avisos. Archivo: `apps/web/src/pages/opportunities.tsx`, cliente API, i18n.

### UX-005 · La campana «Notificaciones» y «Mensajes» tienen el mismo destino · 2 · arquitectura y claridad
- **Reproducción:** en Favoritos, detalle y Oportunidades, inspeccionar encabezado: accesos «Mensajes» y «Notificaciones» apuntaron a `/messages`. «Oportunidades» se encontró en el menú de cuenta y muestra una bandeja diferenciada. Árbol accesible y [E02](evidencias/E02-favoritos.jpg).
- **Impacto / principios:** la misma URL puede ser deliberada, pero no ayuda a predecir dónde buscar una coincidencia frente a un chat. NN/g consistencia y reconocimiento; estándar §§2 y 5.
- **Mejora / aceptación:** elegir una sola entrada con etiqueta coherente, o que la campana aterrice en una vista identificable de actividad. Vincular desde cada aviso al contexto correspondiente; un evento visible no se cuenta doble. Prueba de primer clic: encontrar dónde llegó una respuesta y dónde una oportunidad sin usar ayuda. Archivos: `site-header`, `apps/web/src/pages/market-inbox.tsx` y `opportunities.tsx`. Cualquier cambio de arquitectura requiere decisión de producto.

### UX-006 · «Siguiente» deshabilitado sin indicar el requisito pendiente · 2 · usabilidad
- **Reproducción:** Publicar → Servicio; cargar título y no elegir categoría. «Siguiente» queda deshabilitado sin indicación junto a la acción; elegir Servicios habilita continuar sin foto. «Una foto clara y un título corto alcanzan» no anticipa esa condición. Paso 2 vuelve a presentar CTA deshabilitado durante carga incompleta. [E05, tras elegir categoría](evidencias/E05-publicar.jpg) y [E07, paso 2 nuevo](evidencias/E07-publicar-paso2.jpg). El paso 3 mostró texto de ubicación aproximada y un CTA final; no se publicó.
- **Impacto / principios:** quien desconoce el requisito debe tantear campos. NN/g prevención y reconocimiento; WCAG 3.3.2 como criterio de mejora; estándar §4.
- **Mejora / aceptación:** explicitar qué es obligatorio, hacer coherente la introducción y anunciar qué falta. Una persona con teclado puede avanzar o enfocar el primer requisito con una instrucción clara. Ir Atrás conserva datos y el cambio de tipo no borra campos compartidos. Probar con y sin foto, catálogo temporalmente fallido y campos completos. Archivos: `apps/web/src/pages/publish.tsx`, componentes de campos e i18n.

### UX-007 · Nombres genéricos en acciones contextuales · 2 · accesibilidad
- **Reproducción:** abrir el menú lateral en Mensajes o Publicar; botón de cierre anunciado como «Close» en interfaz en español. En conversación de prueba con propuesta y estado de transacción, varios menús se anunciaron solo como «⋯». Evidencia: árbol accesible de escritorio; no se adjunta captura de la conversación privada.
- **Impacto / principios:** dificulta anticipar a qué mensaje o propuesta se aplica la acción sin mirar la pantalla. NN/g lenguaje y reconocimiento; WCAG 4.1.2 como criterio de aceptación; estándar §§3 y 5.
- **Mejora / aceptación:** «Cerrar menú» y «Más acciones de este mensaje/propuesta» según objeto; no dejar controles ocultos en el orden de tabulación. Verificar también Escape y restitución del foco. Archivos: `site-header`, drawer de navegación, `apps/web/src/pages/market-inbox.tsx` e i18n. No afirmar incumplimiento de toda la aplicación.

### UX-008 · «1 publicaciones» · 1 · consistencia editorial
- **Reproducción:** Favoritos de la cuenta de prueba con un solo elemento mostró «1 publicaciones». [E02](evidencias/E02-favoritos.jpg).
- **Impacto / referencia:** baja pulcritud y consistencia localizada; estándar §4 y NN/g consistencia.
- **Mejora / aceptación:** «1 publicación», «0 publicaciones», «2 publicaciones» a través del pluralizador de idioma; probar los tres y no mostrar cero antes de cargar. Archivos probables: componente de resultados y catálogo i18n.

## Cobertura de recorridos

| Recorrido | Estado y evidencia |
|---|---|
| Inicio, mapa, buscador, categorías, filtros, Explorador | Inicio falla en ese navegador tras montaje del mapa. En Favoritos se observaron formatos galería/lista/tarjetas, búsqueda de refinado, orden y paginación; no acredita el Explorador general ni la búsqueda por proximidad. Gestos, radio y permisos de GPS no verificados. |
| Ingreso, registro y sesión | Ingreso de miembro exitoso desde Favoritos; fallo 503 en segunda cuenta; cierre de sesión llevó a Inicio. Registro por invitación y recuperación de cuenta, no verificados. |
| Bienes/servicios, perfil, publicación, edición y favoritos | Bien vinculado abrió estado de error. Detalle exitoso de bien/servicio y perfiles, no verificados. Borrador de servicio avanzó por los tres pasos, sin guardar. Edición, cancelar mediante UI y alta/baja de favoritos, no verificados. Favoritos existentes visibles. |
| Necesidades, capacidades, intereses y avisos | Pestañas visibles y formulario de necesidad accesible al seleccionar. Se observó error de carga; altas, coincidencia, opt-out y fan-out directo/inverso no se ejercitaron. El roadmap documenta avisos internos, no push externo. |
| Mensajes, trueque, contraofertas y transacciones | Se leyó un hilo de prueba con contacto, contexto de publicación y necesidad, estados vigente/aceptado y confirmación de ambas partes. No se ejercitaron envío, contraoferta, cancelación, doble confirmación o cierre en vivo entre dos sesiones. |
| Cuenta, invitaciones y confianza | Menú, inventario de secciones y política de invitaciones visibles: 3 en 30 días y enlace de 7 días en esta instancia. No se emitió ni revocó una invitación, ni se completó reporte o bloqueo. |
| Web móvil y accesibilidad integral | No verificados. Árbol accesible y controles puntuales de escritorio solamente. Contraste, lector de pantalla, reflow y zoom requieren ronda específica. |
| Deuda de producto, no defectos | Historial unificado de transacciones, calificaciones recíprocas y Karma según el roadmap de la revisión. No incluirlos como regresiones ni como requisitos de esta entrega. |

## Línea base reproducible (provisional)

Cada evaluador usa la misma tarea, fixtures y viewport y conserva evidencia. Escala por dimensión: 0 = no hay salida en las tareas observadas; 1 = bloqueo importante o recuperación ausente; 2 = tareas parciales o fricción clara; 3 = tarea observada cumple con alguna fricción menor; 4 = tareas de la dimensión verificadas con éxito, error y recuperación. «NV» no puntúa. Valor ponderado para una evaluación completa: peso × nota/4. **No se calcula un total de producto con esta cobertura**; las notas son de escritorio y de las tareas explícitas, no porcentajes de conformidad.

| Dimensión | Peso | Nota observada | Evidencia / límite |
|---|---:|---:|---|
| Usabilidad y simplicidad | 20% | 2/4 | Ingreso funcionó y borrador avanzó; etiquetas y requisitos UX-002/006. |
| Consistencia visual | 15% | 2/4 | E02/E04/E05 comparten componentes y lenguaje visual; E08 cambia a narrativa de gestión, y solo se observó el tema del navegador. |
| Navegación y descubrimiento | 15% | 1/4 | Portada ausente en el escenario UX-001; Favoritos y menú habilitaron un rodeo. |
| Experiencia móvil | 15% | NV | No hubo viewport estrecho verificado. |
| Accesibilidad | 10% | NV | UX-007 son observaciones puntuales; sin pruebas completas de teclado, contraste, reflow y lector. |
| Confianza y privacidad | 10% | 2/4 | Texto de ubicación y condiciones de invitación visibles; no se verificaron datos públicos, revocación ni abuso. |
| Feedback y gestión de errores | 10% | 1/4 | UX-002/003/004; se vieron errores sin recuperación local clara. |
| Rendimiento percibido | 5% | NV | Estados de carga y 503 observados; no se midieron tiempos repetidos, red lenta ni percentiles. |

**Siguiente pasada:** corregir UX-001 y confirmar salud de staging; repetir primero en 390×844 y 1366×900 con cuentas sintéticas A/B y dos sesiones verificadas. Sembrar un bien de una vez, un servicio continuo y una necesidad compatible (ejemplo: «sándwiches de miga»), además de un caso incompatible y otro sin resultados. Probar ofertas/contraofertas, cierre de ambas partes, opt-ins, expiración y permisos. No reutilizar coordenadas ni destinatarios reales; retirar solo datos marcados de prueba.
