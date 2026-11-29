import {
  Briefcase,
  Home,
  Laptop,
  LayoutGrid,
  Package,
  PawPrint,
  Repeat,
  Shirt,
  Sprout,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react"

/**
 * Lucide outline icons for category slugs, used wherever a line-icon
 * treatment fits better than the emoji glyphs from data/categories.ts (e.g.
 * the home feed's category filter, the nav drawer's shortcut list). Presentation
 * detail, not backend data — kept separate from data/categories.ts so swapping
 * that file's source doesn't require picking icons for it.
 */
export const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  all: LayoutGrid,
  food: UtensilsCrossed,
  services: Wrench,
  goods: Package,
  home: Home,
  jobs: Briefcase,
  // The remaining five slugs from data/categories.ts. `trueque` reuses the
  // same Repeat glyph the exchange-tone chip uses in listing-card.tsx, so
  // barter reads identically wherever it appears.
  trueque: Repeat,
  pets: PawPrint,
  garden: Sprout,
  clothing: Shirt,
  tech: Laptop,
}
