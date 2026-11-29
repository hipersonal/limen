// Limen design tokens — tokens.dart
// Generated from packages/ui/tokens/** via `npm run build:tokens`.
// Do not edit directly — change the token JSON at source and rebuild.
// The web app reads the same tokens through packages/ui/src/styles/tokens.css.
//
// `dart format` is disabled below on purpose: formatting a generated file
// makes every rebuild churn, and requiring the Dart SDK inside `build:tokens`
// would break it for web-only contributors who have no Flutter toolchain.
// dart format off

import 'package:flutter/material.dart';

/// Spacing scale, in logical pixels.
abstract final class LimenSpacing {
  static const double new1 = 1.0;
  static const double new2 = 2.0;
  static const double new4 = 4.0;
  static const double new8 = 8.0;
  static const double new16 = 16.0;
  static const double new32 = 32.0;
  static const double new64 = 64.0;
  static const double new128 = 128.0;
  static const double s0 = 0.0;
  static const double s1 = 4.0;
  static const double s2 = 8.0;
  static const double s3 = 12.0;
  static const double s4 = 16.0;
  static const double s5 = 20.0;
  static const double s6 = 24.0;
  static const double s8 = 32.0;
  static const double s10 = 40.0;
  static const double s12 = 48.0;
  static const double s16 = 64.0;
}

/// Corner radii, in logical pixels.
abstract final class LimenRadius {
  static const double none = 0.0;
  static const double full = 9999.0;
  static const double lg = 16.0;
  static const double md = 12.0;
  static const double sm = 8.0;
  static const double xl = 28.0;
  static const double xs = 4.0;
}

/// Border widths.
abstract final class LimenBorder {
  static const double hairline = 1.0;
  static const double thin = 2.0;
}

/// Elevation, as ready-to-use shadow lists.
abstract final class LimenElevation {
  static const List<BoxShadow> s1 = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 1.0), blurRadius: 3.0, spreadRadius: 1.0)];
  static const List<BoxShadow> s2 = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 2.0), blurRadius: 6.0, spreadRadius: 2.0)];
  static const List<BoxShadow> s3 = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 4.0), blurRadius: 8.0, spreadRadius: 3.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 1.0), blurRadius: 3.0, spreadRadius: 0.0)];
}

/// Motion. Durations and curves, so animations are tokenised too.
abstract final class LimenMotion {
  static const Duration durationFast = Duration(milliseconds: 150);
  static const Duration durationSlow = Duration(milliseconds: 400);
  static const Curve easingStandard = Curves.ease;
  static const Curve easingDecelerate = Cubic(0.05, 0.7, 0.1, 1.0);
}

/// Type families. The CSS stacks collapse to their first family —
/// Flutter resolves fallbacks itself.
abstract final class LimenFontFamily {
  static const String headline = 'Montserrat';
  static const String body = 'Inter';
  static const String code = 'ui-monospace';
}

/// Semantic colours — light scheme.
abstract final class LimenColorsLight {
  static const Color surface = Color(0xFFFDFDF8);
  static const Color surfaceDim = Color(0xFFDBDBD5);
  static const Color surfaceBright = Color(0xFFFAFAF4);
  static const Color surfaceContainerLowest = Color(0xFFFFFFFF);
  static const Color surfaceContainerLow = Color(0xFFF5F5F0);
  static const Color surfaceContainer = Color(0xFFEFEFEA);
  static const Color surfaceContainerHigh = Color(0xFFE9E9E3);
  static const Color surfaceContainerHighest = Color(0xFFE3E3DD);
  static const Color onSurface = Color(0xFF1C1C18);
  static const Color onSurfaceVariant = Color(0xFF48483F);
  static const Color tertiaryContainer = Color(0xFF00C649);
  static const Color inverseSurface = Color(0xFF31312D);
  static const Color inverseOnSurface = Color(0xFFF2F2ED);
  static const Color secondary = Color(0xFF825500);
  static const Color onSecondary = Color(0xFFFFFFFF);
  static const Color secondaryContainer = Color(0xFFFFDDB3);
  static const Color onSecondaryContainer = Color(0xFF291800);
  static const Color inversePrimary = Color(0xFFBDC2FF);
  static const Color primary = Color(0xFF3745ED);
  static const Color onPrimary = Color(0xFFFFFFFF);
  static const Color primaryContainer = Color(0xFFE0E0FF);
  static const Color onPrimaryContainer = Color(0xFF000668);
  static const Color tertiary = Color(0xFF006E25);
  static const Color onTertiary = Color(0xFFFFFFFF);
  static const Color onTertiaryContainer = Color(0xFF002106);
  static const Color error = Color(0xFFBA1A1A);
  static const Color onError = Color(0xFFFFFFFF);
  static const Color errorContainer = Color(0xFFFFDAD6);
  static const Color onErrorContainer = Color(0xFF410002);
  static const Color outline = Color(0xFF78786E);
  static const Color outlineVariant = Color(0xFFC8C8BC);
}

