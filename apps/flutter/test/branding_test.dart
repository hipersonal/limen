import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/features/branding/brand_mark.dart';
import 'package:limen/state/brand_logo.dart';
import 'package:limen/state/server_connection.dart';
import 'package:limen/theme/app_theme.dart';
import 'package:limen/theme/tokens.dart';
import 'package:limen/ui/ui.dart';

/// Reads the resolved theme from inside a MaterialApp, which is the only
/// place `LimenComponentColors.of` can be called.
///
/// Settled rather than pumped once: MaterialApp wraps its child in an
/// [AnimatedTheme], so a single frame after a theme change reads a value
/// mid-interpolation. Incidentally this is also what exercises the
/// extension's `lerp` — a component colour that did not interpolate would
/// snap while the scheme around it faded.
Future<({ColorScheme scheme, LimenComponentColors colors})> _resolve(
  WidgetTester tester,
  ThemeData theme,
) async {
  late ColorScheme scheme;
  late LimenComponentColors colors;
  await tester.pumpWidget(
    MaterialApp(
      theme: theme,
      home: Builder(
        builder: (context) {
          scheme = Theme.of(context).colorScheme;
          colors = LimenComponentColors.of(context);
          return const SizedBox.shrink();
        },
      ),
    ),
  );
  await tester.pumpAndSettle();
  return (scheme: scheme, colors: colors);
}

/// A 1×1 transparent PNG — enough to exercise the sniffing and the widget
/// choice without shipping a fixture file.
final _png = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8'
  '/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
);

final _svg = Uint8List.fromList(
  utf8.encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>'),
);

ServerConnection _server({
  String name = 'Mercado del Puerto',
  ServerBranding? branding,
}) => ServerConnection(
  origin: Uri.parse('https://puerto.example.org'),
  name: name,
  description: '',
  defaultLocale: 'es',
  locales: const ['es'],
  cities: const [],
  defaultCity: 'example',
  tileUrl: 'https://tiles.openfreemap.org/planet',
  signup: 'invite',
  branding: branding ?? ServerBranding.empty,
);

/// A palette like the one a deployment serves: every tone the schemes ask of
/// a family, so it passes the completeness rule in [BrandPalette.fromJson].
///
/// `color` per family rather than a real ramp — these tests are about where
/// a colour travels, not about what the generator produces. The ramps
/// themselves are the design system's, generated and tested in
/// packages/ui/src/lib/palette.ts.
BrandPalette _palette(Map<String, String> families) => BrandPalette.fromJson({
  for (final family in families.entries)
    family.key: {
      for (final tone in LimenSchemes.schemeTones[family.key]!)
        '$tone': family.value,
    },
});

