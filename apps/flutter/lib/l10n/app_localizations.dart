import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_es.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of L
/// returned by `L.of(context)`.
///
/// Applications need to include `L.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: L.localizationsDelegates,
///   supportedLocales: L.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the L.supportedLocales
/// property.
abstract class L {
  L(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static L of(BuildContext context) {
    return Localizations.of<L>(context, L)!;
  }

  static const LocalizationsDelegate<L> delegate = _LDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('es'),
  ];

  /// nav.brand
  ///
  /// In es, this message translates to:
  /// **'Limen'**
  String get navBrand;

  /// nav.messages
  ///
  /// In es, this message translates to:
  /// **'Mensajes'**
  String get navMessages;

  /// nav.favorites
  ///
  /// In es, this message translates to:
  /// **'Favoritos'**
  String get navFavorites;

  /// nav.wall
  ///
  /// In es, this message translates to:
  /// **'Muro'**
  String get navWall;

  /// nav.notifications
  ///
  /// In es, this message translates to:
  /// **'Notificaciones'**
  String get navNotifications;

  /// nav.help
  ///
  /// In es, this message translates to:
  /// **'Ayuda'**
  String get navHelp;

  /// nav.home
  ///
  /// In es, this message translates to:
  /// **'Inicio'**
  String get navHome;

  /// nav.search
  ///
  /// In es, this message translates to:
  /// **'Buscar en tu zona…'**
  String get navSearch;

  /// nav.explore
  ///
  /// In es, this message translates to:
  /// **'Explorar'**
  String get navExplore;

  /// nav.publish
  ///
  /// In es, this message translates to:
  /// **'Publicar'**
  String get navPublish;

  /// nav.theme
  ///
  /// In es, this message translates to:
  /// **'Tema'**
  String get navTheme;

  /// nav.themeSystem
  ///
  /// In es, this message translates to:
  /// **'Sistema'**
  String get navThemeSystem;

  /// nav.themeLight
  ///
  /// In es, this message translates to:
  /// **'Claro'**
  String get navThemeLight;

  /// nav.themeDark
  ///
  /// In es, this message translates to:
  /// **'Oscuro'**
  String get navThemeDark;

  /// nav.language
  ///
  /// In es, this message translates to:
  /// **'Idioma'**
  String get navLanguage;

  /// nav.account
  ///
  /// In es, this message translates to:
  /// **'Cuenta'**
  String get navAccount;

  /// nav.cart
  ///
  /// In es, this message translates to:
  /// **'Carrito'**
  String get navCart;

  /// nav.collapseHeader
  ///
  /// In es, this message translates to:
  /// **'Ocultar la búsqueda'**
  String get navCollapseHeader;

  /// nav.expandHeader
  ///
  /// In es, this message translates to:
  /// **'Mostrar la búsqueda'**
  String get navExpandHeader;

  /// nav.openMenu
  ///
  /// In es, this message translates to:
  /// **'Abrir menú'**
  String get navOpenMenu;

  /// nav.closeMenu
  ///
  /// In es, this message translates to:
  /// **'Cerrar menú'**
  String get navCloseMenu;

  /// nav.drawer.title
  ///
  /// In es, this message translates to:
  /// **'Menú de cuenta'**
  String get navDrawerTitle;

  /// nav.drawer.description
  ///
  /// In es, this message translates to:
  /// **'Accesos rápidos a categorías, publicar y ajustes de tu cuenta.'**
  String get navDrawerDescription;

  /// nav.drawer.greeting
  ///
  /// In es, this message translates to:
  /// **'Hola, {name}'**
  String navDrawerGreeting(String name);

  /// nav.drawer.subtitle
  ///
  /// In es, this message translates to:
  /// **'Explorando el barrio'**
  String get navDrawerSubtitle;

  /// nav.drawer.others
  ///
  /// In es, this message translates to:
  /// **'Otras'**
  String get navDrawerOthers;

  /// nav.drawer.settings
  ///
  /// In es, this message translates to:
  /// **'Configuración'**
  String get navDrawerSettings;

  /// nav.drawer.logout
  ///
  /// In es, this message translates to:
  /// **'Cerrar sesión'**
  String get navDrawerLogout;

  /// home.feedHeading
  ///
  /// In es, this message translates to:
  /// **'Cerca tuyo'**
  String get homeFeedHeading;

  /// home.feedSubheading
  ///
  /// In es, this message translates to:
  /// **'Lo que se ofrece a la vuelta'**
  String get homeFeedSubheading;

  /// home.categoriesHeading
  ///
  /// In es, this message translates to:
  /// **'Categorías'**
  String get homeCategoriesHeading;

  /// home.publishCta
  ///
  /// In es, this message translates to:
  /// **'Publicar algo en el barrio'**
  String get homePublishCta;

  /// home.filter
  ///
  /// In es, this message translates to:
  /// **'Filtrar'**
  String get homeFilter;

  /// home.distanceLabel
  ///
  /// In es, this message translates to:
  /// **'Distancia'**
  String get homeDistanceLabel;

  /// home.distance.d1
  ///
  /// In es, this message translates to:
  /// **'1 km'**
  String get homeDistanceD1;

  /// home.distance.d5
  ///
  /// In es, this message translates to:
  /// **'5 km'**
  String get homeDistanceD5;

  /// home.distance.d10
  ///
  /// In es, this message translates to:
  /// **'10 km'**
  String get homeDistanceD10;

  /// home.distance.any
  ///
  /// In es, this message translates to:
  /// **'Cualquiera'**
  String get homeDistanceAny;

  /// home.view.map
  ///
  /// In es, this message translates to:
  /// **'Mapa'**
  String get homeViewMap;

  /// home.view.list
  ///
  /// In es, this message translates to:
  /// **'Lista'**
  String get homeViewList;

  /// home.resultsSummary
  ///
  /// In es, this message translates to:
  /// **'{name} publicaciones cerca'**
  String homeResultsSummary(String name);

  /// home.publishPrompt
  ///
  /// In es, this message translates to:
  /// **'¿Tenés algo para ofrecer?'**
  String get homePublishPrompt;

  /// home.layout.staleFallback
  ///
  /// In es, this message translates to:
  /// **'No pudimos contactar al servidor. Estás viendo la última disposición guardada de esta página.'**
  String get homeLayoutStaleFallback;

  /// home.layout.seedFallback
  ///
  /// In es, this message translates to:
  /// **'No pudimos contactar al servidor y no hay una disposición guardada. Estás viendo la disposición por defecto.'**
  String get homeLayoutSeedFallback;

