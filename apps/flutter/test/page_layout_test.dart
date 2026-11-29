import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:limen/api/dio_provider.dart';
import 'package:limen/api/models.dart';
import 'package:limen/data/page_blocks.dart';
import 'package:limen/features/home/home_screen.dart';
import 'package:limen/l10n/app_localizations.dart';
import 'package:limen/state/layout_cache.dart';
import 'package:limen/state/server_connection.dart';
import 'package:limen/ui/ui.dart';

/// Serves a canned `/api/layouts/...` body, or fails like an offline device.
///
/// A real socket would make these tests depend on whether something happens to
/// be listening on the dev port.
class _StubAdapter implements HttpClientAdapter {
  _StubAdapter({this.body});

  /// Null means "offline" — every request errors.
  final Map<String, dynamic>? body;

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
      jsonEncode(body),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

/// The connection these tests run against. Layout state is per-server now, so
/// the screen needs one before it will fetch or cache anything.
final _testServer = ServerConnection(
  origin: Uri.parse('http://stub'),
  name: 'Stub',
  description: '',
  defaultLocale: 'es',
  locales: const ['es'],
  cities: const [
    ServerCity(
      slug: 'bcn',
      name: 'Barcelona',
      lng: -58.3816,
      lat: -34.6037,
      zoom: 13,
      boundsKm: 50,
    ),
    ServerCity(
      slug: 'la',
      name: 'Los Angeles',
      lng: -118.2437,
      lat: 34.0522,
      zoom: 12,
      boundsKm: 50,
    ),
  ],
  defaultCity: 'bcn',
  tileUrl: 'https://tiles.openfreemap.org/planet',
  signup: 'invite',
);

Widget _app(_StubAdapter adapter) {
  final dio = Dio(BaseOptions(baseUrl: 'http://stub'))
    ..httpClientAdapter = adapter;

  return ProviderScope(
    overrides: [
      dioProvider.overrideWithValue(dio),
      activeServerProvider.overrideWithValue(_testServer),
    ],
    child: MaterialApp(
      locale: const Locale('es'),
      supportedLocales: L.supportedLocales,
      localizationsDelegates: const [
        L.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: const HomeScreen(),
    ),
  );
}

/// A published-layout body. Every block here is map-less on purpose: the map
/// block is a maplibre platform view, which needs a real engine surface.
Map<String, dynamic> _published(List<Map<String, dynamic>> blocks) => {
  'page_type': kMobileHomePageType,
  'blocks': blocks,
  'published_at': '2026-08-21T10:00:00Z',
};

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('block option reads', () {
    test('falls back rather than throwing on anything unexpected', () {
      expect(blockOption(null, 'cardSize', 'rg'), 'rg');
      expect(blockOption({}, 'cardSize', 'rg'), 'rg');
      expect(blockOption({'cardSize': 'sm'}, 'cardSize', 'rg'), 'sm');
      // A newer server sending a type this build does not expect must not
      // crash a shipped app — it degrades to the fallback.
      expect(blockOption({'cardSize': 7}, 'cardSize', 'rg'), 'rg');
      expect(
        blockOption({'showDirectory': 'yes'}, 'showDirectory', true),
        true,
      );
    });
  });

  group('layout cache', () {
    test('round-trips blocks and revalidates on published_at', () async {
      final layout = PublishedLayoutOut(
        pageType: kMobileHomePageType,
        blocks: const [LayoutBlock(id: 'feed', visible: true, options: {})],
        publishedAt: DateTime.utc(2026, 8, 21, 10),
      );
      await writeCachedLayout(_testServer.key, layout);

      final cached = await readCachedLayout(
        _testServer.key,
        kMobileHomePageType,
      );
      expect(cached, isNotNull);
      expect(cached!.blocks.single.id, 'feed');

      // Same stamp — the rendered tree can be left alone.
      expect(
        isSameLayout(
          cachedBlocks: cached.blocks,
          cachedPublishedAt: cached.publishedAt,
          fetched: layout,
        ),
        isTrue,
      );

      // A publish advances the stamp, which is what busts every client.
      expect(
        isSameLayout(
          cachedBlocks: cached.blocks,
          cachedPublishedAt: cached.publishedAt,
          fetched: PublishedLayoutOut(
            pageType: kMobileHomePageType,
            blocks: layout.blocks,
            publishedAt: DateTime.utc(2026, 8, 21, 11),
          ),
        ),
        isFalse,
      );
    });

    test('a miss is null, never a throw', () async {
      expect(await readCachedLayout(_testServer.key, 'never-written'), isNull);
      SharedPreferences.setMockInitialValues({
        'limen.layout.stub.mobile-home': 'not json{',
      });
      expect(
        await readCachedLayout(_testServer.key, kMobileHomePageType),
        isNull,
      );
    });
  });

  group('home screen composition', () {
    testWidgets('fresh: renders the published order and honours visibility', (
      tester,
    ) async {
      final adapter = _StubAdapter(
        body: _published([
          {'id': 'feed', 'visible': true, 'options': {}},
          {'id': 'citySwitcher', 'visible': false, 'options': {}},
        ]),
      );
      await tester.pumpWidget(_app(adapter));
      await tester.pumpAndSettle();

      // Feed placed, city switcher published but hidden.
      expect(find.text('Cerca tuyo'), findsOneWidget);
      expect(find.byType(LimenSegmented<String>), findsNothing);
      // Fresh — no fallback notice.
      expect(find.byIcon(Icons.cloud_off), findsNothing);
    });

    testWidgets('an unknown block id is skipped, not fatal', (tester) async {
      // An older app against a newer catalog: it must render what it knows.
      final adapter = _StubAdapter(
        body: _published([
          {'id': 'somethingNewerThanThisBuild', 'visible': true, 'options': {}},
          {'id': 'citySwitcher', 'visible': true, 'options': {}},
        ]),
      );
      await tester.pumpWidget(_app(adapter));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.byType(LimenSegmented<String>), findsOneWidget);
    });

    testWidgets('cached: offline renders the last layout seen, with a notice', (
      tester,
    ) async {
      SharedPreferences.setMockInitialValues({
        'limen.layout.stub.mobile-home': jsonEncode({
          'blocks': [
            {'id': 'citySwitcher', 'visible': true, 'options': {}},
          ],
          'published_at': '2026-08-20T09:00:00Z',
          'fetchedAt': '2026-08-20T09:00:00Z',
        }),
      });

      await tester.pumpWidget(_app(_StubAdapter()));
      await tester.pumpAndSettle();

      expect(find.byType(LimenSegmented<String>), findsOneWidget);
      // The cached layout has no feed; the seed does. Proves the cache won.
      expect(find.text('Cerca tuyo'), findsNothing);
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    });

    testWidgets('seed: a cold install with the API down is never blank', (
      tester,
    ) async {
      await tester.pumpWidget(_app(_StubAdapter()));
      // Explicit pumps rather than pumpAndSettle: this is the one layout that
      // includes the map, and the map's style comes from a real asset load
      // that never completes inside the fake-async zone a widget test runs
      // in, so its loading spinner animates forever and pumpAndSettle times
      // out. (The provider itself resolves normally off the fake clock — see
      // the map style tests.) The map is a platform view and cannot render
      // here regardless; what matters here is that the seed tier produces
      // content rather than a blank screen.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.byType(LimenSegmented<String>), findsOneWidget);
      expect(find.text('Cerca tuyo'), findsOneWidget);
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    });

    testWidgets('hiding the map drops the sheet for a full-height column', (
      tester,
    ) async {
      final adapter = _StubAdapter(
        body: _published([
          {'id': 'map', 'visible': false, 'options': {}},
          {'id': 'citySwitcher', 'visible': true, 'options': {}},
        ]),
      );
      await tester.pumpWidget(_app(adapter));
      await tester.pumpAndSettle();

      expect(find.byType(DraggableScrollableSheet), findsNothing);
      expect(find.byType(LimenSegmented<String>), findsOneWidget);
    });
  });

  group('category grid treatments (design option 1h)', () {
    // The three treatments are an operator choice, not a build decision, so
    // each has to render from the same published block.
    for (final treatment in ['pills', 'cards', 'tiles']) {
      testWidgets('renders the $treatment treatment', (tester) async {
        final adapter = _StubAdapter(
          body: _published([
            {
              'id': 'categories',
              'visible': true,
              'options': {'treatment': treatment},
            },
          ]),
        );
        await tester.pumpWidget(_app(adapter));
        await tester.pumpAndSettle();

        expect(tester.takeException(), isNull);
        expect(find.text('Comida'), findsOneWidget, reason: treatment);
      });
    }

    testWidgets('an unknown treatment falls back rather than failing', (
      tester,
    ) async {
      final adapter = _StubAdapter(
        body: _published([
          {
            'id': 'categories',
            'visible': true,
            'options': {'treatment': 'something-newer'},
          },
        ]),
      );
      await tester.pumpWidget(_app(adapter));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('Comida'), findsOneWidget);
    });
  });
}
