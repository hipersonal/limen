import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pointer_interceptor/pointer_interceptor.dart';

import '../../data/page_blocks.dart';
import '../../l10n/app_localizations.dart';
import '../../state/app_state.dart';
import '../../state/page_layout.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';
import '../branding/brand_mark.dart';
import '../navigation/nav_drawer.dart';

// ---------------------------------------------------------------------------
// Sheet geometry
//
// The sheet's sizes live here rather than inline because three other things
// read them: the header collapses in step with the sheet, the feed decides
// when to take the screen by them, and the tests check both. A literal in
// several places would let them drift until one of them stopped reaching
// either end.
// ---------------------------------------------------------------------------

/// Pushed aside: a strip of feed left as a handle on it.
const _sheetMin = 0.14;

/// Where it sits with nothing asked of it — map above, feed below.
const _sheetRest = 0.32;

/// How far into the feed the reader has to be before the sheet takes the
/// screen, as a fraction of the scrollable content.
///
/// Scrolling at all is not the signal: the first flick is as likely to be a
/// glance as a decision, and a sheet that jumped on a glance would make the
/// map feel like it was being snatched away. A tenth of the way in is past
/// the fold and committed, and because the fraction is of the content rather
/// than of the screen it means the same thing for a short feed and a long
/// one.
const _sheetTakesOverAt = 0.10;

/// How far the header has given way, for a given sheet extent.
///
/// 0 while the sheet is at rest or above it — reading the feed is when the
/// mark and the search bar are worth their space. It climbs to 1 as the sheet
/// is dragged below its resting size, which is the gesture that means "let me
/// see the map": the bar thins to its controls over the course of that drag
/// rather than after it, so the map appears under the thumb that asked for it.
double headerCollapseFor(double extent) =>
    ((_sheetRest - extent) / (_sheetRest - _sheetMin)).clamp(0.0, 1.0);

/// What the sheet should do about how far into the feed the reader is, or
/// null to leave it where it is.
///
/// A function rather than a branch inside the scroll callback because this is
/// the whole behaviour, and the two directions it treats differently are the
/// part worth being able to state and check:
///
/// * **Taking the screen** happens the moment the reader crosses
///   [_sheetTakesOverAt], mid-scroll, so the sheet rises to meet them.
/// * **Giving it back** waits for the scroll to settle. A sheet that shrank
///   while a thumb was still moving it would pull the words out from under
///   that thumb, and a reader passing the mark on the way to the top has not
///   asked for the map back — they are just going to the top.
///
/// [atMax] is what keeps this from undoing a reader's own drag: a sheet they
/// put somewhere themselves is not this rule's to move.
///
/// [canScroll] is the short-feed case, and it is the subtle one. Taking the
/// screen can be what stops the feed overflowing: a list that ran past a
/// resting sheet may fit a full-height one, and it then reports a position of
/// zero — the top — without the reader having moved. Releasing on that would
/// make the sheet expand and collapse again in one gesture. So a feed with
/// nowhere left to scroll holds the screen, and the handle is how the reader
/// asks for the map back.
double? sheetTargetFor({
  required double read,
  required bool takenOver,
  required bool settled,
  required bool canScroll,
  required bool atMax,
  required double max,
}) {
  if (!takenOver) return read > _sheetTakesOverAt ? max : null;
  if (settled && canScroll && read <= _sheetTakesOverAt && atMax) {
    return _sheetRest;
  }
  return null;
}

/// How far into the feed the reader is, 0 to 1.
///
/// Content with nothing to scroll reports no extent at all. That is zero
/// rather than unknown: there is nowhere to be but the top.
double feedReadFor(ScrollMetrics metrics) => metrics.maxScrollExtent <= 0
    ? 0
    : (metrics.pixels / metrics.maxScrollExtent).clamp(0.0, 1.0);

/// The largest the sheet may grow: the screen, less the header.
///
/// "Over the map" and "over everything" are not the same ask. The header is
/// how you reach the menu and the search, and burying it under the feed would
/// strand the reader in a screen with no way out but a scroll back to the
/// top. So the sheet rises until it meets the header and stops — which, the
/// header being opaque, is the point at which no map is left to cover.
double sheetMaxFor({
  required double screenHeight,
  required double headerHeight,
}) {
  if (screenHeight <= 0) return _sheetRest;
  return (1 - headerHeight / screenHeight).clamp(_sheetRest, 1.0);
}

