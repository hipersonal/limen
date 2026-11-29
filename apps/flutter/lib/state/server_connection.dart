import 'dart:convert';
import 'dart:ui' show Color;

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import '../api/models.dart';
import '../config/env.dart';
import '../data/server_url.dart';
import '../theme/tokens.dart' show LimenSchemes;
import 'layout_cache.dart';

/// Which Limen server this app is talking to.
///
/// Limen is a network of independently operated servers; this app is
/// published once and connects to whichever one the user names, the way a
/// Mastodon client does. The server then tells the app how to configure
/// itself — cities, locales, tiles — through `GET /api/server`.
///
/// Everything that endpoint returns is untrusted input from a stranger's
/// machine, so it is bounded on the way in ([ServerConnection.fromInfo])
/// rather than trusted at the point of use.

/// The highest `api_version` this build understands. A server reporting more
/// than this is refused with a clear message instead of being half-parsed.
const kSupportedApiVersion = 1;

const _prefsKey = 'limen.server';

/// Caps on server-supplied display text. Long enough for a real name, short
/// enough that a hostile server cannot push a wall of text into the UI.
const _maxNameLength = 80;
const _maxDescriptionLength = 300;

enum ServerStatus {
  /// Stored connection not yet read. Nothing should route on this.
  unknown,
  disconnected,
  connected,
}

enum ServerConnectFailure {
  invalidUrl,
  insecureUrl,
  unreachable,
  notALimenServer,
  incompatibleVersion,
}

class ServerCity {
  const ServerCity({
    required this.slug,
    required this.name,
    required this.lng,
    required this.lat,
    required this.zoom,
    required this.boundsKm,
  });

  final String slug;
  final String name;
  final double lng;
  final double lat;
  final double zoom;
  final double boundsKm;

  static ServerCity? fromOut(ServerCityOut out) {
    // A city outside real coordinate space would send the map somewhere
    // undefined. Drop it rather than render it.
    if (out.centerLat < -90 || out.centerLat > 90) return null;
    if (out.centerLng < -180 || out.centerLng > 180) return null;
    return ServerCity(
      slug: out.slug,
      name: _clamp(out.name, _maxNameLength),
      lng: out.centerLng,
      lat: out.centerLat,
      zoom: out.zoom.clamp(1, 22).toDouble(),
      // Optional in the schema, so a server may omit it.
      boundsKm: (out.boundsKm ?? 50).clamp(1, 20000).toDouble(),
    );
  }

  Map<String, dynamic> toJson() => {
    'slug': slug,
    'name': name,
    'lng': lng,
    'lat': lat,
    'zoom': zoom,
    'boundsKm': boundsKm,
  };

  static ServerCity fromJson(Map<String, dynamic> json) => ServerCity(
    slug: json['slug'] as String,
    name: json['name'] as String,
    lng: (json['lng'] as num).toDouble(),
    lat: (json['lat'] as num).toDouble(),
    zoom: (json['zoom'] as num).toDouble(),
    boundsKm: (json['boundsKm'] as num).toDouble(),
  );
}

/// How a deployment presents itself: its logo and its key colours.
///
/// The name lives on [ServerConnection] rather than here, because every
/// server has one — the API falls back to `LIMEN_SERVER_NAME` when the
/// operator leaves the field blank, so it is never absent. Everything in this
/// class IS absent until an operator sets it, and absent means "use Limen's
/// own design system", never a placeholder.
///
/// Counterpart on the web: apps/web/src/components/brand-mark.tsx for the
/// mark, and the `colors` half of apps/api/server/schemas.py's
/// `PublicBrandingOut`. Server contract: `GET /api/server` → `branding`.
/// A deployment's generated tonal palettes: family, then tone, then colour.
///
/// The ramps arrive generated, not seeded. The operator's three key colours
/// are turned into full ramps once, in the branding panel, by the design
/// system's own generator (packages/ui/src/lib/palette.ts), and this app
/// consumes the result. That is deliberate: a second implementation of the
/// colour maths here would be a second thing to keep in step, and two
/// clients of the same deployment could end up disagreeing about what its
/// brand looks like.
class BrandPalette {
  const BrandPalette(this._families);

