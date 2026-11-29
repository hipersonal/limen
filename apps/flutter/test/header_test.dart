import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/features/home/home_screen.dart';
import 'package:limen/theme/app_theme.dart';
import 'package:limen/theme/tokens.dart';
import 'package:limen/ui/ui.dart';

/// The header alone, at a given point in its collapse.
Future<void> _pump(WidgetTester tester, double collapse, {Widget? search}) {
  return tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.light(),
      home: Scaffold(
        body: LimenAppHeader(
          collapse: collapse,
          brand: const Text('Mercado del Puerto'),
          menu: LimenHeaderAction(
            icon: Icons.menu,
            label: 'Open menu',
            onPressed: () {},
          ),
          actions: const [
            LimenHeaderAction(icon: Icons.person_outline, label: 'Account'),
            LimenHeaderAction(
              icon: Icons.shopping_cart_outlined,
              label: 'Cart',
            ),
          ],
          search: search ?? const LimenSearchBar(hint: 'Search your area…'),
        ),
      ),
    ),
  );
}

/// The header's own background. Its root is the only DecoratedBox that paints
/// the bar itself; the action pills are deeper in the tree.
Color _barColor(WidgetTester tester) {
  final box = tester.widget<DecoratedBox>(
    find
        .descendant(
          of: find.byType(LimenAppHeader),
          matching: find.byType(DecoratedBox),
        )
        .first,
  );
  return (box.decoration as BoxDecoration).color!;
}

/// The surface each control carries, found from the control's own glyph —
/// not by position in the tree, which would also catch the search capsule.
List<Color> _pillColors(WidgetTester tester) => [
  for (final icon in [
    Icons.menu,
    Icons.person_outline,
    Icons.shopping_cart_outlined,
  ])
    (tester
                .widget<DecoratedBox>(
                  find
                      .ancestor(
                        of: find.byIcon(icon),
                        matching: find.byType(DecoratedBox),
                      )
                      .first,
                )
                .decoration
            as BoxDecoration)
        .color!,
];

