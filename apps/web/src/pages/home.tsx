import * as React from "react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import {
  DEFAULT_HOME_LAYOUT,
  findPublicBlock,
  type Distance,
  type HomeBlockContext,
} from "@/data/page-blocks"
import { useCities, type CityId } from "@/data/cities"
import { listingsForCity } from "@/data/listings"
import { type LayoutBlock } from "@/lib/api"
import { usePageLayout } from "@/lib/use-page-layout"
import { useI18n } from "@/i18n"

import "./home.css"

/** Grid slugs that map to a real listing category and can filter the feed. */
const LISTING_CATEGORIES = new Set(["food", "services", "goods", "home"])

/**
 * One published block, recursing one level into containers.
 *
 * A component rather than a plain function so the cross-block context — which
 * carries the map's search ref — arrives as props. Calling a helper with it
 * during render reads to React as a ref access mid-render.
 *
 * A block id the server knows but this client build does not, or one this
 * client does not render, is skipped rather than crashing the page: an older
 * bundle must survive a newer catalog.
 */
function PageBlock({
  block,
  ctx,
}: {
  block: LayoutBlock
  ctx: HomeBlockContext
}) {
  if (!block.visible) return null
  const def = findPublicBlock("home", block.id)
  if (!def?.render) return null

  // Only containers have children, and the server guarantees they are never
  // themselves containers — so this nesting is exactly one level deep.
  const children = def.isContainer
    ? block.children?.map((child) => (
        <PageBlock key={child.id} block={child} ctx={ctx} />
      ))
    : undefined

  return <>{def.render(ctx, block.options, children)}</>
}

export function HomePage() {
  const { t } = useI18n()
  const [distance, setDistance] = React.useState<Distance>("d5")
  const [category, setCategory] = React.useState("all")
  const { cities, defaultCity, tileUrl } = useCities()
  // null until someone picks a city, so the server's default wins once it
  // arrives; a pick that a later response drops falls back to the default.
  const [pickedCityId, setPickedCityId] = React.useState<CityId | null>(null)
  const city =
    cities.find((candidate) => candidate.id === pickedCityId) ??
    cities.find((candidate) => candidate.id === defaultCity) ??
    cities[0]

  const cityListings = listingsForCity(city.id)
  // Only the four grid categories that exist as listing categories filter the
  // feed; the rest are visual selection only until they're backed by the DB.
  const visibleListings =
    category !== "all" && LISTING_CATEGORIES.has(category)
      ? cityListings.filter((listing) => listing.category === category)
      : cityListings

  const floatingSearchRef = React.useRef<HTMLDivElement>(null)
  const [headerSearchVisible, setHeaderSearchVisible] = React.useState(false)

  // Section order and per-section options come from the published layout;
  // this page still owns every piece of state those sections share.
  const { blocks, source } = usePageLayout("home", DEFAULT_HOME_LAYOUT)

  React.useEffect(() => {
    const el = floatingSearchRef.current
    if (!el) {
      // The map block can be hidden or dropped from the layout. Without this
      // reset the header search would stay stuck open from a previous
      // composition, standing in for a bar that no longer exists.
      setHeaderSearchVisible(false)
      return
    }
    // Once the floating search bar scrolls out of view, show its stand-in
    // in the header — and hide it again as soon as the real one is back.
    const observer = new IntersectionObserver(
      ([entry]) => setHeaderSearchVisible(!entry.isIntersecting),
      { threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
    // The map block can arrive with the layout, so re-observe when the
    // rendered composition changes — otherwise the ref is null on first run.
  }, [blocks])

  const ctx: HomeBlockContext = {
    t,
    city,
    tileUrl,
    cityListings,
    visibleListings,
    category,
    setCategory,
    distance,
    setDistance,
    floatingSearchRef,
  }

  // Dev-only: a shopper can neither act on nor care about a stale-layout
  // notice. The plan also wanted it for signed-in admins; AuthProvider is
  // now app-wide (useAdminAuth), so that's a one-line change if wanted.
  const showFallbackNotice =
    import.meta.env.DEV && (source === "cached" || source === "seed")

  return (
    <div
      id="home-page"
      className="flex min-h-svh flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased"
    >
      <SiteHeader showSearch={headerSearchVisible} />

      {showFallbackNotice && (
        <Alert
          id="home-layout-fallback"
          variant={source === "seed" ? "destructive" : "default"}
          className="mx-auto mt-4 w-full max-w-6xl"
        >
          <AlertDescription>
            {t(
              source === "seed"
                ? "home.layout.seedFallback"
                : "home.layout.staleFallback"
            )}
          </AlertDescription>
        </Alert>
      )}

      <main
        id="home-main"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 p-4 sm:p-6"
      >
        {blocks.map((block) => (
          <PageBlock key={block.id} block={block} ctx={ctx} />
        ))}
      </main>

      <SiteFooter />

      {/* Prototype-only affordance for switching demo cities — not part of
          the product UI, so it's styled as a debug overlay rather than a
          themed control. */}
      <div id="home-demo-city-panel" className="limen-debug-panel">
        <span className="limen-debug-panel__label">Demo city</span>
        <ToggleGroup
          id="home-demo-city-toggle"
          value={[city.id]}
          onValueChange={(value) => {
            const next = value[0] as CityId | undefined
            if (next) setPickedCityId(next)
          }}
          variant="outline"
          spacing={0}
          aria-label={t("city.label")}
        >
          {cities.map((option) => (
            <ToggleGroupItem
              key={option.id}
              id={`home-demo-city-${option.id}`}
              value={option.id}
            >
              {option.name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}