/// Semantic colours — dark scheme.
abstract final class LimenColorsDark {
  static const Color surface = Color(0xFF11110E);
  static const Color surfaceDim = Color(0xFF11110E);
  static const Color surfaceBright = Color(0xFF3A3A36);
  static const Color surfaceContainerLowest = Color(0xFF0B0B0A);
  static const Color surfaceContainerLow = Color(0xFF1C1C18);
  static const Color surfaceContainer = Color(0xFF20201C);
  static const Color surfaceContainerHigh = Color(0xFF2B2B27);
  static const Color surfaceContainerHighest = Color(0xFF353531);
  static const Color onSurface = Color(0xFFE3E3DD);
  static const Color onSurfaceVariant = Color(0xFFC8C8BC);
  static const Color primary = Color(0xFFBDC2FF);
  static const Color onPrimary = Color(0xFF000EA4);
  static const Color primaryContainer = Color(0xFF1223D7);
  static const Color onPrimaryContainer = Color(0xFFE0E0FF);
  static const Color secondary = Color(0xFFFFB951);
  static const Color onSecondary = Color(0xFF452B00);
  static const Color secondaryContainer = Color(0xFF633F00);
  static const Color onSecondaryContainer = Color(0xFFFFDDB3);
  static const Color tertiary = Color(0xFF37E360);
  static const Color onTertiary = Color(0xFF00390F);
  static const Color tertiaryContainer = Color(0xFF00531A);
  static const Color onTertiaryContainer = Color(0xFF6CFF81);
  static const Color error = Color(0xFFFFB4AB);
  static const Color onError = Color(0xFF690005);
  static const Color errorContainer = Color(0xFF93000A);
  static const Color onErrorContainer = Color(0xFFFFDAD6);
  static const Color outline = Color(0xFF929288);
  static const Color outlineVariant = Color(0xFF48483F);
  static const Color inverseSurface = Color(0xFFE3E3DD);
  static const Color inverseOnSurface = Color(0xFF31312D);
  static const Color inversePrimary = Color(0xFF3745ED);
}

/// A deployment's colour for one palette tone, or null to keep Limen's.
///
/// Takes the family and tone as data rather than as 89 named getters
/// because that is the shape a server sends and the shape the token
/// files reference.
typedef PaletteTone = Color? Function(String family, int tone);

/// The semantic colour tier as a Material [ColorScheme].
///
/// Limen's colour roles follow the Material names, so the mapping is
/// close to 1:1 and the whole widget library inherits the design system
/// by reading [Theme.of].
abstract final class LimenSchemes {
  static const ColorScheme light = ColorScheme(
    brightness: Brightness.light,
    surface: LimenColorsLight.surface,
    surfaceDim: LimenColorsLight.surfaceDim,
    surfaceBright: LimenColorsLight.surfaceBright,
    surfaceContainerLowest: LimenColorsLight.surfaceContainerLowest,
    surfaceContainerLow: LimenColorsLight.surfaceContainerLow,
    surfaceContainer: LimenColorsLight.surfaceContainer,
    surfaceContainerHigh: LimenColorsLight.surfaceContainerHigh,
    surfaceContainerHighest: LimenColorsLight.surfaceContainerHighest,
    onSurface: LimenColorsLight.onSurface,
    onSurfaceVariant: LimenColorsLight.onSurfaceVariant,
    tertiaryContainer: LimenColorsLight.tertiaryContainer,
    inverseSurface: LimenColorsLight.inverseSurface,
    onInverseSurface: LimenColorsLight.inverseOnSurface,
    secondary: LimenColorsLight.secondary,
    onSecondary: LimenColorsLight.onSecondary,
    secondaryContainer: LimenColorsLight.secondaryContainer,
    onSecondaryContainer: LimenColorsLight.onSecondaryContainer,
    inversePrimary: LimenColorsLight.inversePrimary,
    primary: LimenColorsLight.primary,
    onPrimary: LimenColorsLight.onPrimary,
    primaryContainer: LimenColorsLight.primaryContainer,
    onPrimaryContainer: LimenColorsLight.onPrimaryContainer,
    tertiary: LimenColorsLight.tertiary,
    onTertiary: LimenColorsLight.onTertiary,
    onTertiaryContainer: LimenColorsLight.onTertiaryContainer,
    error: LimenColorsLight.error,
    onError: LimenColorsLight.onError,
    errorContainer: LimenColorsLight.errorContainer,
    onErrorContainer: LimenColorsLight.onErrorContainer,
    outline: LimenColorsLight.outline,
    outlineVariant: LimenColorsLight.outlineVariant,
  );

  static const ColorScheme dark = ColorScheme(
    brightness: Brightness.dark,
    surface: LimenColorsDark.surface,
    surfaceDim: LimenColorsDark.surfaceDim,
    surfaceBright: LimenColorsDark.surfaceBright,
    surfaceContainerLowest: LimenColorsDark.surfaceContainerLowest,
    surfaceContainerLow: LimenColorsDark.surfaceContainerLow,
    surfaceContainer: LimenColorsDark.surfaceContainer,
    surfaceContainerHigh: LimenColorsDark.surfaceContainerHigh,
    surfaceContainerHighest: LimenColorsDark.surfaceContainerHighest,
    onSurface: LimenColorsDark.onSurface,
    onSurfaceVariant: LimenColorsDark.onSurfaceVariant,
    primary: LimenColorsDark.primary,
    onPrimary: LimenColorsDark.onPrimary,
    primaryContainer: LimenColorsDark.primaryContainer,
    onPrimaryContainer: LimenColorsDark.onPrimaryContainer,
    secondary: LimenColorsDark.secondary,
    onSecondary: LimenColorsDark.onSecondary,
    secondaryContainer: LimenColorsDark.secondaryContainer,
    onSecondaryContainer: LimenColorsDark.onSecondaryContainer,
    tertiary: LimenColorsDark.tertiary,
    onTertiary: LimenColorsDark.onTertiary,
    tertiaryContainer: LimenColorsDark.tertiaryContainer,
    onTertiaryContainer: LimenColorsDark.onTertiaryContainer,
    error: LimenColorsDark.error,
    onError: LimenColorsDark.onError,
    errorContainer: LimenColorsDark.errorContainer,
    onErrorContainer: LimenColorsDark.onErrorContainer,
    outline: LimenColorsDark.outline,
    outlineVariant: LimenColorsDark.outlineVariant,
    inverseSurface: LimenColorsDark.inverseSurface,
    onInverseSurface: LimenColorsDark.inverseOnSurface,
    inversePrimary: LimenColorsDark.inversePrimary,
  );

