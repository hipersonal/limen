import { useEffect, useState } from "react"
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { CategoryGrid } from "@/components/categories/category-grid"
import { CATEGORIES, categoryLabel, type Category } from "@/data/categories"
import { useI18n } from "@/i18n"

const MOBILE_QUERY = "(width < 48rem)"

export function MapCategoriesPanel({
  category,
  setCategory,
  categories,
  dockSide,
  onDockSideChange,
  minimized,
  onMinimizedChange,
}: {
  category: string
  setCategory: (category: string) => void
  categories: Category[]
  dockSide: "left" | "right"
  onDockSideChange: (side: "left" | "right") => void
  minimized: boolean
  onMinimizedChange: (minimized: boolean) => void
}) {
  const { t, locale } = useI18n()
  const selectedCategory = categories.find(({ slug }) => slug === category)
  const selected = selectedCategory ?? CATEGORIES[0]
  const selectedLabel = categoryLabel(selected, locale, t)
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(MOBILE_QUERY).matches
  )
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY)
    const update = (event: MediaQueryListEvent) => setIsMobile(event.matches)
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  const grid = (
    <CategoryGrid
      id="home-map-category-grid"
      cardIdPrefix="map-category-card"
      categories={categories}
      value={category}
      onValueChange={(value) => {
        setCategory(value)
        setMobileOpen(false)
      }}
    />
  )

  return (
    <div
      className="limen-map-categories-rail"
      data-dock-side={dockSide}
      data-dock-minimized={minimized || undefined}
    >
      <div id="home-map-categories" className="limen-map-categories">
        {isMobile ? (
          <details
            className="group"
            open={mobileOpen}
            onToggle={(event) => setMobileOpen(event.currentTarget.open)}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-2 ps-3 pe-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 items-center gap-2">
                <span aria-hidden="true" className="text-base leading-none">
                  {selected.emoji}
                </span>
                <span className="truncate">
                  {t("webListing.mapCategoryFilter")} · {selectedLabel}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            {grid}
          </details>
        ) : minimized ? (
          <Button
            type="button"
            variant="ghost"
            className="limen-map-categories-minimized-trigger"
            aria-label={`${t("webListing.mapExpandCategories")}: ${selectedLabel}`}
            title={`${t("home.categoriesHeading")} · ${selectedLabel}`}
            onClick={() => onMinimizedChange(false)}
          >
            <span aria-hidden="true">{selected.emoji}</span>
            {dockSide === "left" ? (
              <ChevronRight aria-hidden="true" />
            ) : (
              <ChevronLeft aria-hidden="true" />
            )}
          </Button>
        ) : (
          <>
            <div className="limen-map-categories-desktop-header">
              <span className="min-w-0 truncate text-sm font-semibold">
                {t("home.categoriesHeading")}
                {category !== "all" && (
                  <span className="font-medium text-primary">
                    {" · "}
                    {selectedLabel}
                  </span>
                )}
              </span>
              <div className="limen-map-categories-dock-controls">
                <Button
                  type="button"
                  variant={dockSide === "left" ? "secondary" : "ghost"}
                  size="icon-xs"
                  aria-label={t("webListing.mapDockCategoriesLeft")}
                  title={t("webListing.mapDockCategoriesLeft")}
                  aria-pressed={dockSide === "left"}
                  onClick={() => onDockSideChange("left")}
                >
                  <PanelLeft aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant={dockSide === "right" ? "secondary" : "ghost"}
                  size="icon-xs"
                  aria-label={t("webListing.mapDockCategoriesRight")}
                  title={t("webListing.mapDockCategoriesRight")}
                  aria-pressed={dockSide === "right"}
                  onClick={() => onDockSideChange("right")}
                >
                  <PanelRight aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("webListing.mapMinimizeCategories")}
                  title={t("webListing.mapMinimizeCategories")}
                  onClick={() => onMinimizedChange(true)}
                >
                  {dockSide === "left" ? (
                    <PanelLeftClose aria-hidden="true" />
                  ) : (
                    <PanelRightClose aria-hidden="true" />
                  )}
                </Button>
              </div>
            </div>
            {grid}
          </>
        )}
      </div>
    </div>
  )
}
