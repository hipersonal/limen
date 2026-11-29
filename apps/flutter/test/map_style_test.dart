import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/config/env.dart';
import 'package:limen/features/map/map_style_provider.dart';
import 'package:limen/state/server_connection.dart';

ServerConnection _server({required String tileUrl}) => ServerConnection(
  origin: Uri.parse('https://limen.example.org'),
  name: 'Limen',
  description: '',
  defaultLocale: 'es',
  locales: const ['es'],
  cities: const [],
  defaultCity: 'bcn',
  tileUrl: tileUrl,
  signup: 'invite',
);

Future<Map<String, dynamic>> _style(
  ServerConnection? server, {
  Brightness brightness = Brightness.light,
}) async {
  final container = ProviderContainer(
    overrides: [activeServerProvider.overrideWithValue(server)],
  );
  addTearDown(container.dispose);
  final raw = await container.read(mapStyleProvider(brightness).future);
  return jsonDecode(raw) as Map<String, dynamic>;
}

String _tileUrlOf(Map<String, dynamic> style) =>
    (style['sources'] as Map<String, dynamic>)['ofm']['url'] as String;

void main() {
  // The style is a bundled asset, so the binding has to exist to load it.
  TestWidgetsFlutterBinding.ensureInitialized();

  test('falls back to the build-time tile host before any server', () async {
    expect(_tileUrlOf(await _style(null)), Env.tileUrl);
  });

  test('uses the connected server\'s tile host', () async {
    // The generated asset bakes the default in literally; without this patch
    // every deployment would be pinned to whatever host this app was built
    // against, which is wrong for a client that ships once and connects
    // anywhere.
    final style = await _style(
      _server(tileUrl: 'https://tiles.limen.example.org/planet'),
    );
    expect(_tileUrlOf(style), 'https://tiles.limen.example.org/planet');
  });

  test('patches both schemes', () async {
    for (final brightness in Brightness.values) {
      final style = await _style(
        _server(tileUrl: 'https://tiles.limen.example.org/planet'),
        brightness: brightness,
      );
      expect(
        _tileUrlOf(style),
        'https://tiles.limen.example.org/planet',
        reason: brightness.name,
      );
    }
  });

  test('keeps the rest of the generated style intact', () async {
    final style = await _style(null);
    // Guards the patch against clobbering what `npm run gen:map` produced.
    expect(style['version'], 8);
    expect(style['layers'], isNotEmpty);
    expect(
      (style['sources'] as Map<String, dynamic>)['ofm']['attribution'],
      contains('OpenStreetMap'),
    );
  });
}
