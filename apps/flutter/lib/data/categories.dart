import '../l10n/app_localizations.dart';

/// The marketplace taxonomy.
///
/// FIXTURE — mirrors apps/web/src/data/categories.ts. The server has no
/// `Category` model yet, so `GET /api/server` does not carry one; when
/// `GET /categories` lands this
/// file is replaced by the generated client and the shape below should match.
///
/// Labels resolve through the generated `L` class rather than living here —
/// same rule the web file states: structural metadata in the data file, all
/// copy in the dictionaries.
class CategoryConfig {
  const CategoryConfig({required this.slug, required this.emoji});

  final String slug;

  /// Stands in for the illustrated category icon, exactly as the web fixture
  /// does. Option 1h in the design doc treats these as placeholders.
  final String emoji;

  String label(L l) => switch (slug) {
    'all' => l.categoryAll,
    'food' => l.categoryFood,
    'services' => l.categoryServices,
    'goods' => l.categoryGoods,
    'home' => l.categoryHome,
    'trueque' => l.categoryTrueque,
    'pets' => l.categoryPets,
    'jobs' => l.categoryJobs,
    'garden' => l.categoryGarden,
    'clothing' => l.categoryClothing,
    'tech' => l.categoryTech,
    _ => slug,
  };
}

const kCategories = <CategoryConfig>[
  CategoryConfig(slug: 'all', emoji: '🗂️'),
  CategoryConfig(slug: 'food', emoji: '🍕'),
  CategoryConfig(slug: 'services', emoji: '🔧'),
  CategoryConfig(slug: 'goods', emoji: '📦'),
  CategoryConfig(slug: 'home', emoji: '🏠'),
  CategoryConfig(slug: 'trueque', emoji: '♻️'),
  CategoryConfig(slug: 'pets', emoji: '🐾'),
  CategoryConfig(slug: 'jobs', emoji: '💼'),
  CategoryConfig(slug: 'garden', emoji: '🌱'),
  CategoryConfig(slug: 'clothing', emoji: '👕'),
  CategoryConfig(slug: 'tech', emoji: '💻'),
];

/// Everything except the leading "all" filter — the set a listing can be
/// classified into.
Iterable<CategoryConfig> get kSelectableCategories =>
    kCategories.where((c) => c.slug != 'all');
