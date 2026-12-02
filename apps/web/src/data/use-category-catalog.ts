import * as React from "react"

import {
  CATEGORIES,
  type Category,
} from "@/data/categories"
import { getListingCategories } from "@/lib/api"

function asCategory(category: Awaited<ReturnType<typeof getListingCategories>>[number]): Category {
  return {
    slug: category.slug,
    nameEs: category.name_es,
    nameEn: category.name_en,
    emoji: category.icon,
    href: `/c/${category.slug}`,
    tags: (category.tags ?? []).map((label) => ({
      slug: label.toLocaleLowerCase(),
      label,
      href: `/c/${category.slug}?q=${encodeURIComponent(label)}`,
    })),
  }
}

export function useCategoryCatalog() {
  const [categories, setCategories] = React.useState<Category[]>(() => [
    CATEGORIES[0],
  ])
  const [loading, setLoading] = React.useState(true)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let current = true
    getListingCategories().then(
      (items) => {
        if (!current) return
        setCategories([CATEGORIES[0], ...items.map(asCategory)])
        setFailed(false)
        setLoading(false)
      },
      () => {
        if (!current) return
        setFailed(true)
        setLoading(false)
      }
    )
    return () => {
      current = false
    }
  }, [])

  const postable = React.useMemo(
    () => categories.filter(({ slug }) => slug !== "all"),
    [categories]
  )
  return React.useMemo(
    () => ({ categories, postable, loading, failed }),
    [categories, postable, loading, failed]
  )
}
