# Auditoría visual integral de Merkado — staging

**Fecha:** 3 de diciembre de 2026 (zona del proyecto)

**Estado:** foco de miembros y flujos públicos completado. Por priorización del propietario, la revisión autenticada de operador se posterga para una ronda futura.

**Versión observada:** `b0f7712957a3eeabd019fa6fee9729aada0938d6` (`copy(web): clarify barter confirmation`). El `index.html` y los hashes de los bundles de staging coinciden byte a byte con el build aislado de ese commit; el código de API desplegado coincide con el árbol, salvo formato no semántico en `listings/upload_limits.py`.

Este documento registra observaciones y propuestas para revisión del propietario. **Las propuestas no son directivas aprobadas ni cambios de producto.** No se modificaron interfaces ni se desplegó código como parte de esta auditoría.

**Seguimiento posterior:** el propietario aprobó los principios compositivos incorporados en [`DESIGN.md`](../../DESIGN.md) y [`UX-UI-STANDARD.md`](UX-UI-STANDARD.md), y autorizó avanzar por etapas A–D. A, B y C están desplegadas; D también está desplegada y espera evaluación del propietario. Evidencia: [A/B](evidencias/refinamiento-2026-12-03/etapa-b/README.md), [C](evidencias/refinamiento-2026-12-03/etapa-c/README.md) y [D](evidencias/refinamiento-2026-12-03/etapa-d/README.md). E espera devolución sobre D. Este informe conserva observaciones y propuestas en su contexto original y distingue las decisiones aprobadas después.

## Síntesis

Merkado ya tiene una identidad reconocible: marca azul, cartografía como superficie principal del mercado, Montserrat en títulos, Inter en lectura, paleta clara/oscuridad sobria y controles familiares. El mapa aporta una composición propia y territorial. En páginas secundarias aparece una interfaz más convencional, hecha de tarjetas claras, bordes finos y controles alineados. Esa base es legible y consistente, pero en ciertas vistas la repetición de la tarjeta y de una escala espacial regular hace que el ritmo se vuelva mecánico; la intención minimalista no siempre se traduce en una composición ligera.

La diferencia más relevante no es de color o de decoración: es de **composición y densidad**. En móvil, el mapa comprime una búsqueda fija y categorías pequeñas; publicaciones largas, transacciones y edición tienen más información que altura útil; perfiles convierten muchas publicaciones en una cuadrícula extensa; y los estados vacíos dejan grandes superficies sin orientar la siguiente acción. El contenido, la jerarquía y los espacios podrían variar más según la tarea, aun manteniendo un lenguaje común.

## Alcance y método

- Se verificó la versión de staging indicada arriba. Navegación real con Chromium de Playwright, capturas de viewport y página completa, inspección de pantallas como imágenes, árbol/landmarks, dimensiones de documento y viewport, errores del navegador y ejecución de axe-core.
- Se observaron Inicio en desktop y móvil, temas claro y oscuro; expansión y desplazamiento horizontal de categorías; cambio de tema; apertura de marcador y detalle; perfil de vendedor; ingreso de miembro y rutas públicas protegidas.
- Se autenticaron las cuentas `pedro`, `maria`, `nestor` y `cristina` en el formulario real. Las cuatro devolvieron una sesión de miembro (`is_superuser=false`). Con `pedro` se revisaron las 11 rutas miembro a 1440×1000 y 390×844: `/my-listings`, `/my-transactions`, `/my-reports`, `/my-invites`, `/my-devices`, `/account`, `/favorites`, `/messages`, `/opportunities`, `/publish` y `/listings/533/edit`. Se siguió también el enlace “Ver conversación” desde transacciones hasta `/messages?contact=3`. Se comparó el tema oscuro en Mensajes, Mis publicaciones y Oportunidades.
- La contraseña compartida y los estados de sesión se mantuvieron fuera del repositorio. El intento de acceso de operador con el identificador confirmado `claudio` fue rechazado como credenciales inválidas. El propietario indicó omitir MFA durante las pruebas; no se desactivó ni modificó el segundo factor. Luego, el propietario priorizó la experiencia de miembros comunes y postergó la revisión autenticada de operador. No se probaron acciones que alteren publicaciones, preferencias, invitaciones, mensajes o cuentas.
- No se usaron dispositivos físicos ni lector de pantalla; no se hizo medición de contraste con herramienta ni test con usuarios. Las capturas son evidencia de esta sesión, no una certificación de accesibilidad ni una evaluación de rendimiento.

