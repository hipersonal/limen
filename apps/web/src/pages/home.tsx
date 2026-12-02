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
import { fromPublishedListing, type ListingConfig } from "@/data/listings"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import {
  nearbyListings,
  nearbyMapLimit,
  type NearbyRadius,
} from "@/data/nearby-listings"
import {
  getListingDensity,
  listPublishedListings,
  searchPublishedListingPage,
  type LayoutBlock,
  type ListingSearchParams,
} from "@/lib/api"
import { useMapSearchOrigin } from "@/lib/use-map-search-origin"
import { usePageLayout } from "@/lib/use-page-layout"
import { useI18n } from "@/i18n"
import { cn } from "@workspace/ui/lib/utils"

import "./home.css"

const EMPTY_LISTINGS: ListingConfig[] = []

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
  const { t, locale } = useI18n()
  const categoryCatalog = useCategoryCatalog()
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

  const { blocks, source } = usePageLayout("home", DEFAULT_HOME_LAYOUT)
  const visibleBlocks = blocks.filter(({ visible }) => visible)
  const mapOnly = visibleBlocks.length === 1 && visibleBlocks[0].id === "map"
  const cityId = city?.id ?? ""
  const mapOrigin = useMapSearchOrigin(cityId)
  const categoryFilter = categoryCatalog.postable.some(({ slug }) => slug === category)
    ? category
    : ""
  const searchOrigin = mapOrigin.origin ?? city?.center
  const query = searchQuery.trim()
  const mapSearchParams = React.useMemo<ListingSearchParams | null>(() => {
    if (!cityId || !searchOrigin) return null
    return {
      city: cityId,
      category: categoryFilter || undefined,
      query: query || undefined,
      lat: searchOrigin[1],
      lng: searchOrigin[0],
      radiusKm: radius,
      sort: "nearest",
    }
  }, [cityId, categoryFilter, query, searchOrigin, radius])
  const mapSearchKey = JSON.stringify(mapSearchParams)
  const mapResultLimit = nearbyMapLimit(radius)
  const [feed, setFeed] = React.useState<{
    city: string
    category: string
    listings: ListingConfig[]
    failed: boolean
  } | null>(null)

  React.useEffect(() => {
    if (citiesSource === "loading" || source === "loading" || mapOnly) return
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
  }, [cityId, categoryFilter, citiesSource, source, mapOnly])

  const currentFeed =
    feed?.city === cityId && feed.category === categoryFilter ? feed : null
  const cityListings = mapOnly
    ? EMPTY_LISTINGS
    : (currentFeed?.listings ?? EMPTY_LISTINGS)
  const normalizedQuery = query.toLocaleLowerCase()
  const filteredListings = React.useMemo(() => cityListings.filter((listing) =>
    (!categoryFilter || listing.category === categoryFilter) &&
    (!normalizedQuery || [
      listing.published?.title,
      listing.published?.description,
      listing.published?.category,
      ...(listing.published?.tags ?? []),
    ].join(" ").toLocaleLowerCase().includes(normalizedQuery))
  ), [cityListings, categoryFilter, normalizedQuery])
  const localNearby = React.useMemo(
    () => searchOrigin ? nearbyListings(filteredListings, searchOrigin, radius) : [],
    [filteredListings, searchOrigin, radius]
  )
  const [remoteNearby, setRemoteNearby] = React.useState<{
    key: string
    listings: ListingConfig[]
    total: number
    failed: boolean
  } | null>(null)

  React.useEffect(() => {
    if (
      citiesSource === "loading" ||
      source === "loading" ||
      !mapOnly ||
      !mapSearchParams
    )
      return
    let current = true
    const target = mapResultLimit
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const firstLimit = Math.min(200, target)
          const first = await searchPublishedListingPage({
            ...mapSearchParams,
            limit: firstLimit,
            offset: 0,
          })
          const items = [...first.items]
          if (current)
            setRemoteNearby({
              key: mapSearchKey,
              listings: items.map(fromPublishedListing),
              total: first.total,
              failed: false,
            })

          let offset = first.next_offset
          while (current && offset !== null && items.length < target) {
            const offsets = []
            for (
              let next = offset;
              next < Math.min(first.total, target);
              next += 200
            ) {
              offsets.push(next)
              if (offsets.length === 4) break
            }
            if (!offsets.length) break
            const pages = await Promise.all(
              offsets.map((next) =>
                searchPublishedListingPage({
                  ...mapSearchParams,
                  limit: Math.min(200, target - next),
                  offset: next,
                })
              )
            )
            pages.forEach((page) => items.push(...page.items))
            offset = pages.at(-1)?.next_offset ?? null
            if (current)
              setRemoteNearby({
                key: mapSearchKey,
                listings: items.slice(0, target).map(fromPublishedListing),
                total: first.total,
                failed: false,
              })
          }
        } catch {
          if (current)
            setRemoteNearby({
              key: mapSearchKey,
              listings: [],
              total: 0,
              failed: true,
            })
        }
      })()
    }, 180)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [citiesSource, source, mapOnly, mapSearchParams, mapSearchKey, mapResultLimit])

  const mapSearchCurrent = mapOnly && remoteNearby?.key === mapSearchKey
  const mapListings = mapSearchCurrent
    ? remoteNearby.listings
    : EMPTY_LISTINGS
  const nearby = React.useMemo(
    () =>
      mapOnly
        ? searchOrigin
          ? nearbyListings(mapListings, searchOrigin, radius)
          : []
        : localNearby,
    [mapOnly, mapListings, localNearby, searchOrigin, radius]
  )
  const nearbyTotal = mapOnly
    ? mapSearchCurrent
      ? remoteNearby.total
      : 0
    : localNearby.length
  const nearbyLoading = Boolean(mapOnly && mapSearchParams && !mapSearchCurrent)
  const nearbyFailed = Boolean(mapSearchCurrent && remoteNearby.failed)

  const densityParams = React.useMemo(
    () => ({
      city: cityId,
      category: categoryFilter || undefined,
      query: query || undefined,
    }),
    [cityId, categoryFilter, query]
  )
  const densityKey = JSON.stringify(densityParams)
  const [densityResult, setDensityResult] = React.useState<{
    key: string
    items: { lng: number; lat: number; count: number }[]
    failed: boolean
  } | null>(null)
  React.useEffect(() => {
    if (citiesSource === "loading" || source === "loading" || !mapOnly) return
    let current = true
    const timer = window.setTimeout(() => {
      getListingDensity(densityParams).then(
        (items) => {
          if (current) setDensityResult({ key: densityKey, items, failed: false })
        },
        () => {
          if (current) setDensityResult({ key: densityKey, items: [], failed: true })
        }
      )
    }, 180)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [citiesSource, source, mapOnly, densityParams, densityKey])
  const heatmapPoints = mapOnly
    ? densityResult?.key === densityKey
      ? densityResult.items
      : []
    : null
  const heatmapLoading = Boolean(mapOnly && densityResult?.key !== densityKey)
  const heatmapFailed = Boolean(
    mapOnly && densityResult?.key === densityKey && densityResult.failed
  )
  const listingSearch = React.useMemo<ListingSearchParams | null>(() => {
    if (!mapSearchParams) return null
    if (!heatmap) return mapSearchParams
    return {
      city: cityId,
      category: categoryFilter || undefined,
      query: query || undefined,
      sort: "newest",
    }
  }, [mapSearchParams, heatmap, cityId, categoryFilter, query])

  const [floatingSearch, setFloatingSearch] = React.useState<HTMLDivElement | null>(null)
  const [headerSearchOutOfView, setHeaderSearchOutOfView] =
    React.useState(false)
  const headerSearchVisible = Boolean(floatingSearch) && headerSearchOutOfView

  React.useEffect(() => {
    if (!floatingSearch) return
    // Once the floating search bar scrolls out of view, show its stand-in
    // in the header — and hide it again as soon as the real one is back.
    const observer = new IntersectionObserver(
      ([entry]) => setHeaderSearchOutOfView(!entry.isIntersecting),
      { threshold: 0 }
    )
    observer.observe(floatingSearch)
    return () => observer.disconnect()
  }, [floatingSearch])

  const ctx: HomeBlockContext = {
    t,
    city: city ?? null,
    categories: categoryCatalog.categories,
    locale,
    tileUrl,
    cityListings,
    nearby,
    nearbyTotal,
    nearbyLoading,
    nearbyFailed,
    heatmapPoints,
    heatmapLoading,
    heatmapFailed,
    listingSearch,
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

      {categoryCatalog.failed && (
        <p role="alert" className="mx-auto mt-3 w-full max-w-6xl px-4 text-sm text-destructive">
          {t("market.error")}
        </p>
      )}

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