  static const empty = BrandPalette(<String, Map<int, Color>>{});

  final Map<String, Map<int, Color>> _families;

  bool get isEmpty => _families.isEmpty;

  /// This deployment's colour for one tone, or null to keep Limen's — the
  /// shape [LimenSchemes.brandedLight] and its dark twin resolve against.
  Color? tone(String family, int tone) => _families[family]?[tone];

  /// Bounds what the server sent.
  ///
  /// Two rules beyond the obvious structural ones:
  ///
  /// * A colour must be exactly `#rrggbb`, the one form the API stores
  ///   (`PALETTE_COLOR` in apps/api/server/branding.py).
  /// * A family is kept only if it carries every tone the schemes ask of it
  ///   ([LimenSchemes.schemeTones]). Half a ramp would brand half a scheme,
  ///   which reads as a rendering fault rather than as a rejected input —
  ///   and the light and dark schemes draw on different tones, so a partial
  ///   ramp could brand one mode and not the other.
  ///
  /// Families the design system does not have are simply never asked for,
  /// so they need no rejecting: the generated schemes are the allowlist.
  static BrandPalette fromJson(Map<String, dynamic>? raw) {
    if (raw == null || raw.isEmpty) return empty;
    final families = <String, Map<int, Color>>{};
    for (final entry in LimenSchemes.schemeTones.entries) {
      final ramp = raw[entry.key];
      if (ramp is! Map) continue;
      final tones = <int, Color>{};
      for (final tone in entry.value) {
        final color = _hexColor(ramp['$tone']);
        if (color == null) break;
        tones[tone] = color;
      }
      if (tones.length == entry.value.length) families[entry.key] = tones;
    }
    return families.isEmpty ? empty : BrandPalette(families);
  }

  /// What was kept, back as JSON, so a stored record round-trips through the
  /// same bounding on the next launch rather than being trusted.
  Map<String, dynamic> toJson() => {
    for (final family in _families.entries)
      family.key: {
        for (final tone in family.value.entries)
          '${tone.key}': _toHex(tone.value),
      },
  };

  static final _hexPattern = RegExp(r'^#[0-9a-fA-F]{6}$');

  static Color? _hexColor(Object? raw) {
    if (raw is! String || !_hexPattern.hasMatch(raw)) return null;
    return Color(0xFF000000 | int.parse(raw.substring(1), radix: 16));
  }

  static String _toHex(Color color) =>
      '#${(color.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
}

class ServerBranding {
  const ServerBranding({this.logoUrl, this.palette = BrandPalette.empty});

  static const empty = ServerBranding();

  /// Absolute URL of the uploaded logo, already checked to live on the
  /// server's own origin. Null when none was uploaded.
  final Uri? logoUrl;

  /// The tonal palettes this deployment generated from its key colours.
  /// Empty means the operator generated none, which is when the app keeps
  /// Limen's own — see theme/app_theme.dart.
  final BrandPalette palette;

  bool get hasPalette => !palette.isEmpty;

  /// Bounds what the server said, on the same principle as the rest of this
  /// file: a field that does not look right is dropped, not trusted.
  ///
  /// A logo URL must land on [origin]. The contract says it is a path on
  /// this server, but a hostile — or merely misconfigured — deployment could
  /// answer with `https://tracker.example/pixel.png`, and the app fetching
  /// it would hand a third party the IP of everyone who opens the home
  /// screen. Same-origin is the whole mitigation.
  ///
  /// `colors` is deliberately unread: those are the operator's seeds, and
  /// what this app renders is what they were generated into. Reading them
  /// would be inviting a second opinion about the brand.
  static ServerBranding fromOut(Uri origin, PublicBrandingOut? out) {
    if (out == null) return empty;
    return ServerBranding(
      logoUrl: _assetUrl(origin, out.logoUrl),
      palette: BrandPalette.fromJson(out.palette),
      // `favicon_url` is deliberately unread. A favicon is a browser-document
      // concern; iOS and Android have no such thing, and on a Flutter web
      // build the icon is declared in web/index.html before this app's first
      // frame. The operator's favicon is the web client's to honour.
    );
  }

