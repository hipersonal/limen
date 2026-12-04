# Etapa E · Cuenta, ofertas y estados vacíos

La etapa se abordó por incrementos en staging, con revisión del propietario entre entregas. Los cambios son composiciones locales: no agregan directivas obligatorias al sistema de diseño ni modifican el concepto de Push.

- [Cuenta](../etapa-e-cuenta/README.md): preferencias, privacidad e intereses sin tarjetas anidadas.
- [Ofertas para vos](../etapa-e-ofertas/README.md): sección de ofertas y ausencia de resultados más ligeras; formulario abierto y cerrado sin enviar.
- [Mis reportes](../etapa-e-reportes/README.md): mensaje vacío sin contenedor y paginación oculta cuando no hay páginas disponibles.
- [Sesiones de la app](../etapa-e-sesiones/README.md): mensaje vacío integrado a la explicación de seguridad.
- [Invitaciones](../etapa-e-invitaciones/README.md): formulario e historial con separación por secciones, manteniendo límites y caducidad.
- [Favoritos](../etapa-e-favoritos/README.md): encabezado móvil sin superposición y mensaje correcto para un filtro sin coincidencias.

Cada entrega incluye capturas, observación visual, resultados de axe, pruebas y despliegue. Los controles y errores conservan sus tratamientos propios; no se asumió que todo estado debe compartir la misma composición.

## Límites pendientes de verificación

Se revisaron también estas cinco rutas con Pedro en móvil: la cuenta tenía favoritos y no tenía ofertas recibidas, invitaciones, sesiones móviles ni reportes. Las cuentas y estados observados no permitieron verificar visualmente una oferta recibida con datos, una sesión móvil activa, un historial de invitaciones con datos, una cuenta sin favoritos ni la paginación de reportes con datos reales. No se crearon ni alteraron datos para producir esos estados. También siguen pendientes recorridos completos con lector de pantalla, zoom y teclado, y la revisión autenticada de operador; axe no reemplaza esas verificaciones. Flutter sigue fuera del alcance.
