import 'package:flutter/foundation.dart';

/// Build-time configuration.
///
/// Note what is NOT here: the server this app talks to. Limen is a network of
/// independently operated servers and this app is published centrally, so the
/// address is chosen by the person using it at runtime and stored — see
/// state/server_connection.dart. Compiling it in would mean every operator
/// had to build and ship their own binaries.
///
/// Two escape hatches remain, both build-time on purpose:
///
///   flutter run --dart-define=DEFAULT_SERVER_URL=http://100.64.0.1:8000
///   flutter build --dart-define=LOCK_SERVER=https://limen.example.org
///
/// `String.fromEnvironment` is const, so these fold into the binary and behave
/// identically on iOS, Android and web.
abstract final class Env {
  const Env._();

  static const String _defaultServerUrlRaw = String.fromEnvironment(
    'DEFAULT_SERVER_URL',
  );

  /// Pre-fills the connect screen. A convenience for development against a
  /// local or tailnet server — it decides nothing, and the user can replace it.
  ///
  /// The default is platform-aware: an Android emulator reaches the host
  /// machine at 10.0.2.2, never at localhost, which is the single most common
  /// "why does it work on iOS but not Android" trap.
  static String get defaultServerUrl {
    if (_defaultServerUrlRaw.isNotEmpty) return _defaultServerUrlRaw;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8000';
    }
    return 'http://localhost:8000';
  }

  /// Pins this build to one server and hides the picker entirely.
  ///
  /// This is how an operator ships their own single-server app to their own
  /// App Store listing, rather than pointing people at the shared client. One
  /// codebase, two distribution models; empty means the shared client.
  static const String lockedServerUrl = String.fromEnvironment('LOCK_SERVER');

  /// Fallback tile source, used only before a server has been reached. The
  /// connected server names its own — OpenFreeMap serves OSM data with no API
  /// key and can be self-hosted, so no redeployer is forced through a vendor.
  static const String tileUrl = String.fromEnvironment(
    'TILE_URL',
    defaultValue: 'https://tiles.openfreemap.org/planet',
  );

  /// Fallback city, used only before a server has been reached.
  static const String cityId = String.fromEnvironment(
    'CITY_ID',
    defaultValue: 'example',
  );
}
