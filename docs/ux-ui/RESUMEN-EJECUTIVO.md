# Merkado · Resumen ejecutivo UX/UI
3 de diciembre de 2026

La primera mejora que haría no es visual: **que la búsqueda y el listado funcionen aunque el mapa no pueda abrirse**. La portada quedó en blanco en Chrome sin WebGL2 incluso después de recargar. La revisión siguió por Favoritos, que permitió entrar a la aplicación y recorrer pantallas autenticadas.

En la misma sesión, algunas peticiones puntuales devolvieron 503. Desde la interfaz, detalle y Oportunidades no daban una salida clara. También es confuso que el ingreso de un miembro aparezca como «Panel de administración». Conviene resolver esas tres cuestiones antes de cambiar pantallas, iconos o colores.

**Qué se conserva:** la identidad existente, el asistente de publicación por pasos, la explicación de ubicación aproximada y el contexto de los acuerdos en Mensajes. El estándar convierte buenas prácticas en criterios concretos de aceptación y no propone redefinir la estética.

**Qué no quedó verificado:** web móvil, coincidencias/directo-inverso y negociación transaccional completa entre dos cuentas. No hay una nota global ficticia. No se modificó el código, no se publicaron datos de prueba y no hubo despliegues.

**Para Codex:** arrancar por UX-001, revisar los 503 por separado y repetir la prueba antes de pasar al resto. Consultar [estándar](UX-UI-STANDARD.md), [auditoría](UX-UI-AUDIT.md) y [backlog](UX-UI-BACKLOG.md).

**Lectura visual complementaria:** [auditoría visual de staging del 3 de diciembre de 2026](AUDITORIA-VISUAL-2026-12-03.md). La revisión observa la versión desplegada con Chromium en desktop y móvil. El foco de miembros de la auditoría está completo y la revisión de propuestas aprobó avanzar con las etapas A y B, ya desplegadas en staging. El propietario autorizó después la etapa C, ya desplegada en staging para evaluación de detalle/perfil. El próximo punto de revisión es esa entrega antes de iniciar D. La inspección autenticada de operador se posterga por prioridad del propietario. Ver [evidencia de A/B](evidencias/refinamiento-2026-12-03/etapa-b/README.md) y [C](evidencias/refinamiento-2026-12-03/etapa-c/README.md).