  /// Limen's light scheme with every role a deployment has rebranded
  /// replaced, and every other role left exactly as above.
  static ColorScheme brandedLight(PaletteTone tone) => ColorScheme(
    brightness: Brightness.light,
    surface: tone('neutral-variant', 99) ?? LimenColorsLight.surface,
    surfaceDim: tone('neutral', 87) ?? LimenColorsLight.surfaceDim,
    surfaceBright: tone('neutral', 98) ?? LimenColorsLight.surfaceBright,
    surfaceContainerLowest: tone('neutral', 100) ?? LimenColorsLight.surfaceContainerLowest,
    surfaceContainerLow: tone('neutral', 96) ?? LimenColorsLight.surfaceContainerLow,
    surfaceContainer: tone('neutral', 94) ?? LimenColorsLight.surfaceContainer,
    surfaceContainerHigh: tone('neutral', 92) ?? LimenColorsLight.surfaceContainerHigh,
    surfaceContainerHighest: tone('neutral', 90) ?? LimenColorsLight.surfaceContainerHighest,
    onSurface: tone('neutral', 10) ?? LimenColorsLight.onSurface,
    onSurfaceVariant: tone('neutral-variant', 30) ?? LimenColorsLight.onSurfaceVariant,
    tertiaryContainer: tone('tertiary', 70) ?? LimenColorsLight.tertiaryContainer,
    inverseSurface: tone('neutral', 20) ?? LimenColorsLight.inverseSurface,
    onInverseSurface: tone('neutral', 95) ?? LimenColorsLight.inverseOnSurface,
    secondary: tone('secondary', 40) ?? LimenColorsLight.secondary,
    onSecondary: tone('secondary', 100) ?? LimenColorsLight.onSecondary,
    secondaryContainer: tone('secondary', 90) ?? LimenColorsLight.secondaryContainer,
    onSecondaryContainer: tone('secondary', 10) ?? LimenColorsLight.onSecondaryContainer,
    inversePrimary: tone('primary', 80) ?? LimenColorsLight.inversePrimary,
    primary: tone('primary', 40) ?? LimenColorsLight.primary,
    onPrimary: tone('primary', 100) ?? LimenColorsLight.onPrimary,
    primaryContainer: tone('primary', 90) ?? LimenColorsLight.primaryContainer,
    onPrimaryContainer: tone('primary', 10) ?? LimenColorsLight.onPrimaryContainer,
    tertiary: tone('tertiary', 40) ?? LimenColorsLight.tertiary,
    onTertiary: tone('tertiary', 100) ?? LimenColorsLight.onTertiary,
    onTertiaryContainer: tone('tertiary', 10) ?? LimenColorsLight.onTertiaryContainer,
    error: tone('error', 40) ?? LimenColorsLight.error,
    onError: tone('error', 100) ?? LimenColorsLight.onError,
    errorContainer: tone('error', 90) ?? LimenColorsLight.errorContainer,
    onErrorContainer: tone('error', 10) ?? LimenColorsLight.onErrorContainer,
    outline: tone('neutral-variant', 50) ?? LimenColorsLight.outline,
    outlineVariant: tone('neutral-variant', 80) ?? LimenColorsLight.outlineVariant,
  );

  /// As [brandedLight], for the dark scheme.
  static ColorScheme brandedDark(PaletteTone tone) => ColorScheme(
    brightness: Brightness.dark,
    surface: tone('neutral', 6) ?? LimenColorsDark.surface,
    surfaceDim: tone('neutral', 6) ?? LimenColorsDark.surfaceDim,
    surfaceBright: tone('neutral', 24) ?? LimenColorsDark.surfaceBright,
    surfaceContainerLowest: tone('neutral', 4) ?? LimenColorsDark.surfaceContainerLowest,
    surfaceContainerLow: tone('neutral', 10) ?? LimenColorsDark.surfaceContainerLow,
    surfaceContainer: tone('neutral', 12) ?? LimenColorsDark.surfaceContainer,
    surfaceContainerHigh: tone('neutral', 17) ?? LimenColorsDark.surfaceContainerHigh,
    surfaceContainerHighest: tone('neutral', 22) ?? LimenColorsDark.surfaceContainerHighest,
    onSurface: tone('neutral', 90) ?? LimenColorsDark.onSurface,
    onSurfaceVariant: tone('neutral-variant', 80) ?? LimenColorsDark.onSurfaceVariant,
    primary: tone('primary', 80) ?? LimenColorsDark.primary,
    onPrimary: tone('primary', 20) ?? LimenColorsDark.onPrimary,
    primaryContainer: tone('primary', 30) ?? LimenColorsDark.primaryContainer,
    onPrimaryContainer: tone('primary', 90) ?? LimenColorsDark.onPrimaryContainer,
    secondary: tone('secondary', 80) ?? LimenColorsDark.secondary,
    onSecondary: tone('secondary', 20) ?? LimenColorsDark.onSecondary,
    secondaryContainer: tone('secondary', 30) ?? LimenColorsDark.secondaryContainer,
    onSecondaryContainer: tone('secondary', 90) ?? LimenColorsDark.onSecondaryContainer,
    tertiary: tone('tertiary', 80) ?? LimenColorsDark.tertiary,
    onTertiary: tone('tertiary', 20) ?? LimenColorsDark.onTertiary,
    tertiaryContainer: tone('tertiary', 30) ?? LimenColorsDark.tertiaryContainer,
    onTertiaryContainer: tone('tertiary', 90) ?? LimenColorsDark.onTertiaryContainer,
    error: tone('error', 80) ?? LimenColorsDark.error,
    onError: tone('error', 20) ?? LimenColorsDark.onError,
    errorContainer: tone('error', 30) ?? LimenColorsDark.errorContainer,
    onErrorContainer: tone('error', 90) ?? LimenColorsDark.onErrorContainer,
    outline: tone('neutral-variant', 60) ?? LimenColorsDark.outline,
    outlineVariant: tone('neutral-variant', 30) ?? LimenColorsDark.outlineVariant,
    inverseSurface: tone('neutral', 90) ?? LimenColorsDark.inverseSurface,
    onInverseSurface: tone('neutral', 20) ?? LimenColorsDark.inverseOnSurface,
    inversePrimary: tone('primary', 40) ?? LimenColorsDark.inversePrimary,
  );

