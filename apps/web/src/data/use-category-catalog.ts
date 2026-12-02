import * as React from "react"

import { CATEGORIES, type Category } from "@/data/categories"
import { getListingCategories } from "@/lib/api"

const CATALOG_TTL_MS = 30_000
let pendingCatalog: Promise<Category[]> | null = null
let cachedCatalog: Category[] | null = null
let cachedAt = 0

function fetchCategoryCatalog() {
  if (cachedCatalog && Date.now() - cachedAt < CATALOG_TTL_MS) {
    return Promise.resolve(cachedCatalog)
  }
  if (!pendingCatalog) {
    pendingCatalog = getListingCategories()
      .then((items) => {
        cachedCatalog = [CATEGORIES[0], ...items.map(asCategory)]
        cachedAt = Date.now()
        return cachedCatalog
      })
      .finally(() => {
        pendingCatalog = null
      })
  }
  return pendingCatalog
}

export function invalidateCategoryCatalog() {
  cachedCatalog = null
  cachedAt = 0
}

function asCategory(
  category: Awaited<ReturnType<typeof getListingCategories>>[number]
): Category {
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
  const [categories, setCategories] = React.useState<Category[]>(
    () => cachedCatalog ?? [CATEGORIES[0]]
  )
  const [loading, setLoading] = React.useState(() => cachedCatalog === null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let current = true
    fetchCategoryCatalog().then(
      (items) => {
        if (!current) return
        setCategories(items)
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
