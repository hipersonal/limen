import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/env.dart';
import '../data/cities.dart';
import '../theme/app_theme.dart';
import 'server_connection.dart';

/// Shell-level app state.
///
/// Riverpod 3 moved `StateProvider` to the legacy import; `NotifierProvider`
/// is the current API, so these are small [Notifier]s rather than the older
/// mutable-state providers.

/// The places the connected server covers, keyed by slug.
///
/// Falls back to the bundled fixture only before a server has been reached —
/// a server in another country covers different places, and this app ships
/// centrally, so it cannot know them at build time.
final citiesProvider = Provider<Map<String, CityConfig>>((ref) {
  final server = ref.watch(activeServerProvider);
  if (server == null || server.cities.isEmpty) return kFallbackCities;
  return {
    for (final city in server.cities)
      city.slug: CityConfig(
        id: city.slug,
        name: city.name,
        lng: city.lng,
        lat: city.lat,
        zoom: city.zoom,
        boundsKm: city.boundsKm,
      ),
  };
});

/// Which city the map is showing.
///
/// Seeded from the connected server's default, so pointing the app at a
/// server in another country opens on the right place with no rebuild. The
/// build-time define is only the pre-connection fallback.
class SelectedCity extends Notifier<String> {
  @override
  String build() => ref.watch(activeServerProvider)?.defaultCity ?? Env.cityId;

  void select(String cityId) => state = cityId;
}

final selectedCityProvider = NotifierProvider<SelectedCity, String>(
  SelectedCity.new,
);

/// The light and dark themes for the connected deployment.
///
/// A provider rather than two calls inside `build`: a [ThemeData] carries a
/// text theme, a dozen component themes and a resolved component colour
/// extension, and the app shell rebuilds on every theme-mode and locale
/// change, so rebuilding them there would pay that cost for nothing.
/// Watching the connection is also what makes branding per-server — the
/// themes are rebuilt when, and only when, the deployment behind them
/// changes.
///
/// With no server, or a server whose operator generated no palettes, this is
/// Limen's own scheme exactly.
final appThemeProvider = Provider<({ThemeData light, ThemeData dark})>((ref) {
  final palette =
      ref.watch(activeServerProvider)?.branding.palette ?? BrandPalette.empty;
  return (
    light: AppTheme.light(palette: palette),
    dark: AppTheme.dark(palette: palette),
  );
});

/// Theme mode. Follows the device unless overridden.
class ThemeModeState extends Notifier<ThemeMode> {
  @override
  ThemeMode build() => ThemeMode.system;

  void set(ThemeMode mode) => state = mode;
}

final themeModeProvider = NotifierProvider<ThemeModeState, ThemeMode>(
  ThemeModeState.new,
);

/// Active locale — null means "follow the device", resolved against the
/// generated `L.supportedLocales`.
class LocaleState extends Notifier<Locale?> {
  @override
  Locale? build() => null;

  void set(Locale? locale) => state = locale;
}

final localeProvider = NotifierProvider<LocaleState, Locale?>(LocaleState.new);
