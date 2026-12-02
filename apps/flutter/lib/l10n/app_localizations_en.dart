// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class LEn extends L {
  LEn([String locale = 'en']) : super(locale);

  @override
  String get navBrand => 'Limen';

  @override
  String get navMessages => 'Messages';

  @override
  String get navFavorites => 'Favorites';

  @override
  String get navWall => 'Wall';

  @override
  String get navNotifications => 'Notifications';

  @override
  String get navHelp => 'Help';

  @override
  String get navHome => 'Home';

  @override
  String get navSearch => 'Search your area…';

  @override
  String get navExplore => 'Explore';

  @override
  String get navPublish => 'Publish';

  @override
  String get navTheme => 'Theme';

  @override
  String get navThemeSystem => 'System';

  @override
  String get navThemeLight => 'Light';

  @override
  String get navThemeDark => 'Dark';

  @override
  String get navLanguage => 'Language';

  @override
  String get navAccount => 'Account';

  @override
  String get navCart => 'Cart';

  @override
  String get navCollapseHeader => 'Hide search';

  @override
  String get navExpandHeader => 'Show search';

  @override
  String get navOpenMenu => 'Open menu';

  @override
  String get navCloseMenu => 'Close menu';

  @override
  String get navDrawerTitle => 'Account menu';

  @override
  String get navDrawerDescription =>
      'Quick access to categories, publishing, and account settings.';

  @override
  String navDrawerGreeting(String name) {
    return 'Hi, $name';
  }

  @override
  String get navDrawerSubtitle => 'Exploring the neighborhood';

  @override
  String get navDrawerOthers => 'Others';

  @override
  String get navDrawerSettings => 'Settings';

  @override
  String get navDrawerLogout => 'Log out';

  @override
  String get homeFeedHeading => 'What\'s around';

  @override
  String get homeFeedSubheading => 'What\'s on offer around the corner';

  @override
  String get homeCategoriesHeading => 'Categories';

  @override
  String get homePublishCta => 'Post something nearby';

  @override
  String get homeFilter => 'Filter';

  @override
  String get homeDistanceLabel => 'Distance';

  @override
  String get homeDistanceD1 => '1 km';

  @override
  String get homeDistanceD5 => '5 km';

  @override
  String get homeDistanceD10 => '10 km';

  @override
  String get homeDistanceAny => 'Any';

  @override
  String get homeViewMap => 'Map';

  @override
  String get homeViewList => 'List';

  @override
  String homeResultsSummary(String name) {
    return '$name listings nearby';
  }

  @override
  String get homePublishPrompt => 'Got something to offer?';

  @override
  String get homeLayoutStaleFallback =>
      'Couldn\'t reach the server. You\'re seeing the last saved layout for this page.';

  @override
  String get homeLayoutSeedFallback =>
      'Couldn\'t reach the server and no saved layout exists. You\'re seeing the default layout.';

  @override
  String get homeBlocksMapLabel => 'Map';

  @override
  String get homeBlocksMapDescription =>
      'Area map with the floating search bar.';

  @override
  String get homeBlocksCategoriesLabel => 'Categories';

  @override
  String get homeBlocksCategoriesDescription =>
      'Category grid, directory, and publish call to action.';

  @override
  String get homeBlocksCategoriesShowDirectory => 'Show directory';

  @override
  String get homeBlocksFeedLabel => 'Listings';

  @override
  String get homeBlocksFeedDescription =>
      'Grid of nearby listings with the distance filter.';

  @override
  String get homeBlocksFeedCardSize => 'Card size';

  @override
  String get homeBlocksFeedColumns => 'Columns';

  @override
  String get categoryLabel => 'Category';

  @override
  String get categoryAll => 'All';

  @override
  String get categoryFood => 'Food';

  @override
  String get categoryServices => 'Services';

  @override
  String get categoryGoods => 'Goods';

  @override
  String get categoryHome => 'Home & garden';

  @override
  String get categoryTrueque => 'Barter';

  @override
  String get categoryPets => 'Pets';

  @override
  String get categoryJobs => 'Jobs';

  @override
  String get categoryGarden => 'Garden';

  @override
  String get categoryClothing => 'Clothing';

  @override
  String get categoryTech => 'Tech';

  @override
  String get categorySeeAll => 'See all';

  @override
  String get cityLabel => 'City';

  @override
  String get footerPoweredBy => 'Powered by';

  @override
  String get footerSocialLabel => 'Social links';

  @override
  String get footerSocialLinkedin => 'Linkedin';

  @override
  String get footerSocialTwitter => 'Twitter';

  @override
  String get footerSocialFacebook => 'Facebook';

  @override
  String get exchangePesos => 'Pesos';

  @override
  String get exchangeTrueque => 'Barter';

  @override
  String get exchangeNeutral => 'Other';

  @override
  String listingPostedBy(String name) {
    return 'by $name';
  }

  @override
  String get listingSave => 'Save';

  @override
  String get listingContact => 'Contact';

  @override
  String get listingView => 'View listing';

  @override
  String get listingBreadTitle => 'Sourdough bread';

  @override
  String get listingBreadBody =>
      'Baked this morning. Crackling crust, open crumb. Reserve yours before noon.';

  @override
  String get listingBreadPrice => '\$1,800';

  @override
  String get listingBreadMeta => '300 m away';

  @override
  String get listingRepairTitle => 'Bicycle repairs';

  @override
  String get listingRepairBody =>
      'Brake and gear tune-ups in exchange for mate, veg, or a hand in the garden.';

  @override
  String get listingRepairPrice => 'Barter';

  @override
  String get listingRepairMeta => '1.2 km away';

  @override
  String get listingVegTitle => 'Garden vegetables';

  @override
  String get listingVegBody =>
      'Weekly seasonal box, picked at dawn. No agrochemicals.';

  @override
  String get listingVegPrice => '\$900';

  @override
  String get listingVegMeta => '650 m away';

  @override
  String get listingTacosTitle => 'Street tacos';

  @override
  String get listingTacosBody =>
      'Al pastor and carnitas, pressed tortillas made to order. Evenings by the park.';

  @override
  String get listingTacosPrice => 'US\$ 8';

  @override
  String get listingTacosMeta => '0.4 mi away';

  @override
  String get listingVinylTitle => 'Vinyl record swap';

  @override
  String get listingVinylBody =>
      'Trade your doubles — soul, cumbia, and LA punk. Bring a crate, leave with a crate.';

  @override
  String get listingVinylPrice => 'Barter';

  @override
  String get listingVinylMeta => '1.1 mi away';

  @override
  String get listingPlantsTitle => 'Potted plants & cuttings';

  @override
  String get listingPlantsBody =>
      'Monstera cuttings, herbs, and succulents grown on a sunny balcony.';

  @override
  String get listingPlantsPrice => 'US\$ 5–15';

  @override
  String get listingPlantsMeta => '0.7 mi away';

  @override
  String get listingMedialunasTitle => 'Butter medialunas';

  @override
  String get listingMedialunasBody =>
      'Argentine croissants, glazed while still warm. Sold by the dozen, baked daily from 6 a.m.';

  @override
  String get listingMedialunasPrice => '\$2,400';

  @override
  String get listingMedialunasMeta => '310 m away';

  @override
  String get listingFocacciaTitle => 'Rosemary focaccia';

  @override
  String get listingFocacciaBody =>
      'Thick, olive-oil-rich slab with sea salt. Cut to order, whole trays on request.';

  @override
  String get listingFocacciaPrice => '\$2,100';

  @override
  String get listingFocacciaMeta => '320 m away';

  @override
  String get listingStarterTitle => 'Sourdough starter';

  @override
  String get listingStarterBody =>
      'A jar of five-year-old starter with feeding notes. Swap it for flour, eggs, or a recipe.';

  @override
  String get listingStarterPrice => 'Barter';

  @override
  String get listingStarterMeta => '290 m away';

  @override
  String get listingCleaningTitle => 'Record cleaning & repair';

  @override
  String get listingCleaningBody =>
      'Ultrasonic cleaning and sleeve repair. Pay in crates, cash, or a record I haven\'t heard.';

  @override
  String get listingCleaningPrice => 'Barter';

  @override
  String get listingCleaningMeta => '1.1 mi away';

  @override
  String get listingTurntableTitle => 'Turntable tune-ups';

  @override
  String get listingTurntableBody =>
      'Cartridge alignment, belt swaps, and speed calibration. Most jobs done in a day.';

  @override
  String get listingTurntablePrice => 'US\$ 25';

  @override
  String get listingTurntableMeta => '1.2 mi away';

  @override
  String sampleGreeting(String name) {
    return 'Hi, $name!';
  }

  @override
  String sampleItemsFound(String name) {
    return 'We found $name near you';
  }

  @override
  String get sampleEmpty => 'Nothing here just yet';

  @override
  String get serverConnectTitle => 'Choose your server';

  @override
  String get serverConnectIntro =>
      'Limen is a network of independent neighbourhood marketplaces. Each one runs its own server. Enter the address of the one you want to use.';

  @override
  String get serverConnectLabel => 'Server address';

  @override
  String get serverConnectPlaceholder => 'market.example.org';

  @override
  String get serverConnectAction => 'Connect';

  @override
  String get serverConnectConnecting => 'Connecting…';

  @override
  String get serverConnectEnter => 'Enter';

  @override
  String get serverConnectRetry => 'Try again';

  @override
  String get serverConnectBack => 'Try a different address';

  @override
  String get serverErrorInvalidUrl =>
      'That doesn\'t look like a valid address.';

  @override
  String get serverErrorInsecureUrl =>
      'http:// is only allowed on private networks. A public server needs https://.';

  @override
  String get serverErrorUnreachable =>
      'Couldn\'t reach that server. Check the address and your connection.';

  @override
  String get serverErrorNotALimenServer =>
      'Something answered, but it isn\'t a Limen server.';

  @override
  String get serverErrorIncompatibleVersion =>
      'That server needs a newer version of the app.';

  @override
  String get serverLockedUnreachable => 'Couldn\'t reach this app\'s server.';

  @override
  String get serverSettingsTitle => 'Server';

  @override
  String get serverSettingsConnectedTo => 'Connected to';

  @override
  String get serverSettingsTileHost => 'Maps served by';

  @override
  String get serverSettingsChange => 'Change server';

  @override
  String get serverSettingsDisconnect => 'Disconnect';

  @override
  String get serverSettingsDisconnectHint =>
      'Clears what this app stored from this server.';

  @override
  String get publishTitle => 'New listing';

  @override
  String publishStep(String current, String total) {
    return 'Step $current of $total';
  }

  @override
  String get publishBack => 'Back';

  @override
  String get publishNext => 'Next';

  @override
  String get publishSubmit => 'Publish';

  @override
  String get publishClose => 'Close';

  @override
  String get publishWhatTitle => 'What are you posting?';

  @override
  String get publishWhatGoods => 'Product';

  @override
  String get publishWhatServices => 'Service';

  @override
  String get publishWhatSubtitle =>
      'A clear photo and a short title are enough.';

  @override
  String get publishWhatPhotos => 'Photos';

  @override
  String get publishWhatCover => 'Cover';

  @override
  String get publishWhatAdd => 'Add';

  @override
  String get publishWhatTitleLabel => 'Title';

  @override
  String get publishWhatTitleHint => 'Sourdough bread';

  @override
  String get publishWhatCategory => 'Category';

  @override
  String get publishWhatTags => 'Tags';

  @override
  String publishWhatPhotosHint(String max) {
    return 'Up to $max photos. The first one is the cover.';
  }

  @override
  String get publishWhatAddPhotos => 'Add photos';

  @override
  String publishWhatPhotoAlt(String n) {
    return 'Photo $n';
  }

  @override
  String publishWhatRemovePhoto(String n) {
    return 'Remove photo $n';
  }

  @override
  String get publishWhatMakeCover => 'Make cover';

  @override
  String publishWhatTitleCount(String count, String max) {
    return '$count / $max';
  }

  @override
  String publishWhatTagsHint(String max) {
    return 'Pick up to $max.';
  }

  @override
  String get publishWhatCategoryHint => 'Choose the closest fit.';

  @override
  String get publishWhatTakePhoto => 'Take a photo';

  @override
  String get publishWhatChooseFromLibrary => 'Choose from your library';

  @override
  String get publishHowTitle => 'How are you trading it?';

  @override
  String get publishHowSubtitle => 'Cash, barter, or both.';

  @override
  String get publishHowModePesos => 'Cash';

  @override
  String get publishHowModePesosHint => 'Set a price';

  @override
  String get publishHowModeTrueque => 'Barter';

  @override
  String get publishHowModeTruequeHint => 'Offer a swap';

  @override
  String get publishHowModeBoth => 'Both';

  @override
  String get publishHowModeBothHint => 'Price and barter';

  @override
  String get publishHowPrice => 'Price';

  @override
  String get publishHowPriceHint => '1,800';

  @override
  String get publishHowPerUnit => 'per unit';

  @override
  String get publishHowAlsoTrueque => 'I also accept barter';

  @override
  String get publishHowDescription => 'Description';

  @override
  String get publishHowDescriptionHint =>
      'Baked this morning. Crisp crust, airy crumb.';

  @override
  String publishHowDescriptionCount(String count, String max) {
    return '$count / $max';
  }

  @override
  String get publishWhereTitle => 'Where and when?';

  @override
  String get publishWhereSubtitle =>
      'We show the area, never your exact address.';

  @override
  String get publishWhereZone => 'Area';

  @override
  String get publishWhereZoneValue => 'Centre · 300 m radius';

  @override
  String get publishWhereAvailability => 'Availability';

  @override
  String get publishWhereNow => 'Now';

  @override
  String get publishWhereToday => 'Today';

  @override
  String get publishWhereWeek => 'This week';

  @override
  String get publishWherePickup => 'Pickup';

  @override
  String get publishWhereServiceDetails =>
      'Service arrangement and availability';

  @override
  String get publishWhereServiceDetailsHint =>
      'Availability, arrangements or qualifications';

  @override
  String get publishWherePickupValue => 'Mon to Sat · 8am to 1pm';

  @override
  String get publishWherePreview => 'How it will look';

  @override
  String get publishWhereCity => 'City';

  @override
  String get publishWherePickupHint => 'Mon to Sat · 8am to 1pm';

  @override
  String get publishWherePrivacy =>
      'Neighbours see the city and your pickup note, never your address.';

  @override
  String get publishSubmitting => 'Publishing…';

  @override
  String get publishStepsLabel => 'Publishing steps';

  @override
  String get publishCropTitle => 'Frame your photo';

  @override
  String get publishCropDescription =>
      'Drag to move it. Zoom and rotate until it looks right.';

  @override
  String get publishCropArea => 'Photo cropping area';

  @override
  String get publishCropZoom => 'Zoom';

  @override
  String get publishCropRotate => 'Rotate';

  @override
  String get publishCropShape => 'Shape';

  @override
  String get publishCropShapeWide => 'Wide';

  @override
  String get publishCropShapeStandard => '4:3';

  @override
  String get publishCropShapeSquare => 'Square';

  @override
  String get publishCropSkip => 'Skip photo';

  @override
  String get publishCropApply => 'Use photo';

  @override
  String get publishCropWorking => 'Preparing…';

  @override
  String get publishCropUnreadable =>
      'That file couldn\'t be opened as a photo.';

  @override
  String get publishPreviewUntitled => 'Your title appears here';

  @override
  String get publishPreviewNoDescription => 'Your description appears here.';

  @override
  String get publishPreviewBarterOnly => 'Barter';

  @override
  String get publishPreviewNoCategory => 'No category yet';

  @override
  String get publishDoneTitle => 'Your listing is live';

  @override
  String get publishDoneBody => 'Neighbours can find it now.';

  @override
  String get publishDoneAnother => 'Post another';

  @override
  String get publishDoneHome => 'Back to home';

  @override
  String get publishDoneSnackbar => 'Your listing is live.';

  @override
  String get publishErrorGeneric =>
      'Couldn\'t publish. Check your connection and try again.';

  @override
  String get publishErrorTitleRequired => 'Add a title.';

  @override
  String get publishErrorTitleTooLong => 'The title is too long.';

  @override
  String get publishErrorInvalidCategory => 'Choose a category.';

  @override
  String get publishErrorInvalidListingKind => 'Choose goods or services.';

  @override
  String get publishErrorInvalidTag => 'One of the tags isn\'t valid.';

  @override
  String get publishErrorTooManyTags => 'Too many tags.';

  @override
  String get publishErrorInvalidMode => 'Choose how you\'re trading it.';

  @override
  String get publishErrorPriceRequired => 'Set a price, or choose barter only.';

  @override
  String get publishErrorInvalidPrice => 'That price isn\'t valid.';

  @override
  String get publishErrorInvalidAvailability => 'Choose when it\'s available.';

  @override
  String get publishErrorDescriptionTooLong => 'The description is too long.';

  @override
  String get publishErrorPickupTooLong => 'The pickup note is too long.';

  @override
  String get publishErrorUnknownCity => 'This server doesn\'t cover that city.';

  @override
  String get publishErrorInvalidLocation => 'The location isn\'t valid.';

  @override
  String get publishErrorTooManyImages => 'Too many photos.';

  @override
  String get publishErrorUnsupportedType => 'Photos must be JPEG, PNG or WebP.';

  @override
  String get publishErrorImageTooLarge => 'A photo is too large.';

  @override
  String get publishErrorEmptyFile => 'A photo was empty.';

  @override
  String get publishErrorUnauthorized =>
      'Publishing needs an account, and signing in isn\'t available in the app yet.';

  @override
  String get onboardingContinue => 'Continue';

  @override
  String get onboardingSkip => 'Skip';

  @override
  String get onboardingBack => 'Back';

  @override
  String get onboardingWelcomeTitle => 'Your neighbourhood, close by';

  @override
  String get onboardingWelcomeBody =>
      'Buy, sell and barter with neighbours around the corner. No shipping, no middlemen.';

  @override
  String get onboardingWelcomeBrowse => 'Look around first';

  @override
  String get onboardingInviteTitle => 'Do you have an invite code?';

  @override
  String get onboardingInviteBody =>
      'A code puts you straight into the neighbourhood of whoever invited you. It\'s optional — without one you still get in, by location.';

  @override
  String get onboardingInviteLabel => 'Code';

  @override
  String get onboardingEmailTitle => 'Enter your email';

  @override
  String get onboardingEmailBody =>
      'We\'ll send you a 6-digit code. No passwords.';

  @override
  String get onboardingEmailLabel => 'Email';

  @override
  String get onboardingEmailHint => 'roberto@example.com';

  @override
  String onboardingEmailSent(String email) {
    return 'Code sent to $email';
  }

  @override
  String onboardingEmailResendIn(String seconds) {
    return 'Resend in $seconds';
  }

  @override
  String get onboardingEmailResend => 'Resend code';

  @override
  String get onboardingNameTitle => 'What should we call you?';

  @override
  String get onboardingNameBody =>
      'Your name and face help neighbours reply to you.';

  @override
  String get onboardingNameFirst => 'First name';

  @override
  String get onboardingNameLast => 'Last name (optional)';

  @override
  String get onboardingNameRules => 'I accept the neighbourhood house rules';

  @override
  String get onboardingLocationTitle => 'Turn on your location';

  @override
  String get onboardingLocationBody =>
      'So we can show you what\'s on offer nearby. We never share your exact address — only your area.';

  @override
  String get onboardingLocationChange => 'Change';

  @override
  String get onboardingLocationEnable => 'Enable location';

  @override
  String get onboardingInterestsTitle => 'What are you interested in?';

  @override
  String get onboardingInterestsBody =>
      'Pick at least three. You can change them whenever you like.';

  @override
  String onboardingInterestsChosen(String count) {
    return '$count chosen';
  }

  @override
  String onboardingDoneTitle(String name) {
    return 'All set, $name';
  }

  @override
  String get onboardingDoneBody => 'You\'re in your neighbourhood.';

  @override
  String get onboardingDoneTipMapTitle => 'Drag the map';

  @override
  String get onboardingDoneTipMapBody =>
      'It shrinks on its own as you scroll to the feed';

  @override
  String get onboardingDoneTipTruequeTitle => 'Try bartering';

  @override
  String get onboardingDoneTipTruequeBody =>
      'Offer something in exchange, no cash';

  @override
  String get onboardingDoneStart => 'Get started';

  @override
  String get onboardingBlocked =>
      'Can\'t create the account yet: the server needs token auth and email sending.';

  @override
  String get vendorSidebarLabel => 'Vendor details';

  @override
  String get vendorVerified => 'Verified';

  @override
  String vendorMemberSince(String year) {
    return 'Member since $year';
  }

  @override
  String get vendorProfileExchanges => 'Accepts';

  @override
  String get vendorProductsHeading => 'On offer';

  @override
  String vendorProductsCount(String count) {
    return '$count on offer';
  }

  @override
  String get vendorProductsCountOne => '1 on offer';

  @override
  String get vendorProductsEmptyTitle => 'Nothing on offer yet';

  @override
  String get vendorProductsEmptyDescription =>
      'This vendor hasn\'t published anything. Check back soon.';

  @override
  String get vendorReputationTitle => 'Reputation';

  @override
  String vendorReputationRatingLabel(String rating, String max) {
    return 'Rated $rating out of $max';
  }

  @override
  String vendorReputationReviews(String count) {
    return '$count reviews';
  }

  @override
  String get vendorReputationReviewsOne => '1 review';

  @override
  String get vendorReputationNoReviews => 'No reviews yet';

  @override
  String vendorReputationStarsRow(String stars) {
    return '$stars stars';
  }

  @override
  String get vendorReputationStarsRowOne => '1 star';

  @override
  String get vendorReputationExchanges => 'Exchanges completed';

  @override
  String get vendorReputationResponse => 'Typical reply';

  @override
  String vendorReputationResponseValue(String minutes) {
    return '~$minutes min';
  }

  @override
  String get vendorContactTitle => 'Contact';

  @override
  String get vendorContactMessage => 'Send message';

  @override
  String get vendorContactPhone => 'Phone';

  @override
  String get vendorContactEmail => 'Email';

  @override
  String get vendorContactAddress => 'Address';

  @override
  String get vendorContactHours => 'Hours';

  @override
  String get vendorLuciaBakeryName => 'Lucía\'s Bakery';

  @override
  String get vendorLuciaBakeryBio =>
      'Family bakery run out of a corner kitchen. Slow-fermented breads and butter pastries, baked fresh every morning.';

  @override
  String get vendorLuciaBakeryNeighborhood => 'Palermo, Buenos Aires';

  @override
  String get vendorLuciaBakeryHours => 'Mon–Sat, 7 am–1 pm';

  @override
  String get vendorElRuloName => 'El Rulo Workshop';

  @override
  String get vendorElRuloBio =>
      'Neighborhood bike workshop. We fix brakes, gears, and flat tires — and gladly take barter for the work.';

  @override
  String get vendorElRuloNeighborhood => 'Almagro, Buenos Aires';

  @override
  String get vendorElRuloHours => 'Tue–Sat, 9 am–6 pm';

  @override
  String get vendorLaValeName => 'La Vale Market Garden';

  @override
  String get vendorLaValeBio =>
      'Small market garden growing seasonal vegetables without agrochemicals. Picked at dawn, delivered by noon.';

  @override
  String get vendorLaValeNeighborhood => 'Almagro, Buenos Aires';

  @override
  String get vendorLaValeHours => 'Thu & Sat, 8 am–12 pm';

  @override
  String get vendorSoniaTacosName => 'Sonia\'s Taco Cart';

  @override
  String get vendorSoniaTacosBio =>
      'Evening taco cart by the park. Pressed tortillas, slow-cooked fillings, and a salsa people cross town for.';

  @override
  String get vendorSoniaTacosNeighborhood => 'Echo Park, Los Angeles';

  @override
  String get vendorSoniaTacosHours => 'Daily, 5–10 pm';

  @override
  String get vendorArtsDistrictName => 'Arts District Records';

  @override
  String get vendorArtsDistrictBio =>
      'Independent record shop and swap meet. Soul, cumbia, LA punk — bring a crate, leave with a crate.';

  @override
  String get vendorArtsDistrictNeighborhood => 'Arts District, Los Angeles';

  @override
  String get vendorArtsDistrictHours => 'Wed–Sun, 11 am–7 pm';

  @override
  String get vendorKoreatownPlantsName => 'Koreatown Plant Corner';

  @override
  String get vendorKoreatownPlantsBio =>
      'A balcony nursery in Koreatown. Cuttings, herbs, and succulents propagated at home and priced for neighbors.';

  @override
  String get vendorKoreatownPlantsNeighborhood => 'Koreatown, Los Angeles';

  @override
  String get vendorKoreatownPlantsHours => 'Weekends, 10 am–4 pm';
}
