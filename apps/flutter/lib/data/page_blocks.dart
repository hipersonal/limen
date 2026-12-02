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
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../api/dio_provider.dart';
import '../api/models.dart';
import '../features/listing/listing_category_badges.dart';
import '../features/map/map_view.dart';
import '../l10n/app_localizations.dart';
import '../state/server_connection.dart';
import '../theme/tokens.dart';
import '../ui/ui.dart';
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
    required this.selectedCategory,
    required this.onCategoryChanged,
    required this.selectedKind,
    required this.onKindChanged,
    required this.query,
  });

  final L l;
  final ThemeData theme;
  final String cityId;
  final CityConfig city;

  /// Everywhere the connected server covers — server-supplied, so the
  /// switcher is not limited to any list this build was compiled with.
  final Map<String, CityConfig> cities;
  final ValueChanged<String> onCityChanged;
  final String selectedCategory;
  final ValueChanged<String> onCategoryChanged;
  final String selectedKind;
  final ValueChanged<String> onKindChanged;
  final String query;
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
      selected: ctx.selectedCategory,
      onSelected: ctx.onCategoryChanged,
    ),
  ),
  BlockDef(
    id: 'feed',
    render: (ctx, options) => _FeedBlock(
      // Mirrors the server domain for mobile: the two phone densities, never
      // the web's `xl`.
      cardSize: blockOption(options, 'cardSize', 'rg'),
      city: ctx.cityId,
      category: ctx.selectedCategory,
      kind: ctx.selectedKind,
      onKindChanged: ctx.onKindChanged,
      query: ctx.query,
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
  const _CategoriesBlock({
    required this.treatment,
    required this.selected,
    required this.onSelected,
  });

  final String treatment;
  final String selected;
  final ValueChanged<String> onSelected;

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
            LimenChip(
              label: c.label(l, locale),
              leading: Text(c.emoji),
              selected: selected == c.slug,
              onTap: () => onSelected(c.slug),
            ),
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
            _CategoryTile(
              emoji: c.emoji,
              label: c.label(l, locale),
              selected: selected == c.slug,
              onTap: () => onSelected(c.slug),
            ),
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
            selected: selected == categories[i].slug,
            onTap: () => onSelected(categories[i].slug),
          ),
        ),
      ),
    };
  }
}

class _CategoryTile extends StatelessWidget {
  const _CategoryTile({
    required this.emoji,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String emoji;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: selected ? scheme.secondaryContainer : scheme.surfaceContainer,
      borderRadius: BorderRadius.circular(LimenComponentSizing.cardMediaRadius),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(LimenComponentSizing.cardMediaRadius),
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(
              LimenComponentSizing.cardMediaRadius,
            ),
            border: Border.all(color: selected ? scheme.primary : scheme.outlineVariant),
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
        ),
      ),
    );
  }
}

/// The listing feed.
///
/// Real, paginated listing results from the connected instance.
class _FeedBlock extends ConsumerStatefulWidget {
  const _FeedBlock({
    required this.cardSize,
    required this.city,
    required this.category,
    required this.kind,
    required this.onKindChanged,
    required this.query,
  });

  final String cardSize;
  final String city;
  final String category;
  final String kind;
  final ValueChanged<String> onKindChanged;
  final String query;

  @override
  ConsumerState<_FeedBlock> createState() => _FeedBlockState();
}