void main() {
  group('a deployment\'s palette reaches the whole stack', () {
    testWidgets('an unbranded theme is Limen\'s own scheme, unchanged', (
      tester,
    ) async {
      final light = await _resolve(tester, AppTheme.light());
      expect(light.scheme.primary, LimenColorsLight.primary);
      // The component tier is installed as an extension now rather than read
      // off the constants, so this is the check that it still resolves to
      // exactly them when nothing is branded.
      expect(
        light.colors.buttonPrimaryBackground,
        LimenComponentColors.light.buttonPrimaryBackground,
      );
      expect(
        light.colors.sheetBackground,
        LimenComponentColors.light.sheetBackground,
      );

      final dark = await _resolve(tester, AppTheme.dark());
      expect(dark.scheme.primary, LimenColorsDark.primary);
      expect(
        dark.colors.sheetBackground,
        LimenComponentColors.dark.sheetBackground,
      );
    });

    testWidgets('a branded primary ramp reaches the component tier', (
      tester,
    ) async {
      const brand = Color(0xFFC0392B);
      final branded = await _resolve(
        tester,
        AppTheme.light(palette: _palette({'primary': '#c0392b'})),
      );

      // The semantic tier took the tone the token file names...
      expect(branded.scheme.primary, brand);
      // ...and so did the button that is built from it. This is the whole
      // point of LimenComponentColors.fromScheme: without it the button would
      // still be Limen indigo on a branded deployment.
      expect(branded.colors.buttonPrimaryBackground, brand);
      expect(branded.colors.progressIndicator, brand);
    });

    testWidgets('the light and dark schemes read their own tones', (
      tester,
    ) async {
      // Light `primary` is tone 40 and dark `primary` is tone 80, so a
      // palette has to carry both for the two modes to agree about a brand.
      // Giving each tone a different colour is what proves the generated
      // mapping is per-scheme rather than one list used twice.
      final palette = BrandPalette.fromJson({
        'primary': {
          for (final tone in LimenSchemes.schemeTones['primary']!)
            '$tone': tone == 40 ? '#c0392b' : '#2d9c5a',
        },
      });
      final light = await _resolve(tester, AppTheme.light(palette: palette));
      final dark = await _resolve(tester, AppTheme.dark(palette: palette));
      expect(light.scheme.primary, const Color(0xFFC0392B));
      expect(dark.scheme.primary, const Color(0xFF2D9C5A));
    });

    testWidgets('a branded neutral ramp moves the surfaces', (tester) async {
      final branded = await _resolve(
        tester,
        AppTheme.light(palette: _palette({'neutral': '#3b4a6b'})),
      );
      expect(branded.scheme.surfaceContainerLow, const Color(0xFF3B4A6B));
      expect(branded.colors.sheetBackground, const Color(0xFF3B4A6B));
      expect(
        branded.colors.sheetBackground,
        isNot(LimenComponentColors.light.sheetBackground),
      );
    });

    testWidgets('a family nobody branded keeps Limen\'s own', (tester) async {
      // tertiary and error are not operator-settable: the barter accent and
      // the destructive colour carry meaning a brand does not get to
      // reassign.
      final branded = await _resolve(
        tester,
        AppTheme.light(palette: _palette({'primary': '#c0392b'})),
      );
      expect(branded.scheme.tertiary, LimenColorsLight.tertiary);
      expect(branded.scheme.error, LimenColorsLight.error);
      expect(branded.scheme.surface, LimenColorsLight.surface);
    });

    testWidgets('a colour pinned to a primitive does not follow a brand', (
      tester,
    ) async {
      // `component.button.text.background` is `{palette.transparent}`, not a
      // semantic role. A brand must not turn it opaque.
      final branded = await _resolve(
        tester,
        AppTheme.light(palette: _palette({'primary': '#c0392b'})),
      );
      expect(
        branded.colors.buttonTextBackground,
        LimenComponentColors.light.buttonTextBackground,
      );
    });

    test('an empty palette is Limen\'s own scheme identically', () {
      expect(
        LimenSchemes.brandedLight(BrandPalette.empty.tone).primary,
        LimenSchemes.light.primary,
      );
      expect(
        LimenSchemes.brandedDark(BrandPalette.empty.tone).surface,
        LimenSchemes.dark.surface,
      );
    });
  });

  group('LimenBrandMark', () {
    testWidgets('with no logo, the name is the mark', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(home: LimenBrandMark(name: 'Mercado del Puerto')),
      );
      expect(find.text('Mercado del Puerto'), findsOne);
      expect(
        tester.widget<Text>(find.text('Mercado del Puerto')).style?.fontFamily,
        LimenComponentType.headerLogo.fontFamily,
      );
    });

    testWidgets('a long name is clipped rather than wrapped', (tester) async {
      await tester.pumpWidget(
        MaterialApp(home: LimenBrandMark(name: 'x' * 80)),
      );
      final text = tester.widget<Text>(find.byType(Text));
      expect(text.maxLines, 1);
      expect(text.overflow, TextOverflow.ellipsis);
    });

    testWidgets('a PNG logo replaces the wordmark', (tester) async {
      await tester.runAsync(() async {
        await tester.pumpWidget(
          MaterialApp(
            home: LimenBrandMark(
              name: 'Mercado del Puerto',
              logo: LimenBrandLogo(bytes: _png, isSvg: false),
            ),
          ),
        );
      });
      expect(find.byType(Image), findsOne);
      expect(find.text('Mercado del Puerto'), findsNothing);
      // Still announced, though — the name is the mark's accessible name.
      expect(find.bySemanticsLabel('Mercado del Puerto'), findsOne);
    });

    testWidgets('an SVG logo uses the vector widget, not Image', (
      tester,
    ) async {
      await tester.runAsync(() async {
        await tester.pumpWidget(
          MaterialApp(
            home: LimenBrandMark(
              name: 'Mercado del Puerto',
              logo: LimenBrandLogo(bytes: _svg, isSvg: true),
            ),
          ),
        );
      });
      expect(find.byType(SvgPicture), findsOne);
      expect(find.byType(Image), findsNothing);
    });
  });

  group('BrandMark', () {
    Widget app(ProviderContainer container) => UncontrolledProviderScope(
      container: container,
      child: const MaterialApp(home: BrandMark(fallbackName: 'Limen')),
    );

    ProviderContainer container({ServerConnection? server}) {
      final c = ProviderContainer(
        overrides: [
          serverConnectionProvider.overrideWith(() => _StubConnection(server)),
          // The real one would make a request; this group is about which name
          // and logo the widget picks, not about fetching.
          brandLogoProvider.overrideWith((ref) async => null),
        ],
      );
      addTearDown(c.dispose);
      return c;
    }

    testWidgets('names the connected deployment', (tester) async {
      await tester.pumpWidget(app(container(server: _server())));
      expect(find.text('Mercado del Puerto'), findsOne);
      expect(find.text('Limen'), findsNothing);
    });

    testWidgets('falls back to the app\'s own name with no server', (
      tester,
    ) async {
      await tester.pumpWidget(app(container()));
      expect(find.text('Limen'), findsOne);
    });

    testWidgets('falls back when a server sends a blank name', (tester) async {
      await tester.pumpWidget(app(container(server: _server(name: ''))));
      expect(find.text('Limen'), findsOne);
    });
  });
}

/// A connection fixed at construction — no storage read, no request.
class _StubConnection extends ServerConnectionNotifier {
  _StubConnection(this._server);

  final ServerConnection? _server;

  @override
  ServerConnectionState build() => ServerConnectionState(
    status: _server == null
        ? ServerStatus.disconnected
        : ServerStatus.connected,
    connection: _server,
  );
}