  /// home.blocks.map.label
  ///
  /// In es, this message translates to:
  /// **'Mapa'**
  String get homeBlocksMapLabel;

  /// home.blocks.map.description
  ///
  /// In es, this message translates to:
  /// **'Mapa de la zona con el buscador flotante.'**
  String get homeBlocksMapDescription;

  /// home.blocks.categories.label
  ///
  /// In es, this message translates to:
  /// **'Categorías'**
  String get homeBlocksCategoriesLabel;

  /// home.blocks.categories.description
  ///
  /// In es, this message translates to:
  /// **'Grilla de categorías, directorio y llamada a publicar.'**
  String get homeBlocksCategoriesDescription;

  /// home.blocks.categories.showDirectory
  ///
  /// In es, this message translates to:
  /// **'Mostrar directorio'**
  String get homeBlocksCategoriesShowDirectory;

  /// home.blocks.feed.label
  ///
  /// In es, this message translates to:
  /// **'Publicaciones'**
  String get homeBlocksFeedLabel;

  /// home.blocks.feed.description
  ///
  /// In es, this message translates to:
  /// **'Grilla de publicaciones cercanas con filtro de distancia.'**
  String get homeBlocksFeedDescription;

  /// home.blocks.feed.cardSize
  ///
  /// In es, this message translates to:
  /// **'Tamaño de tarjeta'**
  String get homeBlocksFeedCardSize;

  /// home.blocks.feed.columns
  ///
  /// In es, this message translates to:
  /// **'Columnas'**
  String get homeBlocksFeedColumns;

  /// category.label
  ///
  /// In es, this message translates to:
  /// **'Categoría'**
  String get categoryLabel;

  /// category.all
  ///
  /// In es, this message translates to:
  /// **'Todo'**
  String get categoryAll;

  /// category.food
  ///
  /// In es, this message translates to:
  /// **'Comida'**
  String get categoryFood;

  /// category.services
  ///
  /// In es, this message translates to:
  /// **'Servicios'**
  String get categoryServices;

  /// category.goods
  ///
  /// In es, this message translates to:
  /// **'Objetos'**
  String get categoryGoods;

  /// category.home
  ///
  /// In es, this message translates to:
  /// **'Hogar'**
  String get categoryHome;

  /// category.trueque
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get categoryTrueque;

  /// category.pets
  ///
  /// In es, this message translates to:
  /// **'Mascotas'**
  String get categoryPets;

  /// category.jobs
  ///
  /// In es, this message translates to:
  /// **'Trabajos'**
  String get categoryJobs;

  /// category.garden
  ///
  /// In es, this message translates to:
  /// **'Jardín'**
  String get categoryGarden;

  /// category.clothing
  ///
  /// In es, this message translates to:
  /// **'Ropa'**
  String get categoryClothing;

  /// category.tech
  ///
  /// In es, this message translates to:
  /// **'Tecnología'**
  String get categoryTech;

  /// category.seeAll
  ///
  /// In es, this message translates to:
  /// **'Ver todas'**
  String get categorySeeAll;

  /// city.label
  ///
  /// In es, this message translates to:
  /// **'Ciudad'**
  String get cityLabel;

  /// footer.poweredBy
  ///
  /// In es, this message translates to:
  /// **'Desarrollado con'**
  String get footerPoweredBy;

  /// footer.social.label
  ///
  /// In es, this message translates to:
  /// **'Redes sociales'**
  String get footerSocialLabel;

  /// footer.social.linkedin
  ///
  /// In es, this message translates to:
  /// **'Linkedin'**
  String get footerSocialLinkedin;

  /// footer.social.twitter
  ///
  /// In es, this message translates to:
  /// **'Twitter'**
  String get footerSocialTwitter;

  /// footer.social.facebook
  ///
  /// In es, this message translates to:
  /// **'Facebook'**
  String get footerSocialFacebook;

  /// exchange.pesos
  ///
  /// In es, this message translates to:
  /// **'Pesos'**
  String get exchangePesos;

  /// exchange.trueque
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get exchangeTrueque;

  /// exchange.neutral
  ///
  /// In es, this message translates to:
  /// **'Otro'**
  String get exchangeNeutral;

  /// listing.postedBy
  ///
  /// In es, this message translates to:
  /// **'por {name}'**
  String listingPostedBy(String name);

  /// listing.save
  ///
  /// In es, this message translates to:
  /// **'Guardar'**
  String get listingSave;

  /// listing.contact
  ///
  /// In es, this message translates to:
  /// **'Contactar'**
  String get listingContact;

  /// listing.view
  ///
  /// In es, this message translates to:
  /// **'Ver publicación'**
  String get listingView;

  /// listing.bread.title
  ///
  /// In es, this message translates to:
  /// **'Pan de masa madre'**
  String get listingBreadTitle;

  /// listing.bread.body
  ///
  /// In es, this message translates to:
  /// **'Horneado esta mañana. Corteza crocante, miga aireada. Reservá el tuyo antes del mediodía.'**
  String get listingBreadBody;

  /// listing.bread.price
  ///
  /// In es, this message translates to:
  /// **'\$1.800'**
  String get listingBreadPrice;

  /// listing.bread.meta
  ///
  /// In es, this message translates to:
  /// **'a 300 m'**
  String get listingBreadMeta;

  /// listing.repair.title
  ///
  /// In es, this message translates to:
  /// **'Arreglo de bicicletas'**
  String get listingRepairTitle;

  /// listing.repair.body
  ///
  /// In es, this message translates to:
  /// **'Ajuste de frenos y cambios a cambio de mate, verdura o una mano con la huerta.'**
  String get listingRepairBody;

  /// listing.repair.price
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get listingRepairPrice;

  /// listing.repair.meta
  ///
  /// In es, this message translates to:
  /// **'a 1,2 km'**
  String get listingRepairMeta;

  /// listing.veg.title
  ///
  /// In es, this message translates to:
  /// **'Verduras de la quinta'**
  String get listingVegTitle;

  /// listing.veg.body
  ///
  /// In es, this message translates to:
  /// **'Cajón semanal de estación, cosechado a la mañana. Sin agroquímicos.'**
  String get listingVegBody;

  /// listing.veg.price
  ///
  /// In es, this message translates to:
  /// **'\$900'**
  String get listingVegPrice;

  /// listing.veg.meta
  ///
  /// In es, this message translates to:
  /// **'a 650 m'**
  String get listingVegMeta;

