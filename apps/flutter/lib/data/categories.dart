import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/dio_provider.dart';
import '../l10n/app_localizations.dart';

/// A category configured by the connected instance. The special `all` filter
/// is client-side; every other entry comes from the public taxonomy API.
class CategoryConfig {
  const CategoryConfig({
    required this.slug,
    required this.emoji,
    this.nameEs,
    this.nameEn,
  });

  final String slug;
  final String emoji;
  final String? nameEs;
  final String? nameEn;

  String label(L l, String locale) {
    if (slug == 'all') return l.categoryAll;
    if (locale.toLowerCase().startsWith('es')) {
      return nameEs ?? nameEn ?? slug;
    }
    return nameEn ?? nameEs ?? slug;
  }
}

const kAllCategory = CategoryConfig(slug: 'all', emoji: '🗂️');

/// Rebuilt when the selected instance changes through [apiClientProvider].
final listingCategoriesProvider =
    FutureProvider<List<CategoryConfig>>((ref) async {
      final entries = await ref.watch(apiClientProvider).listingCategories();
      return [
        kAllCategory,
        for (final entry in entries.where((category) => category.isActive))
          CategoryConfig(
            slug: entry.slug,
            emoji: entry.icon,
            nameEs: entry.nameEs,
            nameEn: entry.nameEn,
          ),
      ];
    });
