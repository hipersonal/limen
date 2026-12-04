# Merkado · Consideraciones de diseño


## Enfoque de diseño

Merkado es una herramienta comunitaria para encontrar, ofrecer e intercambiar bienes y servicios. La interfaz debe resultar clara para personas con distintos niveles de experiencia digital; no debe exigir conocimientos técnicos ni vocabulario informático. Usabilidad, ergonomía y minimalismo son criterios permanentes para toda la plataforma.

Cada pantalla debe ayudar a entender dónde se está, qué se puede hacer, qué ocurrió y cuál es el siguiente paso. Priorizar palabras cotidianas, acciones reconocibles, controles cómodos de usar y contenido fácil de recorrer. Agrupar las opciones por tarea y mostrar primero las necesarias; dejar las opciones secundarias disponibles sin competir con la tarea principal.

Minimalismo significa quitar ruido y esfuerzo innecesario, no quitar instrucciones, contexto, estados, opciones de privacidad ni formas de recuperarse de un error. Evitar jerga, abreviaturas sin explicar, controles redundantes, adornos que distraigan y acciones representadas solo por iconos cuando el significado no sea evidente. No compactar reduciendo el texto principal, el contraste o el área táctil.

Mantener la identidad visual de Merkado y los componentes compartidos. Resolver primero claridad, accesibilidad, privacidad y consistencia; la decoración queda subordinada a esos objetivos. Las decisiones detalladas de interacción, estados, accesibilidad y adaptación se rigen por [`docs/ux-ui/UX-UI-STANDARD.md`](docs/ux-ui/UX-UI-STANDARD.md).

La consistencia de Merkado es un lenguaje común, no una composición repetida. Los tokens son vocabulario visual, no una plantilla de páginas. La grilla de espaciado orienta las relaciones; se puede apartar de ella cuando una razón óptica o compositiva mejora el resultado. Una agrupación no necesita convertirse en tarjeta, borde o contenedor. Elegir la densidad según la tarea y el contenido; priorizar jerarquía tipográfica, espacio negativo, alineación y proximidad antes que sumar cajas.

Componer cada vista atendiendo a equilibrio óptico, ritmo, proporción y al peso relativo de sus elementos. Reutilizar componentes por comportamiento y significado, sin obligar a repetir su disposición. Las transiciones pueden ayudar a percibir continuidad, pero deben sentirse naturales, ser breves y respetar `prefers-reduced-motion`. Estos principios invitan a juicio de diseño; no son nuevas recetas de valores ni excepciones automáticas a accesibilidad.

## Lenguaje visual compartido

La implementación del sistema visual vive en `packages/ui`. La fuente de verdad son los archivos JSON bajo `packages/ui/tokens/`, no una paleta fija en este documento. La marca configurada para cada instancia y el tema claro u oscuro resuelven los roles semánticos en tiempo de ejecución. Usar roles como `color.primary`, `color.surface`, `color.outline` y `color.error`; no imponer una segunda paleta genérica ni hardcodear colores de marca en cada pantalla.

La tipografía usa los roles compartidos definidos en `packages/ui/tokens/semantic/typography.json`: Montserrat para títulos, Inter para texto y etiquetas, y la fuente monoespaciada del sistema solo para código o identificadores. Usar la jerarquía nombrada en los tokens en vez de inventar tamaños y espaciados tipográficos por pantalla. Mantener legibles las instrucciones y acciones; la compactación no justifica achicar texto importante.

El espaciado, los radios, los bordes, la elevación y el tamaño de los controles salen de los tokens primitivos y de componente de `packages/ui/tokens/`. Allí están la grilla base de 4 px y los valores compartidos para botones, campos, tarjetas, encabezados y otros controles. Reutilizar componentes de `packages/ui` y diferenciarlos por intención, no por pantalla. Evitar sombras decorativas, curvas excesivas o una estética de panel administrativo genérica si no resuelven una necesidad de uso.

La web se adapta al ancho disponible. Reutilizar los marcos y patrones existentes, sin forzar una composición única: Inicio prioriza el mapa y la exploración; Publicar conserva sus pasos; Mensajes conserva el contexto de la conversación. Todas las vistas sí comparten jerarquía tipográfica, controles, estados y reglas de interacción. Carga, vacío, éxito y error deben ser estados claros y recuperables.

Este archivo describe la intención de diseño y no duplica el volcado de tokens. Para los requisitos de interacción, adaptación, accesibilidad y privacidad, seguir el [estándar UX/UI](docs/ux-ui/UX-UI-STANDARD.md). Para cambiar un token, editar su JSON fuente y regenerar el CSS según las instrucciones de `packages/ui`; no editar directamente el `tokens.css` generado.