/// Map-first landing shell (design option 1c / 1i), composed from the layout
/// an operator published in the admin builder.
///
/// The composition is data, not JSX-equivalent Dart: which blocks appear, in
/// what order, with which options, comes from `GET /layouts/mobile-home`. Same
/// contract the web homepage reads, same draft/publish cycle, a different page
/// type — see the header of data/page_blocks.dart for why mobile gets its own.
///
/// Cross-block state stays owned here and is passed down through
/// [MobileBlockContext], so a reorder cannot break the city switch. That is
/// the same discipline the web home page (pages/home.tsx) follows.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  /// Driven by the sheet's drag notifications and read only by the header.
  ///
  /// A notifier rather than setState: a drag reports every frame, and
  /// rebuilding the screen — map, sheet, every block — at that rate to move
  /// one bar would be the whole frame budget for none of the benefit.
  ///
  /// Seeded from the sheet's own starting size rather than from zero.
  /// [DraggableScrollableNotification] fires on change and not on first
  /// layout, so a header that assumed it began at rest would stay wrong until
  /// the first drag — and silently so, since the sheet does start at rest
  /// today. Deriving it is what keeps that true if the starting size moves.
  final _collapse = ValueNotifier<double>(headerCollapseFor(_sheetRest));

  final _sheet = DraggableScrollableController();
  final _searchController = TextEditingController();
  String _searchQuery = '';
  String _selectedCategory = 'all';
  String _selectedKind = 'all';

  /// How far the sheet may rise, recomputed each build from the screen and
  /// the header. Held as a field because the scroll callbacks need it and
  /// they run between builds, not during one; nothing reads it to decide
  /// whether to rebuild.
  double _sheetMax = _sheetRest;

  /// True from the moment the feed pulls the sheet over the map until the
  /// reader scrolls back out of it or drags it down themselves.
  bool _takenOver = false;

  /// Set while this screen is animating the sheet, so the scroll the
  /// animation itself causes does not start another one.
  bool _settling = false;

  @override
  void dispose() {
    _collapse.dispose();
    _sheet.dispose();
    _searchController.dispose();
    super.dispose();
  }

  /// Feeds the reader's position to [sheetTargetFor] and acts on its answer.
  void _onFeedScroll(ScrollNotification notification) {
    if (_settling || !_sheet.isAttached) return;
    final metrics = notification.metrics;
    final target = sheetTargetFor(
      read: feedReadFor(metrics),
      takenOver: _takenOver,
      settled: notification is ScrollEndNotification,
      canScroll: metrics.maxScrollExtent > 0,
      atMax: (_sheet.size - _sheetMax).abs() < 0.01,
      max: _sheetMax,
    );
    if (target == null) return;
    _takenOver = target != _sheetRest;
    _settle(target);
  }

  /// Moves the sheet under its own power, on the design system's timing.
  Future<void> _settle(double size) async {
    _settling = true;
    try {
      await _sheet.animateTo(
        size,
        duration: LimenMotion.durationSlow,
        curve: LimenMotion.easingDecelerate,
      );
    } finally {
      // Guarded: the controller throws if the sheet leaves the tree mid-flight.
      if (mounted) _settling = false;
    }
  }

  void _submitSearch(String query) {
    setState(() => _searchQuery = query.trim());
    if (_sheet.isAttached) _settle(_sheetMax);
  }

  void _selectCategory(String category) {
    setState(() => _selectedCategory = category);
    if (_sheet.isAttached) _settle(_sheetMax);
  }

  void _selectKind(String kind) {
    setState(() => _selectedKind = kind);
    if (_sheet.isAttached) _settle(_sheetMax);
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final theme = Theme.of(context);
    final cities = ref.watch(citiesProvider);
    final cityId = ref.watch(selectedCityProvider);
    final city = cities[cityId] ?? cities.values.first;

    // How far the sheet may rise, for this screen and this header. Recomputed
    // rather than held as a constant: it depends on the status bar, which is
    // not the same on every device and is not known at compile time.
    _sheetMax = sheetMaxFor(
      screenHeight: MediaQuery.sizeOf(context).height,
      headerHeight: LimenAppHeader.heightFor(
        topInset: MediaQuery.paddingOf(context).top,
      ),
    );

    const request = PageLayoutRequest(
      pageType: kMobileHomePageType,
      seed: kDefaultMobileHomeLayout,
    );
    final layout = ref.watch(pageLayoutProvider(request));

    final ctx = MobileBlockContext(
      l: l,
      theme: theme,
      cityId: cityId,
      city: city,
      cities: cities,
      onCityChanged: (next) =>
          ref.read(selectedCityProvider.notifier).select(next),
      selectedCategory: _selectedCategory,
      onCategoryChanged: _selectCategory,
      selectedKind: _selectedKind,
      onKindChanged: _selectKind,
      query: _searchQuery,
    );

    // Resolve the published blocks against this build's binding. A block id
    // the server knows but this build does not is skipped rather than
    // crashing the screen — an older app must survive a newer catalog.
    Widget? backdrop;
    final stack = <Widget>[];
    for (final block in layout.blocks) {
      if (!(block.visible ?? true)) continue;
      final def = findMobileBlock(block.id);
      if (def == null) continue;
      final widget = def.render(ctx, block.options);
      if (def.isBackdrop) {
        backdrop ??= widget;
      } else {
        stack.add(widget);
      }
    }

    final notice = _fallbackNotice(l, layout.source);

    // No pull-to-refresh: the sheet already owns the vertical drag, and a
    // RefreshIndicator over it would fight that gesture. A publish is picked
    // up on the next launch, exactly as the web picks one up on the next page
    // load; `PageLayoutNotifier.refresh()` is there for when an explicit
    // control or an app-resume hook wants it sooner.
    return Scaffold(
      body: backdrop == null
          // No map block: nothing to float a sheet over, so the stack becomes
          // the whole screen.
          ? _PlainStack(notice: notice, children: stack)
          : Stack(
              children: [
                Positioned.fill(child: backdrop),
                // Above the sheet in paint order: the header is the one piece
                // of chrome that must stay reachable when the sheet is at its
                // tallest, and the menu it opens is how you leave this screen.
                Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  child: _MapHeader(
                    collapse: _collapse,
                    fallbackName: l.navBrand,
                    notice: notice,
                    searchController: _searchController,
                    onSearch: _submitSearch,
                  ),
                ),
                // The sheet reports its extent on every frame of a drag; the
                // header is the only thing that listens, through a notifier
                // rather than a rebuild of this screen.
                NotificationListener<DraggableScrollableNotification>(
                  onNotification: (notification) {
                    _collapse.value = headerCollapseFor(notification.extent);
                    // A sheet the reader has pushed back down is theirs
                    // again: whatever the feed decided before, it is no
                    // longer holding the screen.
                    if (!_settling && notification.extent < _sheetRest) {
                      _takenOver = false;
                    }
                    // Not consumed: the sheet's own machinery and anything
                    // above this screen still get to see it.
                    return false;
                  },
                  child: NotificationListener<ScrollNotification>(
                    // The feed's own scrolling, which only reaches here from
                    // inside the sheet — the map is a platform view and the
                    // header holds nothing scrollable.
                    onNotification: (notification) {
                      _onFeedScroll(notification);
                      return false;
                    },
                    child: DraggableScrollableSheet(
                      controller: _sheet,
                      initialChildSize: _sheetRest,
                      minChildSize: _sheetMin,
                      maxChildSize: _sheetMax,
                      // The interceptor is what keeps the two gestures apart
                      // on web; see the note on _Sheet.
                      builder: (context, controller) => PointerInterceptor(
                        child: _Sheet(controller: controller, children: stack),
                      ),
                    ),
                  ),
                ),
              ],
            ),
      drawer: const AppNavDrawer(),
    );
  }
}

