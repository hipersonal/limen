/**
 * Shared category view model. Active marketplace categories now come from the
 * instance API; static entries below remain only as a neutral loading fallback
 * and for the design-system inventory page.
 */

export interface CategoryTag {
  /** Stable identifier — kebab-case, DB-ready. */
  slug: string
  /** Placeholder display text (demo data). */
  label: string
  /** Placeholder link target; becomes a real route once wired to the DB. */
  href: string
}

export interface Category {
  slug: string
  labelKey?: string
  nameEs?: string
  nameEn?: string
  emoji: string
  /** Placeholder link target (e.g. `/c/food`) — ready to become a real route. */
  href: string
  /** Directory sub-tags rendered by CategoryDirectory (demo data). */
  tags?: CategoryTag[]
}

export function categoryLabel(
  category: Category,
  locale: string,
  t: (key: string) => string
) {
  if (category.labelKey) return t(category.labelKey)
  return locale.toLowerCase().startsWith("es")
    ? (category.nameEs ?? category.slug)
    : (category.nameEn ?? category.nameEs ?? category.slug)
}

const tags = (slugs: string[]): CategoryTag[] =>
  slugs.map((label) => ({
    slug: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    label,
    href: "#",
  }))

/**
 * The icon-card row/grid (Figma "div - categories-grid"). The first entry is
 * the "all" filter; the rest are the marketplace categories.
 */
export const CATEGORIES: Category[] = [
  { slug: "all", labelKey: "category.all", emoji: "🗂️", href: "/" },
  {
    slug: "food",
    labelKey: "category.food",
    emoji: "🍕",
    href: "/c/food",
    tags: tags([
      "Apple",
      "Almond",
      "Avocado",
      "Banana",
      "Beans",
      "Beef",
      "Beet",
      "Bread",
      "Broccoli",
      "Butter",
      "Cabbage",
      "Cake",
    ]),
  },
  {
    slug: "services",
    labelKey: "category.services",
    emoji: "🔧",
    href: "/c/services",
    tags: tags([
      "Advertising",
      "Accounting",
      "Architecture",
      "Banking",
      "Catering",
      "Cleaning",
      "Coaching",
      "Consulting",
      "Counseling",
      "Delivery",
      "Dentistry",
      "Design",
    ]),
  },
  { slug: "goods", labelKey: "category.goods", emoji: "📦", href: "/c/goods" },
  { slug: "home", labelKey: "category.home", emoji: "🏠", href: "/c/home" },
  {
    slug: "trueque",
    labelKey: "category.trueque",
    emoji: "♻️",
    href: "/c/trueque",
  },
  { slug: "pets", labelKey: "category.pets", emoji: "🐾", href: "/c/pets" },
  {
    slug: "jobs",
    labelKey: "category.jobs",
    emoji: "💼",
    href: "/c/jobs",
    tags: tags([
      "Accountant",
      "Actor",
      "Architect",
      "Baker",
      "Barber",
      "Biologist",
      "Bricklayer",
      "Butcher",
      "Carpenter",
      "Chef",
      "Chemist",
      "Cleaner",
    ]),
  },
  {
    slug: "garden",
    labelKey: "category.garden",
    emoji: "🌱",
    href: "/c/garden",
  },
  {
    slug: "clothing",
    labelKey: "category.clothing",
    emoji: "👕",
    href: "/c/clothing",
  },
  { slug: "tech", labelKey: "category.tech", emoji: "💻", href: "/c/tech" },
]

/** Posting categories shared with the public filter. Barter is an exchange mode. */
export const POSTABLE_CATEGORIES = CATEGORIES.filter(
  ({ slug }) => slug !== "all" && slug !== "trueque"
)

export const CATALOG_CATEGORIES = [CATEGORIES[0], ...POSTABLE_CATEGORIES]

/** Categories that expose a tag directory (Figma "div - categories-listing"). */
export const CATEGORY_DIRECTORY: Category[] = CATEGORIES.filter(
  (category) => category.tags && category.tags.length > 0
)