  static Uri? _assetUrl(Uri origin, String? raw) {
    if (raw == null || raw.isEmpty) return null;
    final parsed = Uri.tryParse(raw);
    if (parsed == null) return null;
    final resolved = origin.resolveUri(parsed);
    if (resolved.scheme != origin.scheme ||
        resolved.host != origin.host ||
        resolved.port != origin.port) {
      return null;
    }
    return resolved;
  }

  Map<String, dynamic> toJson() => {
    if (logoUrl != null) 'logoUrl': logoUrl.toString(),
    if (!palette.isEmpty) 'palette': palette.toJson(),
  };

  /// Re-reads a stored record. Cached branding is re-bounded rather than
  /// trusted: it was written by a past build, whose rules may have been
  /// looser, and [origin] may since have changed under a pinned build.
  static ServerBranding fromJson(Uri origin, Map<String, dynamic>? json) {
    if (json == null) return empty;
    return ServerBranding(
      logoUrl: _assetUrl(origin, json['logoUrl'] as String?),
      palette: BrandPalette.fromJson(json['palette'] as Map<String, dynamic>?),
    );
  }
}

class ServerConnection {
  const ServerConnection({
    required this.origin,
    required this.name,
    required this.description,
    required this.defaultLocale,
    required this.locales,
    required this.cities,
    required this.defaultCity,
    required this.tileUrl,
    required this.signup,
    this.branding = ServerBranding.empty,
  });

  final Uri origin;
  final String name;
  final String description;
  final String defaultLocale;
  final List<String> locales;
  final List<ServerCity> cities;
  final String defaultCity;
  final String tileUrl;
  final String signup;

  /// How this deployment presents itself. Per-server by construction: it is
  /// a field of the connection, so changing server replaces it wholesale and
  /// no part of one deployment's identity can survive into another's.
  final ServerBranding branding;

  /// Namespaces this server's stored data. Two servers must never share a
  /// cache entry.
  String get key => serverKey(origin);

  /// Bounds everything the server said before it reaches the rest of the app.
  ///
  /// The same discipline the layout binding already uses — skip what you do
  /// not understand, fall back on what looks wrong — applied to the metadata
  /// itself. Here it is a security property rather than forward compatibility.
  factory ServerConnection.fromInfo(Uri origin, ServerInfoOut info) {
    final cities = info.cities
        .map(ServerCity.fromOut)
        .whereType<ServerCity>()
        .toList();

    // A server chooses the tile host, which means it sees the map viewport of
    // everyone using it. That is inherent to letting it configure the map;
    // requiring TLS at least keeps the network in between out of it.
    final tileUrl = info.tileUrl.startsWith('https://')
        ? info.tileUrl
        : Env.tileUrl;

    return ServerConnection(
      origin: origin,
      name: _clamp(info.name, _maxNameLength),
      description: _clamp(info.description, _maxDescriptionLength),
      defaultLocale: info.defaultLocale,
      locales: info.locales,
      cities: cities,
      // Falling back to the first city keeps the map pointed somewhere real
      // if the server names a default it did not list.
      defaultCity: cities.any((c) => c.slug == info.defaultCity)
          ? info.defaultCity
          : (cities.isEmpty ? Env.cityId : cities.first.slug),
      tileUrl: tileUrl,
      signup: info.signup,
      branding: ServerBranding.fromOut(origin, info.branding),
    );
  }

  Map<String, dynamic> toJson() => {
    'origin': origin.toString(),
    'name': name,
    'description': description,
    'defaultLocale': defaultLocale,
    'locales': locales,
    'cities': cities.map((c) => c.toJson()).toList(),
    'defaultCity': defaultCity,
    'tileUrl': tileUrl,
    'signup': signup,
    'branding': branding.toJson(),
  };