  /// Every tone the two branded schemes read, by family.
  ///
  /// A deployment's ramp is applied only where it covers all of them,
  /// so half a ramp cannot half-brand a scheme — the light and dark
  /// schemes draw on different tones of the same family, and a palette
  /// that satisfied one but not the other would leave the two modes
  /// disagreeing about the brand.
  static const Map<String, Set<int>> schemeTones = {
    'neutral-variant': {30, 50, 60, 80, 99},
    'neutral': {4, 6, 10, 12, 17, 20, 22, 24, 87, 90, 92, 94, 95, 96, 98, 100},
    'tertiary': {10, 20, 30, 40, 70, 80, 90, 100},
    'secondary': {10, 20, 30, 40, 80, 90, 100},
    'primary': {10, 20, 30, 40, 80, 90, 100},
    'error': {10, 20, 30, 40, 80, 90, 100},
  };
}

/// Semantic type scale.
///
/// Colour is intentionally not set: it belongs to the ColorScheme, so one
/// style serves light and dark. Compose with `.copyWith(color: ...)`.
abstract final class LimenType {
  static const TextStyle displayLarge = TextStyle(fontSize: 45.0, fontFamily: 'Montserrat', height: 1.1556, fontWeight: FontWeight.w800, letterSpacing: -0.5625);
  static const TextStyle displayMedium = TextStyle(fontSize: 36.0, fontFamily: 'Montserrat', height: 1.2222, fontWeight: FontWeight.w800, letterSpacing: -0.45);
  static const TextStyle displaySmall = TextStyle(fontSize: 28.0, fontFamily: 'Montserrat', height: 1.2857, fontWeight: FontWeight.w700, letterSpacing: 0.0);
  static const TextStyle headingLarge = TextStyle(fontSize: 22.0, fontFamily: 'Montserrat', height: 1.4545, fontWeight: FontWeight.w700, letterSpacing: 0.0);
  static const TextStyle headingMedium = TextStyle(fontSize: 18.0, fontFamily: 'Montserrat', height: 1.5556, fontWeight: FontWeight.w600, letterSpacing: 0.0);
  static const TextStyle headingSmall = TextStyle(fontSize: 16.0, fontFamily: 'Montserrat', height: 1.5, fontWeight: FontWeight.w600, letterSpacing: 0.0);
  static const TextStyle bodyLarge = TextStyle(fontSize: 16.0, fontFamily: 'Inter', height: 1.5, fontWeight: FontWeight.w400, letterSpacing: 0.0);
  static const TextStyle bodyMedium = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w400, letterSpacing: 0.0875);
  static const TextStyle bodySmall = TextStyle(fontSize: 12.0, fontFamily: 'Inter', height: 1.5, fontWeight: FontWeight.w400, letterSpacing: 0.075);
  static const TextStyle labelLarge = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w600, letterSpacing: 0.0875);
  static const TextStyle labelMedium = TextStyle(fontSize: 12.0, fontFamily: 'Inter', height: 1.5, fontWeight: FontWeight.w600, letterSpacing: 0.075);
  static const TextStyle labelSmall = TextStyle(fontSize: 11.0, fontFamily: 'Inter', height: 1.4545, fontWeight: FontWeight.w500, letterSpacing: 0.3438);
  static const TextStyle codeDefault = TextStyle(fontSize: 14.0, fontFamily: 'ui-monospace', height: 1.4286, fontWeight: FontWeight.w400, letterSpacing: 0.0);
}

/// Component dimensions, straight from the component token layer.
///
/// A component widget reads these and nothing else — no literal padding,
/// radius or gap should appear in lib/ui/**.
abstract final class LimenComponentSizing {
  static const double avatarSizeSm = 32.0;
  static const double avatarSizeMd = 40.0;
  static const double avatarSizeLg = 64.0;
  static const double avatarRadius = 9999.0;
  static const double buttonRadius = 9999.0;
  static const double buttonPaddingInline = 20.0;
  static const double buttonPaddingBlock = 8.0;
  static const double buttonI = 8.0;
  static const double buttonMinHeight = 40.0;
  static const double cardRadius = 28.0;
  static const double cardPadding = 16.0;
  static const double cardGap = 12.0;
  static const double cardMediaRadius = 16.0;
  static const double chipRadius = 8.0;
  static const double chipPaddingInline = 12.0;
  static const double chipPaddingBlock = 4.0;
  static const double chipGap = 4.0;
  static const double chipMinHeight = 32.0;
  static const double dropdownTriggerRadius = 9999.0;
  static const double dropdownTriggerPaddingInline = 12.0;
  static const double dropdownTriggerPaddingBlock = 8.0;
  static const double dropdownTriggerGap = 4.0;
  static const double dropdownTriggerMinHeight = 32.0;
  static const double dropdownPanelRadius = 12.0;
  static const double dropdownPanelPadding = 4.0;
  static const double dropdownPanelGap = 4.0;
  static const double dropdownOptionRadius = 8.0;
  static const double dropdownOptionPaddingInline = 12.0;
  static const double dropdownOptionPaddingBlock = 8.0;
  static const double fieldRadius = 12.0;
  static const double fieldPaddingInline = 12.0;
  static const double fieldPaddingBlock = 12.0;
  static const double fieldGap = 8.0;
  static const double fieldMinHeight = 48.0;
  static const double fieldOutlineWidth = 1.0;
  static const double fieldOutlineWidthFocus = 2.0;
  static const double headerPaddingInline = 16.0;
  static const double headerPaddingBlock = 8.0;
  static const double headerGap = 4.0;
  static const double headerRowGap = 8.0;
  static const double headerActionRadius = 9999.0;
  static const double headerActionGap = 8.0;
  static const double headerActionSize = 48.0;
  static const double headerActionIconSize = 24.0;
  static const double progressHeight = 4.0;
  static const double progressRadius = 9999.0;
  static const double progressGap = 8.0;
  static const double searchOverlap = 37.0;
  static const double searchBlur = 24.0;
  static const double searchRadius = 9999.0;
  static const double searchPaddingInline = 12.0;
  static const double searchPaddingBlock = 4.0;
  static const double searchGap = 8.0;
  static const double searchMinHeight = 48.0;
  static const double searchIconSize = 20.0;
  static const double segmentedRadius = 9999.0;
  static const double segmentedPadding = 4.0;
  static const double segmentedGap = 4.0;
  static const double segmentedOptionRadius = 9999.0;
  static const double segmentedOptionPaddingInline = 16.0;
  static const double segmentedOptionPaddingBlock = 4.0;
  static const double segmentedOptionGap = 4.0;
  static const double segmentedOptionMinHeight = 32.0;
  static const double sheetRadius = 28.0;
  static const double sheetPaddingInline = 16.0;
  static const double sheetPaddingBlock = 12.0;
  static const double sheetGap = 20.0;
  static const double sheetHandleWidth = 32.0;
  static const double sheetHandleHeight = 4.0;
}