void main() {
  group('how far the header gives way', () {
    // The mapping the whole behaviour hangs off. Asserted on its own because
    // the alternative — reading it off a rendered sheet — would be testing
    // DraggableScrollableSheet rather than this.
    test('is nothing while the sheet is at rest or above it', () {
      expect(headerCollapseFor(0.32), 0);
      expect(headerCollapseFor(0.5), 0);
      expect(headerCollapseFor(0.85), 0);
      // A sheet dragged past its own maximum still reports an extent.
      expect(headerCollapseFor(1.2), 0);
    });

    test('is complete once the sheet is at its smallest', () {
      expect(headerCollapseFor(0.14), 1);
      expect(headerCollapseFor(0.0), 1);
    });

    test('tracks the drag in between', () {
      expect(headerCollapseFor(0.23), closeTo(0.5, 0.01));
      expect(headerCollapseFor(0.275), closeTo(0.25, 0.01));
    });
  });

  group('LimenAppHeader at rest', () {
    testWidgets('is a solid bar', (tester) async {
      await _pump(tester, 0);
      expect(_barColor(tester).a, 1);
    });

    testWidgets('carries no surfaces of its own under the controls', (
      tester,
    ) async {
      // The bar is the surface at this end. A pill behind each icon on top of
      // it would read as a pressed state that never releases.
      await _pump(tester, 0);
      expect(_pillColors(tester).every((color) => color.a == 0), isTrue);
    });

    testWidgets('shows the search row', (tester) async {
      await _pump(tester, 0);
      expect(find.byType(LimenSearchBar), findsOne);
      expect(
        tester.getSize(find.byType(LimenSearchBar)).height,
        greaterThan(0),
      );
    });

    testWidgets('names every control it has no room to label', (tester) async {
      await _pump(tester, 0);
      for (final label in ['Open menu', 'Account', 'Cart']) {
        expect(find.bySemanticsLabel(label), findsOne, reason: label);
      }
    });
  });

  group('LimenAppHeader minimised', () {
    testWidgets('has no bar left', (tester) async {
      await _pump(tester, 1);
      expect(_barColor(tester).a, 0);
    });

    testWidgets('gives each control a surface of its own', (tester) async {
      // The reason this matters: over map tiles a bare icon has no contrast
      // guarantee, and the bar that used to provide it is gone.
      await _pump(tester, 1);
      final pills = _pillColors(tester);
      expect(pills, isNotEmpty);
      expect(pills.every((color) => color.a == 1), isTrue);
    });

    testWidgets('folds the search row away entirely', (tester) async {
      await _pump(tester, 1);
      expect(find.byType(LimenSearchBar), findsNothing);
    });

    testWidgets('keeps the controls reachable and named', (tester) async {
      // Everything else may go; these may not. The menu is how you leave this
      // screen.
      await _pump(tester, 1);
      for (final label in ['Open menu', 'Account', 'Cart']) {
        expect(find.bySemanticsLabel(label), findsOne, reason: label);
      }
    });

    testWidgets('stops announcing the mark it no longer shows', (tester) async {
      await _pump(tester, 1);
      expect(find.bySemanticsLabel('Mercado del Puerto'), findsNothing);
    });
  });

  group('LimenAppHeader mid-drag', () {
    testWidgets('keeps the controls where the thumb left them', (tester) async {
      // The cluster must not travel while the bar collapses, or a control
      // slides out from under the finger already reaching for it. The two
      // ends are pinned outright; between them the gap breathes by a few
      // pixels so the pills do not read as one shape, which is far less than
      // a control's own width and lands nowhere near a miss.
      Future<Offset> at(double collapse, IconData icon) async {
        await _pump(tester, collapse);
        return tester.getCenter(find.byIcon(icon));
      }

      const slack = LimenComponentSizing.headerActionSize / 2;
      for (final icon in [Icons.menu, Icons.shopping_cart_outlined]) {
        final rest = await at(0, icon);
        for (final collapse in [0.3, 0.6, 1.0]) {
          final moved = await at(collapse, icon);
          expect(
            moved.dy,
            closeTo(rest.dy, 0.01),
            reason: '$icon at $collapse',
          );
          expect(
            (moved.dx - rest.dx).abs(),
            lessThan(slack),
            reason: '$icon at $collapse',
          );
        }
      }
    });

    testWidgets('takes the search field out of the focus order early', (
      tester,
    ) async {
      // Half-collapsed, the field is a sliver. Tabbing into something you
      // cannot see is worse than losing it.
      await _pump(tester, 0.6);
      final field = tester.widget<ExcludeFocus>(
        find.ancestor(
          of: find.byType(LimenSearchBar),
          matching: find.byType(ExcludeFocus),
        ),
      );
      expect(field.excluding, isTrue);

      await _pump(tester, 0.2);
      final early = tester.widget<ExcludeFocus>(
        find.ancestor(
          of: find.byType(LimenSearchBar),
          matching: find.byType(ExcludeFocus),
        ),
      );
      expect(early.excluding, isFalse);
    });
  });

  _sheetTests();

  group('LimenSearchBar', () {
    testWidgets('shows Explore only when it has somewhere to send you', (
      tester,
    ) async {
      await _pump(tester, 0, search: const LimenSearchBar(hint: 'Search'));
      expect(find.text('Explore'), findsNothing);

      await _pump(
        tester,
        0,
        search: LimenSearchBar(
          hint: 'Search',
          exploreLabel: 'Explore',
          onExplore: () {},
        ),
      );
      expect(find.text('Explore'), findsOne);
    });

    testWidgets('is a capsule, not a field', (tester) async {
      // Shares the semantic tier with LimenField and nothing else: a field is
      // rectangular, labelled and has a helper slot; this has none of that.
      await _pump(tester, 0);
      final box = tester.widget<DecoratedBox>(
        find
            .descendant(
              of: find.byType(LimenSearchBar),
              matching: find.byType(DecoratedBox),
            )
            .first,
      );
      final decoration = box.decoration as BoxDecoration;
      expect(
        decoration.borderRadius,
        BorderRadius.circular(LimenComponentSizing.searchRadius),
      );
      expect(find.byType(LimenField), findsNothing);
    });
  });
}