  static ServerConnection? fromJson(Map<String, dynamic> json) {
    final origin = normalizeServerUrl(json['origin'] as String? ?? '');
    if (origin == null) return null;
    return ServerConnection(
      origin: origin,
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      defaultLocale: json['defaultLocale'] as String? ?? 'es',
      locales: (json['locales'] as List<dynamic>? ?? []).cast<String>(),
      cities: (json['cities'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(ServerCity.fromJson)
          .toList(),
      defaultCity: json['defaultCity'] as String? ?? Env.cityId,
      tileUrl: json['tileUrl'] as String? ?? Env.tileUrl,
      signup: json['signup'] as String? ?? 'invite',
      branding: ServerBranding.fromJson(
        origin,
        json['branding'] as Map<String, dynamic>?,
      ),
    );
  }
}

class ServerConnectionState {
  const ServerConnectionState({
    required this.status,
    this.connection,
    this.locked = false,
  });

  final ServerStatus status;
  final ServerConnection? connection;

  /// This build is pinned to one server: the picker is unreachable and
  /// "change server" is hidden.
  final bool locked;
}

/// The server this build is pinned to, if any.
///
/// Reads [Env.lockedServerUrl] in production. A provider rather than a direct
/// read so tests can exercise a pinned build without a `--dart-define`, which
/// would otherwise apply to every test in the run.
final lockedServerUrlProvider = Provider<String>((ref) => Env.lockedServerUrl);

/// Builds a throwaway client for asking a candidate server who it is.
///
/// Deliberately not [dioProvider]: that one is built FROM the active
/// connection, so probing a candidate through it would be circular. A
/// provider so tests can supply a stub.
final probeClientProvider = Provider<Dio Function(Uri origin)>(
  (ref) =>
      (origin) => Dio(
        BaseOptions(
          baseUrl: origin.toString(),
          connectTimeout: const Duration(seconds: 8),
          receiveTimeout: const Duration(seconds: 8),
          headers: const {'Accept': 'application/json'},
        ),
      ),
);

class ServerConnectionNotifier extends Notifier<ServerConnectionState> {
  /// Every state write after an `await` goes through here.
  ///
  /// [_restore] and [connect] both span async gaps, and the provider can be
  /// disposed inside one — app teardown, or an invalidation. Writing `state`
  /// on a disposed Notifier throws, which would surface as a crash on a race
  /// nobody can reproduce.
  void _emit(ServerConnectionState next) {
    if (!ref.mounted) return;
    state = next;
  }

  String get _lockedUrl => ref.read(lockedServerUrlProvider);
  bool get _isLocked => _lockedUrl.isNotEmpty;

  @override
  ServerConnectionState build() {
    Future.microtask(_restore);
    return ServerConnectionState(
      status: ServerStatus.unknown,
      locked: _isLocked,
    );
  }

  Future<void> _restore() async {
    // Captured before the first await. `Ref` cannot be read once the provider
    // is disposed, and everything below sits on the far side of an async gap —
    // reading it there throws on a race that is invisible until it happens.
    final lockedUrl = _lockedUrl;
    final client = ref.read(probeClientProvider);

    final stored = await _readStored();
    if (!ref.mounted) return;

    if (lockedUrl.isNotEmpty) {
      final locked = normalizeServerUrl(lockedUrl);
      // A stored record from a different server is stale by definition in a
      // pinned build — the binary changed under it.
      if (stored != null && locked != null && stored.origin == locked) {
        _emit(
          ServerConnectionState(
            status: ServerStatus.connected,
            connection: stored,
            locked: true,
          ),
        );
        return;
      }
      if (locked != null) {
        final result = await _probe(client, locked);
        if (!ref.mounted) return;
        if (result != null) {
          await _persist(result);
          _emit(
            ServerConnectionState(
              status: ServerStatus.connected,
              connection: result,
              locked: true,
            ),
          );
          return;
        }
      }
      // Pinned but unreachable on first launch: there is nothing cached to
      // fall back to, so the connect screen shows a retry with no input.
      _emit(
        const ServerConnectionState(
          status: ServerStatus.disconnected,
          locked: true,
        ),
      );
      return;
    }

    _emit(
      stored == null
          ? const ServerConnectionState(status: ServerStatus.disconnected)
          : ServerConnectionState(
              status: ServerStatus.connected,
              connection: stored,
            ),
    );
  }

  /// Resolves [input], asks the server who it is, and connects on success.
  ///
  /// Returns null on success, or the reason it failed. Returning rather than
  /// throwing keeps every outcome visible at the call site — this runs behind
  /// a text field where each failure needs its own message.
  Future<ServerConnectFailure?> connect(String input) async {
    final parsed = parseServerUrl(input);
    if (!parsed.isValid) {
      return switch (parsed.problem!) {
        ServerUrlProblem.insecure => ServerConnectFailure.insecureUrl,
        _ => ServerConnectFailure.invalidUrl,
      };
    }
    final origin = parsed.origin!;

    final client = ref.read(probeClientProvider);

    final ServerInfoOut info;
    try {
      info = await _fetchInfo(client, origin);
    } on DioException catch (error) {
      return switch (error.type) {
        DioExceptionType.connectionError ||
        DioExceptionType.connectionTimeout ||
        DioExceptionType.receiveTimeout ||
        DioExceptionType.sendTimeout => ServerConnectFailure.unreachable,
        // Answered, but not with something this client can read.
        _ => ServerConnectFailure.notALimenServer,
      };
    } catch (_) {
      // Reached something that returned a body of the wrong shape.
      return ServerConnectFailure.notALimenServer;
    }

    if (info.software != 'limen') {
      return ServerConnectFailure.notALimenServer;
    }
    if (info.apiVersion > kSupportedApiVersion) {
      return ServerConnectFailure.incompatibleVersion;
    }

    final connection = ServerConnection.fromInfo(origin, info);
    await _persist(connection);
    _emit(
      ServerConnectionState(
        status: ServerStatus.connected,
        connection: connection,
        locked: false,
      ),
    );
    return null;
  }

  /// Forgets the current server and everything cached from it.
  Future<void> disconnect() async {
    if (_isLocked) return;
    final current = state.connection;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_prefsKey);
    } catch (_) {
      // Best effort; the state change below is what the app acts on.
    }
    if (current != null) {
      // Otherwise the next server would inherit this one's layouts.
      await purgeServerCache(current.key);
    }
    _emit(const ServerConnectionState(status: ServerStatus.disconnected));
  }

