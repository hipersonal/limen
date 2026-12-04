# Etapa E · Sesiones de la app sin actividad

Staging, 4 de diciembre de 2026, cuenta de María sin sesiones móviles. [Móvil antes](mobile-antes.png) y [después](mobile-despues.png); [móvil oscuro](mobile-oscuro.png), [desktop claro](desktop-despues.png) y [desktop oscuro](desktop-oscuro.png).

Se conserva la explicación sobre revisión y revocación de accesos y se integra el mensaje de ausencia como texto, sin marco. El listado de sesiones existentes y la acción de revocación no se modificaron; no había sesiones disponibles para inspeccionar ese estado ni se revocó ninguna.

Chromium/axe en 1440×1000 y 390×844, ambos temas: 0 violaciones, una regla incompleta y 0 errores de consola o página. Typecheck, ESLint dirigido, 17 pruebas web y build aislado con Node 22 y `VITE_BASE=/` pasaron; persiste el aviso de tamaño de MapLibre. Index staging SHA-256 `f8635dd0a2da5942830a6db06785575440f79d061f6ee73f31d565a1d9bfe117`; backup `/srv/limen/backups/refinement-stage-e-devices-20261204/www`.
