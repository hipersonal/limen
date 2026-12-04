# Etapa E · Favoritos

Staging, 4 de diciembre de 2026, cuenta María con un favorito. [Móvil antes](mobile-antes.png) y [después](mobile-despues.png); [móvil oscuro](mobile-oscuro.png), [desktop claro](desktop-despues.png), [desktop oscuro](desktop-oscuro.png) y [filtro sin coincidencias](mobile-sin-coincidencias.png).

Se corrigió el solapamiento entre título y controles en móvil con el layout compacto existente. El filtro sin resultados indica que no hay coincidencias, en lugar de afirmar que no hay anuncios guardados; al limpiarlo reaparece el favorito. La cuenta observada tenía un favorito; el estado de cuenta sin favoritos no se verificó en esta corrida.

Chromium/axe en 1440×1000 y 390×844, ambos temas: 0 violaciones, dos reglas incompletas y 0 errores de consola o página. Typecheck, ESLint dirigido, 17 pruebas web y build aislado Node 22 con `VITE_BASE=/` pasaron; persiste el aviso de tamaño de MapLibre. Index staging SHA-256 `62049c988d5bfb0313ca704d0d61dee1e112afa55ef8d8af3bc38003d461c3bb`; backup `/srv/limen/backups/refinement-stage-e-favorites-20261204/www`.