/// Component-scoped type, from the component token layer.
abstract final class LimenComponentType {
  static const TextStyle avatar = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w600, letterSpacing: 0.0875);
  static const TextStyle button = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w600, letterSpacing: 0.0875);
  static const TextStyle chip = TextStyle(fontSize: 12.0, fontFamily: 'Inter', height: 1.5, fontWeight: FontWeight.w600, letterSpacing: 0.075);
  static const TextStyle dropdownOption = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w400, letterSpacing: 0.0875);
  static const TextStyle field = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w400, letterSpacing: 0.0875);
  static const TextStyle headerLogo = TextStyle(fontSize: 28.0, fontFamily: 'Montserrat', height: 1.2857, fontWeight: FontWeight.w900, letterSpacing: 0.0);
  static const TextStyle search = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w400, letterSpacing: 0.0875);
  static const TextStyle segmentedOption = TextStyle(fontSize: 14.0, fontFamily: 'Inter', height: 1.4286, fontWeight: FontWeight.w600, letterSpacing: 0.0875);
}

/// Component elevations.
abstract final class LimenComponentElevation {
  static const List<BoxShadow> cardElevation = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 1.0), blurRadius: 3.0, spreadRadius: 1.0)];
  static const List<BoxShadow> dropdownPanelElevation = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 2.0), blurRadius: 6.0, spreadRadius: 2.0)];
  static const List<BoxShadow> headerElevation = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 2.0), blurRadius: 6.0, spreadRadius: 2.0)];
  static const List<BoxShadow> headerActionElevation = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 1.0), blurRadius: 3.0, spreadRadius: 1.0)];
  static const List<BoxShadow> searchElevation = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 1.0), blurRadius: 2.0, spreadRadius: 0.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 2.0), blurRadius: 6.0, spreadRadius: 2.0)];
  static const List<BoxShadow> sheetElevation = <BoxShadow>[BoxShadow(color: Color(0x24000000), offset: Offset(0.0, 4.0), blurRadius: 8.0, spreadRadius: 3.0), BoxShadow(color: Color(0x1F000000), offset: Offset(0.0, 1.0), blurRadius: 3.0, spreadRadius: 0.0)];
}

/// Component colours, resolved per scheme.
///
/// Call sites use `LimenComponentColors.of(context)` and stay unaware of
/// which scheme is active.
@immutable
class LimenComponentColors extends ThemeExtension<LimenComponentColors> {
  const LimenComponentColors({
    required this.avatarBackground,
    required this.avatarForeground,
    required this.buttonPrimaryBackground,
    required this.buttonPrimaryForeground,
    required this.buttonTertiaryBackground,
    required this.buttonTertiaryForeground,
    required this.buttonTextBackground,
    required this.buttonTextForeground,
    required this.cardOutline,
    required this.cardBackground,
    required this.cardForeground,
    required this.chipPesosBackground,
    required this.chipPesosForeground,
    required this.chipTruequeBackground,
    required this.chipTruequeForeground,
    required this.chipNeutralBackground,
    required this.chipNeutralForeground,
    required this.dropdownTriggerBackground,
    required this.dropdownTriggerForeground,
    required this.dropdownPanelOutline,
    required this.dropdownPanelBackground,
    required this.dropdownOptionBackground,
    required this.dropdownOptionForeground,
    required this.dropdownOptionSelectedBackground,
    required this.dropdownOptionSelectedForeground,
    required this.fieldBackground,
    required this.fieldForeground,
    required this.fieldPlaceholder,
    required this.fieldOutline,
    required this.fieldOutlineFocus,
    required this.fieldOutlineError,
    required this.fieldLabel,
    required this.fieldHelper,
    required this.fieldError,
    required this.headerBackground,
    required this.headerForeground,
    required this.headerOutline,
    required this.headerActionBackground,
    required this.headerActionForeground,
    required this.progressTrack,
    required this.progressIndicator,
    required this.searchBackground,
    required this.searchForeground,
    required this.searchPlaceholder,
    required this.searchIcon,
    required this.searchOutline,
    required this.segmentedBackground,
    required this.segmentedOptionForeground,
    required this.segmentedOptionBackground,
    required this.segmentedOptionSelectedBackground,
    required this.segmentedOptionSelectedForeground,
    required this.sheetBackground,
    required this.sheetHandle,
    required this.sheetScrim,
  });