  /// listing.tacos.title
  ///
  /// In es, this message translates to:
  /// **'Tacos callejeros'**
  String get listingTacosTitle;

  /// listing.tacos.body
  ///
  /// In es, this message translates to:
  /// **'Al pastor y carnitas, tortillas hechas al momento. A la tarde, junto al parque.'**
  String get listingTacosBody;

  /// listing.tacos.price
  ///
  /// In es, this message translates to:
  /// **'US\$ 8'**
  String get listingTacosPrice;

  /// listing.tacos.meta
  ///
  /// In es, this message translates to:
  /// **'a 600 m'**
  String get listingTacosMeta;

  /// listing.vinyl.title
  ///
  /// In es, this message translates to:
  /// **'Canje de vinilos'**
  String get listingVinylTitle;

  /// listing.vinyl.body
  ///
  /// In es, this message translates to:
  /// **'Cambiá tus repetidos — soul, cumbia y punk angelino. Traé un cajón, llevate otro.'**
  String get listingVinylBody;

  /// listing.vinyl.price
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get listingVinylPrice;

  /// listing.vinyl.meta
  ///
  /// In es, this message translates to:
  /// **'a 1,8 km'**
  String get listingVinylMeta;

  /// listing.plants.title
  ///
  /// In es, this message translates to:
  /// **'Plantas y gajos'**
  String get listingPlantsTitle;

  /// listing.plants.body
  ///
  /// In es, this message translates to:
  /// **'Gajos de monstera, aromáticas y suculentas criadas en un balcón soleado.'**
  String get listingPlantsBody;

  /// listing.plants.price
  ///
  /// In es, this message translates to:
  /// **'US\$ 5–15'**
  String get listingPlantsPrice;

  /// listing.plants.meta
  ///
  /// In es, this message translates to:
  /// **'a 1,1 km'**
  String get listingPlantsMeta;

  /// listing.medialunas.title
  ///
  /// In es, this message translates to:
  /// **'Medialunas de manteca'**
  String get listingMedialunasTitle;

  /// listing.medialunas.body
  ///
  /// In es, this message translates to:
  /// **'Almibaradas apenas salen del horno. Por docena, todos los días desde las 6.'**
  String get listingMedialunasBody;

  /// listing.medialunas.price
  ///
  /// In es, this message translates to:
  /// **'\$2.400'**
  String get listingMedialunasPrice;

  /// listing.medialunas.meta
  ///
  /// In es, this message translates to:
  /// **'a 310 m'**
  String get listingMedialunasMeta;

  /// listing.focaccia.title
  ///
  /// In es, this message translates to:
  /// **'Focaccia de romero'**
  String get listingFocacciaTitle;

  /// listing.focaccia.body
  ///
  /// In es, this message translates to:
  /// **'Masa gruesa con aceite de oliva y sal marina. Se corta a pedido; bandejas enteras con encargo.'**
  String get listingFocacciaBody;

  /// listing.focaccia.price
  ///
  /// In es, this message translates to:
  /// **'\$2.100'**
  String get listingFocacciaPrice;

  /// listing.focaccia.meta
  ///
  /// In es, this message translates to:
  /// **'a 320 m'**
  String get listingFocacciaMeta;

  /// listing.starter.title
  ///
  /// In es, this message translates to:
  /// **'Masa madre viva'**
  String get listingStarterTitle;

  /// listing.starter.body
  ///
  /// In es, this message translates to:
  /// **'Un frasco de masa madre de cinco años con notas de cuidado. Se cambia por harina, huevos o una receta.'**
  String get listingStarterBody;

  /// listing.starter.price
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get listingStarterPrice;

  /// listing.starter.meta
  ///
  /// In es, this message translates to:
  /// **'a 290 m'**
  String get listingStarterMeta;

  /// listing.cleaning.title
  ///
  /// In es, this message translates to:
  /// **'Limpieza y arreglo de discos'**
  String get listingCleaningTitle;

  /// listing.cleaning.body
  ///
  /// In es, this message translates to:
  /// **'Limpieza ultrasónica y arreglo de fundas. Se paga con discos, efectivo o un disco que no haya escuchado.'**
  String get listingCleaningBody;

  /// listing.cleaning.price
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get listingCleaningPrice;

  /// listing.cleaning.meta
  ///
  /// In es, this message translates to:
  /// **'a 1,8 km'**
  String get listingCleaningMeta;

  /// listing.turntable.title
  ///
  /// In es, this message translates to:
  /// **'Puesta a punto de bandejas'**
  String get listingTurntableTitle;

  /// listing.turntable.body
  ///
  /// In es, this message translates to:
  /// **'Alineación de cápsula, cambio de correa y calibración de velocidad. La mayoría se resuelve en el día.'**
  String get listingTurntableBody;

  /// listing.turntable.price
  ///
  /// In es, this message translates to:
  /// **'US\$ 25'**
  String get listingTurntablePrice;

  /// listing.turntable.meta
  ///
  /// In es, this message translates to:
  /// **'a 1,9 km'**
  String get listingTurntableMeta;

  /// sample.greeting
  ///
  /// In es, this message translates to:
  /// **'¡Hola, {name}!'**
  String sampleGreeting(String name);

  /// sample.itemsFound
  ///
  /// In es, this message translates to:
  /// **'Encontramos {name} cerca tuyo'**
  String sampleItemsFound(String name);

  /// sample.empty
  ///
  /// In es, this message translates to:
  /// **'Todavía no hay nada por acá'**
  String get sampleEmpty;

  /// server.connect.title
  ///
  /// In es, this message translates to:
  /// **'Elegí tu servidor'**
  String get serverConnectTitle;

  /// server.connect.intro
  ///
  /// In es, this message translates to:
  /// **'Limen es una red de mercados de barrio independientes. Cada uno tiene su propio servidor. Escribí la dirección del que quieras usar.'**
  String get serverConnectIntro;

  /// server.connect.label
  ///
  /// In es, this message translates to:
  /// **'Dirección del servidor'**
  String get serverConnectLabel;

  /// server.connect.placeholder
  ///
  /// In es, this message translates to:
  /// **'mercado.ejemplo.org'**
  String get serverConnectPlaceholder;

  /// server.connect.action
  ///
  /// In es, this message translates to:
  /// **'Conectar'**
  String get serverConnectAction;

  /// server.connect.connecting
  ///
  /// In es, this message translates to:
  /// **'Conectando…'**
  String get serverConnectConnecting;

  /// server.connect.enter
  ///
  /// In es, this message translates to:
  /// **'Entrar'**
  String get serverConnectEnter;