Los reportes del navegador no registraron errores JavaScript sin capturar. En vistas públicas sin sesión, Chromium sí anotó un `401` de `GET /api/auth/me` al consultar el estado de cuenta; las rutas autenticadas de Pedro no generaron errores de consola. Este `401` se consigna como respuesta de sesión guest, no como fallo visual de esas páginas.

## Observaciones visuales por pantalla

Las capturas son evidencia visual legible y versionada en [evidencias de esta auditoría](evidencias/auditoria-visual-2026-12-03/). Los reportes completos, trazas y videos generados por Playwright quedan como artefactos locales ignorados por Git; no deben compartirse si contienen información de una sesión.

### V-01 · Inicio: mapa, categorías y búsqueda

**Evidencia:** [desktop claro](evidencias/auditoria-visual-2026-12-03/01-inicio-desktop-claro.png), [desktop oscuro](evidencias/auditoria-visual-2026-12-03/02-inicio-desktop-oscuro.png), [móvil claro](evidencias/auditoria-visual-2026-12-03/03-inicio-mobile-claro.png), [categorías expandidas en móvil](evidencias/auditoria-visual-2026-12-03/04-categorias-mobile-expandido.png). Se abrieron categorías, se desplazó su carril, se cambió tema y se abrió un marcador.

**Observado:** el mapa domina con una identidad pertinente al uso local. En escritorio, la barra derecha de categorías tiene proporción fija y deja una zona amplia sin contenido debajo; el conjunto de controles inferiores parece una pequeña consola superpuesta. En móvil, el carril de categorías muestra etiquetas de unos 10 px, en mayúsculas y truncadas (“SERVICI…”); el recorte de la última tarjeta y la ausencia de indicador de desplazamiento hacen que el recorrido horizontal sea fácil de pasar por alto. La búsqueda inferior deja visible “Buscar en…” y se superpone visualmente con el borde inferior del mapa/atribución. El cambio claro/oscuro funciona; el cambio de tema se aplica de golpe y sin transición perceptible. No se midió duración de animaciones ni se considera esto un defecto funcional por sí solo.

**Contraste con directivas:** `DESIGN.md` pide una composición singular para Inicio/mapa y reutilizar componentes por intención; `UX-UI-STANDARD.md` §§3–4 pide adaptación por viewport, jerarquía y tamaño legible. La identidad del mapa cumple la intención singular, pero la directiva de adaptación no define cómo descubrir un carril horizontal ni cómo ordenar los controles flotantes en una pantalla estrecha. La escala de tokens pequeña aplicada literalmente en etiquetas no compensa la baja jerarquía del texto.

**Origen probable:** implementación del panel de categorías y del dock móvil (elipsis, ancho fijo y scrollbar oculto), más una decisión de composición del mapa. No hay evidencia suficiente para atribuirlo a la biblioteca base.

**Propuestas pendientes:** ensayar una pista de continuación visible o una disposición parcial en dos líneas; reservar elipsis para nombres realmente largos; reducir controles simultáneos y dar prioridad visual a búsqueda; verificar que atribución y acciones no compitan por el borde inferior. Mantener el mapa como centro, sin exigir que el rail repita una composición de tarjetas de escritorio.

### V-02 · Marcador, detalle y acceso a perfil

**Evidencia:** [detalle de publicación desktop](evidencias/auditoria-visual-2026-12-03/09-detalle-publicacion-desktop.png), [detalle móvil](evidencias/auditoria-visual-2026-12-03/10-detalle-publicacion-mobile.png), [perfil desktop](evidencias/auditoria-visual-2026-12-03/11-perfil-vendedor-desktop.png) y [diálogo de ubicación con el mapa cubierto](evidencias/auditoria-visual-2026-12-03/23-dialogo-ubicacion-movil-mapa-cubierto.png). Se abrió un marcador real, “Ver publicación”, el perfil del vendedor y el diálogo de ubicación de una publicación propia; el diálogo explica la aproximación y se cerró sin guardar. El pin quedó cubierto en la evidencia para no divulgar la ubicación.

**Observado:** el popup del marcador presenta título, precio, tipo y salida al detalle con lectura rápida. El detalle conserva una imagen clara y jerarquía de título/precio, pero en desktop queda una gran zona blanca bajo la foto y otra bajo la descripción; la acción de continuar queda separada al pie del panel. En móvil la imagen recibe mucho protagonismo y la descripción se lee con comodidad; el tramo vacío entre precio y acción es largo. En el perfil, la cuadrícula de tres columnas es consistente, pero la descripción de prueba repetida ocupa muchas líneas en cada tarjeta; al recorrer el viewport el pie fijo se superpone a contenido de tarjetas.

