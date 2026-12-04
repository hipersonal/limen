# Merkado · Backlog UX/UI para Codex
3 de diciembre de 2026 · Orden de implementación propuesto. El [informe](UX-UI-AUDIT.md) contiene reproducción y evidencia, y el [estándar](UX-UI-STANDARD.md) define el contrato de calidad.

| Orden | ID / tipo | Instrucción para Codex | Salida verificable |
|---:|---|---|---|
| 1 · P0 | UX-001 · funcional | Implementado y desplegado en staging: el mapa se aísla, y sin WebGL2 Inicio ofrece búsqueda, filtros y listado. | Pendiente de revisión en Chrome con WebGL2 desactivado y comprobación visual del modo nominal; el entorno local no tiene Chromium/Playwright para ejecutar esos E2E. |
| 2 · P0 operativo | OPS-001 · investigación, no atribución | Revisado CT108, 2026-12-03 15:08–15:12 UTC: 121 solicitudes (104×200, 12×204, 5×401), ningún 503; cero excepciones de `limen-api` y cero errores Apache en la ventana. Falta correlación con el proxy CT100, así que el origen del 503 observado sigue sin determinarse. | Evidencia del origen registrada. No atribuir causa sin los logs de CT100; no aflojar autenticación ni exponer diagnósticos al público. |
| 3 · P1 | UX-003 + UX-004 · recuperación | Implementado y desplegado en staging: el detalle diferencia 404, sesión 401 y fallo de conexión; ofrece reintento o regreso al origen. Oportunidades carga cada bloque de forma independiente y permite reintentar el que falló. | Implementado y smoke de rutas/assets/API pasó. Revisión visual del dueño y prueba real de falla/recuperación pendientes; no hay runner de componentes/browser instalado. |
| 4 · P1 | UX-002 · acceso | Implementado y desplegado: `/login` para miembros y `/admin/login` para operadores; retorno interno con estado preservado y errores de credenciales, límite de intentos y servidor diferenciados. | Pendiente revisión del flujo interactivo y visual en navegador; verificar retorno a Favoritos/Mensajes y el acceso administrativo con segundo factor. |
| 5 · P2 | UX-006 + UX-007 + UX-008 · consistencia | Etiquetas, requisitos y plurales localizados. Mantener el borrador entre pasos; nombres accesibles específicos y foco al volver. | Recorrido con teclado; selectores por nombre; conteos 0/1/2; pruebas de texto, estado de controles y foco sin cambios de estética. |
| 6 · P2 | UX-005 · decisión UX | Proponer navegación de actividad y Mensajes con rutas y modelos de leídos explícitos. Validar con el dueño antes de cambiar estructura. | Dos tareas de primer clic (encontrar aviso y conversación); no duplicar contador o acción. |
| 7 · QA | QA-001 · cobertura | Hacer ronda 320/390/768/1366, teclado/zoom/lector, claro/oscuro y fixtures de descubrimiento, mapa/privacidad, necesidad→proveedor y negociación A/B. | Capturas reales, estados expuestos y matriz con evidencia por puntuación. No completar casillas no verificadas. |
| Reserva | Producto · no defecto | Historial unificado, calificaciones y Karma. | No mezclar con estos arreglos ni activar Flutter. |

## Límites y cierre de cada incremento

La [auditoría visual integral](AUDITORIA-VISUAL-2026-12-03.md) registra oportunidades nuevas y su prioridad tentativa. No incorporarlas como trabajo aprobado hasta que el propietario revise el diagnóstico.

- Web adaptable sí; **Flutter sigue pausado**. No mezclar rediseño, nuevos flujos comerciales ni migraciones no requeridas con los fixes.
- Mantener semántica de tokens y componentes; reutilizar primero. No publicar un arreglo que dependa de WebGL2 para poder buscar.
- En revisión: qué cambió, cómo se reproduce lo anterior, fixture utilizado, capturas antes/después, tests y cualquier limitación. No cerrar un hallazgo por compilar.
- UX-001, UX-003/004 y UX-002 están implementados en staging. La revisión del repo y los smoke checks no equivalen a una revisión visual del despliegue.
- La primera tanda de uniformidad visual (Favoritos, detalle y Oportunidades)
  fue revisada y aprobada por el dueño. La segunda tanda está implementada y
  desplegada en staging: aplica el sistema compartido a Inicio/Explorar,
  Publicar, Mensajes y las páginas accesibles desde Cuenta, preservando la
  estructura propia de cada flujo. Mantener como criterio transversal el uso
  sencillo, ergonómico y minimalista para personas sin conocimientos técnicos.
  Falta la inspección en navegador de viewport, temas, teclado y capturas
  comparables; los smoke checks HTTP solo confirman entrega de rutas y assets.
