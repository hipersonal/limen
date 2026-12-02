import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react"
import { ChevronDown, MoveDiagonal2, PanelLeft, PanelRight } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { CategoryGrid } from "@/components/categories/category-grid"
import { CATEGORIES, categoryLabel, type Category } from "@/data/categories"
import { useI18n } from "@/i18n"

const WIDTH_KEY = "limen.map.categories.width"
const MIN_WIDTH = 192
const MAX_WIDTH = 640
const DEFAULT_WIDTH = 256
const MOBILE_QUERY = "(width < 48rem)"
function readNumber(key: string, fallback: number) {
  try {
    const saved = localStorage.getItem(key)
    const value = saved === null ? fallback : Number(saved)
    return Number.isFinite(value) ? value : fallback
  } catch {
    return fallback
  }
}

function storeNumber(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Keep the preference in memory when browser storage is unavailable.
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export function getSavedMapCategoriesWidth() {
  return Math.max(
    MIN_WIDTH,
    Math.min(MAX_WIDTH, readNumber(WIDTH_KEY, DEFAULT_WIDTH))
  )
}

export function MapCategoriesPanel({
  category,
  setCategory,
  categories,
  dockSide,
  onDockSideChange,
  onWidthChange,
}: {
  category: string
  setCategory: (category: string) => void
  categories: Category[]
  dockSide: "left" | "right"
  onDockSideChange: (side: "left" | "right") => void
  onWidthChange: (width: number) => void
}) {
  const { t, locale } = useI18n()
  const selectedCategory = categories.find(({ slug }) => slug === category)
  const selected = selectedCategory ?? CATEGORIES[0]
  const selectedLabel = categoryLabel(selected, locale, t)
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(MOBILE_QUERY).matches
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const [width, setWidth] = useState(getSavedMapCategoriesWidth)
  const rail = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const resize = useRef<{
    pointer: number
    x: number
    width: number
  } | null>(null)

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY)
    const update = (event: MediaQueryListEvent) => setIsMobile(event.matches)
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  function adjustWidth(requested: number, persist: boolean) {
    if (!rail.current) return
    const section = panel.current?.closest("#home-map-section")
    const available =
      section?.getBoundingClientRect().width ?? window.innerWidth
    const maximum = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, available - 480))
    const next = Math.max(MIN_WIDTH, Math.min(maximum, requested))
    setWidth(next)
    onWidthChange(next)
    if (persist) storeNumber(WIDTH_KEY, next)
  }

  function startResize(event: PointerEvent<HTMLButtonElement>) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      !rail.current ||
      !panel.current
    )
      return
    const bounds = panel.current.getBoundingClientRect()
    resize.current = {
      pointer: event.pointerId,
      x: event.clientX,
      width: bounds.width,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function resizeWithPointer(
    event: PointerEvent<HTMLButtonElement>,
    persist: boolean
  ) {
    const start = resize.current
    if (start?.pointer !== event.pointerId) return
    const direction = dockSide === "left" ? 1 : -1
    adjustWidth(start.width + direction * (event.clientX - start.x), persist)
    if (persist) resize.current = null
  }

  function resizeWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (!rail.current || !panel.current) return
    const bounds = panel.current.getBoundingClientRect()
    const next = {
      ArrowLeft: bounds.width - 24,
      ArrowRight: bounds.width + 24,
      Home: MIN_WIDTH,
      End: MAX_WIDTH,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    adjustWidth(next, true)
  }

  return (
    <div
      ref={rail}
      className="limen-map-categories-rail"
      data-dock-side={dockSide}
    >
      <div
        ref={panel}
        id="home-map-categories"
        className="limen-map-categories"
        style={{ "--map-panel-width": `${width}px` } as CSSProperties}
      >
        <details
          className="group"
          open={!isMobile || mobileOpen}
          onToggle={(event) => {
            if (isMobile) setMobileOpen(event.currentTarget.open)
          }}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-2 ps-3 pe-10 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="hidden min-w-0 truncate sm:block">
              {t("home.categoriesHeading")}
              {category !== "all" && (
                <span className="font-medium text-primary group-open:hidden">
                  {" · "}
                  {selectedLabel}
                </span>
              )}
            </span>
            <span className="flex min-w-0 items-center gap-2 sm:hidden">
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
          {!isMobile && (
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
            </div>
          )}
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
          <div className="limen-map-categories-resize">
            <Button
              id="home-map-categories-resize"
              type="button"
              variant="ghost"
              size="icon-xs"
              className="cursor-ew-resize touch-none"
              aria-label={t("webListing.mapResizeCategories")}
              aria-keyshortcuts="ArrowLeft ArrowRight Home End"
              onPointerDown={startResize}
              onPointerMove={(event) => resizeWithPointer(event, false)}
              onPointerUp={(event) => resizeWithPointer(event, true)}
              onLostPointerCapture={() => {
                resize.current = null
              }}
              onKeyDown={resizeWithKeyboard}
            >
              <MoveDiagonal2 aria-hidden="true" />
            </Button>
          </div>
        </details>
      </div>
    </div>
  )
}