**Contraste:** visión §1 favorece experiencia sencilla y cercana; estándar §§2–4 propone mostrar contexto de tarea y adaptar la composición, y `DESIGN.md` permite composiciones singulares. Los componentes de tarjeta ayudan a reconocer publicaciones, pero no determinan que detalle y grilla deban compartir densidad o altura. La descripción repetida es contenido de datos de prueba, aunque la interfaz no lo acota visualmente.

**Origen probable:** composición específica del detalle y grilla de perfil; el pie fijo pertenece a un componente compartido (`SiteFooter`) y puede tapar contenido durante el scroll; repetición del texto de fixture amplifica el peso de tarjeta. No es razón para reemplazar arquitectura.

**Propuesta de auditoría:** equilibrar imagen y contenido en el detalle según viewport; acercar la acción a precio/decisión; evaluar tarjetas de perfil menos altas y truncado progresivo con acceso al detalle; estudiar si un pie persistente de 30 px aporta suficiente valor para cubrir siempre parte del viewport. **Seguimiento C:** detalle y perfil se refinaron y desplegaron; las acciones quedaron junto a precio/decisión, las tarjetas redujeron texto repetido y el detalle volvió a una altura natural. El pie persistente fue eliminado en etapa A. Ver [comparativas de C](evidencias/refinamiento-2026-12-03/etapa-c/README.md).

### V-03 · Ingreso de miembro y de operador

**Evidencia:** [miembro desktop](evidencias/auditoria-visual-2026-12-03/05-acceso-miembro-desktop.png), [miembro 320 px oscuro](evidencias/auditoria-visual-2026-12-03/08-acceso-miembro-320-oscuro.png), [operador desktop](evidencias/auditoria-visual-2026-12-03/06-acceso-operador-desktop.png) y [registro de operador sin token de invitación](evidencias/auditoria-visual-2026-12-03/22-registro-operador-sin-invitacion.png).

**Observado:** el ingreso de miembro está centrado, es sencillo y sigue cabiendo a 320 px en tema oscuro. El operador usa otra paleta (ZeroOne púrpura), una tarjeta sin marca de Merkado, centrada en una página casi vacía. La separación de identidad puede ayudar a reconocer una consola sensible; al mismo tiempo, el tamaño y aislamiento visual dan poca orientación de producto y continuidad.

**Contraste:** visión §1 prioriza simplicidad e inclusión; estándar §§2–3 pide lenguaje de usuario y patrones coherentes; no prescribe que el operador copie la cabecera pública. Separar marca y consola puede ser intencional, pero no hay una directiva explícita sobre su balance ni sobre landmarks de ingreso.

**Automatización:** axe detectó en operador ausencia de `main`, de encabezado de nivel 1 y cuatro zonas fuera de landmarks (impacto moderado). La observación estética independiente es la tarjeta pequeña sin marca en mucho espacio vacío; corregir los landmarks no resolvería esa impresión por sí solo.

La ruta pública `/admin/register` muestra una tarjeta pequeña con “A este enlace de invitación le falta el token” y mucho espacio vacío; axe reportó las mismas carencias de landmarks/encabezado que en el ingreso. `/admin/accounts` y `/admin/ui-inventory` enviaron al ingreso al abrirse sin sesión. No se completó ni emitió una invitación.

**Propuestas pendientes:** conservar una identidad distinguible para administración pero probar un encuadre más intencional, sumar contexto breve o marca discreta, y ordenar el contenido con landmarks semánticos. No usar similitud visual para ocultar que se trata de un acceso privilegiado.

### V-04 · Favoritos sin sesión y estados vacíos

**Evidencia:** [favoritos como visitante en móvil](evidencias/auditoria-visual-2026-12-03/07-favoritos-sin-sesion-mobile.png), más los estados autenticados en reportes, dispositivos e invitaciones en la corrida local de Playwright.

**Observado:** el visitante ve esencialmente encabezado, pie y una invitación a ingresar, sin título `h1` ni explicación de por qué necesita iniciar sesión. Tras autenticarse, `/my-reports` y `/my-devices` usan un estado sencillo en una caja y dejan mucho espacio; `/my-invites` ofrece una tarea concreta y explica caducidad y límites; Oportunidades organiza bien la ausencia de propuestas, pero la tarjeta con CTA y estado convive con una gran superficie vacía.