  /// server.connect.retry
  ///
  /// In es, this message translates to:
  /// **'Reintentar'**
  String get serverConnectRetry;

  /// server.connect.back
  ///
  /// In es, this message translates to:
  /// **'Probar con otra dirección'**
  String get serverConnectBack;

  /// server.error.invalidUrl
  ///
  /// In es, this message translates to:
  /// **'Esa dirección no parece válida.'**
  String get serverErrorInvalidUrl;

  /// server.error.insecureUrl
  ///
  /// In es, this message translates to:
  /// **'Solo se puede usar http:// en redes privadas. Para un servidor público hace falta https://.'**
  String get serverErrorInsecureUrl;

  /// server.error.unreachable
  ///
  /// In es, this message translates to:
  /// **'No pudimos contactar ese servidor. Revisá la dirección y tu conexión.'**
  String get serverErrorUnreachable;

  /// server.error.notALimenServer
  ///
  /// In es, this message translates to:
  /// **'Respondió algo, pero no es un servidor Limen.'**
  String get serverErrorNotALimenServer;

  /// server.error.incompatibleVersion
  ///
  /// In es, this message translates to:
  /// **'Ese servidor necesita una versión más nueva de la app.'**
  String get serverErrorIncompatibleVersion;

  /// server.locked.unreachable
  ///
  /// In es, this message translates to:
  /// **'No pudimos contactar el servidor de esta app.'**
  String get serverLockedUnreachable;

  /// server.settings.title
  ///
  /// In es, this message translates to:
  /// **'Servidor'**
  String get serverSettingsTitle;

  /// server.settings.connectedTo
  ///
  /// In es, this message translates to:
  /// **'Conectado a'**
  String get serverSettingsConnectedTo;

  /// server.settings.tileHost
  ///
  /// In es, this message translates to:
  /// **'Mapas servidos por'**
  String get serverSettingsTileHost;

  /// server.settings.change
  ///
  /// In es, this message translates to:
  /// **'Cambiar de servidor'**
  String get serverSettingsChange;

  /// server.settings.disconnect
  ///
  /// In es, this message translates to:
  /// **'Desconectar'**
  String get serverSettingsDisconnect;

  /// server.settings.disconnectHint
  ///
  /// In es, this message translates to:
  /// **'Se borra lo que esta app guardó de este servidor.'**
  String get serverSettingsDisconnectHint;

  /// publish.title
  ///
  /// In es, this message translates to:
  /// **'Nueva publicación'**
  String get publishTitle;

  /// publish.step
  ///
  /// In es, this message translates to:
  /// **'Paso {current} de {total}'**
  String publishStep(String current, String total);

  /// publish.back
  ///
  /// In es, this message translates to:
  /// **'Atrás'**
  String get publishBack;

  /// publish.next
  ///
  /// In es, this message translates to:
  /// **'Siguiente'**
  String get publishNext;

  /// publish.submit
  ///
  /// In es, this message translates to:
  /// **'Publicar'**
  String get publishSubmit;

  /// publish.close
  ///
  /// In es, this message translates to:
  /// **'Cerrar'**
  String get publishClose;

  /// publish.what.title
  ///
  /// In es, this message translates to:
  /// **'¿Qué publicás?'**
  String get publishWhatTitle;

  String get publishWhatGoods;

  String get publishWhatServices;

  /// publish.what.subtitle
  ///
  /// In es, this message translates to:
  /// **'Una foto clara y un título corto alcanzan.'**
  String get publishWhatSubtitle;

  /// publish.what.photos
  ///
  /// In es, this message translates to:
  /// **'Fotos'**
  String get publishWhatPhotos;

  /// publish.what.cover
  ///
  /// In es, this message translates to:
  /// **'Portada'**
  String get publishWhatCover;

  /// publish.what.add
  ///
  /// In es, this message translates to:
  /// **'Agregar'**
  String get publishWhatAdd;

  /// publish.what.titleLabel
  ///
  /// In es, this message translates to:
  /// **'Título'**
  String get publishWhatTitleLabel;

  /// publish.what.titleHint
  ///
  /// In es, this message translates to:
  /// **'Pan de masa madre'**
  String get publishWhatTitleHint;

  /// publish.what.category
  ///
  /// In es, this message translates to:
  /// **'Categoría'**
  String get publishWhatCategory;

  /// publish.what.tags
  ///
  /// In es, this message translates to:
  /// **'Etiquetas'**
  String get publishWhatTags;

  /// publish.what.photosHint
  ///
  /// In es, this message translates to:
  /// **'Hasta {max} fotos. La primera es la portada.'**
  String publishWhatPhotosHint(String max);

  /// publish.what.addPhotos
  ///
  /// In es, this message translates to:
  /// **'Agregar fotos'**
  String get publishWhatAddPhotos;

  /// publish.what.photoAlt
  ///
  /// In es, this message translates to:
  /// **'Foto {n}'**
  String publishWhatPhotoAlt(String n);

  /// publish.what.removePhoto
  ///
  /// In es, this message translates to:
  /// **'Quitar la foto {n}'**
  String publishWhatRemovePhoto(String n);

  /// publish.what.makeCover
  ///
  /// In es, this message translates to:
  /// **'Usar de portada'**
  String get publishWhatMakeCover;

  /// publish.what.titleCount
  ///
  /// In es, this message translates to:
  /// **'{count} / {max}'**
  String publishWhatTitleCount(String count, String max);

  /// publish.what.tagsHint
  ///
  /// In es, this message translates to:
  /// **'Elegí hasta {max}.'**
  String publishWhatTagsHint(String max);

  /// publish.what.categoryHint
  ///
  /// In es, this message translates to:
  /// **'Elegí la que más se acerque.'**
  String get publishWhatCategoryHint;

  /// publish.what.takePhoto
  ///
  /// In es, this message translates to:
  /// **'Sacar una foto'**
  String get publishWhatTakePhoto;

  /// publish.what.chooseFromLibrary
  ///
  /// In es, this message translates to:
  /// **'Elegir de tu galería'**
  String get publishWhatChooseFromLibrary;

  /// publish.how.title
  ///
  /// In es, this message translates to:
  /// **'¿Cómo lo intercambiás?'**
  String get publishHowTitle;

  /// publish.how.subtitle
  ///
  /// In es, this message translates to:
  /// **'Pesos, trueque, o las dos cosas.'**
  String get publishHowSubtitle;

  /// publish.how.modePesos
  ///
  /// In es, this message translates to:
  /// **'Pesos'**
  String get publishHowModePesos;

