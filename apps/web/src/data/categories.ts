/**
 * Temporary category taxonomy for the home page (Figma "div - categories-grid"
 * and "div - categories-listing").
 *
 * The shape is intentionally DB-ready: every category and tag carries a stable
 * `slug` and an `href` placeholder, so moving this to a backend later is a
 * data-source swap, not a component rewrite. Grid labels resolve through i18n
 * (`category.*`); the directory tags are demo placeholders kept as plain
 * strings until real sub-categories exist.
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
  /** Stable identifier — DB-ready. */
  slug: string
  /** i18n key under `category.*` for the display label. */
  labelKey: string
  /** Emoji stands in for the Figma icon illustration; store an icon ref in DB later. */
  emoji: string
  /** Placeholder link target (e.g. `/c/food`) — ready to become a real route. */
  href: string
  /** Directory sub-tags rendered by CategoryDirectory (demo data). */
  tags?: CategoryTag[]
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
