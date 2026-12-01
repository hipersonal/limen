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
import { POSTABLE_CATEGORIES } from "@/data/categories"
import { useCities, type CityId } from "@/data/cities"
import { fromPublishedListing, type ListingConfig } from "@/data/listings"
import { nearbyListings, type NearbyRadius } from "@/data/nearby-listings"
import { listPublishedListings, type LayoutBlock } from "@/lib/api"
import { useMapSearchOrigin } from "@/lib/use-map-search-origin"
import { usePageLayout } from "@/lib/use-page-layout"
import { useI18n } from "@/i18n"
import { cn } from "@workspace/ui/lib/utils"

import "./home.css"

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
  const [category, setCategoryValue] = React.useState("all")
  const { cities, defaultCity, tileUrl, source: citiesSource } = useCities()
  // null until someone picks a city, so the server's default wins once it
  // arrives; a pick that a later response drops falls back to the default.
  const [pickedCityId, setPickedCityId] = React.useState<CityId | null>(null)
  const city =
    cities.find((candidate) => candidate.id === pickedCityId) ??
    cities.find((candidate) => candidate.id === defaultCity) ??
    cities[0]

  const [heatmap, setHeatmap] = React.useState(false)
  const [radius, setRadius] = React.useState<NearbyRadius>(2)
  const [mapResults, setMapResults] = React.useState<HomeBlockContext["mapResults"]>(null)
  const [searchQuery, setSearchQueryValue] = React.useState("")

  function setSearchQuery(query: string) {
    setSearchQueryValue(query)
    setHeatmap(false)
  }

  function setCategory(value: string) {
    setCategoryValue(value)
    setHeatmap(false)
  }

  const cityId = city?.id ?? ""
  const mapOrigin = useMapSearchOrigin(cityId)
  const categoryFilter = POSTABLE_CATEGORIES.some(
    ({ slug }) => slug === category
  )
    ? category
    : ""
  const [feed, setFeed] = React.useState<{
    city: string
    category: string
    listings: ListingConfig[]
    failed: boolean
  } | null>(null)

  React.useEffect(() => {
    if (citiesSource === "loading") return
    let current = true
    listPublishedListings(cityId, categoryFilter)
      .then((listings) => {
        if (current)
          setFeed({
            city: cityId,
            category: categoryFilter,
            listings: listings.map(fromPublishedListing),
            failed: false,
          })
      })
      .catch(() => {
        if (current)
          setFeed({
            city: cityId,
            category: categoryFilter,
            listings: [],
            failed: true,
          })
      })
    return () => {
      current = false
    }
  }, [cityId, categoryFilter, citiesSource])

  const currentFeed =
    feed?.city === cityId && feed.category === categoryFilter ? feed : null
  const cityListings = currentFeed?.listings
  const query = searchQuery.trim().toLocaleLowerCase()
  const filteredListings = React.useMemo(() => (cityListings ?? []).filter((listing) =>
    (!categoryFilter || listing.category === categoryFilter) &&
    (!query || [
      listing.published?.title,
      listing.published?.description,
      listing.published?.category,
      ...(listing.published?.tags ?? []),
    ].join(" ").toLocaleLowerCase().includes(query))
  ), [cityListings, categoryFilter, query])
  const searchOrigin = mapOrigin.origin ?? city?.center
  const nearby = React.useMemo(
    () => searchOrigin ? nearbyListings(filteredListings, searchOrigin, radius) : [],
    [filteredListings, searchOrigin, radius]
  )

  const [floatingSearch, setFloatingSearch] = React.useState<HTMLDivElement | null>(null)
  const [headerSearchVisible, setHeaderSearchVisible] = React.useState(false)

  // Section order and per-section options come from the published layout;
  // this page still owns every piece of state those sections share.
  const { blocks, source } = usePageLayout("home", DEFAULT_HOME_LAYOUT)

  const visibleBlocks = blocks.filter(({ visible }) => visible)
  const mapOnly = visibleBlocks.length === 1 && visibleBlocks[0].id === "map"

  React.useEffect(() => {
    if (!floatingSearch) {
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
    observer.observe(floatingSearch)
    return () => observer.disconnect()
  }, [floatingSearch])

  const ctx: HomeBlockContext = {
    t,
    city: city ?? null,
    tileUrl,
    cityListings: cityListings ?? [],
    nearby,
    heatmap,
    setHeatmap,
    radius,
    setRadius,
    searchOrigin,
    onChooseOrigin: mapOrigin.chooseOrigin,
    originReady: mapOrigin.ready,
    originSaveFailed: mapOrigin.saveFailed,
    filteredListings,
    mapResults,
    setMapResults,
    visibleListings: filteredListings,
    searchQuery,
    setSearchQuery,
    category,
    setCategory,
    distance,
    setDistance,
    floatingSearchRef: setFloatingSearch,
  }

  // Dev-only: a shopper can neither act on nor care about a stale-layout
  // notice. The plan also wanted it for signed-in admins; AuthProvider is
  // now app-wide (useAdminAuth), so that's a one-line change if wanted.
  const showFallbackNotice =
    import.meta.env.DEV && (source === "cached" || source === "seed")

  return (
    <div
      id="home-page"
      className={cn(
        "flex flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased",
        mapOnly ? "h-dvh" : "min-h-svh"
      )}
    >
      <SiteHeader showSearch={headerSearchVisible} searchQuery={searchQuery} onSearchQueryChange={setSearchQuery} />

      {showFallbackNotice && !mapOnly && (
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
        className={cn(
          "relative flex w-full flex-1 flex-col",
          mapOnly
            ? "home-map-only min-h-0"
            : "mx-auto max-w-6xl gap-8 p-4 sm:p-6"
        )}
      >
        {cities.length > 1 && (
          <ToggleGroup
            id="home-city-toggle"
            value={[cityId]}
            onValueChange={(value) => {
              const next = value[0] as CityId | undefined
              if (next) setPickedCityId(next)
            }}
            variant="outline"
            className={cn(
              "flex-wrap self-start",
              mapOnly && "absolute start-3 top-3 z-20"
            )}
            spacing={0}
            aria-label={t("city.label")}
          >
            {cities.map((option) => (
              <ToggleGroupItem
                key={option.id}
                id={`home-city-${option.id}`}
                value={option.id}
              >
                {option.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
        {mapOnly && !city && citiesSource !== "loading" && (
          <p
            role="status"
            className="m-auto max-w-sm p-4 text-center text-muted-foreground"
          >
            {t(
              citiesSource === "unavailable"
                ? "webListing.mapUnavailable"
                : "webListing.mapNoCity"
            )}
          </p>
        )}
        {currentFeed?.failed && (
          <Alert
            variant="destructive"
            className={
              mapOnly ? "absolute inset-x-3 bottom-20 z-20 w-auto" : undefined
            }
          >
            <AlertDescription>{t("webListing.loadErrorFeed")}</AlertDescription>
          </Alert>
        )}
        {blocks.map((block) => (
          <PageBlock key={block.id} block={block} ctx={ctx} />
        ))}
      </main>

      <SiteFooter />
    </div>
  )
}