  /// publish.how.modePesosHint
  ///
  /// In es, this message translates to:
  /// **'Poné un precio'**
  String get publishHowModePesosHint;

  /// publish.how.modeTrueque
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get publishHowModeTrueque;

  /// publish.how.modeTruequeHint
  ///
  /// In es, this message translates to:
  /// **'Ofrecé un intercambio'**
  String get publishHowModeTruequeHint;

  /// publish.how.modeBoth
  ///
  /// In es, this message translates to:
  /// **'Las dos'**
  String get publishHowModeBoth;

  /// publish.how.modeBothHint
  ///
  /// In es, this message translates to:
  /// **'Precio y trueque'**
  String get publishHowModeBothHint;

  /// publish.how.price
  ///
  /// In es, this message translates to:
  /// **'Precio'**
  String get publishHowPrice;

  /// publish.how.priceHint
  ///
  /// In es, this message translates to:
  /// **'1.800'**
  String get publishHowPriceHint;

  /// publish.how.perUnit
  ///
  /// In es, this message translates to:
  /// **'por unidad'**
  String get publishHowPerUnit;

  /// publish.how.alsoTrueque
  ///
  /// In es, this message translates to:
  /// **'Acepto también trueque'**
  String get publishHowAlsoTrueque;

  /// publish.how.description
  ///
  /// In es, this message translates to:
  /// **'Descripción'**
  String get publishHowDescription;

  /// publish.how.descriptionHint
  ///
  /// In es, this message translates to:
  /// **'Horneado esta mañana. Corteza crocante, miga aireada.'**
  String get publishHowDescriptionHint;

  /// publish.how.descriptionCount
  ///
  /// In es, this message translates to:
  /// **'{count} / {max}'**
  String publishHowDescriptionCount(String count, String max);

  /// publish.where.title
  ///
  /// In es, this message translates to:
  /// **'¿Dónde y cuándo?'**
  String get publishWhereTitle;

  /// publish.where.subtitle
  ///
  /// In es, this message translates to:
  /// **'Mostramos la zona, nunca tu dirección exacta.'**
  String get publishWhereSubtitle;

  /// publish.where.zone
  ///
  /// In es, this message translates to:
  /// **'Zona'**
  String get publishWhereZone;

  /// publish.where.zoneValue
  ///
  /// In es, this message translates to:
  /// **'Centro · radio 300 m'**
  String get publishWhereZoneValue;

  /// publish.where.availability
  ///
  /// In es, this message translates to:
  /// **'Disponibilidad'**
  String get publishWhereAvailability;

  /// publish.where.now
  ///
  /// In es, this message translates to:
  /// **'Ahora'**
  String get publishWhereNow;

  /// publish.where.today
  ///
  /// In es, this message translates to:
  /// **'Hoy'**
  String get publishWhereToday;

  /// publish.where.week
  ///
  /// In es, this message translates to:
  /// **'Esta semana'**
  String get publishWhereWeek;

  /// publish.where.pickup
  ///
  /// In es, this message translates to:
  /// **'Retiro'**
  String get publishWherePickup;

  String get publishWhereServiceDetails;

  String get publishWhereServiceDetailsHint;

  /// publish.where.pickupValue
  ///
  /// In es, this message translates to:
  /// **'Lun a sáb · 8 a 13 h'**
  String get publishWherePickupValue;

  /// publish.where.preview
  ///
  /// In es, this message translates to:
  /// **'Así se va a ver'**
  String get publishWherePreview;

  /// publish.where.city
  ///
  /// In es, this message translates to:
  /// **'Ciudad'**
  String get publishWhereCity;

  /// publish.where.pickupHint
  ///
  /// In es, this message translates to:
  /// **'Lun a sáb · 8 a 13 h'**
  String get publishWherePickupHint;

  /// publish.where.privacy
  ///
  /// In es, this message translates to:
  /// **'Tus vecinos ven la ciudad y tu nota de retiro, nunca tu dirección.'**
  String get publishWherePrivacy;

  /// publish.submitting
  ///
  /// In es, this message translates to:
  /// **'Publicando…'**
  String get publishSubmitting;

  /// publish.stepsLabel
  ///
  /// In es, this message translates to:
  /// **'Pasos para publicar'**
  String get publishStepsLabel;

  /// publish.crop.title
  ///
  /// In es, this message translates to:
  /// **'Encuadrá tu foto'**
  String get publishCropTitle;

  /// publish.crop.description
  ///
  /// In es, this message translates to:
  /// **'Arrastrala para moverla. Acercá y girá hasta que quede bien.'**
  String get publishCropDescription;

  /// publish.crop.area
  ///
  /// In es, this message translates to:
  /// **'Área para recortar la foto'**
  String get publishCropArea;

  /// publish.crop.zoom
  ///
  /// In es, this message translates to:
  /// **'Zoom'**
  String get publishCropZoom;

  /// publish.crop.rotate
  ///
  /// In es, this message translates to:
  /// **'Girar'**
  String get publishCropRotate;

  /// publish.crop.shape
  ///
  /// In es, this message translates to:
  /// **'Formato'**
  String get publishCropShape;

  /// publish.crop.shapeWide
  ///
  /// In es, this message translates to:
  /// **'Panorámico'**
  String get publishCropShapeWide;

  /// publish.crop.shapeStandard
  ///
  /// In es, this message translates to:
  /// **'4:3'**
  String get publishCropShapeStandard;

  /// publish.crop.shapeSquare
  ///
  /// In es, this message translates to:
  /// **'Cuadrado'**
  String get publishCropShapeSquare;

  /// publish.crop.skip
  ///
  /// In es, this message translates to:
  /// **'Omitir foto'**
  String get publishCropSkip;

  /// publish.crop.apply
  ///
  /// In es, this message translates to:
  /// **'Usar foto'**
  String get publishCropApply;

  /// publish.crop.working
  ///
  /// In es, this message translates to:
  /// **'Preparando…'**
  String get publishCropWorking;

  /// publish.crop.unreadable
  ///
  /// In es, this message translates to:
  /// **'No se pudo abrir ese archivo como foto.'**
  String get publishCropUnreadable;

  /// publish.preview.untitled
  ///
  /// In es, this message translates to:
  /// **'Acá aparece tu título'**
  String get publishPreviewUntitled;

  /// publish.preview.noDescription
  ///
  /// In es, this message translates to:
  /// **'Acá aparece tu descripción.'**
  String get publishPreviewNoDescription;