void _sheetTests() {
  group('how far the sheet may rise', () {
    test('stops exactly where the header starts', () {
      // "Over the map" is not "over everything": the header is how you reach
      // the menu and the search, and burying it would strand the reader.
      final max = sheetMaxFor(screenHeight: 800, headerHeight: 120);
      expect(max, closeTo(0.85, 0.0001));
      expect(800 * max, closeTo(680, 0.1));
    });

    test('is the real header, not a guess at one', () {
      // The number the screen uses comes from the header's own tokens, so a
      // taller header leaves a shorter sheet with no second place to update.
      final header = LimenAppHeader.heightFor(topInset: 0);
      expect(header, greaterThan(LimenComponentSizing.headerActionSize));
      final withStatusBar = LimenAppHeader.heightFor(topInset: 47);
      expect(withStatusBar - header, 47);
      // Dropping the second row drops exactly that row and its gap.
      final oneRow = LimenAppHeader.heightFor(topInset: 0, hasSearch: false);
      expect(
        header - oneRow,
        LimenComponentSizing.headerRowGap + LimenSearchBar.height,
      );
    });

    test('never asks the sheet to be smaller than it rests at', () {
      // A header taller than the screen is absurd, and absurd input should
      // give a sheet that still works rather than one with no range at all.
      expect(sheetMaxFor(screenHeight: 100, headerHeight: 400), 0.32);
      expect(sheetMaxFor(screenHeight: 0, headerHeight: 120), 0.32);
    });
  });

  group('when the feed takes the screen', () {
    const max = 0.85;
    double? target({
      required double read,
      bool takenOver = false,
      bool settled = false,
      bool canScroll = true,
      bool atMax = true,
    }) => sheetTargetFor(
      read: read,
      takenOver: takenOver,
      settled: settled,
      canScroll: canScroll,
      atMax: atMax,
      max: max,
    );

    test('a glance at the top of the feed moves nothing', () {
      // The first flick is as likely to be a glance as a decision, and a
      // sheet that jumped on a glance would feel like the map being snatched.
      expect(target(read: 0), isNull);
      expect(target(read: 0.05), isNull);
      expect(target(read: 0.10), isNull);
    });

    test('a tenth of the way in takes the screen', () {
      expect(target(read: 0.11), max);
      expect(target(read: 0.9), max);
    });

    test('mid-scroll, so the sheet rises to meet the reader', () {
      // No `settled` here: this is the direction that does not wait.
      expect(target(read: 0.5, settled: false), max);
    });

    test('and does not keep re-deciding once it is there', () {
      expect(target(read: 0.5, takenOver: true), isNull);
    });

    test('gives the map back only once the scroll has stopped', () {
      // Shrinking under a thumb that is still moving would pull the words
      // out from under it; a reader passing the mark on the way to the top
      // has not asked for the map back.
      expect(target(read: 0.05, takenOver: true, settled: false), isNull);
      expect(target(read: 0.05, takenOver: true, settled: true), 0.32);
      expect(target(read: 0, takenOver: true, settled: true), 0.32);
    });

    test('leaves a sheet the reader placed themselves alone', () {
      expect(
        target(read: 0, takenOver: true, settled: true, atMax: false),
        isNull,
      );
    });

    test('holds the screen for a feed with nowhere left to scroll', () {
      // Taking the screen can be what stops the feed overflowing. It then
      // reports the top without the reader having moved, and releasing on
      // that would expand and collapse in one gesture.
      expect(
        target(read: 0, takenOver: true, settled: true, canScroll: false),
        isNull,
      );
    });
  });

  group('how far into the feed the reader is', () {
    test('is the top when there is nothing to scroll', () {
      // Zero rather than unknown: there is nowhere to be but the top.
      expect(
        feedReadFor(
          FixedScrollMetrics(
            minScrollExtent: 0,
            maxScrollExtent: 0,
            pixels: 0,
            viewportDimension: 600,
            axisDirection: AxisDirection.down,
            devicePixelRatio: 1,
          ),
        ),
        0,
      );
    });

    test('is the fraction of the content scrolled past', () {
      ScrollMetrics at(double pixels, double extent) => FixedScrollMetrics(
        minScrollExtent: 0,
        maxScrollExtent: extent,
        pixels: pixels,
        viewportDimension: 600,
        axisDirection: AxisDirection.down,
        devicePixelRatio: 1,
      );
      expect(feedReadFor(at(0, 1000)), 0);
      expect(feedReadFor(at(100, 1000)), closeTo(0.1, 0.0001));
      expect(feedReadFor(at(1000, 1000)), 1);
      // Overscroll is still the top, or still the end.
      expect(feedReadFor(at(-80, 1000)), 0);
      expect(feedReadFor(at(1080, 1000)), 1);
    });
  });
}
