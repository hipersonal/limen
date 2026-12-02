import { cn } from "@workspace/ui/lib/utils"

import { categoryLabel, type Category } from "@/data/categories"
import { useI18n } from "@/i18n"

/**
 * A single category icon-card (Figma "div - categories-grid" cell): circular
 * emoji glyph + label, with a selected state. Atom used only by CategoryGrid.
 */
function CategoryCard({
  id,
  category,
  active,
  onSelect,
}: {
  id: string
  category: Category
  active: boolean
  onSelect: (slug: string) => void
}) {
  const { t, locale } = useI18n()
  const label = categoryLabel(category, locale, t)
  return (
    <button
      id={id}
      type="button"
      aria-pressed={active}
      title={label}
      onClick={() => onSelect(category.slug)}
      className={cn(
        "flex flex-col items-center gap-2 rounded-[var(--radius-lg)] p-3 text-center transition-colors",
        "focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none",
        active
          ? "bg-[var(--color-primary-container)] ring-1 ring-[var(--color-primary)]"
          : "bg-[var(--color-surface-container)] hover:bg-[var(--color-surface-container-high)]"
      )}
    >
      <span
        className="flex size-12 items-center justify-center rounded-full bg-[var(--color-surface-container-lowest)] text-2xl leading-none"
        aria-hidden="true"
      >
        {category.emoji}
      </span>
      <span className="text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] font-semibold tracking-[var(--type-tracking-wider)] text-foreground uppercase">
        {label}
      </span>
    </button>
  )
}

interface CategoryGridProps {
  id?: string
  cardIdPrefix?: string
  categories: Category[]
  /** Selected category slug (single-select filter). */
  value: string
  onValueChange: (slug: string) => void
  className?: string
}

/**
 * Icon-card category selector (Figma "div - categories-grid"). Single-select
 * filter — the active card matches the Figma's highlighted "TODO" cell.
 */
export function CategoryGrid({
  id,
  cardIdPrefix = "category-card",
  categories,
  value,
  onValueChange,
  className,
}: CategoryGridProps) {
  const { t } = useI18n()
  return (
    <div
      id={id}
      role="group"
      aria-label={t("category.label")}
      className={cn("grid grid-cols-3 gap-2 sm:grid-cols-5", className)}
    >
      {categories.map((category) => (
        <CategoryCard
          key={category.slug}
          id={`${cardIdPrefix}-${category.slug}`}
          category={category}
          active={category.slug === value}
          onSelect={onValueChange}
        />
      ))}
    </div>
  )
}