  /// publish.preview.barterOnly
  ///
  /// In es, this message translates to:
  /// **'Trueque'**
  String get publishPreviewBarterOnly;

  /// publish.preview.noCategory
  ///
  /// In es, this message translates to:
  /// **'Todavía sin categoría'**
  String get publishPreviewNoCategory;

  /// publish.done.title
  ///
  /// In es, this message translates to:
  /// **'Tu publicación ya está en línea'**
  String get publishDoneTitle;

  /// publish.done.body
  ///
  /// In es, this message translates to:
  /// **'Tus vecinos ya pueden encontrarla.'**
  String get publishDoneBody;

  /// publish.done.another
  ///
  /// In es, this message translates to:
  /// **'Publicar otra'**
  String get publishDoneAnother;

  /// publish.done.home
  ///
  /// In es, this message translates to:
  /// **'Volver al inicio'**
  String get publishDoneHome;

  /// publish.done.snackbar
  ///
  /// In es, this message translates to:
  /// **'Tu publicación ya está en línea.'**
  String get publishDoneSnackbar;

  /// publish.error.generic
  ///
  /// In es, this message translates to:
  /// **'No se pudo publicar. Revisá tu conexión y probá de nuevo.'**
  String get publishErrorGeneric;

  /// publish.error.title_required
  ///
  /// In es, this message translates to:
  /// **'Agregá un título.'**
  String get publishErrorTitleRequired;

  /// publish.error.title_too_long
  ///
  /// In es, this message translates to:
  /// **'El título es demasiado largo.'**
  String get publishErrorTitleTooLong;

  /// publish.error.invalid_category
  ///
  /// In es, this message translates to:
  /// **'Elegí una categoría.'**
  String get publishErrorInvalidCategory;

  String get publishErrorInvalidListingKind;

  /// publish.error.invalid_tag
  ///
  /// In es, this message translates to:
  /// **'Una de las etiquetas no es válida.'**
  String get publishErrorInvalidTag;

  /// publish.error.too_many_tags
  ///
  /// In es, this message translates to:
  /// **'Demasiadas etiquetas.'**
  String get publishErrorTooManyTags;

  /// publish.error.invalid_mode
  ///
  /// In es, this message translates to:
  /// **'Elegí cómo lo intercambiás.'**
  String get publishErrorInvalidMode;

  /// publish.error.price_required
  ///
  /// In es, this message translates to:
  /// **'Poné un precio, o elegí solo trueque.'**
  String get publishErrorPriceRequired;

  /// publish.error.invalid_price
  ///
  /// In es, this message translates to:
  /// **'Ese precio no es válido.'**
  String get publishErrorInvalidPrice;

  /// publish.error.invalid_availability
  ///
  /// In es, this message translates to:
  /// **'Elegí cuándo está disponible.'**
  String get publishErrorInvalidAvailability;

  /// publish.error.description_too_long
  ///
  /// In es, this message translates to:
  /// **'La descripción es demasiado larga.'**
  String get publishErrorDescriptionTooLong;

  /// publish.error.pickup_too_long
  ///
  /// In es, this message translates to:
  /// **'La nota de retiro es demasiado larga.'**
  String get publishErrorPickupTooLong;

  /// publish.error.unknown_city
  ///
  /// In es, this message translates to:
  /// **'Este servidor no cubre esa ciudad.'**
  String get publishErrorUnknownCity;

  /// publish.error.invalid_location
  ///
  /// In es, this message translates to:
  /// **'La ubicación no es válida.'**
  String get publishErrorInvalidLocation;

  /// publish.error.too_many_images
  ///
  /// In es, this message translates to:
  /// **'Demasiadas fotos.'**
  String get publishErrorTooManyImages;

  /// publish.error.unsupported_type
  ///
  /// In es, this message translates to:
  /// **'Las fotos deben ser JPEG, PNG o WebP.'**
  String get publishErrorUnsupportedType;

  /// publish.error.image_too_large
  ///
  /// In es, this message translates to:
  /// **'Una foto es demasiado grande.'**
  String get publishErrorImageTooLarge;

  /// publish.error.empty_file
  ///
  /// In es, this message translates to:
  /// **'Una foto estaba vacía.'**
  String get publishErrorEmptyFile;

  /// publish.error.unauthorized
  ///
  /// In es, this message translates to:
  /// **'Para publicar hace falta una cuenta, y todavía no se puede iniciar sesión desde la app.'**
  String get publishErrorUnauthorized;

  /// onboarding.continue
  ///
  /// In es, this message translates to:
  /// **'Continuar'**
  String get onboardingContinue;

  /// onboarding.skip
  ///
  /// In es, this message translates to:
  /// **'Omitir'**
  String get onboardingSkip;

  /// onboarding.back
  ///
  /// In es, this message translates to:
  /// **'Atrás'**
  String get onboardingBack;

  /// onboarding.welcome.title
  ///
  /// In es, this message translates to:
  /// **'Tu barrio, a mano'**
  String get onboardingWelcomeTitle;

  /// onboarding.welcome.body
  ///
  /// In es, this message translates to:
  /// **'Comprá, vendé y trocá con vecinos a la vuelta de tu casa. Sin envíos, sin intermediarios.'**
  String get onboardingWelcomeBody;

  /// onboarding.welcome.browse
  ///
  /// In es, this message translates to:
  /// **'Ver primero el barrio'**
  String get onboardingWelcomeBrowse;

  /// onboarding.invite.title
  ///
  /// In es, this message translates to:
  /// **'¿Tenés un código de invitación?'**
  String get onboardingInviteTitle;

  /// onboarding.invite.body
  ///
  /// In es, this message translates to:
  /// **'Un código te suma directo al barrio de quien te invitó. Es opcional — sin él entrás igual, por ubicación.'**
  String get onboardingInviteBody;

  /// onboarding.invite.label
  ///
  /// In es, this message translates to:
  /// **'Código'**
  String get onboardingInviteLabel;

  /// onboarding.email.title
  ///
  /// In es, this message translates to:
  /// **'Ingresá tu email'**
  String get onboardingEmailTitle;

  /// onboarding.email.body
  ///
  /// In es, this message translates to:
  /// **'Te mandamos un código de 6 dígitos. Sin contraseñas.'**
  String get onboardingEmailBody;

  /// onboarding.email.label
  ///
  /// In es, this message translates to:
  /// **'Email'**
  String get onboardingEmailLabel;

  /// onboarding.email.hint
  ///
  /// In es, this message translates to:
  /// **'roberto@ejemplo.com'**
  String get onboardingEmailHint;

