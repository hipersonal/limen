import 'package:flutter/material.dart';

import '../state/server_connection.dart' show BrandPalette;
import 'tokens.dart';

/// Limen theme, built entirely from generated tokens.
///
/// Every colour, radius and family here comes from `tokens.dart`, which
/// `npm run build:tokens` regenerates from packages/ui/tokens/**. Nothing in
/// this file should ever contain a literal hex value or magic number — if a
/// value is missing, add the token at source rather than hardcoding it here.
///
/// Limen's semantic colour tier follows the Material colour-role names, so the
/// mapping onto [ColorScheme] is close to 1:1.
///
/// ## Branding
///
/// [light] and [dark] take the connected deployment's generated palettes,
/// and with none set they produce Limen's own schemes byte for byte. A
/// palette that IS set replaces the primitive tier, which is the whole
/// mechanism: the semantic tier is generated from the token files' own
/// `{palette.family.tone}` references ([LimenSchemes.brandedLight]), and the
/// component tier from the semantic one
/// ([LimenComponentColors.fromScheme]). Both steps come out of the same
/// token JSON the web reads, so a deployment looks the same in both clients
/// for the same reason rather than by coincidence.
///
/// This is what the web gets for free: there, the semantic tokens are
/// literally `var(--palette-primary-40)` and replacing the custom property
/// re-resolves the whole cascade. Dart has no `var()`, so the references are
/// carried across by the generator instead.
abstract final class AppTheme {
  const AppTheme._();

  static ThemeData light({BrandPalette palette = BrandPalette.empty}) => _build(
    brightness: Brightness.light,
    scheme: palette.isEmpty
        ? LimenSchemes.light
        : LimenSchemes.brandedLight(palette.tone),
  );

  static ThemeData dark({BrandPalette palette = BrandPalette.empty}) => _build(
    brightness: Brightness.dark,
    scheme: palette.isEmpty
        ? LimenSchemes.dark
        : LimenSchemes.brandedDark(palette.tone),
  );

  static ThemeData _build({
    required Brightness brightness,
    required ColorScheme scheme,
  }) {
    final base = ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      fontFamily: LimenFontFamily.body,
      scaffoldBackgroundColor: scheme.surface,
    );

    // Headings use the display family; body inherits from `fontFamily` above.
    final textTheme = base.textTheme.copyWith(
      displayLarge: base.textTheme.displayLarge?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
      displayMedium: base.textTheme.displayMedium?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
      displaySmall: base.textTheme.displaySmall?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
      headlineLarge: base.textTheme.headlineLarge?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
      headlineMedium: base.textTheme.headlineMedium?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
      headlineSmall: base.textTheme.headlineSmall?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
      titleLarge: base.textTheme.titleLarge?.copyWith(
        fontFamily: LimenFontFamily.headline,
      ),
    );

    final cardShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(LimenRadius.xl),
    );

    return base.copyWith(
      textTheme: textTheme,
      // The component tier, resolved for THIS scheme rather than read off the
      // two frozen token constants. Unbranded it equals those constants; with
      // a brand set it is how `component.button.primary.background` ends up
      // the operator's colour instead of Limen's.
      extensions: [LimenComponentColors.fromScheme(scheme)],
      cardTheme: CardThemeData(
        shape: cardShape,
        clipBehavior: Clip.antiAlias,
        color: scheme.surfaceContainerLow,
        margin: EdgeInsets.zero,
      ),
      chipTheme: base.chipTheme.copyWith(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LimenRadius.full),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LimenRadius.full),
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: LimenSpacing.s4,
            vertical: LimenSpacing.s3,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LimenRadius.full),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: scheme.surfaceContainerHigh,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LimenRadius.md),
          borderSide: BorderSide.none,
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: scheme.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(LimenRadius.xl),
          ),
        ),
      ),
    );
  }
}