class _FeedBlockState extends ConsumerState<_FeedBlock> {
  static const _pageSize = 24;
  List<ListingOut> _items = const [];
  int _total = 0;
  int? _nextOffset;
  bool _loading = true;
  bool _loadingMore = false;
  bool _failed = false;
  int _requestVersion = 0;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  @override
  void didUpdateWidget(covariant _FeedBlock oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.city != widget.city ||
        oldWidget.category != widget.category ||
        oldWidget.kind != widget.kind ||
        oldWidget.query != widget.query) {
      _requestVersion++;
      _items = const [];
      _nextOffset = null;
      _total = 0;
      _failed = false;
      _loading = true;
      _loadingMore = false;
      _fetch();
    }
  }

  Future<void> _fetch({bool more = false}) async {
    if (_loadingMore || (more && _nextOffset == null)) return;
    final requestVersion = ++_requestVersion;
    if (more) {
      setState(() => _loadingMore = true);
    } else if (!_loading) {
      setState(() => _loading = true);
    }
    try {
      final page = await ref.read(apiClientProvider).searchListings(
            city: widget.city,
            category: widget.category == 'all' ? null : widget.category,
            kind: widget.kind == 'all' ? null : widget.kind,
            query: widget.query.trim().isEmpty ? null : widget.query.trim(),
            limit: _pageSize,
            offset: more ? (_nextOffset ?? 0) : 0,
          );
      if (!mounted || requestVersion != _requestVersion) return;
      setState(() {
        _items = more ? [..._items, ...page.items] : page.items;
        _total = page.total;
        _nextOffset = page.nextOffset;
        _failed = false;
        _loading = false;
        _loadingMore = false;
      });
    } catch (_) {
      if (!mounted || requestVersion != _requestVersion) return;
      setState(() {
        _failed = true;
        _loading = false;
        _loadingMore = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final server = ref.watch(activeServerProvider);
    final locale = Localizations.localeOf(context).toLanguageTag();
    final compact = widget.cardSize == 'sm';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s3,
      children: [
        LimenSectionHeader(
          title: l.homeFeedHeading,
          trailing: _total > 0
              ? Text(_total == 1 ? l.vendorProductsCountOne : l.vendorProductsCount('$_total'))
              : null,
        ),
        LimenSegmented<String>(
          value: widget.kind,
          onChanged: widget.onKindChanged,
          options: [
            LimenSegmentedOption(value: 'all', label: l.categoryAll),
            LimenSegmentedOption(value: 'goods', label: l.publishWhatGoods),
            LimenSegmentedOption(
              value: 'services',
              label: l.publishWhatServices,
            ),
          ],
        ),
        if (_loading && _items.isEmpty)
          const Center(child: Padding(
            padding: EdgeInsets.all(24),
            child: CircularProgressIndicator(),
          ))
        else if (_failed && _items.isEmpty)
          _FeedMessage(message: l.serverConnectRetry, onRetry: () => _fetch())
        else if (_items.isEmpty)
          Text(l.vendorProductsEmptyTitle, style: LimenType.bodyMedium)
        else ...[
          for (final item in _items)
            _ListingFeedCard(
              item: item,
              compact: compact,
              imageBase: server?.origin,
              locale: locale,
              onTap: () => context.pushNamed(
                'listing',
                pathParameters: {'slug': '${item.id}'},
              ),
            ),
          if (_nextOffset != null)
            Align(
              alignment: Alignment.center,
              child: LimenButton(
                label: l.publishNext,
                variant: LimenButtonVariant.tertiary,
                onPressed: _loadingMore ? null : () => _fetch(more: true),
              ),
            ),
          if (_failed) _FeedMessage(message: l.serverConnectRetry, onRetry: () => _fetch(more: true)),
        ],
      ],
    );
  }
}

class _ListingFeedCard extends StatelessWidget {
  const _ListingFeedCard({
    required this.item,
    required this.compact,
    required this.imageBase,
    required this.locale,
    required this.onTap,
  });

  final ListingOut item;
  final bool compact;
  final Uri? imageBase;
  final String locale;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final imageUrl = item.images.isNotEmpty && imageBase != null
        ? imageBase!.resolve(item.images.first.url).toString()
        : null;
    final price = item.price == null
        ? null
        : NumberFormat.currency(
            locale: locale,
            symbol: '\$ ',
            decimalDigits: 0,
          ).format(double.tryParse(item.price!) ?? 0);

    return LimenCard(
      onTap: onTap,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: LimenComponentSizing.cardGap,
        children: [
          if (!compact && imageUrl != null)
            ClipRRect(
              borderRadius: BorderRadius.circular(LimenComponentSizing.cardMediaRadius),
              child: Image.network(
                imageUrl,
                width: LimenSpacing.s16,
                height: LimenSpacing.s16,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => const _ImageFallback(),
                loadingBuilder: (context, child, progress) => progress == null
                    ? child
                    : const SizedBox.square(
                        dimension: LimenSpacing.s16,
                        child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                      ),
              ),
            )
          else if (!compact)
            const _ImageFallback(),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: LimenSpacing.s2,
              children: [
                Text(item.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: LimenType.headingSmall),
                if (!compact && item.description.isNotEmpty)
                  Text(item.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: LimenType.bodySmall),
                ListingCategoryBadges(
                  slugs: item.categories?.isNotEmpty == true
                      ? item.categories!
                      : [item.category],
                ),
                Wrap(
                  spacing: LimenSpacing.s2,
                  runSpacing: LimenSpacing.s1,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    if (price != null) Text(price, style: LimenType.labelLarge),
                    if (item.mode != 'pesos') LimenChip(label: l.exchangeTrueque, tone: LimenChipTone.trueque, selected: false),
                    Text(item.author, style: LimenType.labelSmall),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ImageFallback extends StatelessWidget {
  const _ImageFallback();

  @override
  Widget build(BuildContext context) => Container(
        width: LimenSpacing.s16,
        height: LimenSpacing.s16,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(LimenComponentSizing.cardMediaRadius),
        ),
        child: const Icon(Icons.image_outlined),
      );
}

class _FeedMessage extends StatelessWidget {
  const _FeedMessage({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(child: Text(message, style: LimenType.bodySmall)),
          IconButton(onPressed: onRetry, icon: const Icon(Icons.refresh), tooltip: message),
        ],
      );
}