  final Color avatarBackground;
  final Color avatarForeground;
  final Color buttonPrimaryBackground;
  final Color buttonPrimaryForeground;
  final Color buttonTertiaryBackground;
  final Color buttonTertiaryForeground;
  final Color buttonTextBackground;
  final Color buttonTextForeground;
  final Color cardOutline;
  final Color cardBackground;
  final Color cardForeground;
  final Color chipPesosBackground;
  final Color chipPesosForeground;
  final Color chipTruequeBackground;
  final Color chipTruequeForeground;
  final Color chipNeutralBackground;
  final Color chipNeutralForeground;
  final Color dropdownTriggerBackground;
  final Color dropdownTriggerForeground;
  final Color dropdownPanelOutline;
  final Color dropdownPanelBackground;
  final Color dropdownOptionBackground;
  final Color dropdownOptionForeground;
  final Color dropdownOptionSelectedBackground;
  final Color dropdownOptionSelectedForeground;
  final Color fieldBackground;
  final Color fieldForeground;
  final Color fieldPlaceholder;
  final Color fieldOutline;
  final Color fieldOutlineFocus;
  final Color fieldOutlineError;
  final Color fieldLabel;
  final Color fieldHelper;
  final Color fieldError;
  final Color headerBackground;
  final Color headerForeground;
  final Color headerOutline;
  final Color headerActionBackground;
  final Color headerActionForeground;
  final Color progressTrack;
  final Color progressIndicator;
  final Color searchBackground;
  final Color searchForeground;
  final Color searchPlaceholder;
  final Color searchIcon;
  final Color searchOutline;
  final Color segmentedBackground;
  final Color segmentedOptionForeground;
  final Color segmentedOptionBackground;
  final Color segmentedOptionSelectedBackground;
  final Color segmentedOptionSelectedForeground;
  final Color sheetBackground;
  final Color sheetHandle;
  final Color sheetScrim;

  static const LimenComponentColors light = LimenComponentColors(
    avatarBackground: Color(0xFFFFDDB3),
    avatarForeground: Color(0xFF291800),
    buttonPrimaryBackground: Color(0xFF3745ED),
    buttonPrimaryForeground: Color(0xFFFFFFFF),
    buttonTertiaryBackground: Color(0xFF00C649),
    buttonTertiaryForeground: Color(0xFF002106),
    buttonTextBackground: Color(0x00000000),
    buttonTextForeground: Color(0xFF3745ED),
    cardOutline: Color(0xFFC8C8BC),
    cardBackground: Color(0xFFFFFFFF),
    cardForeground: Color(0xFF1C1C18),
    chipPesosBackground: Color(0xFFE0E0FF),
    chipPesosForeground: Color(0xFF000668),
    chipTruequeBackground: Color(0xFF00C649),
    chipTruequeForeground: Color(0xFF002106),
    chipNeutralBackground: Color(0xFFE9E9E3),
    chipNeutralForeground: Color(0xFF48483F),
    dropdownTriggerBackground: Color(0x00000000),
    dropdownTriggerForeground: Color(0xFF48483F),
    dropdownPanelOutline: Color(0xFFC8C8BC),
    dropdownPanelBackground: Color(0xFFFFFFFF),
    dropdownOptionBackground: Color(0x00000000),
    dropdownOptionForeground: Color(0xFF1C1C18),
    dropdownOptionSelectedBackground: Color(0xFFFFDDB3),
    dropdownOptionSelectedForeground: Color(0xFF291800),
    fieldBackground: Color(0xFFF5F5F0),
    fieldForeground: Color(0xFF1C1C18),
    fieldPlaceholder: Color(0xFF48483F),
    fieldOutline: Color(0xFFC8C8BC),
    fieldOutlineFocus: Color(0xFF3745ED),
    fieldOutlineError: Color(0xFFBA1A1A),
    fieldLabel: Color(0xFF48483F),
    fieldHelper: Color(0xFF48483F),
    fieldError: Color(0xFFBA1A1A),
    headerBackground: Color(0xFFFFFFFF),
    headerForeground: Color(0xFF1C1C18),
    headerOutline: Color(0xFFC8C8BC),
    headerActionBackground: Color(0xFFFFFFFF),
    headerActionForeground: Color(0xFF48483F),
    progressTrack: Color(0xFFE9E9E3),
    progressIndicator: Color(0xFF3745ED),
    searchBackground: Color(0xFFFFFFFF),
    searchForeground: Color(0xFF1C1C18),
    searchPlaceholder: Color(0xFF48483F),
    searchIcon: Color(0xFF48483F),
    searchOutline: Color(0xFFC8C8BC),
    segmentedBackground: Color(0xFFE9E9E3),
    segmentedOptionForeground: Color(0xFF48483F),
    segmentedOptionBackground: Color(0x00000000),
    segmentedOptionSelectedBackground: Color(0xFFFFDDB3),
    segmentedOptionSelectedForeground: Color(0xFF291800),
    sheetBackground: Color(0xFFF5F5F0),
    sheetHandle: Color(0xFFC8C8BC),
    sheetScrim: Color(0x52000000),
  );

