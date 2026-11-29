import 'dart:math' as math;

/// A place a Limen server covers.
///
/// The real list comes from the connected server (`GET /api/server`), because
/// a server in another country covers different places and this app ships
/// centrally — see state/server_connection.dart. [kFallbackCities] below is
/// used only before any server has been reached, so the map is never pointed
/// at nowhere.
class CityConfig {
  const CityConfig({
    required this.id,
    required this.name,
    required this.lng,
    required this.lat,
    required this.zoom,
    this.boundsKm = 50,
  });

  final String id;

  /// Display name as the server gave it. Not an i18n key: place names are
  /// proper nouns, and a server's own places cannot be in this app's
  /// dictionaries anyway.
  final String name;

  /// Split into named fields rather than a pair, to avoid lng/lat order slips.
  final double lng;
  final double lat;
  final double zoom;

  /// Radius of the camera box around the centre. A UX constraint, not a data
  /// one — the tiles are worldwide.
  final double boundsKm;

  /// [[west, south], [east, north]].
  List<List<double>> boundsAround([double? km]) {
    final radius = km ?? boundsKm;
    final dLat = radius / 111.32;
    final dLng = radius / (111.32 * math.cos(lat * math.pi / 180));
    return [
      [lng - dLng, lat - dLat],
      [lng + dLng, lat + dLat],
    ];
  }
}

/// Pre-connection fallback: one neutral placeholder, the same entry the API
/// ships in apps/api/cities.example.json. Every real place comes from the
/// connected server, so no deployment's cities are compiled into the app.
const kFallbackCities = <String, CityConfig>{
  'example': CityConfig(
    id: 'example',
    name: 'Example City',
    lng: 0,
    lat: 0,
    zoom: 10,
  ),
};