**Contraste:** estándar §§2, 4 y 6 pide explicar estados, recuperación y tarea siguiente; una caja común da consistencia pero no tiene que igualar el peso de todos los vacíos. La vista de Favoritos de visitante no alcanza el contexto mínimo previsto por ese principio.

**Origen probable:** composición de la vista protegida de Favoritos; uso compartido de estados vacíos sin criterio editorial por contexto.

**Propuestas pendientes:** agregar título y una frase específica que explique el valor de la sesión en Favoritos; en estados sin actividad, conservar quietud pero vincular una salida relevante. Evitar CTA redundantes o tarjetas anidadas si la siguiente acción ya está clara.

### V-05 · Mis publicaciones, transacciones y Mensajes en móvil

**Evidencia:** [Mis publicaciones](evidencias/auditoria-visual-2026-12-03/14-mis-publicaciones-mobile.png), [estado de carga](evidencias/auditoria-visual-2026-12-03/25-carga-mis-publicaciones-mobile.png), [Mis transacciones](evidencias/auditoria-visual-2026-12-03/12-mis-transacciones-mobile.png), [Mensajes](evidencias/auditoria-visual-2026-12-03/13-mensajes-mobile.png), [edición de publicación](evidencias/auditoria-visual-2026-12-03/15-editar-publicacion-mobile.png) y [transición desde transacción a conversación](evidencias/auditoria-visual-2026-12-03/24-de-transaccion-a-conversacion.png). Se validó el enlace “Ver conversación” desde transacciones.

**Observado:** Mis publicaciones coloca título, publicar, orden, formatos, recuento, refinado y acciones en un bloque móvil estrecho; “Mis publicaciones” y “753 publicaciones” se parten en varias líneas, y el recuento de páginas queda fijo al pie de la lista. La lista sigue siendo operable, aunque la barra superior compite por atención. En transacciones, las tarjetas tienen borde, etiqueta de estado, explicación y botón “Ver conversación”; en una tarjeta móvil el botón se monta sobre la frase de confirmación de ambas partes. Es un problema de distribución y legibilidad, no solo una preferencia estética. Mensajes sostiene bien el hilo y la entrada inferior, pero los eventos de trueque crean una sucesión de tarjetas de peso similar. La edición de publicación muestra pasos y progreso con jerarquía reconocible; formulario alto, aunque el orden es previsible.

**Interacción:** desde una transacción se llegó a `/messages?contact=3`; no hubo errores de consola ni errores JS sin capturar. No se enviaron mensajes ni se alteró una publicación.

Al retrasar respuestas API solo en el navegador de prueba, el estado inicial de Mis publicaciones muestra un indicador y el texto “Cargando…” cerca del borde superior; el resto del viewport queda vacío. El estado es explícito, aunque visualmente ofrece poco contexto durante la espera.

**Contraste:** `DESIGN.md` §1 pide que las pantallas que ya tienen un layout propio lo conserven; estándar §§3–4 pide adaptación y proporciones ergonómicas. La aplicación de botones/tarjetas compartidos es reconocible, pero el layout transaccional no protege el texto cuando el ancho baja. La composición de eventos no distingue suficientemente entre conversación y resumen de estado.

**Origen probable:** implementación puntual de la tarjeta transaccional, densidad de controles del encabezado de Mis publicaciones y repetición de componentes tipo card en el timeline. Compartir token y botón no obliga a compartir la distribución.

**Propuestas pendientes:** hacer que botón y estado ocupen filas distintas cuando falte ancho; dar al encabezado móvil de publicaciones una jerarquía en dos niveles; diferenciar eventos que cambian estado de los mensajes escritos, quizá por tipografía, espaciado o tono de superficie, sin añadir ornamento ni otra colección de tarjetas.

**Seguimiento D (4 dic):** el encabezado de Mis publicaciones se redistribuyó en móvil; el historial de transacciones cambió tarjetas repetidas por filas delimitadas; los eventos informativos de trueque ahora usan un tratamiento de timeline y mantienen tarjetas para eventos que aún tienen acciones. El texto temporal de burbujas propias elevó su contraste. La [evidencia antes/después de D](evidencias/refinamiento-2026-12-03/etapa-d/README.md) documenta la comprobación visual y axe por separado. Estos son cambios locales, no nuevas reglas obligatorias.

### V-06 · Cuenta y oportunidades

