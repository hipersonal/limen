import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/dio_provider.dart';
import '../api/models.dart';
import 'layout_cache.dart';
import 'server_connection.dart';

/// Which tier the currently rendered blocks came from.
///
/// Mirrors `LayoutSource` in apps/web/src/lib/use-page-layout.ts.
enum LayoutSource {
  /// The fetch has not settled. Blocks are already renderable — cache or seed
  /// — but no fallback notice should show yet.
  loading,

  /// GET succeeded and returned a published layout.
  fresh,

  /// GET failed or the page was never published, but this install has a
  /// last-known-good layout.
  cached,

  /// No cache either. The binding's seed, so a first paint on a cold install
  /// with the API down is never blank.
  seed,
}

class PageLayoutState {
  const PageLayoutState({
    required this.blocks,
    required this.source,
    this.publishedAt,
    this.hadCache = false,
  });

  final List<LayoutBlock> blocks;
  final LayoutSource source;
  final DateTime? publishedAt;

  /// Whether this install had a usable cache when the screen mounted —
  /// decides which tier a failure lands on.
  final bool hadCache;

  /// Only the fields a revalidation changes in place. A layout swap builds a
  /// fresh state instead, since `publishedAt` must be able to return to null.
  PageLayoutState copyWith({LayoutSource? source}) => PageLayoutState(
    blocks: blocks,
    source: source ?? this.source,
    publishedAt: publishedAt,
    hadCache: hadCache,
  );
}

/// Arguments for [pageLayoutProvider] — a page type plus the seed its binding
/// supplies, so this notifier stays free of any particular page's blocks.
class PageLayoutRequest {
  const PageLayoutRequest({required this.pageType, required this.seed});

  final String pageType;
  final List<LayoutBlock> seed;

  @override
  bool operator ==(Object other) =>
      other is PageLayoutRequest && other.pageType == pageType;

  @override
  int get hashCode => pageType.hashCode;
}

/// Resolves the blocks a page should render, in three tiers: fresh, cached,
/// seed — the same contract as the web client's `usePageLayout`.
///
/// Cached/seed blocks render immediately and the fetch revalidates behind
/// them, so there is no blank flash. The rendered list is only swapped when
/// `published_at` actually differs, so a warm cache that agrees with the
/// server causes no rebuild.
class PageLayoutNotifier extends Notifier<PageLayoutState> {
  /// Riverpod 3 family notifiers receive their argument through the
  /// constructor rather than a `build(arg)` override.
  PageLayoutNotifier(this.request);

  final PageLayoutRequest request;

  @override
  PageLayoutState build() {
    // Synchronous first frame from the seed; the cache read is async, so it
    // lands with the revalidation below rather than blocking the paint.
    Future.microtask(_load);
    return PageLayoutState(blocks: request.seed, source: LayoutSource.loading);
  }

  Future<void> _load() async {
    var hadCache = false;

    final server = ref.read(activeServerProvider);
    if (server == null) return;
    final key = server.key;

    final cached = await readCachedLayout(key, request.pageType);
    if (cached != null && cached.blocks.isNotEmpty) {
      hadCache = true;
      // Render the cache before the network settles — this is the offline
      // path, and on mobile it is the common one.
      state = PageLayoutState(
        blocks: cached.blocks,
        source: LayoutSource.loading,
        publishedAt: cached.publishedAt,
        hadCache: true,
      );
    } else {
      state = PageLayoutState(
        blocks: request.seed,
        source: LayoutSource.loading,
        hadCache: false,
      );
    }

    try {
      final fetched = await ref
          .read(apiClientProvider)
          .getPublishedLayout(pageType: request.pageType);

      // A configured-but-never-published page returns 200 with no blocks.
      // That is not something to render or cache — fall back instead.
      if (fetched.blocks.isEmpty) {
        state = state.copyWith(
          source: hadCache ? LayoutSource.cached : LayoutSource.seed,
        );
        return;
      }

      await writeCachedLayout(key, fetched);

      final unchanged = isSameLayout(
        cachedBlocks: state.blocks,
        cachedPublishedAt: state.publishedAt,
        fetched: fetched,
      );
      state = unchanged
          // Identical — keep the same list instance so nothing rebuilds.
          ? state.copyWith(source: LayoutSource.fresh)
          : PageLayoutState(
              blocks: fetched.blocks,
              source: LayoutSource.fresh,
              publishedAt: fetched.publishedAt,
              hadCache: state.hadCache,
            );
    } catch (_) {
      // Offline, DNS failure, 5xx, unparseable body — all the same to a
      // client that already has something renderable on screen.
      state = state.copyWith(
        source: hadCache ? LayoutSource.cached : LayoutSource.seed,
      );
    }
  }

  /// Re-runs the three tiers. For pull-to-refresh, and for picking up a
  /// publish without a cold start.
  Future<void> refresh() => _load();
}

final pageLayoutProvider =
    NotifierProvider.family<
      PageLayoutNotifier,
      PageLayoutState,
      PageLayoutRequest
    >(PageLayoutNotifier.new);