/// The header over the map, and the fallback banner that hangs below it.
///
/// Split out so the [ValueListenableBuilder] wraps the bar and nothing else:
/// a drag moves this subtree sixty times a second and the map, the sheet and
/// every block in it stay untouched.
///
/// Wrapped in a [PointerInterceptor] for the same reason the sheet is. On iOS
/// and Android the bar wins the hit test and the map does not pan under it;
/// on web, where maplibre's DOM element receives events directly, it would —
/// see the note on [_Sheet]. Persistent chrome reads better as solid than as
/// a hole you can drag the map through, so the interceptor makes web match
/// native rather than the other way round.
///
/// The banner is deliberately outside it: it is transient, full-width and
/// non-interactive, and blocking a strip of map behind it would cost more
/// than it gains.
class _MapHeader extends StatelessWidget {
  const _MapHeader({
    required this.collapse,
    required this.fallbackName,
    required this.notice,
    required this.searchController,
    required this.onSearch,
  });

  final ValueListenable<double> collapse;
  final String fallbackName;
  final String? notice;
  final TextEditingController searchController;
  final ValueChanged<String> onSearch;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final topInset = MediaQuery.paddingOf(context).top;

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        PointerInterceptor(
          child: ValueListenableBuilder<double>(
            valueListenable: collapse,
            builder: (context, value, _) => LimenAppHeader(
              collapse: value,
              topInset: topInset,
              brand: BrandMark(fallbackName: fallbackName),
              menu: LimenHeaderAction(
                icon: Icons.menu,
                label: l.navOpenMenu,
                // Through the Scaffold rather than a callback: the drawer is
                // the Scaffold's, and routing the open through this widget
                // would just be a longer way of saying the same thing.
                onPressed: Scaffold.of(context).openDrawer,
              ),
              actions: [
                LimenHeaderAction(
                  icon: Icons.person_outline,
                  label: l.navAccount,
                ),
                LimenHeaderAction(
                  icon: Icons.shopping_cart_outlined,
                  label: l.navCart,
                ),
              ],
              search: LimenSearchBar(
                hint: l.navSearch,
                controller: searchController,
                exploreLabel: l.navExplore,
                onExplore: () => onSearch(searchController.text),
                onSubmitted: onSearch,
                // The bar it sits in already carries the elevation; a second
                // shadow inside it reads as a seam.
                elevated: false,
              ),
            ),
          ),
        ),
        if (notice != null)
          Padding(
            padding: EdgeInsets.all(LimenSpacing.s3),
            child: _FallbackBanner(message: notice!),
          ),
      ],
    );
  }
}

