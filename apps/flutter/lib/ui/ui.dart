/// Limen's Flutter component layer.
///
/// One import for every canonical component. These widgets are the only place
/// visual decisions live: each reads the component token tier
/// (`packages/ui/tokens/component/**`) and nothing else, so a screen composes
/// components and never sets a colour, radius, padding or text style itself.
///
/// The tiering, mirroring the token source:
///   primitive  -> LimenSpacing, LimenRadius, LimenBorder, LimenElevation,
///                 LimenMotion, LimenFontFamily
///   semantic   -> ColorScheme (via AppTheme), LimenType
///   component  -> LimenComponentSizing, LimenComponentType,
///                 LimenComponentElevation, LimenComponentColors
///
/// A screen may use the primitive and semantic tiers for layout and prose. It
/// should never reach for the component tier directly — that belongs to the
/// components in this directory.
library;

export 'limen_app_header.dart';
export 'limen_avatar.dart';
export 'limen_brand_mark.dart';
export 'limen_button.dart';
export 'limen_card.dart';
export 'limen_chip.dart';
export 'limen_field.dart';
export 'limen_progress.dart';
export 'limen_search_bar.dart';
export 'limen_section.dart';
export 'limen_segmented.dart';
export 'limen_sheet.dart';