**Evidencia:** [Cuenta](evidencias/auditoria-visual-2026-12-03/17-cuenta-mobile.png), [Oportunidades](evidencias/auditoria-visual-2026-12-03/18-oportunidades-mobile.png), [Reportes vacío](evidencias/auditoria-visual-2026-12-03/19-reportes-sin-resultados-mobile.png), [Dispositivos sin sesiones](evidencias/auditoria-visual-2026-12-03/20-dispositivos-sin-sesiones-mobile.png) e [Invitaciones](evidencias/auditoria-visual-2026-12-03/21-invitaciones-mobile.png). Oportunidades también se capturó en claro y oscuro.

**Observado:** Cuenta reúne preferencias, intereses y controles de privacidad mediante secciones de tarjeta; los campos son claros y mantienen buen tamaño táctil, aunque el recorrido es extenso. Oportunidades tiene título, explicación, enlace a preferencias, CTA para ofrecer a la comunidad y un estado vacío amable. En ambos temas el contraste percibido es sereno y estable. La zona vacía de oportunidades ocupa más viewport que el bloque de tarea.

**Contraste:** visión §4 y estándar §3 tratan privacidad y comprensión como parte del flujo; la composición conserva la explicación, pero el uso de cajas para cada sección de Cuenta puede sentirse modular. Esto es una valoración estética, no evidencia de que el patrón confunda a usuarios.

**Propuestas pendientes:** en futuras pruebas, comparar una jerarquía por encabezados y divisores suaves con las tarjetas actuales; no eliminar la explicación de privacidad ni las pausas de control. Mantener el CTA de Oportunidades cerca del estado vacío y validar la densidad con más de un caso de datos.

## Accesibilidad automatizada: resultados separados

Las cifras siguientes corresponden a axe-core en capturas automatizadas, no a un dictamen WCAG. La mayoría de rutas mobile observadas no tuvo violaciones reportadas por axe; eso no contradice hallazgos visuales como truncado, espacio excesivo o solapamiento. En desktop aparecieron:

| Pantalla             | Resultado axe observado                                                                                                                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inicio               | `label-content-name-mismatch`, impacto serio, 3 nodos: selector de idioma, etiqueta del marcador y botón del producto del mapa.                                                                                                   |
| Ingreso miembro      | `label-content-name-mismatch`, impacto serio, 1 nodo: selector de idioma.                                                                                                                                                         |
| Perfil vendedor      | Mismo problema de selector de idioma, 1 nodo.                                                                                                                                                                                     |
| Operador / ingreso   | `landmark-one-main`, `page-has-heading-one` y `region`, impacto moderado.                                                                                                                                                         |
| Favoritos visitante  | `page-has-heading-one`, impacto moderado.                                                                                                                                                                                         |
| Miembro / escritorio | El selector de idioma vuelve a aparecer con impacto serio en la mayoría de vistas; Account también reportó orden de encabezados moderado y Mensajes falta de `h1` moderado. En móvil, axe no reportó violaciones en estas vistas. |

El reporte identifica un conjunto compartido del selector de idioma y nodos puntuales del mapa, además de estructura semántica por pantalla. Debe confirmarse el nombre accesible con revisión manual de teclado/lector y corregirse en su origen adecuado; este documento no asigna una solución sin revisar esos controles. No se midieron contraste, zoom ni navegación completa por teclado.

## Diagnóstico por origen

| Origen                    | Señal observada                                                                                                                                                   | Lectura                                                                                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Biblioteca de componentes | Tarjetas, campos, chips y botones familiares en varias áreas.                                                                                                     | Aporta reconocimiento y estados consistentes; no explica por sí sola el solapamiento móvil ni obliga a envolver cada sección en una caja.                                     |
| Sistema de diseño         | Escala de 4 px, tamaños y radios definidos, Montserrat/Inter, tokens semánticos, prioridad de claridad, privacidad y accesibilidad.                               | Lenguaje coherente. Faltan criterios para composición, densidad, contraste entre niveles de tarjeta y movimiento; sus valores no deberían convertirse en plantilla de página. |
| Aplicación general        | Header y pie persistentes, accesos frecuentes, tema claro/oscuro público.                                                                                         | La continuidad funciona; la persistencia del pie puede tapar contenido durante scroll y necesita evaluación en pantallas largas.                                              |
| Implementación particular | Categorías estrechas, transacción con botón superpuesto, vacío de Favoritos visitante, detalle con grandes claros, controles del encabezado de Mis publicaciones. | Son causas concretas de composición y responsive que pueden resolverse localmente sin cambiar arquitectura ni degradar consistencia.                                          |
| Datos de staging          | Descripciones largas y repetidas, gran volumen de publicaciones (753 en la cuenta examinada), transacciones de prueba.                                            | Expone la densidad de componentes en escenarios reales; fixture repetido puede exagerar la sensación de monotonía. Se deben repetir observaciones con datos variados.         |