  static const LimenComponentColors dark = LimenComponentColors(
    avatarBackground: Color(0xFF633F00),
    avatarForeground: Color(0xFFFFDDB3),
    buttonPrimaryBackground: Color(0xFFBDC2FF),
    buttonPrimaryForeground: Color(0xFF000EA4),
    buttonTertiaryBackground: Color(0xFF00531A),
    buttonTertiaryForeground: Color(0xFF6CFF81),
    buttonTextBackground: Color(0x00000000),
    buttonTextForeground: Color(0xFFBDC2FF),
    cardOutline: Color(0xFF48483F),
    cardBackground: Color(0xFF0B0B0A),
    cardForeground: Color(0xFFE3E3DD),
    chipPesosBackground: Color(0xFF1223D7),
    chipPesosForeground: Color(0xFFE0E0FF),
    chipTruequeBackground: Color(0xFF00531A),
    chipTruequeForeground: Color(0xFF6CFF81),
    chipNeutralBackground: Color(0xFF2B2B27),
    chipNeutralForeground: Color(0xFFC8C8BC),
    dropdownTriggerBackground: Color(0x00000000),
    dropdownTriggerForeground: Color(0xFFC8C8BC),
    dropdownPanelOutline: Color(0xFF48483F),
    dropdownPanelBackground: Color(0xFF0B0B0A),
    dropdownOptionBackground: Color(0x00000000),
    dropdownOptionForeground: Color(0xFFE3E3DD),
    dropdownOptionSelectedBackground: Color(0xFF633F00),
    dropdownOptionSelectedForeground: Color(0xFFFFDDB3),
    fieldBackground: Color(0xFF1C1C18),
    fieldForeground: Color(0xFFE3E3DD),
    fieldPlaceholder: Color(0xFFC8C8BC),
    fieldOutline: Color(0xFF48483F),
    fieldOutlineFocus: Color(0xFFBDC2FF),
    fieldOutlineError: Color(0xFFFFB4AB),
    fieldLabel: Color(0xFFC8C8BC),
    fieldHelper: Color(0xFFC8C8BC),
    fieldError: Color(0xFFFFB4AB),
    headerBackground: Color(0xFF0B0B0A),
    headerForeground: Color(0xFFE3E3DD),
    headerOutline: Color(0xFF48483F),
    headerActionBackground: Color(0xFF0B0B0A),
    headerActionForeground: Color(0xFFC8C8BC),
    progressTrack: Color(0xFF2B2B27),
    progressIndicator: Color(0xFFBDC2FF),
    searchBackground: Color(0xFF0B0B0A),
    searchForeground: Color(0xFFE3E3DD),
    searchPlaceholder: Color(0xFFC8C8BC),
    searchIcon: Color(0xFFC8C8BC),
    searchOutline: Color(0xFF48483F),
    segmentedBackground: Color(0xFF2B2B27),
    segmentedOptionForeground: Color(0xFFC8C8BC),
    segmentedOptionBackground: Color(0x00000000),
    segmentedOptionSelectedBackground: Color(0xFF633F00),
    segmentedOptionSelectedForeground: Color(0xFFFFDDB3),
    sheetBackground: Color(0xFF1C1C18),
    sheetHandle: Color(0xFF48483F),
    sheetScrim: Color(0x52000000),
  );

  /// Re-resolves against [scheme] every component colour whose token
  /// references the semantic tier, leaving the rest as the token source
  /// pinned them.
  ///
  /// This is how a deployment's brand colours reach the component layer:
  /// AppTheme derives a ColorScheme from them and hands it here, so a
  /// branded button and the surface behind it move together. Given
  /// Limen's own scheme the result is [light] / [dark] exactly.
  static LimenComponentColors fromScheme(ColorScheme scheme) {
    final base = scheme.brightness == Brightness.dark ? dark : light;
    return LimenComponentColors(
      avatarBackground: scheme.secondaryContainer,
      avatarForeground: scheme.onSecondaryContainer,
      buttonPrimaryBackground: scheme.primary,
      buttonPrimaryForeground: scheme.onPrimary,
      buttonTertiaryBackground: scheme.tertiaryContainer,
      buttonTertiaryForeground: scheme.onTertiaryContainer,
      buttonTextBackground: base.buttonTextBackground,
      buttonTextForeground: scheme.primary,
      cardOutline: scheme.outlineVariant,
      cardBackground: scheme.surfaceContainerLowest,
      cardForeground: scheme.onSurface,
      chipPesosBackground: scheme.primaryContainer,
      chipPesosForeground: scheme.onPrimaryContainer,
      chipTruequeBackground: scheme.tertiaryContainer,
      chipTruequeForeground: scheme.onTertiaryContainer,
      chipNeutralBackground: scheme.surfaceContainerHigh,
      chipNeutralForeground: scheme.onSurfaceVariant,
      dropdownTriggerBackground: base.dropdownTriggerBackground,
      dropdownTriggerForeground: scheme.onSurfaceVariant,
      dropdownPanelOutline: scheme.outlineVariant,
      dropdownPanelBackground: scheme.surfaceContainerLowest,
      dropdownOptionBackground: base.dropdownOptionBackground,
      dropdownOptionForeground: scheme.onSurface,
      dropdownOptionSelectedBackground: scheme.secondaryContainer,
      dropdownOptionSelectedForeground: scheme.onSecondaryContainer,
      fieldBackground: scheme.surfaceContainerLow,
      fieldForeground: scheme.onSurface,
      fieldPlaceholder: scheme.onSurfaceVariant,
      fieldOutline: scheme.outlineVariant,
      fieldOutlineFocus: scheme.primary,
      fieldOutlineError: scheme.error,
      fieldLabel: scheme.onSurfaceVariant,
      fieldHelper: scheme.onSurfaceVariant,
      fieldError: scheme.error,
      headerBackground: scheme.surfaceContainerLowest,
      headerForeground: scheme.onSurface,
      headerOutline: scheme.outlineVariant,
      headerActionBackground: scheme.surfaceContainerLowest,
      headerActionForeground: scheme.onSurfaceVariant,
      progressTrack: scheme.surfaceContainerHigh,
      progressIndicator: scheme.primary,
      searchBackground: scheme.surfaceContainerLowest,
      searchForeground: scheme.onSurface,
      searchPlaceholder: scheme.onSurfaceVariant,
      searchIcon: scheme.onSurfaceVariant,
      searchOutline: scheme.outlineVariant,
      segmentedBackground: scheme.surfaceContainerHigh,
      segmentedOptionForeground: scheme.onSurfaceVariant,
      segmentedOptionBackground: base.segmentedOptionBackground,
      segmentedOptionSelectedBackground: scheme.secondaryContainer,
      segmentedOptionSelectedForeground: scheme.onSecondaryContainer,
      sheetBackground: scheme.surfaceContainerLow,
      sheetHandle: scheme.outlineVariant,
      sheetScrim: base.sheetScrim,
    );
  }

  /// Resolved for the active theme, falling back to the token constants
  /// when no extension is installed (a bare ThemeData, as in a widget
  /// test that builds its own).
  static LimenComponentColors of(BuildContext context) {
    final theme = Theme.of(context);
    return theme.extension<LimenComponentColors>() ??
        (theme.brightness == Brightness.dark ? dark : light);
  }