  /// Re-reads the pinned server. Only meaningful in a locked build, where the
  /// connect screen offers a retry rather than an address field.
  Future<void> retryLocked() async {
    if (!_isLocked) return;
    _emit(ServerConnectionState(status: ServerStatus.unknown, locked: true));
    await _restore();
  }

  /// Asks a candidate server who it is, through a client the caller read
  /// from [probeClientProvider] while the provider was still alive.
  Future<ServerInfoOut> _fetchInfo(Dio Function(Uri) client, Uri origin) async {
    final dio = client(origin);
    try {
      return await LimenApiClient(dio).getServerInfo();
    } finally {
      dio.close();
    }
  }

  Future<ServerConnection?> _probe(Dio Function(Uri) client, Uri origin) async {
    try {
      final info = await _fetchInfo(client, origin);
      if (info.software != 'limen') return null;
      if (info.apiVersion > kSupportedApiVersion) return null;
      return ServerConnection.fromInfo(origin, info);
    } catch (_) {
      return null;
    }
  }

  Future<ServerConnection?> _readStored() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_prefsKey);
      if (raw == null) return null;
      final parsed = jsonDecode(raw);
      if (parsed is! Map<String, dynamic>) return null;
      return ServerConnection.fromJson(parsed);
    } catch (_) {
      return null;
    }
  }

  Future<void> _persist(ServerConnection connection) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefsKey, jsonEncode(connection.toJson()));
    } catch (_) {
      // Storage is an optimization; the session still works without it.
    }
  }
}

final serverConnectionProvider =
    NotifierProvider<ServerConnectionNotifier, ServerConnectionState>(
      ServerConnectionNotifier.new,
    );

/// The connected server, or null. Everything host-specific reads this.
final activeServerProvider = Provider<ServerConnection?>(
  (ref) => ref.watch(serverConnectionProvider).connection,
);

String _clamp(String value, int max) =>
    value.length <= max ? value : '${value.substring(0, max - 1)}…';