/// Fallback copy, shared with the web client through the i18n seam —
/// `home.layout.staleFallback` / `seedFallback` in apps/web/src/i18n.
String? _fallbackNotice(L l, LayoutSource source) => switch (source) {
  LayoutSource.cached => l.homeLayoutStaleFallback,
  LayoutSource.seed => l.homeLayoutSeedFallback,
  LayoutSource.loading || LayoutSource.fresh => null,
};

class _FallbackBanner extends StatelessWidget {
  const _FallbackBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.secondaryContainer,
      borderRadius: BorderRadius.circular(LimenRadius.md),
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: LimenSpacing.s3,
          vertical: LimenSpacing.s2,
        ),
        child: Row(
          spacing: LimenSpacing.s2,
          children: [
            Icon(
              Icons.cloud_off,
              size: LimenType.bodyMedium.fontSize,
              color: scheme.onSecondaryContainer,
            ),
            Expanded(
              child: Text(
                message,
                style: LimenType.bodySmall.copyWith(
                  color: scheme.onSecondaryContainer,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The sheet that floats over the map, holding the ordered blocks.
///
/// Wrapped in a [PointerInterceptor] by its caller, and it has to be. On
/// mobile the map is a platform view whose touches Flutter arbitrates, so the
/// sheet winning the hit test is enough. On web it is not: maplibre_gl_web
/// ignores `gestureRecognizers` and returns a bare `HtmlElementView`, so the
/// map is a real DOM element spanning the whole viewport — the part under the
/// sheet included — and the browser delivers pointer and wheel events to it
/// directly, whatever Flutter's hit test decided. Dragging the sheet therefore
/// panned the map at the same time, and a wheel over the list zoomed it.
///
/// [PointerInterceptor] puts a transparent div above the map div, so those
/// events stop at the sheet. It is a no-op off web, where nothing is wrong.
class _Sheet extends StatelessWidget {
  const _Sheet({required this.controller, required this.children});

  final ScrollController controller;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final radius = BorderRadius.vertical(
      top: Radius.circular(LimenComponentSizing.sheetRadius),
    );
    return ClipRRect(
      borderRadius: radius,
      child: ColoredBox(
        color: colors.sheetBackground,
        child: ListView(
          controller: controller,
          padding: EdgeInsets.symmetric(
            horizontal: LimenComponentSizing.sheetPaddingInline,
            vertical: LimenComponentSizing.sheetPaddingBlock,
          ),
          children: [
            // Inside the scrollable, not above it, so the whole sheet is
            // draggable from anywhere including the handle.
            Padding(
              padding: EdgeInsets.only(
                bottom: LimenComponentSizing.sheetPaddingBlock,
              ),
              child: const LimenSheetHandle(),
            ),
            ..._spaced(children),
          ],
        ),
      ),
    );
  }
}

/// The map-less shape: the same ordered blocks as a full-height column.
class _PlainStack extends StatelessWidget {
  const _PlainStack({required this.notice, required this.children});

  final String? notice;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: ListView(
        padding: EdgeInsets.symmetric(
          horizontal: LimenComponentSizing.sheetPaddingInline,
          vertical: LimenComponentSizing.sheetPaddingBlock,
        ),
        children: [
          if (notice != null) ...[
            _FallbackBanner(message: notice!),
            SizedBox(height: LimenComponentSizing.sheetGap),
          ],
          ..._spaced(children),
        ],
      ),
    );
  }
}

List<Widget> _spaced(List<Widget> children) => [
  for (var i = 0; i < children.length; i++) ...[
    if (i > 0) SizedBox(height: LimenComponentSizing.sheetGap),
    children[i],
  ],
];