  /// onboarding.email.sent
  ///
  /// In es, this message translates to:
  /// **'Código enviado a {email}'**
  String onboardingEmailSent(String email);

  /// onboarding.email.resendIn
  ///
  /// In es, this message translates to:
  /// **'Reenviar en {seconds}'**
  String onboardingEmailResendIn(String seconds);

  /// onboarding.email.resend
  ///
  /// In es, this message translates to:
  /// **'Reenviar código'**
  String get onboardingEmailResend;

  /// onboarding.name.title
  ///
  /// In es, this message translates to:
  /// **'¿Cómo te llamamos?'**
  String get onboardingNameTitle;

  /// onboarding.name.body
  ///
  /// In es, this message translates to:
  /// **'Tu nombre y tu cara ayudan a que los vecinos te respondan.'**
  String get onboardingNameBody;

  /// onboarding.name.first
  ///
  /// In es, this message translates to:
  /// **'Nombre'**
  String get onboardingNameFirst;

  /// onboarding.name.last
  ///
  /// In es, this message translates to:
  /// **'Apellido (opcional)'**
  String get onboardingNameLast;

  /// onboarding.name.rules
  ///
  /// In es, this message translates to:
  /// **'Acepto las normas de convivencia del barrio'**
  String get onboardingNameRules;

  /// onboarding.location.title
  ///
  /// In es, this message translates to:
  /// **'Activá tu ubicación'**
  String get onboardingLocationTitle;

  /// onboarding.location.body
  ///
  /// In es, this message translates to:
  /// **'Para mostrarte lo que se ofrece a la vuelta. Nunca compartimos tu dirección exacta — solo tu zona.'**
  String get onboardingLocationBody;

  /// onboarding.location.change
  ///
  /// In es, this message translates to:
  /// **'Cambiar'**
  String get onboardingLocationChange;

  /// onboarding.location.enable
  ///
  /// In es, this message translates to:
  /// **'Activar ubicación'**
  String get onboardingLocationEnable;

  /// onboarding.interests.title
  ///
  /// In es, this message translates to:
  /// **'¿Qué te interesa?'**
  String get onboardingInterestsTitle;

  /// onboarding.interests.body
  ///
  /// In es, this message translates to:
  /// **'Elegí al menos tres. Podés cambiarlas cuando quieras.'**
  String get onboardingInterestsBody;

  /// onboarding.interests.chosen
  ///
  /// In es, this message translates to:
  /// **'{count} elegidas'**
  String onboardingInterestsChosen(String count);

  /// onboarding.done.title
  ///
  /// In es, this message translates to:
  /// **'Listo, {name}'**
  String onboardingDoneTitle(String name);

  /// onboarding.done.body
  ///
  /// In es, this message translates to:
  /// **'Ya estás en tu barrio.'**
  String get onboardingDoneBody;

  /// onboarding.done.tipMapTitle
  ///
  /// In es, this message translates to:
  /// **'Deslizá el mapa'**
  String get onboardingDoneTipMapTitle;

  /// onboarding.done.tipMapBody
  ///
  /// In es, this message translates to:
  /// **'Se achica solo cuando bajás al feed'**
  String get onboardingDoneTipMapBody;

  /// onboarding.done.tipTruequeTitle
  ///
  /// In es, this message translates to:
  /// **'Probá el trueque'**
  String get onboardingDoneTipTruequeTitle;

  /// onboarding.done.tipTruequeBody
  ///
  /// In es, this message translates to:
  /// **'Ofrecé algo a cambio, sin pesos'**
  String get onboardingDoneTipTruequeBody;

  /// onboarding.done.start
  ///
  /// In es, this message translates to:
  /// **'Empezar'**
  String get onboardingDoneStart;

  /// onboarding.blocked
  ///
  /// In es, this message translates to:
  /// **'Todavía no podemos crear la cuenta: falta autenticación por token y envío de emails en el servidor.'**
  String get onboardingBlocked;

  /// vendor.sidebarLabel
  ///
  /// In es, this message translates to:
  /// **'Datos del vendedor'**
  String get vendorSidebarLabel;

  /// vendor.verified
  ///
  /// In es, this message translates to:
  /// **'Verificado'**
  String get vendorVerified;

  /// vendor.memberSince
  ///
  /// In es, this message translates to:
  /// **'Miembro desde {year}'**
  String vendorMemberSince(String year);

  /// vendor.profile.exchanges
  ///
  /// In es, this message translates to:
  /// **'Acepta'**
  String get vendorProfileExchanges;

  /// vendor.products.heading
  ///
  /// In es, this message translates to:
  /// **'Lo que ofrece'**
  String get vendorProductsHeading;

  /// vendor.products.count
  ///
  /// In es, this message translates to:
  /// **'{count} publicados'**
  String vendorProductsCount(String count);

  /// vendor.products.countOne
  ///
  /// In es, this message translates to:
  /// **'1 publicado'**
  String get vendorProductsCountOne;

  /// vendor.products.emptyTitle
  ///
  /// In es, this message translates to:
  /// **'Todavía no publicó nada'**
  String get vendorProductsEmptyTitle;

  /// vendor.products.emptyDescription
  ///
  /// In es, this message translates to:
  /// **'Este vendedor aún no tiene publicaciones. Volvé a pasar pronto.'**
  String get vendorProductsEmptyDescription;

  /// vendor.reputation.title
  ///
  /// In es, this message translates to:
  /// **'Reputación'**
  String get vendorReputationTitle;

  /// vendor.reputation.ratingLabel
  ///
  /// In es, this message translates to:
  /// **'Calificación {rating} de {max}'**
  String vendorReputationRatingLabel(String rating, String max);

  /// vendor.reputation.reviews
  ///
  /// In es, this message translates to:
  /// **'{count} reseñas'**
  String vendorReputationReviews(String count);

  /// vendor.reputation.reviewsOne
  ///
  /// In es, this message translates to:
  /// **'1 reseña'**
  String get vendorReputationReviewsOne;

  /// vendor.reputation.noReviews
  ///
  /// In es, this message translates to:
  /// **'Sin reseñas todavía'**
  String get vendorReputationNoReviews;

  /// vendor.reputation.starsRow
  ///
  /// In es, this message translates to:
  /// **'{stars} estrellas'**
  String vendorReputationStarsRow(String stars);

  /// vendor.reputation.starsRowOne
  ///
  /// In es, this message translates to:
  /// **'1 estrella'**
  String get vendorReputationStarsRowOne;

