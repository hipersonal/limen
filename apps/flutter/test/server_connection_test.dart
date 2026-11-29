import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:limen/api/models.dart';
import 'package:limen/state/layout_cache.dart';
import 'package:limen/state/server_connection.dart';
import 'package:limen/theme/tokens.dart' show LimenSchemes;

/// Answers `GET /api/server` with a canned body, or fails like an offline
/// device. A real socket would make these depend on what is listening locally.
class _ServerStub implements HttpClientAdapter {
  _ServerStub({this.body});

  /// Null means unreachable.
  final Object? body;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (body == null) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    return ResponseBody.fromString(
      body is String ? body as String : jsonEncode(body),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

Map<String, dynamic> _info({
  String software = 'limen',
  int apiVersion = 1,
  String name = 'Limen Barcelona',
  List<Map<String, dynamic>>? cities,
  String defaultCity = 'bcn',
  String tileUrl = 'https://tiles.openfreemap.org/planet',
  Map<String, dynamic>? branding,
}) => {
  'branding': ?branding,
  'software': software,
  'api_version': apiVersion,
  'name': name,
  'description': 'Mercado de barrio.',
  'default_locale': 'es',
  'locales': ['es', 'en'],
  'cities':
      cities ??
      [
        {
          'slug': 'bcn',
          'name': 'Barcelona',
          'country_code': 'AR',
          'center_lng': -58.3816,
          'center_lat': -34.6037,
          'zoom': 13.0,
          'bounds_km': 50.0,
        },
      ],
  'default_city': defaultCity,
  'tile_url': tileUrl,
  'signup': 'invite',
};

ProviderContainer _container(_ServerStub stub, {String locked = ''}) {
  final container = ProviderContainer(
    overrides: [
      lockedServerUrlProvider.overrideWithValue(locked),
      probeClientProvider.overrideWithValue(
        (origin) =>
            Dio(BaseOptions(baseUrl: origin.toString()))
              ..httpClientAdapter = stub,
      ),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

/// Reads the provider (which is what schedules the restore) and waits for it
/// to resolve. The stored-connection read is async, so one microtask turn is
/// not enough.
Future<ServerConnectionState> _settle(ProviderContainer container) async {
  for (var i = 0; i < 100; i++) {
    final state = container.read(serverConnectionProvider);
    if (state.status != ServerStatus.unknown) return state;
    await Future<void>.delayed(const Duration(milliseconds: 1));
  }
  return container.read(serverConnectionProvider);
}

PublishedLayoutOut _layout() => PublishedLayoutOut(
  pageType: 'mobile-home',
  blocks: const [LayoutBlock(id: 'feed', visible: true, options: {})],
  publishedAt: DateTime.utc(2026, 8, 22),
);

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('connect', () {
    test(
      'stores the connection and configures from what the server said',
      () async {
        final container = _container(_ServerStub(body: _info()));
        final notifier = container.read(serverConnectionProvider.notifier);

        expect(await notifier.connect('limen.example.org'), isNull);

        final state = container.read(serverConnectionProvider);
        expect(state.status, ServerStatus.connected);
        expect(state.connection!.name, 'Limen Barcelona');
        // Typed without a scheme — https assumed, no trailing slash.
        expect(
          state.connection!.origin.toString(),
          'https://limen.example.org',
        );
        expect(state.connection!.cities.single.slug, 'bcn');
        expect(state.connection!.defaultCity, 'bcn');
      },
    );

    test('survives a restart', () async {
      final first = _container(_ServerStub(body: _info()));
      await first
          .read(serverConnectionProvider.notifier)
          .connect('limen.example.org');

      // A fresh container is a fresh launch; the stub is offline to prove the
      // stored record is what is being read, not a new fetch.
      final second = _container(_ServerStub());
      final state = await _settle(second);
      expect(state.status, ServerStatus.connected);
      expect(state.connection!.name, 'Limen Barcelona');
    });

    test('refuses a URL that is not one, without a request', () async {
      final container = _container(_ServerStub(body: _info()));
      final notifier = container.read(serverConnectionProvider.notifier);

      expect(
        await notifier.connect('not a url at all'),
        ServerConnectFailure.invalidUrl,
      );
      expect(
        await notifier.connect('http://limen.example.org'),
        ServerConnectFailure.insecureUrl,
      );
      expect(
        container.read(serverConnectionProvider).status,
        isNot(ServerStatus.connected),
      );
    });

    test('refuses something that answers but is not Limen', () async {
      final container = _container(
        _ServerStub(body: {'message': 'hello from some other api'}),
      );
      expect(
        await container
            .read(serverConnectionProvider.notifier)
            .connect('limen.example.org'),
        ServerConnectFailure.notALimenServer,
      );
    });

    test('refuses a server newer than this build understands', () async {
      final container = _container(
        _ServerStub(body: _info(apiVersion: kSupportedApiVersion + 1)),
      );
      expect(
        await container
            .read(serverConnectionProvider.notifier)
            .connect('limen.example.org'),
        ServerConnectFailure.incompatibleVersion,
      );
    });

    test('reports an unreachable server as such', () async {
      final container = _container(_ServerStub());
      expect(
        await container
            .read(serverConnectionProvider.notifier)
            .connect('limen.example.org'),
        ServerConnectFailure.unreachable,
      );
    });
  });

  group('untrusted server metadata', () {
    test('drops cities outside real coordinate space', () async {
      final container = _container(
        _ServerStub(
          body: _info(
            cities: [
              {
                'slug': 'nowhere',
                'name': 'Nowhere',
                'country_code': 'XX',
                'center_lng': 999.0,
                'center_lat': 91.0,
                'zoom': 13.0,
              },
              {
                'slug': 'bcn',
                'name': 'Barcelona',
                'country_code': 'AR',
                'center_lng': -58.3816,
                'center_lat': -34.6037,
                'zoom': 13.0,
              },
            ],
            defaultCity: 'nowhere',
          ),
        ),
      );
      await container
          .read(serverConnectionProvider.notifier)
          .connect('limen.example.org');

      final connection = container.read(activeServerProvider)!;
      expect(connection.cities.map((c) => c.slug), ['bcn']);
      // The named default was dropped, so it falls back to a real city rather
      // than pointing the map at nothing.
      expect(connection.defaultCity, 'bcn');
    });

    test('refuses a plaintext tile host', () async {
      final container = _container(
        _ServerStub(body: _info(tileUrl: 'http://tiles.attacker.example')),
      );
      await container
          .read(serverConnectionProvider.notifier)
          .connect('limen.example.org');
      expect(
        container.read(activeServerProvider)!.tileUrl,
        isNot(contains('attacker')),
      );
    });

    test(
      'caps display text a hostile server could flood the UI with',
      () async {
        final container = _container(_ServerStub(body: _info(name: 'x' * 500)));
        await container
            .read(serverConnectionProvider.notifier)
            .connect('limen.example.org');
        expect(
          container.read(activeServerProvider)!.name.length,
          lessThanOrEqualTo(80),
        );
      },
    );
  });

  group('per-server isolation', () {
    test('one server never reads another\'s cached layout', () async {
      await writeCachedLayout('a.example', _layout());

      expect(await readCachedLayout('a.example', 'mobile-home'), isNotNull);
      // The whole reason the cache key carries the server.
      expect(await readCachedLayout('b.example', 'mobile-home'), isNull);
    });

    test('disconnecting purges what that server cached', () async {
      await writeCachedLayout('a.example', _layout());

      final container = _container(_ServerStub(body: _info()));
      await container
          .read(serverConnectionProvider.notifier)
          .connect('a.example');
      await container.read(serverConnectionProvider.notifier).disconnect();

      expect(
        container.read(serverConnectionProvider).status,
        ServerStatus.disconnected,
      );
      expect(await readCachedLayout('a.example', 'mobile-home'), isNull);
    });
  });

  group('pinned build', () {
    test('connects to its own server with no picker', () async {
      final container = _container(
        _ServerStub(body: _info()),
        locked: 'https://limen.example.org',
      );
      final state = await _settle(container);
      expect(state.locked, isTrue);
      expect(state.status, ServerStatus.connected);
    });

    test('refuses to disconnect', () async {
      final container = _container(
        _ServerStub(body: _info()),
        locked: 'https://limen.example.org',
      );
      await _settle(container);
      await container.read(serverConnectionProvider.notifier).disconnect();

      expect(
        container.read(serverConnectionProvider).status,
        ServerStatus.connected,
      );
    });
  });
  group('branding', () {
    /// A ramp covering every tone the schemes ask of a family
    /// ([LimenSchemes.schemeTones]), which is what a real server sends — the
    /// panel generates and stores whole families at a time.
    Map<String, String> ramp(String family, String color) => {
      for (final tone in LimenSchemes.schemeTones[family]!) '$tone': color,
    };

    /// A payload shaped like the real one: a server-relative,
    /// content-versioned asset path (see `_asset_url` in
    /// apps/api/server/api.py), the operator's seeds, and the ramps those
    /// seeds were generated into.
    Map<String, dynamic> branding({
      String? logo = '/api/server/branding/logo?v=abc123',
      Map<String, dynamic>? palette,
    }) => {
      'logo_url': logo,
      'favicon_url': null,
      'colors': {
        'primary': '#c0392b',
        'secondary': '#2d9c5a',
        'neutral': '#6b6b60',
      },
      'palette': palette ?? {'primary': ramp('primary', '#c0392b')},
    };

    Future<ServerBranding> connected(Map<String, dynamic>? payload) async {
      final container = _container(_ServerStub(body: _info(branding: payload)));
      await container
          .read(serverConnectionProvider.notifier)
          .connect('limen.example.org');
      return container.read(serverConnectionProvider).connection!.branding;
    }

    test('loads the logo and the generated palette', () async {
      final brand = await connected(branding());

      // Resolved against the origin: the server sends a path, the app needs
      // something it can fetch.
      expect(
        brand.logoUrl.toString(),
        'https://limen.example.org/api/server/branding/logo?v=abc123',
      );
      expect(brand.palette.tone('primary', 40), const Color(0xFFC0392B));
      expect(brand.hasPalette, isTrue);
    });

    test('a server that sends no branding keeps Limen\'s own', () async {
      final brand = await connected(null);
      expect(brand.logoUrl, isNull);
      expect(brand.hasPalette, isFalse);
    });

    test('a server that generated no palette keeps Limen\'s own', () async {
      // The operator set key colours but never pressed Regenerate. Seeds
      // alone are not a brand: this app renders ramps, and there are none.
      final brand = await connected(branding(palette: {}));
      expect(brand.hasPalette, isFalse);
      expect(brand.logoUrl, isNotNull);
    });

    test('a family the schemes never read is ignored', () async {
      final brand = await connected(
        branding(palette: {'surface-tint': ramp('primary', '#c0392b')}),
      );
      expect(brand.hasPalette, isFalse);
    });

    test('an ungenerated family keeps Limen\'s own', () async {
      final brand = await connected(
        branding(palette: {'primary': ramp('primary', '#c0392b')}),
      );
      expect(brand.palette.tone('primary', 40), const Color(0xFFC0392B));
      expect(brand.palette.tone('secondary', 40), isNull);
      expect(brand.palette.tone('neutral', 90), isNull);
    });

    test('a colour that is not #rrggbb drops its whole family', () async {
      for (final bad in ['red', '#fff', '#12345', 'c0392b', '', '#1234567']) {
        final tainted = ramp('primary', '#c0392b')..['40'] = bad;
        final brand = await connected(branding(palette: {'primary': tainted}));
        expect(
          brand.palette.tone('primary', 90),
          isNull,
          reason: 'should have dropped the family over "$bad"',
        );
      }
    });

    test('half a ramp is not applied at all', () async {
      // Half-branding reads as a rendering fault rather than as a rejected
      // input, and the light and dark schemes draw on different tones — a
      // partial ramp could brand one mode and leave the other alone.
      final partial = ramp('primary', '#c0392b')..remove('80');
      final brand = await connected(branding(palette: {'primary': partial}));
      expect(brand.hasPalette, isFalse);
    });

    test('a logo hosted anywhere but this server is refused', () async {
      // The point is not tidiness. Fetching this would hand a third party the
      // IP of everyone who opens the home screen.
      for (final elsewhere in [
        'https://tracker.example/pixel.png',
        'http://limen.example.org/api/server/branding/logo',
        'https://limen.example.org:8443/api/server/branding/logo',
        '//tracker.example/pixel.png',
      ]) {
        final brand = await connected(branding(logo: elsewhere));
        expect(brand.logoUrl, isNull, reason: 'should have refused $elsewhere');
      }
    });

    test('survives a restart', () async {
      final first = _container(_ServerStub(body: _info(branding: branding())));
      await first
          .read(serverConnectionProvider.notifier)
          .connect('limen.example.org');

      // Offline stub: whatever comes back was read from storage, not fetched.
      final second = _container(_ServerStub());
      final brand = (await _settle(second)).connection!.branding;
      expect(
        brand.logoUrl.toString(),
        'https://limen.example.org/api/server/branding/logo?v=abc123',
      );
      expect(brand.palette.tone('primary', 40), const Color(0xFFC0392B));
    });

    test('a stored record is re-bounded, not trusted', () async {
      // A past build — or a tampered-with store — could hold a logo pointing
      // somewhere else. Reading it back must apply today's rules.
      SharedPreferences.setMockInitialValues({
        'limen.server': jsonEncode({
          'origin': 'https://limen.example.org',
          'name': 'Limen Barcelona',
          'description': '',
          'defaultLocale': 'es',
          'locales': ['es'],
          'cities': [],
          'defaultCity': 'bcn',
          'tileUrl': 'https://tiles.openfreemap.org/planet',
          'signup': 'invite',
          'branding': {
            'logoUrl': 'https://tracker.example/pixel.png',
            'palette': {
              'primary': {'40': 'not-a-colour'},
            },
          },
        }),
      });

      final brand = (await _settle(
        _container(_ServerStub()),
      )).connection!.branding;
      expect(brand.logoUrl, isNull);
      expect(brand.hasPalette, isFalse);
    });

    test('changing server replaces the branding wholesale', () async {
      final container = _container(
        _ServerStub(body: _info(branding: branding())),
      );
      final notifier = container.read(serverConnectionProvider.notifier);
      await notifier.connect('limen.example.org');
      expect(
        container
            .read(serverConnectionProvider)
            .connection!
            .branding
            .hasPalette,
        isTrue,
      );

      await notifier.disconnect();
      expect(container.read(activeServerProvider), isNull);
    });
  });
}
