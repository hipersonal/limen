/// Mobile binding of the page-block catalog.
///
/// The AUTHORITATIVE catalog — block ids, option keys, value domains — lives
/// server-side in apps/api/layouts/blocks.py under the `mobile-home` page
/// type. This file binds those ids to what the Flutter client needs: a widget.
/// Ids and option domains here mirror that file; it validates every draft and
/// rejects anything invented here.
///
/// Counterpart: apps/web/src/data/page-blocks.tsx, which binds the same
/// catalog for the web client and additionally carries the builder metadata
/// (label, icon) for BOTH page types — the operator edits mobile from the web
/// admin, so the labels live there and never ship in this app.
///
/// ## The composition model
///
/// Order and visibility mean the same thing on every client. Layout does not:
/// a phone landing is map-first (design 1c/1i), not a scrolling stack of
/// full-width web sections. So this binding splits blocks in two:
///
/// * [BlockDef.isBackdrop] — the map. Fills the screen behind everything.
///   Its position in the block list is ignored; only its visibility matters.
/// * everything else — an ordered stack, rendered inside the draggable sheet
///   that floats over the map.
///
/// With the map hidden there is nothing to float over, so the stack renders as
/// a plain full-height column instead. That is the whole adaptation: one
/// published block list, two shapes, decided by a block the operator controls.
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../theme/tokens.dart';

import '../api/models.dart';
import '../features/map/map_view.dart';
import '../ui/ui.dart';
import '../l10n/app_localizations.dart';
import 'categories.dart';
import 'cities.dart';

/// Loosely typed on purpose — this is the `options` object straight off the
/// wire, and the server owns its domains.
typedef BlockOptions = Map<String, dynamic>;

/// Reads an option with a fallback.
///
/// Anything unexpected falls back rather than throwing: a client must tolerate
/// an option it does not understand, since the server catalog can gain values
/// before this build ships. Mirrors the `option()` helper in page-blocks.tsx.
T blockOption<T>(BlockOptions? options, String key, T fallback) {
  final value = options?[key];
  return value is T ? value : fallback;
}

/// State that spans blocks.
///
/// Owned by the screen, passed down, exactly as `HomeBlockContext` is on the
/// web — blocks stay presentational so a data-driven order cannot break the
/// city switch or the feed filter.
class MobileBlockContext {
  const MobileBlockContext({
    required this.l,
    required this.theme,
    required this.cityId,
    required this.city,
    required this.cities,
    required this.onCityChanged,
  });

  final L l;
  final ThemeData theme;
  final String cityId;
  final CityConfig city;

  /// Everywhere the connected server covers — server-supplied, so the
  /// switcher is not limited to any list this build was compiled with.
  final Map<String, CityConfig> cities;
  final ValueChanged<String> onCityChanged;
}

class BlockDef {
  const BlockDef({
    required this.id,
    required this.render,
    this.isBackdrop = false,
  });

  final String id;

  /// True for the map: it is the screen's backdrop, so it is pulled out of the
  /// ordered stack and rendered behind it.
  final bool isBackdrop;

  final Widget Function(MobileBlockContext ctx, BlockOptions? options) render;
}

/// Seed layout — the tier-3 fallback, used only on a cold install that has
/// never reached the API. Not the normal offline path; that is the cache in
/// state/layout_cache.dart.
///
/// Values match the option fallbacks below, so a seeded render and a freshly
/// published default look the same.
const kDefaultMobileHomeLayout = <LayoutBlock>[
  LayoutBlock(id: 'map', visible: true, options: {}),
  LayoutBlock(id: 'citySwitcher', visible: true, options: {}),
  LayoutBlock(id: 'categories', visible: true, options: {'treatment': 'pills'}),
  LayoutBlock(id: 'feed', visible: true, options: {'cardSize': 'rg'}),
];

/// The page type this binding renders. A slug the server validates.
const kMobileHomePageType = 'mobile-home';

BlockDef? findMobileBlock(String id) => _blocksById[id];

final _blocksById = <String, BlockDef>{
  for (final block in kMobileHomeBlocks) block.id: block,
};

final kMobileHomeBlocks = <BlockDef>[
  BlockDef(
    id: 'map',
    isBackdrop: true,
    render: (ctx, options) => MapView(city: ctx.city),
  ),
  BlockDef(
    id: 'citySwitcher',
    render: (ctx, options) => _CitySwitcherBlock(
      active: ctx.cityId,
      cities: ctx.cities,
      onChanged: ctx.onCityChanged,
    ),
  ),
  BlockDef(
    id: 'categories',
    render: (ctx, options) => _CategoriesBlock(
      // Design option 1h's three treatments, chosen by the operator in the
      // admin builder rather than fixed at build time.
      treatment: blockOption(options, 'treatment', 'pills'),
    ),
  ),
  BlockDef(
    id: 'feed',
    render: (ctx, options) => _FeedBlock(
      // Mirrors the server domain for mobile: the two phone densities, never
      // the web's `xl`.
      cardSize: blockOption(options, 'cardSize', 'rg'),
    ),
  ),
];

