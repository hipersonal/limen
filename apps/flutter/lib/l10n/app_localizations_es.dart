// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class LEs extends L {
  LEs([String locale = 'es']) : super(locale);

  @override
  String get navBrand => 'Limen';

  @override
  String get navMessages => 'Mensajes';

  @override
  String get navFavorites => 'Favoritos';

  @override
  String get navWall => 'Muro';

  @override
  String get navNotifications => 'Notificaciones';

  @override
  String get navHelp => 'Ayuda';

  @override
  String get navHome => 'Inicio';

  @override
  String get navSearch => 'Buscar en tu zona…';

  @override
  String get navExplore => 'Explorar';

  @override
  String get navPublish => 'Publicar';

  @override
  String get navTheme => 'Tema';

  @override
  String get navThemeSystem => 'Sistema';

  @override
  String get navThemeLight => 'Claro';

  @override
  String get navThemeDark => 'Oscuro';

  @override
  String get navLanguage => 'Idioma';

  @override
  String get navAccount => 'Cuenta';

  @override
  String get navCart => 'Carrito';

  @override
  String get navCollapseHeader => 'Ocultar la búsqueda';

  @override
  String get navExpandHeader => 'Mostrar la búsqueda';

  @override
  String get navOpenMenu => 'Abrir menú';

  @override
  String get navCloseMenu => 'Cerrar menú';

  @override
  String get navDrawerTitle => 'Menú de cuenta';

  @override
  String get navDrawerDescription =>
      'Accesos rápidos a categorías, publicar y ajustes de tu cuenta.';

  @override
  String navDrawerGreeting(String name) {
    return 'Hola, $name';
  }

  @override
  String get navDrawerSubtitle => 'Explorando el barrio';

  @override
  String get navDrawerOthers => 'Otras';

  @override
  String get navDrawerSettings => 'Configuración';

  @override
  String get navDrawerLogout => 'Cerrar sesión';

  @override
  String get homeFeedHeading => 'Cerca tuyo';

  @override
  String get homeFeedSubheading => 'Lo que se ofrece a la vuelta';

  @override
  String get homeCategoriesHeading => 'Categorías';

  @override
  String get homePublishCta => 'Publicar algo en el barrio';

  @override
  String get homeFilter => 'Filtrar';

  @override
  String get homeDistanceLabel => 'Distancia';

  @override
  String get homeDistanceD1 => '1 km';

  @override
  String get homeDistanceD5 => '5 km';

  @override
  String get homeDistanceD10 => '10 km';

  @override
  String get homeDistanceAny => 'Cualquiera';

  @override
  String get homeViewMap => 'Mapa';

  @override
  String get homeViewList => 'Lista';

  @override
  String homeResultsSummary(String name) {
    return '$name publicaciones cerca';
  }

  @override
  String get homePublishPrompt => '¿Tenés algo para ofrecer?';

  @override
  String get homeLayoutStaleFallback =>
      'No pudimos contactar al servidor. Estás viendo la última disposición guardada de esta página.';

  @override
  String get homeLayoutSeedFallback =>
      'No pudimos contactar al servidor y no hay una disposición guardada. Estás viendo la disposición por defecto.';

  @override
  String get homeBlocksMapLabel => 'Mapa';

  @override
  String get homeBlocksMapDescription =>
      'Mapa de la zona con el buscador flotante.';

  @override
  String get homeBlocksCategoriesLabel => 'Categorías';

  @override
  String get homeBlocksCategoriesDescription =>
      'Grilla de categorías, directorio y llamada a publicar.';

  @override
  String get homeBlocksCategoriesShowDirectory => 'Mostrar directorio';

  @override
  String get homeBlocksFeedLabel => 'Publicaciones';

  @override
  String get homeBlocksFeedDescription =>
      'Grilla de publicaciones cercanas con filtro de distancia.';

  @override
  String get homeBlocksFeedCardSize => 'Tamaño de tarjeta';

  @override
  String get homeBlocksFeedColumns => 'Columnas';

  @override
  String get categoryLabel => 'Categoría';

  @override
  String get categoryAll => 'Todo';

  @override
  String get categoryFood => 'Comida';

  @override
  String get categoryServices => 'Servicios';

  @override
  String get categoryGoods => 'Objetos';

  @override
  String get categoryHome => 'Hogar';

  @override
  String get categoryTrueque => 'Trueque';

  @override
  String get categoryPets => 'Mascotas';

  @override
  String get categoryJobs => 'Trabajos';

  @override
  String get categoryGarden => 'Jardín';

  @override
  String get categoryClothing => 'Ropa';

  @override
  String get categoryTech => 'Tecnología';

  @override
  String get categorySeeAll => 'Ver todas';

  @override
  String get cityLabel => 'Ciudad';

  @override
  String get footerPoweredBy => 'Desarrollado con';

  @override
  String get footerSocialLabel => 'Redes sociales';

  @override
  String get footerSocialLinkedin => 'Linkedin';

  @override
  String get footerSocialTwitter => 'Twitter';

  @override
  String get footerSocialFacebook => 'Facebook';

  @override
  String get exchangePesos => 'Pesos';

  @override
  String get exchangeTrueque => 'Trueque';

  @override
  String get exchangeNeutral => 'Otro';

  @override
  String listingPostedBy(String name) {
    return 'por $name';
  }

  @override
  String get listingSave => 'Guardar';

  @override
  String get listingContact => 'Contactar';

  @override
  String get listingView => 'Ver publicación';

  @override
  String get listingBreadTitle => 'Pan de masa madre';

  @override
  String get listingBreadBody =>
      'Horneado esta mañana. Corteza crocante, miga aireada. Reservá el tuyo antes del mediodía.';

  @override
  String get listingBreadPrice => '\$1.800';

  @override
  String get listingBreadMeta => 'a 300 m';

  @override
  String get listingRepairTitle => 'Arreglo de bicicletas';

  @override
  String get listingRepairBody =>
      'Ajuste de frenos y cambios a cambio de mate, verdura o una mano con la huerta.';

  @override
  String get listingRepairPrice => 'Trueque';

  @override
  String get listingRepairMeta => 'a 1,2 km';

  @override
  String get listingVegTitle => 'Verduras de la quinta';

  @override
  String get listingVegBody =>
      'Cajón semanal de estación, cosechado a la mañana. Sin agroquímicos.';

  @override
  String get listingVegPrice => '\$900';

  @override
  String get listingVegMeta => 'a 650 m';

  @override
  String get listingTacosTitle => 'Tacos callejeros';

  @override
  String get listingTacosBody =>
      'Al pastor y carnitas, tortillas hechas al momento. A la tarde, junto al parque.';

  @override
  String get listingTacosPrice => 'US\$ 8';

  @override
  String get listingTacosMeta => 'a 600 m';

  @override
  String get listingVinylTitle => 'Canje de vinilos';

  @override
  String get listingVinylBody =>
      'Cambiá tus repetidos — soul, cumbia y punk angelino. Traé un cajón, llevate otro.';

  @override
  String get listingVinylPrice => 'Trueque';

  @override
  String get listingVinylMeta => 'a 1,8 km';

  @override
  String get listingPlantsTitle => 'Plantas y gajos';

  @override
  String get listingPlantsBody =>
      'Gajos de monstera, aromáticas y suculentas criadas en un balcón soleado.';

  @override
  String get listingPlantsPrice => 'US\$ 5–15';

  @override
  String get listingPlantsMeta => 'a 1,1 km';

  @override
  String get listingMedialunasTitle => 'Medialunas de manteca';

  @override
  String get listingMedialunasBody =>
      'Almibaradas apenas salen del horno. Por docena, todos los días desde las 6.';

  @override
  String get listingMedialunasPrice => '\$2.400';

  @override
  String get listingMedialunasMeta => 'a 310 m';

  @override
  String get listingFocacciaTitle => 'Focaccia de romero';

  @override
  String get listingFocacciaBody =>
      'Masa gruesa con aceite de oliva y sal marina. Se corta a pedido; bandejas enteras con encargo.';

  @override
  String get listingFocacciaPrice => '\$2.100';

  @override
  String get listingFocacciaMeta => 'a 320 m';

  @override
  String get listingStarterTitle => 'Masa madre viva';

  @override
  String get listingStarterBody =>
      'Un frasco de masa madre de cinco años con notas de cuidado. Se cambia por harina, huevos o una receta.';

  @override
  String get listingStarterPrice => 'Trueque';

  @override
  String get listingStarterMeta => 'a 290 m';

  @override
  String get listingCleaningTitle => 'Limpieza y arreglo de discos';

  @override
  String get listingCleaningBody =>
      'Limpieza ultrasónica y arreglo de fundas. Se paga con discos, efectivo o un disco que no haya escuchado.';

  @override
  String get listingCleaningPrice => 'Trueque';

  @override
  String get listingCleaningMeta => 'a 1,8 km';

  @override
  String get listingTurntableTitle => 'Puesta a punto de bandejas';

  @override
  String get listingTurntableBody =>
      'Alineación de cápsula, cambio de correa y calibración de velocidad. La mayoría se resuelve en el día.';

  @override
  String get listingTurntablePrice => 'US\$ 25';

  @override
  String get listingTurntableMeta => 'a 1,9 km';

  @override
  String sampleGreeting(String name) {
    return '¡Hola, $name!';
  }

  @override
  String sampleItemsFound(String name) {
    return 'Encontramos $name cerca tuyo';
  }

  @override
  String get sampleEmpty => 'Todavía no hay nada por acá';

  @override
  String get serverConnectTitle => 'Elegí tu servidor';

  @override
  String get serverConnectIntro =>
      'Limen es una red de mercados de barrio independientes. Cada uno tiene su propio servidor. Escribí la dirección del que quieras usar.';

  @override
  String get serverConnectLabel => 'Dirección del servidor';

  @override
  String get serverConnectPlaceholder => 'mercado.ejemplo.org';

  @override
  String get serverConnectAction => 'Conectar';

  @override
  String get serverConnectConnecting => 'Conectando…';

  @override
  String get serverConnectEnter => 'Entrar';

  @override
  String get serverConnectRetry => 'Reintentar';

  @override
  String get serverConnectBack => 'Probar con otra dirección';

  @override
  String get serverErrorInvalidUrl => 'Esa dirección no parece válida.';

  @override
  String get serverErrorInsecureUrl =>
      'Solo se puede usar http:// en redes privadas. Para un servidor público hace falta https://.';

  @override
  String get serverErrorUnreachable =>
      'No pudimos contactar ese servidor. Revisá la dirección y tu conexión.';

  @override
  String get serverErrorNotALimenServer =>
      'Respondió algo, pero no es un servidor Limen.';

  @override
  String get serverErrorIncompatibleVersion =>
      'Ese servidor necesita una versión más nueva de la app.';

  @override
  String get serverLockedUnreachable =>
      'No pudimos contactar el servidor de esta app.';

  @override
  String get serverSettingsTitle => 'Servidor';

  @override
  String get serverSettingsConnectedTo => 'Conectado a';

  @override
  String get serverSettingsTileHost => 'Mapas servidos por';

  @override
  String get serverSettingsChange => 'Cambiar de servidor';

  @override
  String get serverSettingsDisconnect => 'Desconectar';

  @override
  String get serverSettingsDisconnectHint =>
      'Se borra lo que esta app guardó de este servidor.';

  @override
  String get publishTitle => 'Nueva publicación';

  @override
  String publishStep(String current, String total) {
    return 'Paso $current de $total';
  }

  @override
  String get publishBack => 'Atrás';

  @override
  String get publishNext => 'Siguiente';

  @override
  String get publishSubmit => 'Publicar';

  @override
  String get publishClose => 'Cerrar';

  @override
  String get publishWhatTitle => '¿Qué publicás?';

  @override
  String get publishWhatGoods => 'Producto';

  @override
  String get publishWhatServices => 'Servicio';

  @override
  String get publishWhatSubtitle =>
      'Una foto clara y un título corto alcanzan.';

  @override
  String get publishWhatPhotos => 'Fotos';

  @override
  String get publishWhatCover => 'Portada';

  @override
  String get publishWhatAdd => 'Agregar';

  @override
  String get publishWhatTitleLabel => 'Título';

  @override
  String get publishWhatTitleHint => 'Pan de masa madre';

  @override
  String get publishWhatCategory => 'Categoría';

  @override
  String get publishWhatTags => 'Etiquetas';

  @override
  String publishWhatPhotosHint(String max) {
    return 'Hasta $max fotos. La primera es la portada.';
  }

  @override
  String get publishWhatAddPhotos => 'Agregar fotos';

  @override
  String publishWhatPhotoAlt(String n) {
    return 'Foto $n';
  }

  @override
  String publishWhatRemovePhoto(String n) {
    return 'Quitar la foto $n';
  }

  @override
  String get publishWhatMakeCover => 'Usar de portada';

  @override
  String publishWhatTitleCount(String count, String max) {
    return '$count / $max';
  }

  @override
  String publishWhatTagsHint(String max) {
    return 'Elegí hasta $max.';
  }

  @override
  String get publishWhatCategoryHint => 'Elegí la que más se acerque.';

  @override
  String get publishWhatTakePhoto => 'Sacar una foto';

  @override
  String get publishWhatChooseFromLibrary => 'Elegir de tu galería';

  @override
  String get publishHowTitle => '¿Cómo lo intercambiás?';

  @override
  String get publishHowSubtitle => 'Pesos, trueque, o las dos cosas.';

  @override
  String get publishHowModePesos => 'Pesos';

  @override
  String get publishHowModePesosHint => 'Poné un precio';

  @override
  String get publishHowModeTrueque => 'Trueque';

  @override
  String get publishHowModeTruequeHint => 'Ofrecé un intercambio';

  @override
  String get publishHowModeBoth => 'Las dos';

  @override
  String get publishHowModeBothHint => 'Precio y trueque';

  @override
  String get publishHowPrice => 'Precio';

  @override
  String get publishHowPriceHint => '1.800';

  @override
  String get publishHowPerUnit => 'por unidad';

  @override
  String get publishHowAlsoTrueque => 'Acepto también trueque';

  @override
  String get publishHowDescription => 'Descripción';

  @override
  String get publishHowDescriptionHint =>
      'Horneado esta mañana. Corteza crocante, miga aireada.';

  @override
  String publishHowDescriptionCount(String count, String max) {
    return '$count / $max';
  }

  @override
  String get publishWhereTitle => '¿Dónde y cuándo?';

  @override
  String get publishWhereSubtitle =>
      'Mostramos la zona, nunca tu dirección exacta.';

  @override
  String get publishWhereZone => 'Zona';

  @override
  String get publishWhereZoneValue => 'Centro · radio 300 m';

  @override
  String get publishWhereAvailability => 'Disponibilidad';

  @override
  String get publishWhereNow => 'Ahora';

  @override
  String get publishWhereToday => 'Hoy';

  @override
  String get publishWhereWeek => 'Esta semana';

  @override
  String get publishWherePickup => 'Retiro';

  @override
  String get publishWhereServiceDetails => 'Detalles del servicio';

  @override
  String get publishWhereServiceDetailsHint =>
      'Disponibilidad, modalidad o experiencia';

  @override
  String get publishWherePickupValue => 'Lun a sáb · 8 a 13 h';

  @override
  String get publishWherePreview => 'Así se va a ver';

  @override
  String get publishWhereCity => 'Ciudad';

  @override
  String get publishWherePickupHint => 'Lun a sáb · 8 a 13 h';

  @override
  String get publishWherePrivacy =>
      'Tus vecinos ven la ciudad y tu nota de retiro, nunca tu dirección.';

  @override
  String get publishSubmitting => 'Publicando…';

  @override
  String get publishStepsLabel => 'Pasos para publicar';

  @override
  String get publishCropTitle => 'Encuadrá tu foto';

  @override
  String get publishCropDescription =>
      'Arrastrala para moverla. Acercá y girá hasta que quede bien.';

  @override
  String get publishCropArea => 'Área para recortar la foto';

  @override
  String get publishCropZoom => 'Zoom';

  @override
  String get publishCropRotate => 'Girar';

  @override
  String get publishCropShape => 'Formato';

  @override
  String get publishCropShapeWide => 'Panorámico';

  @override
  String get publishCropShapeStandard => '4:3';

  @override
  String get publishCropShapeSquare => 'Cuadrado';

  @override
  String get publishCropSkip => 'Omitir foto';

  @override
  String get publishCropApply => 'Usar foto';

  @override
  String get publishCropWorking => 'Preparando…';

  @override
  String get publishCropUnreadable => 'No se pudo abrir ese archivo como foto.';

  @override
  String get publishPreviewUntitled => 'Acá aparece tu título';

  @override
  String get publishPreviewNoDescription => 'Acá aparece tu descripción.';

  @override
  String get publishPreviewBarterOnly => 'Trueque';

  @override
  String get publishPreviewNoCategory => 'Todavía sin categoría';

  @override
  String get publishDoneTitle => 'Tu publicación ya está en línea';

  @override
  String get publishDoneBody => 'Tus vecinos ya pueden encontrarla.';

  @override
  String get publishDoneAnother => 'Publicar otra';

  @override
  String get publishDoneHome => 'Volver al inicio';

  @override
  String get publishDoneSnackbar => 'Tu publicación ya está en línea.';

  @override
  String get publishErrorGeneric =>
      'No se pudo publicar. Revisá tu conexión y probá de nuevo.';

  @override
  String get publishErrorTitleRequired => 'Agregá un título.';

  @override
  String get publishErrorTitleTooLong => 'El título es demasiado largo.';

  @override
  String get publishErrorInvalidCategory => 'Elegí una categoría.';

  @override
  String get publishErrorInvalidListingKind => 'Elegí productos o servicios.';

  @override
  String get publishErrorInvalidTag => 'Una de las etiquetas no es válida.';

  @override
  String get publishErrorTooManyTags => 'Demasiadas etiquetas.';

  @override
  String get publishErrorInvalidMode => 'Elegí cómo lo intercambiás.';

  @override
  String get publishErrorPriceRequired =>
      'Poné un precio, o elegí solo trueque.';

  @override
  String get publishErrorInvalidPrice => 'Ese precio no es válido.';

  @override
  String get publishErrorInvalidAvailability => 'Elegí cuándo está disponible.';

  @override
  String get publishErrorDescriptionTooLong =>
      'La descripción es demasiado larga.';

  @override
  String get publishErrorPickupTooLong =>
      'La nota de retiro es demasiado larga.';

  @override
  String get publishErrorUnknownCity => 'Este servidor no cubre esa ciudad.';

  @override
  String get publishErrorInvalidLocation => 'La ubicación no es válida.';

  @override
  String get publishErrorTooManyImages => 'Demasiadas fotos.';

  @override
  String get publishErrorUnsupportedType =>
      'Las fotos deben ser JPEG, PNG o WebP.';

  @override
  String get publishErrorImageTooLarge => 'Una foto es demasiado grande.';

  @override
  String get publishErrorEmptyFile => 'Una foto estaba vacía.';

  @override
  String get publishErrorUnauthorized =>
      'Para publicar hace falta una cuenta, y todavía no se puede iniciar sesión desde la app.';

  @override
  String get onboardingContinue => 'Continuar';

  @override
  String get onboardingSkip => 'Omitir';

  @override
  String get onboardingBack => 'Atrás';

  @override
  String get onboardingWelcomeTitle => 'Tu barrio, a mano';

  @override
  String get onboardingWelcomeBody =>
      'Comprá, vendé y trocá con vecinos a la vuelta de tu casa. Sin envíos, sin intermediarios.';

  @override
  String get onboardingWelcomeBrowse => 'Ver primero el barrio';

  @override
  String get onboardingInviteTitle => '¿Tenés un código de invitación?';

  @override
  String get onboardingInviteBody =>
      'Un código te suma directo al barrio de quien te invitó. Es opcional — sin él entrás igual, por ubicación.';

  @override
  String get onboardingInviteLabel => 'Código';

  @override
  String get onboardingEmailTitle => 'Ingresá tu email';

  @override
  String get onboardingEmailBody =>
      'Te mandamos un código de 6 dígitos. Sin contraseñas.';

  @override
  String get onboardingEmailLabel => 'Email';

  @override
  String get onboardingEmailHint => 'roberto@ejemplo.com';

  @override
  String onboardingEmailSent(String email) {
    return 'Código enviado a $email';
  }

  @override
  String onboardingEmailResendIn(String seconds) {
    return 'Reenviar en $seconds';
  }

  @override
  String get onboardingEmailResend => 'Reenviar código';

  @override
  String get onboardingNameTitle => '¿Cómo te llamamos?';

  @override
  String get onboardingNameBody =>
      'Tu nombre y tu cara ayudan a que los vecinos te respondan.';

  @override
  String get onboardingNameFirst => 'Nombre';

  @override
  String get onboardingNameLast => 'Apellido (opcional)';

  @override
  String get onboardingNameRules =>
      'Acepto las normas de convivencia del barrio';

  @override
  String get onboardingLocationTitle => 'Activá tu ubicación';

  @override
  String get onboardingLocationBody =>
      'Para mostrarte lo que se ofrece a la vuelta. Nunca compartimos tu dirección exacta — solo tu zona.';

  @override
  String get onboardingLocationChange => 'Cambiar';

  @override
  String get onboardingLocationEnable => 'Activar ubicación';

  @override
  String get onboardingInterestsTitle => '¿Qué te interesa?';

  @override
  String get onboardingInterestsBody =>
      'Elegí al menos tres. Podés cambiarlas cuando quieras.';

  @override
  String onboardingInterestsChosen(String count) {
    return '$count elegidas';
  }

  @override
  String onboardingDoneTitle(String name) {
    return 'Listo, $name';
  }

  @override
  String get onboardingDoneBody => 'Ya estás en tu barrio.';

  @override
  String get onboardingDoneTipMapTitle => 'Deslizá el mapa';

  @override
  String get onboardingDoneTipMapBody => 'Se achica solo cuando bajás al feed';

  @override
  String get onboardingDoneTipTruequeTitle => 'Probá el trueque';

  @override
  String get onboardingDoneTipTruequeBody => 'Ofrecé algo a cambio, sin pesos';

  @override
  String get onboardingDoneStart => 'Empezar';

  @override
  String get onboardingBlocked =>
      'Todavía no podemos crear la cuenta: falta autenticación por token y envío de emails en el servidor.';

  @override
  String get vendorSidebarLabel => 'Datos del vendedor';

  @override
  String get vendorVerified => 'Verificado';

  @override
  String vendorMemberSince(String year) {
    return 'Miembro desde $year';
  }

  @override
  String get vendorProfileExchanges => 'Acepta';

  @override
  String get vendorProductsHeading => 'Lo que ofrece';

  @override
  String vendorProductsCount(String count) {
    return '$count publicados';
  }

  @override
  String get vendorProductsCountOne => '1 publicado';

  @override
  String get vendorProductsEmptyTitle => 'Todavía no publicó nada';

  @override
  String get vendorProductsEmptyDescription =>
      'Este vendedor aún no tiene publicaciones. Volvé a pasar pronto.';

  @override
  String get vendorReputationTitle => 'Reputación';

  @override
  String vendorReputationRatingLabel(String rating, String max) {
    return 'Calificación $rating de $max';
  }

  @override
  String vendorReputationReviews(String count) {
    return '$count reseñas';
  }

  @override
  String get vendorReputationReviewsOne => '1 reseña';

  @override
  String get vendorReputationNoReviews => 'Sin reseñas todavía';

  @override
  String vendorReputationStarsRow(String stars) {
    return '$stars estrellas';
  }

  @override
  String get vendorReputationStarsRowOne => '1 estrella';

  @override
  String get vendorReputationExchanges => 'Intercambios concretados';

  @override
  String get vendorReputationResponse => 'Responde en';

  @override
  String vendorReputationResponseValue(String minutes) {
    return '~$minutes min';
  }

  @override
  String get vendorContactTitle => 'Contacto';

  @override
  String get vendorContactMessage => 'Enviar mensaje';

  @override
  String get vendorContactPhone => 'Teléfono';

  @override
  String get vendorContactEmail => 'Correo';

  @override
  String get vendorContactAddress => 'Dirección';

  @override
  String get vendorContactHours => 'Horario';

  @override
  String get vendorLuciaBakeryName => 'Panadería Lucía';

  @override
  String get vendorLuciaBakeryBio =>
      'Panadería familiar en una cocina de esquina. Panes de fermentación lenta y facturas de manteca, recién horneados cada mañana.';

  @override
  String get vendorLuciaBakeryNeighborhood => 'Palermo, Buenos Aires';

  @override
  String get vendorLuciaBakeryHours => 'Lun a sáb, 7 a 13 h';

  @override
  String get vendorElRuloName => 'Taller El Rulo';

  @override
  String get vendorElRuloBio =>
      'Taller de bicicletas de barrio. Arreglamos frenos, cambios y pinchaduras, y aceptamos trueque por el trabajo.';

  @override
  String get vendorElRuloNeighborhood => 'Almagro, Buenos Aires';

  @override
  String get vendorElRuloHours => 'Mar a sáb, 9 a 18 h';

  @override
  String get vendorLaValeName => 'Huerta La Vale';

  @override
  String get vendorLaValeBio =>
      'Quinta chica con verduras de estación sin agroquímicos. Cosechadas al amanecer, entregadas antes del mediodía.';

  @override
  String get vendorLaValeNeighborhood => 'Almagro, Buenos Aires';

  @override
  String get vendorLaValeHours => 'Jue y sáb, 8 a 12 h';

  @override
  String get vendorSoniaTacosName => 'Carrito de Sonia';

  @override
  String get vendorSoniaTacosBio =>
      'Carrito de tacos al atardecer junto al parque. Tortillas prensadas, rellenos de cocción lenta y una salsa por la que se cruza la ciudad.';

  @override
  String get vendorSoniaTacosNeighborhood => 'Echo Park, Los Ángeles';

  @override
  String get vendorSoniaTacosHours => 'Todos los días, 17 a 22 h';

  @override
  String get vendorArtsDistrictName => 'Arts District Records';

  @override
  String get vendorArtsDistrictBio =>
      'Disquería independiente y feria de intercambio. Soul, cumbia y punk de Los Ángeles: traé una caja, llevate otra.';

  @override
  String get vendorArtsDistrictNeighborhood => 'Arts District, Los Ángeles';

  @override
  String get vendorArtsDistrictHours => 'Mié a dom, 11 a 19 h';

  @override
  String get vendorKoreatownPlantsName => 'Rincón Verde de Koreatown';

  @override
  String get vendorKoreatownPlantsBio =>
      'Un vivero de balcón en Koreatown. Esquejes, hierbas y suculentas propagadas en casa, a precio de vecino.';

  @override
  String get vendorKoreatownPlantsNeighborhood => 'Koreatown, Los Ángeles';

  @override
  String get vendorKoreatownPlantsHours => 'Fines de semana, 10 a 16 h';
}
