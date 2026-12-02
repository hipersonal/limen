import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/categories.dart';
import '../../l10n/app_localizations.dart';
import '../../ui/ui.dart';

/// Configured category labels for one public listing.
///
/// The API keeps `category` for older clients and returns `categories` when
/// the listing has persisted secondary assignments. Resolve labels from the
/// connected instance's catalogue; while it is loading or unavailable, keep
/// the listing understandable by showing its stable slugs.
class ListingCategoryBadges extends ConsumerWidget {
  const ListingCategoryBadges({super.key, required this.slugs});

  final List<String> slugs;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final uniqueSlugs = slugs.toSet().toList(growable: false);
    if (uniqueSlugs.isEmpty) return const SizedBox.shrink();

    final l = L.of(context);
    final locale = Localizations.localeOf(context).toLanguageTag();
    final catalog = ref.watch(listingCategoriesProvider).asData?.value ??
        const <CategoryConfig>[];
    final bySlug = {for (final category in catalog) category.slug: category};

    return Wrap(
      spacing: LimenSpacing.s2,
      runSpacing: LimenSpacing.s1,
      children: [
        for (final slug in uniqueSlugs.take(3))
          LimenChip(
            label: bySlug[slug]?.label(l, locale) ?? slug,
            leading: Text(bySlug[slug]?.emoji ?? '🏷️'),
            selected: false,
          ),
        if (uniqueSlugs.length > 3)
          Tooltip(
            message: uniqueSlugs
                .skip(3)
                .map((slug) => bySlug[slug]?.label(l, locale) ?? slug)
                .join(', '),
            child: LimenChip(
              label: '+${uniqueSlugs.length - 3}',
              selected: false,
            ),
          ),
      ],
    );
  }
}