  /// Resolved wholesale from a scheme, never patched field by field.
  @override
  LimenComponentColors copyWith() => this;

  @override
  LimenComponentColors lerp(LimenComponentColors? other, double t) {
    if (other == null) return this;
    return LimenComponentColors(
      avatarBackground: Color.lerp(avatarBackground, other.avatarBackground, t)!,
      avatarForeground: Color.lerp(avatarForeground, other.avatarForeground, t)!,
      buttonPrimaryBackground: Color.lerp(buttonPrimaryBackground, other.buttonPrimaryBackground, t)!,
      buttonPrimaryForeground: Color.lerp(buttonPrimaryForeground, other.buttonPrimaryForeground, t)!,
      buttonTertiaryBackground: Color.lerp(buttonTertiaryBackground, other.buttonTertiaryBackground, t)!,
      buttonTertiaryForeground: Color.lerp(buttonTertiaryForeground, other.buttonTertiaryForeground, t)!,
      buttonTextBackground: Color.lerp(buttonTextBackground, other.buttonTextBackground, t)!,
      buttonTextForeground: Color.lerp(buttonTextForeground, other.buttonTextForeground, t)!,
      cardOutline: Color.lerp(cardOutline, other.cardOutline, t)!,
      cardBackground: Color.lerp(cardBackground, other.cardBackground, t)!,
      cardForeground: Color.lerp(cardForeground, other.cardForeground, t)!,
      chipPesosBackground: Color.lerp(chipPesosBackground, other.chipPesosBackground, t)!,
      chipPesosForeground: Color.lerp(chipPesosForeground, other.chipPesosForeground, t)!,
      chipTruequeBackground: Color.lerp(chipTruequeBackground, other.chipTruequeBackground, t)!,
      chipTruequeForeground: Color.lerp(chipTruequeForeground, other.chipTruequeForeground, t)!,
      chipNeutralBackground: Color.lerp(chipNeutralBackground, other.chipNeutralBackground, t)!,
      chipNeutralForeground: Color.lerp(chipNeutralForeground, other.chipNeutralForeground, t)!,
      dropdownTriggerBackground: Color.lerp(dropdownTriggerBackground, other.dropdownTriggerBackground, t)!,
      dropdownTriggerForeground: Color.lerp(dropdownTriggerForeground, other.dropdownTriggerForeground, t)!,
      dropdownPanelOutline: Color.lerp(dropdownPanelOutline, other.dropdownPanelOutline, t)!,
      dropdownPanelBackground: Color.lerp(dropdownPanelBackground, other.dropdownPanelBackground, t)!,
      dropdownOptionBackground: Color.lerp(dropdownOptionBackground, other.dropdownOptionBackground, t)!,
      dropdownOptionForeground: Color.lerp(dropdownOptionForeground, other.dropdownOptionForeground, t)!,
      dropdownOptionSelectedBackground: Color.lerp(dropdownOptionSelectedBackground, other.dropdownOptionSelectedBackground, t)!,
      dropdownOptionSelectedForeground: Color.lerp(dropdownOptionSelectedForeground, other.dropdownOptionSelectedForeground, t)!,
      fieldBackground: Color.lerp(fieldBackground, other.fieldBackground, t)!,
      fieldForeground: Color.lerp(fieldForeground, other.fieldForeground, t)!,
      fieldPlaceholder: Color.lerp(fieldPlaceholder, other.fieldPlaceholder, t)!,
      fieldOutline: Color.lerp(fieldOutline, other.fieldOutline, t)!,
      fieldOutlineFocus: Color.lerp(fieldOutlineFocus, other.fieldOutlineFocus, t)!,
      fieldOutlineError: Color.lerp(fieldOutlineError, other.fieldOutlineError, t)!,
      fieldLabel: Color.lerp(fieldLabel, other.fieldLabel, t)!,
      fieldHelper: Color.lerp(fieldHelper, other.fieldHelper, t)!,
      fieldError: Color.lerp(fieldError, other.fieldError, t)!,
      headerBackground: Color.lerp(headerBackground, other.headerBackground, t)!,
      headerForeground: Color.lerp(headerForeground, other.headerForeground, t)!,
      headerOutline: Color.lerp(headerOutline, other.headerOutline, t)!,
      headerActionBackground: Color.lerp(headerActionBackground, other.headerActionBackground, t)!,
      headerActionForeground: Color.lerp(headerActionForeground, other.headerActionForeground, t)!,
      progressTrack: Color.lerp(progressTrack, other.progressTrack, t)!,
      progressIndicator: Color.lerp(progressIndicator, other.progressIndicator, t)!,
      searchBackground: Color.lerp(searchBackground, other.searchBackground, t)!,
      searchForeground: Color.lerp(searchForeground, other.searchForeground, t)!,
      searchPlaceholder: Color.lerp(searchPlaceholder, other.searchPlaceholder, t)!,
      searchIcon: Color.lerp(searchIcon, other.searchIcon, t)!,
      searchOutline: Color.lerp(searchOutline, other.searchOutline, t)!,
      segmentedBackground: Color.lerp(segmentedBackground, other.segmentedBackground, t)!,
      segmentedOptionForeground: Color.lerp(segmentedOptionForeground, other.segmentedOptionForeground, t)!,
      segmentedOptionBackground: Color.lerp(segmentedOptionBackground, other.segmentedOptionBackground, t)!,
      segmentedOptionSelectedBackground: Color.lerp(segmentedOptionSelectedBackground, other.segmentedOptionSelectedBackground, t)!,
      segmentedOptionSelectedForeground: Color.lerp(segmentedOptionSelectedForeground, other.segmentedOptionSelectedForeground, t)!,
      sheetBackground: Color.lerp(sheetBackground, other.sheetBackground, t)!,
      sheetHandle: Color.lerp(sheetHandle, other.sheetHandle, t)!,
      sheetScrim: Color.lerp(sheetScrim, other.sheetScrim, t)!,
    );
  }
}
