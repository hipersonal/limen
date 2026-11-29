import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../api/models.dart';

/// Last-known-good layout cache.
///
/// Direct port of apps/web/src/lib/layout-cache.ts, down to the `limen.layout.`
/// key prefix and the JSON shape, so the two clients cache the same thing the
/// same way.
///
/// A frozen hardcoded default is the wrong offline fallback — it drifts the
/// moment anyone publishes, so an offline app would show a layout nobody chose.
/// Every successful fetch is cached instead, and the fallback is the last
/// layout this install actually saw. Mobile needs this more than web does: a
/// phone is offline routinely, not exceptionally.
///
/// `published_at` is the revalidation key: equal stamps mean the cache is
/// current and the rendered tree can be left alone.
///
/// Entries are namespaced by server. This app can be pointed at any Limen
/// server, and two of them publish unrelated layouts — an unnamespaced key
/// would render server A's composition against server B. That is a
/// correctness requirement, not a tidiness one.
class CachedLayout {
  const CachedLayout({
    required this.blocks,
    required this.publishedAt,
    required this.fetchedAt,
  });

  final List<LayoutBlock> blocks;
  final DateTime? publishedAt;
  final DateTime fetchedAt;
}

const _prefix = 'limen.layout.';

/// `limen.layout.<serverKey>.<pageType>` — see [serverKey].
String _key(String serverKey, String pageType) =>
    '$_prefix$serverKey.$pageType';

/// Reads the cached layout, or null on a miss.
///
/// Every failure path — no entry, unreadable store, malformed or partly
/// written JSON — degrades to null. A cache miss is always recoverable; a
/// throw here would take down the first frame, which is the one thing the
/// cache exists to protect.
Future<CachedLayout?> readCachedLayout(
  String serverKey,
  String pageType,
) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_key(serverKey, pageType));
    if (raw == null) return null;

    final parsed = jsonDecode(raw);
    if (parsed is! Map<String, dynamic>) return null;
    final blocks = parsed['blocks'];
    if (blocks is! List) return null;

    final publishedAt = parsed['published_at'];
    final fetchedAt = parsed['fetchedAt'];
    return CachedLayout(
      blocks: blocks
          .whereType<Map<String, dynamic>>()
          .map(LayoutBlock.fromJson)
          .toList(),
      publishedAt: publishedAt is String
          ? DateTime.tryParse(publishedAt)
          : null,
      fetchedAt: fetchedAt is String
          ? DateTime.tryParse(fetchedAt) ?? DateTime.now()
          : DateTime.now(),
    );
  } catch (_) {
    return null;
  }
}

Future<void> writeCachedLayout(
  String serverKey,
  PublishedLayoutOut layout,
) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _key(serverKey, layout.pageType),
      jsonEncode({
        'blocks': layout.blocks.map((block) => block.toJson()).toList(),
        'published_at': layout.publishedAt?.toIso8601String(),
        'fetchedAt': DateTime.now().toIso8601String(),
      }),
    );
  } catch (_) {
    // The cache is an optimization, never a requirement.
  }
}

/// Whether a fetched layout matches what is already rendered.
///
/// `published_at` alone is authoritative once the layout has been published at
/// least once. Two nulls are ambiguous — never published, or an older cache
/// written before a stamp existed — so those fall through to a structural
/// comparison rather than being assumed equal. Same rule as the web client.
bool isSameLayout({
  required List<LayoutBlock>? cachedBlocks,
  required DateTime? cachedPublishedAt,
  required PublishedLayoutOut fetched,
}) {
  if (cachedBlocks == null) return false;
  if (cachedPublishedAt != null && fetched.publishedAt != null) {
    return cachedPublishedAt.isAtSameMomentAs(fetched.publishedAt!);
  }
  return jsonEncode(cachedBlocks.map((b) => b.toJson()).toList()) ==
      jsonEncode(fetched.blocks.map((b) => b.toJson()).toList());
}

/// Drops every layout cached from one server.
///
/// Called on disconnect: a server the user has left must not keep deciding
/// what the app looks like, and the next server must not inherit its layouts.
Future<void> purgeServerCache(String serverKey) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    final stale = prefs
        .getKeys()
        .where((key) => key.startsWith('$_prefix$serverKey.'))
        .toList();
    for (final key in stale) {
      await prefs.remove(key);
    }
  } catch (_) {
    // Best effort — a stale entry is inert once the server is forgotten.
  }
}