// ---------------------------------------------------------------------------
// Block widgets
// ---------------------------------------------------------------------------

class _CitySwitcherBlock extends StatelessWidget {
  const _CitySwitcherBlock({
    required this.active,
    required this.cities,
    required this.onChanged,
  });

  final String active;
  final Map<String, CityConfig> cities;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    // A single place is not a choice; a server covering one city should not
    // show a switcher at all.
    if (cities.length < 2) return const SizedBox.shrink();

    return Align(
      alignment: Alignment.centerLeft,
      child: LimenSegmented<String>(
        value: cities.containsKey(active) ? active : cities.keys.first,
        onChanged: onChanged,
        options: [
          for (final city in cities.values)
            LimenSegmentedOption(value: city.id, label: city.name),
        ],
      ),
    );
  }
}

/// The category grid — design option 1h.
///
/// Three treatments, all rendering the same data through the same [LimenChip]
/// and [LimenCard] components:
///   pills  — one horizontal scrolling row; keeps the map largest
///   cards  — a wrapping grid of icon cards
///   tiles  — tonal tiles with the label beneath the glyph
class _CategoriesBlock extends ConsumerWidget {
  const _CategoriesBlock({required this.treatment});

  final String treatment;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final categories =
        ref.watch(listingCategoriesProvider).asData?.value ?? [kAllCategory];
    final locale = Localizations.localeOf(context).languageCode;

    return switch (treatment) {
      'cards' => Wrap(
        spacing: LimenSpacing.s2,
        runSpacing: LimenSpacing.s2,
        children: [
          for (final c in categories)
            LimenChip(label: c.label(l, locale), leading: Text(c.emoji)),
        ],
      ),
      'tiles' => GridView.count(
        crossAxisCount: 4,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: LimenSpacing.s2,
        crossAxisSpacing: LimenSpacing.s2,
        children: [
          for (final c in categories)
            _CategoryTile(emoji: c.emoji, label: c.label(l, locale)),
        ],
      ),
      // `pills` is the default: a single scrolling row leaves the most map
      // visible, which is the point of the map-first landing.
      _ => SizedBox(
        height: LimenComponentSizing.chipMinHeight,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: categories.length,
          separatorBuilder: (_, _) => SizedBox(width: LimenSpacing.s2),
          itemBuilder: (context, i) => LimenChip(
            label: categories[i].label(l, locale),
            leading: Text(categories[i].emoji),
          ),
        ),
      ),
    };
  }
}

class _CategoryTile extends StatelessWidget {
  const _CategoryTile({required this.emoji, required this.label});

  final String emoji;
  final String label;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: scheme.secondaryContainer,
        borderRadius: BorderRadius.circular(
          LimenComponentSizing.cardMediaRadius,
        ),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(emoji, style: LimenType.headingMedium),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: LimenType.labelSmall.copyWith(
              color: scheme.onSecondaryContainer,
            ),
          ),
        ],
      ),
    );
  }
}

/// The listing feed.
///
/// BLOCKED on a backend `Listing` model, so
/// the rows below are placeholders. `cardSize` is wired through to them all
/// the same, because the option has to be demonstrably live before real
/// listings arrive — otherwise the first real feed is where it gets tested.
/// Densities mirror `SIZE_CONFIG` in apps/web/src/components/listing-card.tsx:
/// `rg` keeps the thumbnail and body, `sm` drops both.
class _FeedBlock extends StatelessWidget {
  const _FeedBlock({required this.cardSize});

  final String cardSize;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final compact = cardSize == 'sm';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s3,
      children: [
        LimenSectionHeader(title: l.homeFeedHeading),
        for (var i = 0; i < 3; i++) _PlaceholderCard(compact: compact),
        Text(
          'Listing feed pending a backend Listing model.',
          style: LimenType.bodySmall.copyWith(color: scheme.onSurfaceVariant),
        ),
      ],
    );
  }
}

class _PlaceholderCard extends StatelessWidget {
  const _PlaceholderCard({required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Widget bar(double widthFactor, double height) => FractionallySizedBox(
      alignment: Alignment.centerLeft,
      widthFactor: widthFactor,
      child: Container(
        height: height,
        decoration: BoxDecoration(
          color: scheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(LimenRadius.xs),
        ),
      ),
    );

    return LimenCard(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: LimenComponentSizing.cardGap,
        children: [
          if (!compact)
            Container(
              width: LimenSpacing.s16,
              height: LimenSpacing.s16,
              decoration: BoxDecoration(
                color: scheme.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(
                  LimenComponentSizing.cardMediaRadius,
                ),
              ),
            ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: LimenSpacing.s2,
              children: [
                bar(0.6, compact ? LimenSpacing.s2 : LimenSpacing.s3),
                bar(0.35, LimenSpacing.s2),
                if (!compact) bar(0.85, LimenSpacing.s2),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
