# Etapa B · Inicio, mapa y categorías

Las capturas “después” se hicieron con Chromium contra `https://merkado.datalab.ar`, autenticado como miembro Pedro, en el primer despliegue del commit `52530c5` (4 de diciembre de 2026). La sesión no ejecutó acciones que alteren publicaciones o datos. Luego staging se volvió a publicar desde el HEAD integrado `7e04c45`; se comprobó que el mapa y el panel B siguen visibles y que axe no encuentra violaciones. El index actual en esa comprobación tenía SHA-256 `83f3b7f0985133a52556f899f7223f55c9a4140a8f9e66d0b8ee3041eac248cf` y el único error de consola fue el 401 esperado de `GET /api/auth/me` en sesión guest.

Para contraste, la auditoría inicial conserva [Inicio desktop claro](../../auditoria-visual-2026-12-03/01-inicio-desktop-claro.png), [Inicio desktop oscuro](../../auditoria-visual-2026-12-03/02-inicio-desktop-oscuro.png), [Inicio móvil](../../auditoria-visual-2026-12-03/03-inicio-mobile-claro.png) y [categorías móviles abiertas](../../auditoria-visual-2026-12-03/04-categorias-mobile-expandido.png). Los tamaños y datos del mapa pueden cambiar entre sesiones.

- [Desktop claro](01-inicio-desktop-claro-despues.png) y [oscuro](02-inicio-desktop-oscuro-despues.png), 1440 × 1000.
- [Móvil claro](03-inicio-mobile-claro-despues.png) y [oscuro](04-inicio-mobile-oscuro-despues.png), 390 × 844.
- [Categorías móviles abiertas](05-categorias-movil-abiertas.png), [Comida seleccionada](06-categoria-seleccionada.png) y [mapa de calor](07-mapa-de-calor.png): muestran el descubrimiento horizontal, el cierre al elegir una categoría y la transición interactiva.
- [Categorías acopladas a la derecha](08-categorias-acopladas-derecha.png) y [panel minimizado](09-categorias-minimizadas.png): estados interactivos del control desktop.

## Lectura visual

El mapa conserva el protagonismo y ocupa toda la superficie disponible detrás de las categorías. El panel desktop ahora flota, deja ver el mapa y no forma una columna vacía de altura completa. En móvil, un resumen compacto permite descubrir las categorías; al abrirlo, los nombres se leen en chips horizontales y se mantiene visible la continuidad del mapa. Búsqueda y acciones se agrupan en dos niveles para separar consulta de filtros y resultados sin solaparse.

La selección reduce el panel móvil y actualiza los marcadores; el control de mapa de calor cambia la capa y el encuadre. Los controles de lado y minimización desktop responden y conservan el mapa visible. Una primera verificación detectó que el dock derecho seguía anclado a la izquierda: se corrigió antes de cerrar la etapa y se volvió a desplegar y observar.

La grilla de categorías sigue siendo regular y la densidad de opciones del panel merece evaluación del propietario. Esta propuesta reduce su peso y mejora el espacio del mapa, pero no intenta eliminar toda regularidad ni convierte este patrón en regla para otras páginas. Las capturas demuestran estados reales del producto; el juicio de composición es cualitativo, distinto de los resultados automatizados de axe.
