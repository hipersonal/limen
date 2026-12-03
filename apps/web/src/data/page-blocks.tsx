/**
 * Web binding of the page-block catalog.
 *
 * The AUTHORITATIVE catalog — block ids, option keys, value domains — lives
 * server-side in apps/api/layouts/blocks.py. This file binds those ids to what
 * the web client needs: a translated label, an icon for the builder, and the
 * React render. Ids and option domains here must mirror that file; it
 * validates every draft and will reject anything invented here.
 *
 * Same manifest discipline as data/ui-inventory.tsx: one array is the single
 * source consumed by both the page renderer and the /admin/design/layout
 * builder, so the two cannot drift.
 *
 * Two page types live here, and only one of them renders in this client:
 *
 * - `home` — the desktop web homepage. Full defs, `render` included.
 * - `mobile-home` — the Flutter landing. Builder metadata only (label, icon,
 *   option defs) so an operator can compose mobile from the same surface;
 *   `render` is absent because this client cannot draw a native screen. The
 *   rendering half lives in apps/flutter/lib/data/page_blocks.dart.
 */

import { lazy, Suspense } from "react"
import * as React from "react"
import { Link } from "react-router-dom"
import {
  LayoutGrid,
  type LucideIcon,
  Columns2,
  Map as MapIcon,
  Navigation,
  Plus,
  SlidersHorizontal,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import { CategoryGrid } from "@/components/categories/category-grid"
import { MapCategoriesPanel } from "@/components/categories/map-categories-panel"
import { ListingResults } from "@/components/listing-results"
import { listingAreas } from "@/components/limen-map/listing-areas"
import { ListingCard, type ListingCardSize } from "@/components/listing-card"
import { categoryLabel, type Category } from "@/data/categories"
import type { CityConfig } from "@/data/cities"
import {
  nearbyMapLimit,
  type MapPoint,
  type NearbyRadius,
} from "@/data/nearby-listings"
import type { ListingConfig } from "@/data/listings"
import type { LayoutBlock, ListingSearchParams } from "@/lib/api"
import { instanceBlocks } from "@/lib/instance"

// The catalog owns the lazy renderer and exports block definitions.
// eslint-disable-next-line react-refresh/only-export-components
const LimenMap = lazy(() =>
  import("@/components/limen-map/limen-map").then(({ LimenMap }) => ({
    default: LimenMap,
  }))
)

export type PageType = "home" | "mobile-home" | "dashboard"
export type Distance = "d5" | "d10" | "any"
export type BlockOptions = Record<string, string | number | boolean>

/**
 * State that spans blocks. It stays owned by the page component — blocks are
 * presentational and receive it, so the map's scroll observer, the category
 * filter and the city switch keep working across a data-driven render order.
 */
export interface HomeBlockContext {
  dashboard?: {
    metrics: import("@/lib/api").DashboardMetrics | null
    locale: string
    failed: boolean
  }
  t: (key: string, params?: Record<string, unknown>) => string
  city: CityConfig | null
  categories: Category[]
  locale: string
  /** The server's TileJSON; null keeps the default tile host. */
  tileUrl: string | null
  mapUnavailable: boolean
  setMapUnavailable: (unavailable: boolean) => void
  filteredListings: ListingConfig[]
  nearby: { listing: ListingConfig; km: number }[]
  nearbyTotal: number
  nearbyLoading: boolean
  nearbyFailed: boolean
  heatmapPoints: { lng: number; lat: number; count: number }[] | null
  heatmapLoading: boolean
  heatmapFailed: boolean
  listingSearch: ListingSearchParams | null
  heatmap: boolean
  setHeatmap: (enabled: boolean) => void
  radius: NearbyRadius
  setRadius: (radius: NearbyRadius) => void
  searchOrigin?: MapPoint
  onChooseOrigin: (point: MapPoint, remember?: boolean) => void
  originReady: boolean
  originSaveFailed: boolean
  mapResults: { areaKeys?: string[] } | null
  setMapResults: (results: HomeBlockContext["mapResults"]) => void
  visibleListings: ListingConfig[]
  feedTotal: number
  feedLoading: boolean
  feedLoadingMore: boolean
  feedFailed: boolean
  feedHasMore: boolean
  loadMoreFeed: () => void
  category: string
  setCategory: (slug: string) => void
  searchQuery: string
  setSearchQuery: (query: string) => void
  distance: Distance
  setDistance: (distance: Distance) => void
  /** The map's floating search bar; observed to toggle the header search. */
  floatingSearchRef: React.RefCallback<HTMLDivElement>
}

/** Typed option schema — the builder renders controls from this generically
 *  rather than special-casing each block. Mirrors the server's domains. */
export type BlockOptionDef =
  | { key: string; type: "toggle"; labelKey: string; fallback: boolean }
  | {
      key: string
      type: "choice"
      labelKey: string
      values: readonly (string | number)[]
      fallback: string | number
    }

export interface BlockDef {
  id: string
  pageType: PageType
  labelKey: string
  descriptionKey: string
  icon: LucideIcon
  options: BlockOptionDef[]
  /** True for blocks that hold other blocks. The server's catalog is
   *  authoritative (layouts/blocks.py CONTAINERS); this mirrors it so the
   *  builder can offer a drop target. */
  isContainer?: boolean
  /** Absent for page types this client does not render — see the mobile
   *  blocks below. The builder needs only the metadata above.
   *
   *  Containers receive their already-rendered children; leaves ignore the
   *  third argument. */
  render?: (
    ctx: HomeBlockContext,
    options: BlockOptions,
    children?: React.ReactNode
  ) => React.ReactNode
}

/** Column counts as static class strings, for the same reason as the feed's:
 *  Tailwind scans source text, so a computed `grid-cols-${n}` never exists. */
const CONTAINER_COLUMN_CLASSES: Record<number, string> = {
  2: "grid grid-cols-1 gap-6 md:grid-cols-2",
  3: "grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3",
}

/**
 * The `columns` container, shared by every page type that has room for it.
 *
 * Children flow through a CSS grid of `count` columns — there is deliberately
 * no column-span option. A block that should be full width goes outside the
 * container instead, which keeps the model something an operator can predict
 * by looking at it.
 */
function columnsBlock(pageType: PageType): BlockDef {
  return {
    id: "columns",
    pageType,
    labelKey: "admin.design.blocks.columns.label",
    descriptionKey: "admin.design.blocks.columns.description",
    icon: Columns2,
    isContainer: true,
    options: [
      {
        key: "count",
        type: "choice",
        labelKey: "admin.design.blocks.columns.count",
        values: [2, 3] as const,
        fallback: 2,
      },
    ],
    render: (_ctx, options, children) => (
      <div
        id="layout-columns"
        className={
          CONTAINER_COLUMN_CLASSES[option(options, "count", 2)] ??
          CONTAINER_COLUMN_CLASSES[2]
        }
      >
        {children}
      </div>
    ),
  }
}

/** Column counts as static class strings — Tailwind scans source text, so a
 *  computed `grid-cols-${n}` would never be generated. */
const FEED_COLUMN_CLASSES: Record<number, string> = {
  2: "grid grid-cols-1 gap-5 sm:grid-cols-2",
  3: "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
}

function option<T extends string | number | boolean>(
  options: BlockOptions,
  key: string,
  fallback: T
): T {
  const value = options[key]
  return (typeof value === typeof fallback ? value : fallback) as T
}

function explorerListings(ctx: HomeBlockContext) {
  const areaKeys = ctx.mapResults?.areaKeys
  const nearby = ctx.nearby.map(({ listing }) => listing)
  if (!areaKeys) return ctx.heatmap ? ctx.filteredListings : nearby

  const areas = listingAreas(nearby.slice(0, nearbyMapLimit(ctx.radius)))
  return areaKeys.flatMap((key) => areas.get(key)?.listings ?? [])
}

type MapCategoriesDockSide = "left" | "right"

const MAP_CATEGORIES_DOCK_KEY = "limen.map.categories.dockSide"
const MAP_CATEGORIES_MINIMIZED_KEY = "limen.map.categories.minimized"

function readMapCategoriesDockSide(): MapCategoriesDockSide {
  try {
    const saved = localStorage.getItem(MAP_CATEGORIES_DOCK_KEY)
    if (saved === "left" || saved === "right") return saved
  } catch {
    // Use the default placement if browser storage is disabled.
  }
  return "right"
}

function readMapCategoriesMinimized() {
  try {
    return localStorage.getItem(MAP_CATEGORIES_MINIMIZED_KEY) === "true"
  } catch {
    return false
  }
}

// eslint-disable-next-line react-refresh/only-export-components
function MapBlockView({
  ctx,
  showCategories,
}: {
  ctx: HomeBlockContext
  showCategories: boolean
}) {
  const onMapUnavailable = React.useCallback(
    () => ctx.setMapUnavailable(true),
    [ctx.setMapUnavailable]
  )
  const [dockSide, setDockSide] = React.useState(readMapCategoriesDockSide)
  const [categoriesMinimized, setCategoriesMinimized] = React.useState(
    readMapCategoriesMinimized
  )
  const webglAvailable = typeof WebGL2RenderingContext !== "undefined"
  const alreadyUnavailable = ctx.mapUnavailable
  const reportMapUnavailable = ctx.setMapUnavailable

  React.useEffect(() => {
    if (webglAvailable || alreadyUnavailable) return
    const timer = window.setTimeout(() => reportMapUnavailable(true), 0)
    return () => window.clearTimeout(timer)
  }, [alreadyUnavailable, reportMapUnavailable, webglAvailable])

  const updateDockSide = (side: MapCategoriesDockSide) => {
    setDockSide(side)
    try {
      localStorage.setItem(MAP_CATEGORIES_DOCK_KEY, side)
    } catch {
      // Keep the placement in memory when browser storage is unavailable.
    }
  }

  const updateCategoriesMinimized = (minimized: boolean) => {
    setCategoriesMinimized(minimized)
    try {
      localStorage.setItem(MAP_CATEGORIES_MINIMIZED_KEY, String(minimized))
    } catch {
      // Keep the minimized state in memory when browser storage is unavailable.
    }
  }

  if (!ctx.city || !ctx.searchOrigin) return null

  if (ctx.mapUnavailable || !webglAvailable) {
    return (
      <section
        id="home-map-section"
        role="status"
        aria-label={ctx.t("home.view.map")}
        className="rounded-lg border bg-card p-4"
      >
        <h2 className="text-sm font-semibold">
          {ctx.t("webListing.mapWebglUnavailable")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {ctx.t("webListing.mapWebglFallback")}
        </p>
      </section>
    )
  }

  const effectiveDock = showCategories ? dockSide : "none"
  const dockWidth = showCategories ? (categoriesMinimized ? 48 : 256) : 0

  return (
    <section
      id="home-map-section"
      className="limen-map"
      aria-label={ctx.t("home.view.map")}
      data-categories-dock={effectiveDock}
      style={
        {
          "--map-categories-dock-width": `${dockWidth}px`,
        } as React.CSSProperties
      }
    >
      <div className="absolute inset-0" inert={ctx.mapResults !== null}>
        <Suspense>
          <MapErrorBoundary onFailure={onMapUnavailable}>
            <LimenMap
              city={ctx.city}
              nearby={ctx.nearby}
              nearbyTotal={ctx.nearbyTotal}
              nearbyLoading={ctx.nearbyLoading}
              nearbyFailed={ctx.nearbyFailed}
              heatmapListings={ctx.filteredListings}
              heatmapPoints={ctx.heatmapPoints ?? undefined}
              heatmapLoading={ctx.heatmapLoading}
              heatmapFailed={ctx.heatmapFailed}
              heatmap={ctx.heatmap}
              setHeatmap={ctx.setHeatmap}
              origin={ctx.searchOrigin}
              radius={ctx.radius}
              setRadius={ctx.setRadius}
              onChooseOrigin={ctx.onChooseOrigin}
              originReady={ctx.originReady}
              originSaveFailed={ctx.originSaveFailed}
              tileUrl={ctx.tileUrl}
              searchQuery={ctx.searchQuery}
              setSearchQuery={ctx.setSearchQuery}
              searchBarRef={ctx.floatingSearchRef}
              onShowResults={() => ctx.setMapResults({})}
              onShowArea={(areaKeys) => ctx.setMapResults({ areaKeys })}
              onUnavailable={onMapUnavailable}
            />
          </MapErrorBoundary>
        </Suspense>

        {showCategories && (
          <MapCategoriesPanel
            category={ctx.category}
            setCategory={ctx.setCategory}
            categories={ctx.categories}
            dockSide={dockSide}
            onDockSideChange={updateDockSide}
            minimized={categoriesMinimized}
            onMinimizedChange={updateCategoriesMinimized}
          />
        )}
      </div>
      {ctx.mapResults && (
        <ListingResults
          listings={explorerListings(ctx)}
          search={
            ctx.mapResults.areaKeys
              ? undefined
              : (ctx.listingSearch ?? undefined)
          }
          distanceBySlug={
            ctx.heatmap
              ? undefined
              : new Map(ctx.nearby.map(({ listing, km }) => [listing.slug, km]))
          }
          onBack={() => ctx.setMapResults(null)}
          scopedToArea={ctx.mapResults.areaKeys?.length === 1}
        />
      )}
    </section>
  )
}

class MapErrorBoundary extends React.Component<
  { onFailure: () => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFailure()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function renderListingTagDirectory(ctx: HomeBlockContext) {
  const directory = ctx.categories.flatMap((category) => {
    if (category.slug === "all") return []
    const tags = new Set(category.tags?.map(({ label }) => label) ?? [])
    return tags.size ? [{ category, tags: [...tags] }] : []
  })

  if (directory.length === 0) return null
  return (
    <ul id="category-directory" className="m-0 space-y-2 p-0 text-sm">
      {directory.map(({ category, tags }) => (
        <li key={category.slug}>
          <span className="font-semibold">
            {categoryLabel(category, ctx.locale, ctx.t)}
          </span>
          {": "}
          {tags.join(" · ")}
        </li>
      ))}
    </ul>
  )
}

export const HOME_BLOCKS: BlockDef[] = [
  {
    id: "map",
    pageType: "home",
    labelKey: "home.blocks.map.label",
    descriptionKey: "home.blocks.map.description",
    icon: MapIcon,
    options: [
      {
        key: "showCategories",
        type: "toggle",
        labelKey: "webListing.mapShowCategories",
        fallback: false,
      },
    ],
    render: (ctx, options) => (
      <MapBlockView
        ctx={ctx}
        showCategories={option(options, "showCategories", false)}
      />
    ),
  },
  {
    id: "categories",
    pageType: "home",
    labelKey: "home.blocks.categories.label",
    descriptionKey: "home.blocks.categories.description",
    icon: LayoutGrid,
    options: [
      {
        key: "showDirectory",
        type: "toggle",
        labelKey: "home.blocks.categories.showDirectory",
        fallback: true,
      },
    ],
    render: (ctx, options) => (
      <section
        id="home-categories-section"
        className="flex flex-col gap-5"
        aria-label={ctx.t("home.categoriesHeading")}
      >
        <div
          id="home-categories-header"
          className="flex items-center justify-between gap-3"
        >
          <h2
            id="home-categories-heading"
            className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-bold"
          >
            {ctx.t("home.categoriesHeading")}
          </h2>
        </div>

        <CategoryGrid
          id="category-grid"
          categories={ctx.categories}
          value={ctx.category}
          onValueChange={ctx.setCategory}
        />

        {option(options, "showDirectory", true) &&
          renderListingTagDirectory(ctx)}

        <Button
          id="home-publish-button"
          className="gap-1.5 sm:w-fit"
          render={<Link to="/publish" />}
        >
          <Plus aria-hidden="true" />
          {ctx.t("home.publishCta")}
        </Button>
      </section>
    ),
  },
  {
    id: "feed",
    pageType: "home",
    labelKey: "home.blocks.feed.label",
    descriptionKey: "home.blocks.feed.description",
    icon: SlidersHorizontal,
    options: [
      {
        key: "cardSize",
        type: "choice",
        labelKey: "home.blocks.feed.cardSize",
        values: ["xl", "rg", "sm"] as const,
        fallback: "rg",
      },
      {
        key: "columns",
        type: "choice",
        labelKey: "home.blocks.feed.columns",
        values: [2, 3, 4] as const,
        fallback: 4,
      },
    ],
    render: (ctx, options) => {
      const cardSize = option(options, "cardSize", "rg") as ListingCardSize
      const columns = option(options, "columns", 4)
      return (
        <section
          id="home-feed-section"
          className="flex flex-col gap-5"
          aria-label={ctx.t("home.feedHeading")}
        >
          <div
            id="home-feed-header"
            className="flex items-center justify-between gap-3"
          >
            <h2
              id="home-feed-heading"
              className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-bold"
            >
              {ctx.t("home.feedHeading")}
            </h2>
            <Button
              id="home-feed-filter-button"
              variant="outline"
              size="sm"
              className="gap-1.5"
            >
              <SlidersHorizontal aria-hidden="true" />
              {ctx.t("home.filter")}
            </Button>
          </div>

          <ToggleGroup
            id="home-feed-distance-toggle"
            value={[ctx.distance]}
            onValueChange={(value) => {
              const next = value[0] as Distance | undefined
              if (next) ctx.setDistance(next)
            }}
            variant="outline"
            spacing={0}
            aria-label={ctx.t("home.distanceLabel")}
          >
            <ToggleGroupItem id="home-feed-distance-d5" value="d5">
              {ctx.t("home.distance.d5")}
            </ToggleGroupItem>
            <ToggleGroupItem id="home-feed-distance-d10" value="d10">
              {ctx.t("home.distance.d10")}
            </ToggleGroupItem>
            <ToggleGroupItem id="home-feed-distance-any" value="any">
              {ctx.t("home.distance.any")}
            </ToggleGroupItem>
          </ToggleGroup>

          <div
            id="home-feed-list"
            className={FEED_COLUMN_CLASSES[columns] ?? FEED_COLUMN_CLASSES[4]}
          >
            {ctx.feedFailed && (
              <p role="alert" className="text-sm text-destructive">
                {ctx.t("market.error")}
              </p>
            )}
            {ctx.feedLoading && ctx.visibleListings.length === 0 && (
              <p role="status" className="text-sm text-muted-foreground">
                {ctx.t("market.loading")}
              </p>
            )}
            {!ctx.feedLoading &&
              !ctx.feedFailed &&
              ctx.visibleListings.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {ctx.t("listingResults.empty")}
                </p>
              )}
            {ctx.visibleListings.map((listing) => (
              <ListingCard
                key={listing.slug}
                listing={listing}
                size={cardSize}
                categoryCatalog={ctx.categories}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">
              {ctx.t("listingResults.count", { count: ctx.feedTotal })}
            </span>
            {ctx.feedHasMore && (
              <Button
                variant="outline"
                onClick={ctx.loadMoreFeed}
                disabled={ctx.feedLoadingMore}
              >
                {ctx.t(
                  ctx.feedLoadingMore ? "market.loading" : "home.loadMore"
                )}
              </Button>
            )}
          </div>
        </section>
      )
    },
  },
]

/**
 * Mobile landing blocks — the builder's view of apps/flutter.
 *
 * Metadata only. Option domains mirror the `mobile-home` entry in
 * apps/api/layouts/blocks.py, which is narrower than the web's on purpose:
 * no `columns` (a phone has one), and no `xl` card size.
 */
export const MOBILE_HOME_BLOCKS: BlockDef[] = [
  {
    id: "map",
    pageType: "mobile-home",
    labelKey: "admin.design.blocks.map.label",
    descriptionKey: "admin.design.blocks.map.description",
    icon: MapIcon,
    options: [],
  },
  {
    id: "citySwitcher",
    pageType: "mobile-home",
    labelKey: "admin.design.blocks.citySwitcher.label",
    descriptionKey: "admin.design.blocks.citySwitcher.description",
    icon: Navigation,
    options: [],
  },
  {
    id: "categories",
    pageType: "mobile-home",
    labelKey: "admin.design.blocks.categories.label",
    descriptionKey: "admin.design.blocks.categories.description",
    icon: LayoutGrid,
    options: [
      {
        key: "treatment",
        type: "choice",
        labelKey: "admin.design.blocks.categories.treatment",
        values: ["cards", "pills", "tiles"] as const,
        fallback: "pills",
      },
    ],
  },
  {
    id: "feed",
    pageType: "mobile-home",
    labelKey: "admin.design.blocks.feed.label",
    descriptionKey: "admin.design.blocks.feed.description",
    icon: SlidersHorizontal,
    options: [
      {
        key: "cardSize",
        type: "choice",
        labelKey: "home.blocks.feed.cardSize",
        values: ["rg", "sm"] as const,
        fallback: "rg",
      },
    ],
  },
]

/** The public surfaces. The admin dashboard's binding lives apart in
 *  data/dashboard-blocks.tsx so its components never reach this module —
 *  pages/home.tsx imports from here, so anything imported here ships in the
 *  public bundle. data/block-registry.ts joins the two for the builder. */
const INSTANCE_PUBLIC_BLOCKS = import.meta.glob<BlockDef[]>(
  "../instance/blocks/{home,mobile-home}.tsx",
  { eager: true, import: "default" }
)

const HOME_BASE = [...HOME_BLOCKS, columnsBlock("home")]

export const PUBLIC_BLOCKS_BY_PAGE: Partial<Record<PageType, BlockDef[]>> = {
  home: [
    ...HOME_BASE,
    ...instanceBlocks(INSTANCE_PUBLIC_BLOCKS, "home", HOME_BASE),
  ],
  "mobile-home": [
    ...MOBILE_HOME_BLOCKS,
    ...instanceBlocks(
      INSTANCE_PUBLIC_BLOCKS,
      "mobile-home",
      MOBILE_HOME_BLOCKS
    ),
  ],
}

/** Resolve a block within the public surfaces. */
export function findPublicBlock(
  pageType: PageType,
  id: string
): BlockDef | undefined {
  return PUBLIC_BLOCKS_BY_PAGE[pageType]?.find((block) => block.id === id)
}

export { columnsBlock }

/**
 * Seed layout — the tier-3 fallback, used only on a cold browser that has
 * never successfully reached the API. Not the normal offline path; that is
 * the cache (lib/layout-cache.ts).
 */
export const MAP_ONLY_HOME_LAYOUT: LayoutBlock[] = [
  { id: "map", visible: true, options: {}, children: [] },
]

export const DEFAULT_HOME_LAYOUT: LayoutBlock[] = [
  { id: "map", visible: true, options: {} },
  { id: "categories", visible: true, options: { showDirectory: true } },
  { id: "feed", visible: true, options: { cardSize: "rg", columns: 4 } },
]