## Lectura crítica de las directivas

- `PRODUCT-VISION.md` §1 habla de simplicidad, inclusión y una economía próxima; sirve como orientación, pero no da criterios para balance entre mapa, acciones y resultados ni para diferenciar estados vacíos.
- `DESIGN.md` sostiene el lenguaje compartido y expresamente deja lugar a composiciones distintas por intención. Esta flexibilidad es valiosa; convendría acompañarla con ejemplos de ritmo, densidad, jerarquía y uso moderado de superficies.
- `UX-UI-STANDARD.md` §§3–4 cubre escala, adaptación, formularios y estados; sus referencias a escalones de espaciado ayudan a construir, pero usadas como receta para todas las relaciones pueden volver iguales pantallas diferentes. No toda composición necesita una tarjeta, un borde y el mismo espacio.
- La prioridad de accesibilidad, privacidad y claridad en el estándar es adecuada. Axe puede automatizar una parte de semántica; no mide naturalidad, sensibilidad estética, peso visual o si una composición se siente rígida.
- Los tokens compartidos son un vocabulario de color, tipo, espacio, radio y movimiento; no deberían decidir el orden o la cantidad de bloques por pantalla.

## Priorización de propuestas (no aprobadas)

| Prioridad | Intervención propuesta                                                                                                                          | Impacto visual / funcional                             | Alcance probable                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------- |
| P0        | Corregir solapamiento de texto y botón en transacciones móviles; comprobar estados de confirmación.                                             | Alto: contenido de estado parcialmente oculto.         | Componente/pantalla de transacción.                  |
| P1        | Reordenar controles de búsqueda y descubrimiento en Inicio móvil; mejorar descubrimiento del carril de categorías y legibilidad de sus nombres. | Alto: tarea central y navegación.                      | Layout de mapa y panel de categorías.                |
| P1        | Añadir contexto y `h1` a Favoritos visitante, y landmarks al ingreso de operador; resolver nombres accesibles detectados por axe.               | Alto: comprensión y accesibilidad.                     | Pantallas puntuales y selector compartido de idioma. |
| P2        | Rebalancear detalle de publicación, perfil de vendedor y persistencia del pie.                                                                  | Medio/alto: composición, uso del viewport y recorrido. | Detalle, perfil y shell compartido.                  |
| P2        | Reducir la densidad del encabezado de Mis publicaciones en móvil y explorar tarjetas/resúmenes menos uniformes.                                 | Medio: escaneo y ritmo de lectura.                     | Lista y timeline.                                    |
| P3        | Revisar equilibrio y matices de vacíos, estados y superficies en Cuenta/Oportunidades; agregar ejemplos compositivos al sistema de diseño.      | Medio: refinamiento, no bloqueo.                       | Aplicación y documentación de diseño.                |

Las propuestas requieren revisión del propietario y pruebas con escenarios representativos antes de convertirse en backlog o en reglas.

## Referencias

- [Visión de producto](../PRODUCT-VISION.md)
- [Consideraciones de diseño](../../DESIGN.md)
- [Estándar UX/UI vigente](UX-UI-STANDARD.md)
- [Auditoría UX/UI heurística existente](UX-UI-AUDIT.md)
- [Backlog UX/UI](UX-UI-BACKLOG.md)
- [Decisiones y progreso del objetivo](../GOAL-PROGRESS.md)
- [Runbook reproducible de revisión visual con Playwright](../VISUAL-REVIEW.md)

## Alcance postergado por priorización del propietario

La autenticación de operador con `claudio` y la clave comunicada devolvió “Email/usuario o contraseña inválidos”. No se alteró MFA ni se intentaron identificadores alternativos. El propietario confirmó que las vistas de administración/operador tienen menor relevancia ahora y priorizó la experiencia de miembros comunes, que cubre esta ronda.

Queda para una eventual fase futura recorrer con una sesión de operador `/admin`, cuentas, categorías, reportes, reportes de mensajes, localidad, temas, diseño/layout, diseño/branding e inventario UI. Esa cobertura futura no condiciona el cierre del foco de miembro de esta auditoría.
