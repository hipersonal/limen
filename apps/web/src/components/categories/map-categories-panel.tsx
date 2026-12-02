import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react"
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GripHorizontal,
  MoveDiagonal2,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { CategoryGrid } from "@/components/categories/category-grid"
import { CATEGORIES, categoryLabel, type Category } from "@/data/categories"
import { useI18n } from "@/i18n"

const POSITION_KEY = "limen.map.categories.horizontalPosition"
const WIDTH_KEY = "limen.map.categories.width"
const MIN_WIDTH = 192
const MAX_WIDTH = 640
const DEFAULT_WIDTH = 256
const MOBILE_QUERY = "(width < 48rem)"
const clamp = (position: number) => Math.max(0, Math.min(1, position))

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
  desktopCollapsed,
  onDesktopCollapsedChange,
  onWidthChange,
}: {
  category: string
  setCategory: (category: string) => void
  categories: Category[]
  dockSide: "floating" | "left" | "right"
  onDockSideChange: (side: "floating" | "left" | "right") => void
  desktopCollapsed: boolean
  onDesktopCollapsedChange: (collapsed: boolean) => void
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
  const [position, setPosition] = useState(() =>
    clamp(readNumber(POSITION_KEY, 0))
  )
  const [width, setWidth] = useState(getSavedMapCategoriesWidth)
  const rail = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; offset: number } | null>(null)
  const resize = useRef<{
    pointer: number
    x: number
    width: number
    left: number
  } | null>(null)
  const percent = `${position * 100}%`

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY)
    const update = (event: MediaQueryListEvent) => setIsMobile(event.matches)
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  function savePosition(value: number) {
    setPosition(value)
    storeNumber(POSITION_KEY, value)
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || !panel.current) return
    drag.current = {
      pointer: event.pointerId,
      offset: event.clientX - panel.current.getBoundingClientRect().left,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function dragPosition(event: PointerEvent<HTMLButtonElement>) {
    if (
      drag.current?.pointer !== event.pointerId ||
      !rail.current ||
      !panel.current
    ) {
      return null
    }
    const bounds = rail.current.getBoundingClientRect()
    const travel = bounds.width - panel.current.getBoundingClientRect().width
    return travel > 0
      ? clamp((event.clientX - bounds.left - drag.current.offset) / travel)
      : position
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const next = {
      ArrowLeft: position - 0.1,
      ArrowRight: position + 0.1,
      Home: 0,
      End: 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    savePosition(clamp(next))
  }

  function adjustWidth(requested: number, left: number, persist: boolean) {
    if (!rail.current) return
    if (!isMobile && dockSide !== "floating") {
      const section = panel.current?.closest("#home-map-section")
      const available =
        section?.getBoundingClientRect().width ?? window.innerWidth
      const maximum = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, available - 480))
      const next = Math.max(MIN_WIDTH, Math.min(maximum, requested))
      setWidth(next)
      onWidthChange(next)
      if (persist) storeNumber(WIDTH_KEY, next)
      return
    }
    const railWidth = rail.current.getBoundingClientRect().width
    const minimum = Math.min(MIN_WIDTH, railWidth)
    const maximum = Math.min(MAX_WIDTH, Math.max(minimum, railWidth - left))
    const next = Math.max(minimum, Math.min(maximum, requested))
    const remaining = railWidth - next
    const nextPosition = remaining > 0 ? clamp(left / remaining) : 0
    setWidth(next)
    onWidthChange(next)
    setPosition(nextPosition)
    if (persist) {
      storeNumber(WIDTH_KEY, next)
      storeNumber(POSITION_KEY, nextPosition)
    }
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
      left: bounds.left - rail.current.getBoundingClientRect().left,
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
    adjustWidth(
      start.width +
        (dockSide === "floating" ? 1 : direction) * (event.clientX - start.x),
      start.left,
      persist
    )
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
    adjustWidth(
      next,
      bounds.left - rail.current.getBoundingClientRect().left,
      true
    )
  }

  return (
    <div
      ref={rail}
      className="limen-map-categories-rail"
      data-dock-side={dockSide}
      data-dock-collapsed={desktopCollapsed || undefined}
    >
      <div
        ref={panel}
        id="home-map-categories"
        className="limen-map-categories"
        style={
          {
            left: percent,
            translate: `-${percent} 0`,
            "--map-panel-width": `${width}px`,
          } as CSSProperties
        }
      >
        {!isMobile && dockSide !== "floating" && desktopCollapsed ? (
          <Button
            type="button"
            variant="ghost"
            className="limen-map-categories-collapsed-trigger"
            aria-label={`${t("webListing.mapExpandCategories")}: ${selectedLabel}`}
            title={`${t("home.categoriesHeading")} · ${selectedLabel}`}
            onClick={() => onDesktopCollapsedChange(false)}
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
            <Button
              id="home-map-categories-drag"
              type="button"
              variant="ghost"
              size="icon-xs"
              className="absolute end-1.5 top-1.5 cursor-grab touch-none active:cursor-grabbing"
              aria-label={t("webListing.mapMoveCategories")}
              aria-keyshortcuts="ArrowLeft ArrowRight Home End"
              onPointerDown={startDrag}
              onPointerMove={(event) => {
                const next = dragPosition(event)
                if (next !== null) setPosition(next)
              }}
              onPointerUp={(event) => {
                const next = dragPosition(event)
                if (next !== null) {
                  if (next <= 0.025) onDockSideChange("left")
                  else if (next >= 0.975) onDockSideChange("right")
                  else savePosition(next)
                }
                drag.current = null
              }}
              onLostPointerCapture={() => {
                drag.current = null
              }}
              onKeyDown={moveWithKeyboard}
            >
              <GripHorizontal aria-hidden="true" />
            </Button>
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
                  <Button
                    type="button"
                    variant={dockSide === "floating" ? "secondary" : "ghost"}
                    size="icon-xs"
                    aria-label={t("webListing.mapFloatCategories")}
                    title={t("webListing.mapFloatCategories")}
                    aria-pressed={dockSide === "floating"}
                    onClick={() => onDockSideChange("floating")}
                  >
                    <MoveDiagonal2 aria-hidden="true" />
                  </Button>
                  {dockSide !== "floating" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("webListing.mapCollapseCategories")}
                      title={t("webListing.mapCollapseCategories")}
                      onClick={() => onDesktopCollapsedChange(true)}
                    >
                      {dockSide === "left" ? (
                        <PanelLeftClose aria-hidden="true" />
                      ) : (
                        <PanelRightClose aria-hidden="true" />
                      )}
                    </Button>
                  )}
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
          </>
        )}
      </div>
    </div>
  )
}
