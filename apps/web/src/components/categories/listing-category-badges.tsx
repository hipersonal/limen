import { Badge } from "@workspace/ui/components/badge"

import { CATEGORIES, categoryLabel, type Category } from "@/data/categories"
import { useI18n } from "@/i18n"

export function ListingCategoryBadges({
  slugs,
  catalog,
  limit = 3,
  className,
}: {
  slugs: string[]
  catalog: Category[]
  limit?: number
  className?: string
}) {
  const { t, locale } = useI18n()
  const categories: Category[] = [...new Set(slugs)].map(
    (slug) =>
      catalog.find((category) => category.slug === slug) ??
      CATEGORIES.find((category) => category.slug === slug) ?? {
        slug,
        nameEs: slug,
        nameEn: slug,
        emoji: "📦",
        href: `/c/${slug}`,
      }
  )

  if (!categories.length) return null

  const labels = categories.map((category) =>
    categoryLabel(category, locale, t)
  )
  const visible = labels.slice(0, Math.max(1, limit))
  const hidden = labels.slice(visible.length)

  return (
    <span
      role="group"
      aria-label={t("category.label")}
      className={`flex min-w-0 flex-wrap items-center gap-1 ${className ?? ""}`}
    >
      {visible.map((label, index) => (
        <Badge
          key={categories[index].slug}
          variant="outline"
          title={label}
          className="max-w-full truncate px-1.5 py-0 text-[10px] font-normal"
        >
          {label}
        </Badge>
      ))}
      {hidden.length > 0 && (
        <Badge
          variant="outline"
          title={hidden.join(", ")}
          className="px-1.5 py-0 text-[10px] font-normal"
        >
          +{hidden.length}
        </Badge>
      )}
    </span>
  )
}