  /// vendor.reputation.exchanges
  ///
  /// In es, this message translates to:
  /// **'Intercambios concretados'**
  String get vendorReputationExchanges;

  /// vendor.reputation.response
  ///
  /// In es, this message translates to:
  /// **'Responde en'**
  String get vendorReputationResponse;

  /// vendor.reputation.responseValue
  ///
  /// In es, this message translates to:
  /// **'~{minutes} min'**
  String vendorReputationResponseValue(String minutes);

  /// vendor.contact.title
  ///
  /// In es, this message translates to:
  /// **'Contacto'**
  String get vendorContactTitle;

  /// vendor.contact.message
  ///
  /// In es, this message translates to:
  /// **'Enviar mensaje'**
  String get vendorContactMessage;

  /// vendor.contact.phone
  ///
  /// In es, this message translates to:
  /// **'Teléfono'**
  String get vendorContactPhone;

  /// vendor.contact.email
  ///
  /// In es, this message translates to:
  /// **'Correo'**
  String get vendorContactEmail;

  /// vendor.contact.address
  ///
  /// In es, this message translates to:
  /// **'Dirección'**
  String get vendorContactAddress;

  /// vendor.contact.hours
  ///
  /// In es, this message translates to:
  /// **'Horario'**
  String get vendorContactHours;

  /// vendor.lucia-bakery.name
  ///
  /// In es, this message translates to:
  /// **'Panadería Lucía'**
  String get vendorLuciaBakeryName;

  /// vendor.lucia-bakery.bio
  ///
  /// In es, this message translates to:
  /// **'Panadería familiar en una cocina de esquina. Panes de fermentación lenta y facturas de manteca, recién horneados cada mañana.'**
  String get vendorLuciaBakeryBio;

  /// vendor.lucia-bakery.neighborhood
  ///
  /// In es, this message translates to:
  /// **'Palermo, Buenos Aires'**
  String get vendorLuciaBakeryNeighborhood;

  /// vendor.lucia-bakery.hours
  ///
  /// In es, this message translates to:
  /// **'Lun a sáb, 7 a 13 h'**
  String get vendorLuciaBakeryHours;

  /// vendor.el-rulo.name
  ///
  /// In es, this message translates to:
  /// **'Taller El Rulo'**
  String get vendorElRuloName;

  /// vendor.el-rulo.bio
  ///
  /// In es, this message translates to:
  /// **'Taller de bicicletas de barrio. Arreglamos frenos, cambios y pinchaduras, y aceptamos trueque por el trabajo.'**
  String get vendorElRuloBio;

  /// vendor.el-rulo.neighborhood
  ///
  /// In es, this message translates to:
  /// **'Almagro, Buenos Aires'**
  String get vendorElRuloNeighborhood;

  /// vendor.el-rulo.hours
  ///
  /// In es, this message translates to:
  /// **'Mar a sáb, 9 a 18 h'**
  String get vendorElRuloHours;

  /// vendor.la-vale.name
  ///
  /// In es, this message translates to:
  /// **'Huerta La Vale'**
  String get vendorLaValeName;

  /// vendor.la-vale.bio
  ///
  /// In es, this message translates to:
  /// **'Quinta chica con verduras de estación sin agroquímicos. Cosechadas al amanecer, entregadas antes del mediodía.'**
  String get vendorLaValeBio;

  /// vendor.la-vale.neighborhood
  ///
  /// In es, this message translates to:
  /// **'Almagro, Buenos Aires'**
  String get vendorLaValeNeighborhood;

  /// vendor.la-vale.hours
  ///
  /// In es, this message translates to:
  /// **'Jue y sáb, 8 a 12 h'**
  String get vendorLaValeHours;

  /// vendor.sonia-tacos.name
  ///
  /// In es, this message translates to:
  /// **'Carrito de Sonia'**
  String get vendorSoniaTacosName;

  /// vendor.sonia-tacos.bio
  ///
  /// In es, this message translates to:
  /// **'Carrito de tacos al atardecer junto al parque. Tortillas prensadas, rellenos de cocción lenta y una salsa por la que se cruza la ciudad.'**
  String get vendorSoniaTacosBio;

  /// vendor.sonia-tacos.neighborhood
  ///
  /// In es, this message translates to:
  /// **'Echo Park, Los Ángeles'**
  String get vendorSoniaTacosNeighborhood;

  /// vendor.sonia-tacos.hours
  ///
  /// In es, this message translates to:
  /// **'Todos los días, 17 a 22 h'**
  String get vendorSoniaTacosHours;

  /// vendor.arts-district.name
  ///
  /// In es, this message translates to:
  /// **'Arts District Records'**
  String get vendorArtsDistrictName;

  /// vendor.arts-district.bio
  ///
  /// In es, this message translates to:
  /// **'Disquería independiente y feria de intercambio. Soul, cumbia y punk de Los Ángeles: traé una caja, llevate otra.'**
  String get vendorArtsDistrictBio;

  /// vendor.arts-district.neighborhood
  ///
  /// In es, this message translates to:
  /// **'Arts District, Los Ángeles'**
  String get vendorArtsDistrictNeighborhood;

  /// vendor.arts-district.hours
  ///
  /// In es, this message translates to:
  /// **'Mié a dom, 11 a 19 h'**
  String get vendorArtsDistrictHours;

  /// vendor.koreatown-plants.name
  ///
  /// In es, this message translates to:
  /// **'Rincón Verde de Koreatown'**
  String get vendorKoreatownPlantsName;

  /// vendor.koreatown-plants.bio
  ///
  /// In es, this message translates to:
  /// **'Un vivero de balcón en Koreatown. Esquejes, hierbas y suculentas propagadas en casa, a precio de vecino.'**
  String get vendorKoreatownPlantsBio;

  /// vendor.koreatown-plants.neighborhood
  ///
  /// In es, this message translates to:
  /// **'Koreatown, Los Ángeles'**
  String get vendorKoreatownPlantsNeighborhood;

  /// vendor.koreatown-plants.hours
  ///
  /// In es, this message translates to:
  /// **'Fines de semana, 10 a 16 h'**
  String get vendorKoreatownPlantsHours;
}

class _LDelegate extends LocalizationsDelegate<L> {
  const _LDelegate();

  @override
  Future<L> load(Locale locale) {
    return SynchronousFuture<L>(lookupL(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'es'].contains(locale.languageCode);

  @override
  bool shouldReload(_LDelegate old) => false;
}

L lookupL(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return LEn();
    case 'es':
      return LEs();
  }

  throw FlutterError(
    'L.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
