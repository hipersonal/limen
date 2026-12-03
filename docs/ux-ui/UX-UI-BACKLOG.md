# Merkado · Backlog UX/UI para Codex
3 de diciembre de 2026 · Orden de implementación propuesto. El [informe](UX-UI-AUDIT.md) contiene reproducción y evidencia, y el [estándar](UX-UI-STANDARD.md) define el contrato de calidad.

| Orden | ID / tipo | Instrucción para Codex | Salida verificable |
|---:|---|---|---|
| 1 · P0 | UX-001 · funcional | Implementado y desplegado en staging: el mapa se aísla, y sin WebGL2 Inicio ofrece búsqueda, filtros y listado. | Pendiente de revisión en Chrome con WebGL2 desactivado y comprobación visual del modo nominal; el entorno local no tiene Chromium/Playwright para ejecutar esos E2E. |
| 2 · P0 operativo | OPS-001 · investigación, no atribución | Revisar en staging el intervalo de prueba, 15:08–15:12 UTC aproximadamente, y buscar respuestas 503 en login, detalle, necesidades y no leídos. Correlacionar proxy/app antes de asignar causa. | Identificar capa o registrar evidencia insuficiente. Probar nuevamente los endpoints desde el flujo web. No aflojar autenticación ni exponer diagnósticos al público. |
| 3 · P1 | UX-003 + UX-004 · recuperación | Normalizar componente/contrato para fallo parcial, 404/503, reintento y regreso al origen; cada petición independiente mantiene datos sanos. | Fixtures 503→200, 404/retirado, preferencias correctas con necesidades caídas y errores de contador sin pérdida del detalle. |
| 4 · P1 | UX-002 · acceso | Presentar acceso de miembro con identidad Merkado, conservar retorno seguro; separar errores comprensibles de administración. | Retorno a Favoritos y Mensajes; 401 y 503 diferenciados; verificación regresiva del ingreso de operador con su segundo factor. |
| 5 · P2 | UX-006 + UX-007 + UX-008 · consistencia | Etiquetas, requisitos y plurales localizados. Mantener el borrador entre pasos; nombres accesibles específicos y foco al volver. | Recorrido con teclado; selectores por nombre; conteos 0/1/2; pruebas de texto, estado de controles y foco sin cambios de estética. |
| 6 · P2 | UX-005 · decisión UX | Proponer navegación de actividad y Mensajes con rutas y modelos de leídos explícitos. Validar con el dueño antes de cambiar estructura. | Dos tareas de primer clic (encontrar aviso y conversación); no duplicar contador o acción. |
| 7 · QA | QA-001 · cobertura | Hacer ronda 320/390/768/1366, teclado/zoom/lector, claro/oscuro y fixtures de descubrimiento, mapa/privacidad, necesidad→proveedor y negociación A/B. | Capturas reales, estados expuestos y matriz con evidencia por puntuación. No completar casillas no verificadas. |
| Reserva | Producto · no defecto | Historial unificado, calificaciones y Karma. | No mezclar con estos arreglos ni activar Flutter. |

## Límites y cierre de cada incremento

- Web adaptable sí; **Flutter sigue pausado**. No mezclar rediseño, nuevos flujos comerciales ni migraciones no requeridas con los fixes.
- Mantener semántica de tokens y componentes; reutilizar primero. No publicar un arreglo que dependa de WebGL2 para poder buscar.
- En revisión: qué cambió, cómo se reproduce lo anterior, fixture utilizado, capturas antes/después, tests y cualquier limitación. No cerrar un hallazgo por compilar.
- El primer lote recomendado es **UX-001 + diagnóstico OPS-001**. Si Codex sigue trabajando en el repo local, aplicar estos criterios allí y coordinar el orden con el dueño; no asumir que una revisión del repo equivale a un despliegue.
